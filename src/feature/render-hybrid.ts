/**
 * Hybrid 渲染器
 *
 * 职责：
 * - 服务端渲染完整 HTML（复用 SSR 逻辑）
 * - 注入客户端脚本和路由配置
 * - 注入 hydration 数据（window.__DATA__）
 * - 客户端 hydrate 后接管路由
 *
 * Hybrid 工作流程：
 * 1. 首次请求：服务端 SSR 渲染完整 HTML
 * 2. 客户端加载 _client.js
 * 3. 客户端使用 hydrate() 激活服务端 HTML
 * 4. 后续导航：客户端使用 renderCSR() 渲染（SPA 体验）
 */

import { resolveMetadata, type SSROptions } from "@dreamer/render";
import type { RouteMatch, Router } from "@dreamer/router";
import { type HttpContext, snapshotMatchedRoute } from "@dreamer/server";
import type { SessionData } from "@dreamer/session";
import type { ServiceContainer } from "@dreamer/service";
import {
  createLoadContext,
  createServerResponse,
  requestFromHttpContext,
} from "../types/context.ts";
import { cwd, getEnv } from "../core/runtime-adapter.ts";
import type { AppConfig, IApp } from "../types/app.ts";
import { replaceAssetPathsInHtml } from "../utils/asset-manifest.ts";
import { $tr } from "../utils/i18n.ts";
import { getLogger } from "../utils/logger.ts";
import {
  callModuleLoad,
  resolvePageQuery,
  routeViewProps,
} from "./route-props.ts";
import {
  createDefaultErrorHtml,
  serializeJsonForInlineScript,
} from "../utils/security.ts";
import { appendHydrationBootstrap } from "../utils/mismatch-mode.ts";
import {
  clientRouteComponentKey,
  resolveRouterRoutesDirPath,
} from "../utils/path.ts";
import { loadRouteModule } from "./load-route-module.ts";
import { collectLayoutPathsForRoute } from "./nested-special.ts";
import { withRequestCookies } from "./ssr-request-cookie.ts";
import { tryRenderErrorSpecialPage } from "./error-special.ts";
import { getRender } from "./render.ts";
import {
  collectClientRoutes,
  ensureHtmlDoctype,
  escapeHtmlInStyle,
  hasContainerElementInHtml,
  wrapInlineClientBootstrapScript,
} from "./render-utils.ts";
import {
  normalizePageTransition,
  type PageTransitionConfig,
} from "./page-transition.ts";
import { isCsrLoadingEnabled } from "./loading-special.ts";
import { serializeCsrPreloadConfig } from "./csr-route-preload.ts";
import {
  appendUpgradePromptBootstrap,
  htmlDocumentCacheControlHeaders,
} from "./upgrade-prompt.ts";

/**
 * 转义 style 内容中的 </ 避免提前闭合 style 标签
 */

/**
 * Hybrid 渲染选项
 *
 * 配置客户端脚本路径、容器 ID、head/body 额外标签等。
 *
 * @example
 * ```ts
 * render: {
 *   mode: "hybrid",
 *   hybrid: {
 *     clientScript: "/_client.js",
 *     containerId: "app",
 *   },
 * }
 * ```
 */
export interface RenderHybridOptions {
  /** 客户端脚本路径（默认："/_client.js"） */
  clientScript?: string;
  /** 挂载容器元素 ID（默认："app"） */
  containerId?: string;
  /** 额外 head 标签 */
  headTags?: string;
  /** 额外 body 标签 */
  bodyTags?: string;
}

/**
 * 创建 Hybrid 渲染器
 *
 * 首屏 SSR 渲染完整 HTML，客户端 hydrate 后接管路由，后续导航使用 CSR。
 *
 * @param container 服务容器
 * @param router 路由实例
 * @param config 应用配置
 * @returns Hybrid 渲染回调函数（接收 ctx、match，返回 Response 或 null）
 *
 * @example
 * ```ts
 * const renderer = createRendererHybrid(container, router, config);
 * const response = await renderer(ctx, match);
 * ```
 */
export function createRendererHybrid(
  container: ServiceContainer,
  router: Router,
  config: AppConfig,
): (ctx: HttpContext, match: RouteMatch) => Promise<Response | null> {
  const app = container.get<IApp>("app");
  // 获取渲染服务
  const renderService = getRender(container);

  // 获取 Hybrid 配置
  const renderConfig = (config.render || {}) as {
    debug?: boolean;
    engine?: "react" | "preact" | "view";
    mode?: "ssr" | "csr" | "ssg" | "hybrid";
    hybrid?: RenderHybridOptions;
    csr?: RenderHybridOptions;
    hydration?: {
      mismatchMode?: "continue" | "assert" | "remount";
      when?: "load" | "idle" | "visible" | "interaction";
    };
  };

  const hybridOptions: RenderHybridOptions = {
    clientScript: "/_client.js",
    containerId: "app",
    ...renderConfig.hybrid,
    ...renderConfig.csr, // 兼容 CSR 配置
  };

  const routerConfig = (config.router || {}) as { routesDir?: string };
  const routesDirPath = resolveRouterRoutesDirPath(
    cwd(),
    routerConfig.routesDir ?? "./src/routes",
  );
  // 收集所有路由信息（用于注入到客户端，component 与 ROUTE_LOADERS key 统一格式）
  const clientRoutes = collectClientRoutes(router, routesDirPath);

  return async (
    ctx: HttpContext,
    match: RouteMatch,
  ): Promise<Response | null> => {
    try {
      // 只处理非 API 路由
      if (match.isApi) {
        return null;
      }

      // 收集路由 CSS（page + app + layout 中的 import "*.css"），用于 SSR 注入 head
      const routeCss: string[] = [];
      const cssCollector = (css: string) => routeCss.push(css);

      const loadOpts = {
        cssCollector,
        logger: container.has("logger") ? getLogger(container) : undefined,
        engine: renderConfig.engine,
        routesDirPath,
      };
      // 并行加载页面、_app 与布局链，避免 Hybrid 首屏出现 page -> app -> layout 的瀑布等待。
      const appPath = router.getSpecialFile("_app");
      const layoutPaths = (
        typeof router.getLayoutPathsForPath === "function"
          ? router.getLayoutPathsForPath(match.route.path)
          : collectLayoutPathsForRoute(routesDirPath, match.route)
      ) ?? [];
      const [pageModule, appModule, ...layoutModulesRaw] = await Promise.all([
        loadRouteModule(match.route.fullPath, loadOpts),
        appPath ? loadRouteModule(appPath, loadOpts) : Promise.resolve(null),
        ...layoutPaths.map((p) => loadRouteModule(p, loadOpts)),
      ]);
      if (!pageModule) {
        return null;
      }

      // 获取页面组件（支持 default export 或 named export）
      const PageComponent = pageModule.default ?? pageModule.Page;
      if (!PageComponent) {
        return null;
      }

      /** Page `export const inheritLayout = false` → skip route `_layout` chain (keep `_app`). */
      const pageSkipLayouts =
        (pageModule as Record<string, unknown>).inheritLayout === false;

      const AppComponent = appModule?.default ?? appModule?.App ?? null;
      // 若某层 _layout 导出 inheritLayout = false，则不继承其之上的父级 layout，仅保留从该层起的链
      const inheritBreakIndex = layoutModulesRaw.findIndex(
        (m) => (m as Record<string, unknown>)?.inheritLayout === false,
      );
      const modulesToUse = inheritBreakIndex >= 0
        ? layoutModulesRaw.slice(inheritBreakIndex)
        : layoutModulesRaw;
      const layoutComponents = modulesToUse
        .map((m) => m?.default ?? m?.Layout)
        .filter((c): c is NonNullable<typeof c> => c != null);

      const requestParams = match.params ?? {};
      const requestQuery = resolvePageQuery({
        matchQuery: match.query,
        ctxQuery: ctx.query,
        href: ctx.url.href,
      });

      const loadContext = createLoadContext({
        app,
        container,
        req: requestFromHttpContext(ctx),
        url: ctx.url.href,
        params: requestParams,
        query: requestQuery,
        session: (ctx as { session?: SessionData }).session,
        res: createServerResponse(),
        matchedRoute: snapshotMatchedRoute(match.route),
      });
      const pageProps: Record<string, unknown> = routeViewProps(loadContext);

      const appLoaded = await callModuleLoad(appModule, loadContext);
      if (appLoaded instanceof Response) return appLoaded;
      const appProps = routeViewProps(loadContext, appLoaded?.data);

      // 为每个 _layout 模块调用 load（若存在），并将返回值作为该层 layout 的 props.data。
      // params / query / cookies 与页面、_app 相同。渲染器再包入 children。
      // Page inheritLayout=false → skip layout loads entirely.
      const layoutPropsList: Array<Record<string, unknown>> = [];
      if (!pageSkipLayouts) {
        for (const mod of modulesToUse as Array<Record<string, unknown>>) {
          const loaded = await callModuleLoad(mod, loadContext);
          if (loaded instanceof Response) return loaded;
          layoutPropsList.push(routeViewProps(loadContext, loaded?.data));
        }
      }

      // 调用 load 函数获取服务端数据（如果存在）；若返回 Response 则直接作为响应（服务端跳转等）。返回值以 props.data 传入页面，与 layout 一致。
      if (typeof pageModule.load === "function") {
        const raw = await pageModule.load(loadContext);
        if (raw instanceof Response) {
          return raw;
        }
        const serverData = raw as Record<string, unknown> | null;
        if (serverData) pageProps.data = serverData;
      }

      // 构建布局数组（从外到内：App -> Layout -> Page）
      const layouts: Array<
        { component: unknown; props?: Record<string, unknown> }
      > = [];

      // App 组件作为最外层布局（Hybrid 必须，负责渲染 <html><body><div id="app">）
      if (AppComponent) {
        layouts.push({ component: AppComponent, props: appProps });
      } else {
        const msg = appPath
          ? $tr("errors.hybridAppLoadFailed", { path: appPath })
          : $tr("errors.hybridAppNotFound");
        throw new Error($tr("errors.hybridNeedAppComponent", { message: msg }));
      }

      // 布局链作为中间层（从外到内依次包裹），传入各层 load 的返回值作为 props.data
      // Page inheritLayout=false → do not wrap route `_layout`s (fullpage error chrome etc.)
      if (!pageSkipLayouts) {
        layoutComponents.forEach((LayoutComponent, i) => {
          layouts.push({
            component: LayoutComponent,
            props: layoutPropsList[i],
          });
        });
      }

      // 从已 import 的路由模块读取 metadata（支持常量对象或方法），解析后交给 render 生成 meta 标签（复用 loadContext）
      let contextData: SSROptions["contextData"];
      const metadataExport = (pageModule as Record<string, unknown>).metadata;
      if (metadataExport !== undefined && metadataExport !== null) {
        const resolved = await resolveMetadata(
          metadataExport as Parameters<typeof resolveMetadata>[0],
          loadContext,
        );
        if (resolved) {
          contextData = { metadata: resolved };
        }
      }

      // 调用 SSR 渲染（debug 支持 config.render.debug 或开发模式）
      const engine = renderConfig.engine || "preact";
      const isDev = getEnv("RUNTIME_ENV") === "dev";
      const debugRender = renderConfig.debug === true;
      /** 与 `config.router.debug` 一致：注入 `__DWEB_ROUTER_DEBUG__`，驱动客户端 `@dreamer/router/client` 的 debug */
      const routerDebug =
        (config.router as { debug?: boolean } | undefined)?.debug === true;

      const result = await withRequestCookies(
        loadContext.req,
        () =>
          renderService.renderSSR({
            engine,
            component: PageComponent,
            props: pageProps,
            layouts,
            loadContext,
            contextData,
            debug: debugRender,
          }),
      );

      // 获取渲染的 HTML 内容
      let html = result.html;

      // 生产模式下用 asset-manifest.json 替换 SSR HTML 中的资源路径
      // （服务端从源码加载路由，源码路径未经过构建替换，需运行时替换）
      if (!isDev) {
        html = await replaceAssetPathsInHtml(html, config);
      }

      // 强制要求 _app 必须渲染挂载容器，未找到则抛错（不自动注入）
      const containerId = hybridOptions.containerId ?? "app";
      if (!hasContainerElementInHtml(html, containerId)) {
        const logger = container.has("logger")
          ? getLogger(container)
          : undefined;
        const debugInfo = [
          `appPath=${appPath ?? "undefined"}`,
          `AppComponent=${AppComponent ? "loaded" : "null"}`,
          `layouts.length=${layouts.length}`,
          `html.length=${html?.length ?? 0}`,
          `html.prefix=${JSON.stringify(html?.substring(0, 500) ?? "")}`,
        ].join(", ");
        if (logger) {
          logger.error($tr("log.mountContainerCheckFailed"), debugInfo);
        } else {
          console.error($tr("log.mountContainerCheckFailed"), debugInfo);
        }
        throw new Error(
          $tr("errors.hybridMountContainerRequired", { containerId }),
        );
      }

      // 构建 hydration 数据（component 与 ROUTE_LOADERS key 统一格式，确保 CSR/Hybrid 在 Windows 下 loadPageModule 能正确匹配）
      const normalizedComponent = clientRouteComponentKey(
        match.route,
        routesDirPath,
      );
      // layoutData 供客户端 hydrate 时注入到各层 Layout 的 props，与服务端 SSR 一致
      /** 与浏览器 location.pathname 一致（去尾斜杠），用于 hybrid hydrate 门控；勿用 route.path（动态路由常为 `/user/:id` 与 `/user/1` 不等） */
      const hydrationPathname = (ctx.path || "/").replace(/\/$/, "") || "/";
      const hydrationData = {
        page: pageProps,
        route: match.route.path,
        pathname: hydrationPathname,
        params: pageProps.params as Record<string, string>,
        query: pageProps.query as Record<string, string>,
        component: normalizedComponent,
        layoutData: layoutPropsList,
      };

      // 构建客户端配置脚本（开发模式启用 HMR 调试：在控制台设置 globalThis.__DWEB_HMR_DEBUG__ = true 可查看详细日志）
      // 生产：去注释／紧凑；开发：保留「Hydration 数据」「客户端路由配置」注释与换行
      const bootstrapStatements: string[] = [];
      const bootstrapComments: Record<number, string> = {};
      if (debugRender) {
        bootstrapStatements.push(
          "globalThis.__DWEB_HMR_DEBUG__ = globalThis.__DWEB_HMR_DEBUG__ ?? true; globalThis.__DWEB_DEBUG__ = globalThis.__DWEB_DEBUG__ ?? true;",
        );
      }
      if (routerDebug) {
        bootstrapStatements.push(
          "globalThis.__DWEB_ROUTER_DEBUG__ = globalThis.__DWEB_ROUTER_DEBUG__ ?? true;",
        );
      }
      bootstrapComments[bootstrapStatements.length] = "Hydration 数据";
      bootstrapStatements.push(
        `globalThis.__DATA__ = ${serializeJsonForInlineScript(hydrationData)};`,
      );
      bootstrapComments[bootstrapStatements.length] = "客户端路由配置";
      bootstrapStatements.push(`globalThis.__DWEB_DEV__ = ${isDev};`);
      if (isDev && engine === "view") {
        bootstrapStatements.push("globalThis.VIEW_DEV = true;");
      }
      bootstrapStatements.push(
        `globalThis.__DWEB_ROUTES__ = ${
          serializeJsonForInlineScript(clientRoutes)
        };`,
      );
      bootstrapStatements.push(`globalThis.__DWEB_ENGINE__ = "${engine}";`);
      bootstrapStatements.push(
        `globalThis.__DWEB_CONTAINER_ID__ = "${hybridOptions.containerId}";`,
      );
      bootstrapStatements.push(`globalThis.__DWEB_MODE__ = "hybrid";`);
      bootstrapStatements.push(
        `globalThis.__DWEB_LOADING__ = ${isCsrLoadingEnabled(config)};`,
      );
      bootstrapStatements.push(
        `globalThis.__DWEB_PRELOAD__ = ${
          serializeJsonForInlineScript(serializeCsrPreloadConfig(config))
        };`,
      );
      bootstrapStatements.push(
        `globalThis.__DWEB_TRANSITION__ = ${
          serializeJsonForInlineScript(
            normalizePageTransition(
              (config.render as
                | { transition?: PageTransitionConfig }
                | undefined)
                ?.transition,
            ),
          )
        };`,
      );
      appendHydrationBootstrap(bootstrapStatements, renderConfig.hydration);
      appendUpgradePromptBootstrap(bootstrapStatements, config, isDev);
      const bootstrapScript = wrapInlineClientBootstrapScript(
        bootstrapStatements,
        { isDev, leadingComments: bootstrapComments },
      );
      const clientConfigScript = isDev
        ? `${bootstrapScript}
<script type="module" src="${hybridOptions.clientScript}"></script>
${hybridOptions.bodyTags || ""}`
        : `${bootstrapScript}<script type="module" src="${hybridOptions.clientScript}"></script>${
          hybridOptions.bodyTags || ""
        }`;

      // 在 </body> 前注入脚本
      if (html.includes("</body>")) {
        html = html.replace("</body>", `${clientConfigScript}</body>`);
      } else {
        // 如果没有 </body> 标签，追加到末尾
        html += clientConfigScript;
      }

      // 在 </head> 前注入路由 CSS（import "*.css" 提取的内容）及额外 head 标签
      const headInject: string[] = [];
      if (routeCss.length > 0) {
        headInject.push(
          ...routeCss.map((c) =>
            `<style data-dweb-route-css>${escapeHtmlInStyle(c)}</style>`
          ),
        );
      }
      if (hybridOptions.headTags) {
        headInject.push(hybridOptions.headTags);
      }
      if (headInject.length > 0 && html.includes("</head>")) {
        html = html.replace("</head>", `${headInject.join("")}</head>`);
      }

      // 返回 HTML 响应（开发模式禁用缓存，确保 HMR 刷新后拿到最新内容）
      html = ensureHtmlDoctype(html);
      return new Response(html, {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          ...htmlDocumentCacheControlHeaders(isDev, config),
        },
      });
    } catch (error) {
      console.error($tr("log.hybridError"), error);

      // Prefer project `_500`, fall back to legacy `_error`, else default HTML.
      const special = await tryRenderErrorSpecialPage({
        router,
        container,
        renderService,
        engine: renderConfig.engine || "preact",
        routesDirPath,
        error,
        debug: renderConfig.debug === true,
      });
      if (special) return special;

      return new Response(
        createDefaultErrorHtml(error),
        {
          status: 500,
          headers: {
            "Content-Type": "text/html; charset=utf-8",
          },
        },
      );
    }
  };
}
