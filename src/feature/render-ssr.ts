/**
 * SSR 渲染处理
 *
 * 职责：
 * - 动态加载页面组件
 * - 加载布局组件
 * - 调用 @dreamer/render 进行 SSR 渲染
 * - 注入 hydration 数据与客户端脚本，支持客户端激活（事件响应）
 * - 插件事件由 pluginEventsMiddleware 自动触发
 * - 返回 HTML 响应
 */

import {
  createHtmlInjectTransform,
  resolveMetadata,
  type SSROptions,
} from "@dreamer/render";
import type { RouteMatch, Router } from "@dreamer/router";
import type { ServiceContainer } from "@dreamer/service";
import { type HttpContext, snapshotMatchedRoute } from "@dreamer/server";
import type { SessionData } from "@dreamer/session";
import { getConfig } from "../core/config.ts";
import { getLogger } from "../utils/logger.ts";
import { cwd, getEnv } from "../core/runtime-adapter.ts";
import {
  createLoadContext,
  createServerResponse,
  requestFromHttpContext,
} from "../types/context.ts";
import {
  createAssetPathReplaceTransform,
  readAssetManifest,
  replaceAssetPathsInHtml,
} from "../utils/asset-manifest.ts";
import {
  callModuleLoad,
  resolvePageQuery,
  routeViewProps,
} from "./route-props.ts";
import {
  createDefaultErrorHtml,
  serializeJsonForInlineScript,
} from "../utils/security.ts";
import { $tr } from "../utils/i18n.ts";
import { appendHydrationBootstrap } from "../utils/mismatch-mode.ts";
import {
  clientRouteComponentKey,
  resolveRouterRoutesDirPath,
} from "../utils/path.ts";
import {
  collectClientRoutes,
  createEnsureHtmlDoctypeTransform,
  ensureHtmlDoctype,
  escapeHtmlInStyle,
  hasContainerElementInHtml,
  MountContainerMissingError,
  streamAfterMountContainer,
  wrapInlineClientBootstrapScript,
} from "./render-utils.ts";
import {
  normalizePageTransition,
  type PageTransitionConfig,
} from "./page-transition.ts";
import { isCsrLoadingEnabled } from "./loading-special.ts";
import { serializeCsrPreloadConfig } from "./csr-route-preload.ts";
import { collectLayoutPathsForRoute } from "./nested-special.ts";
import {
  appendUpgradePromptBootstrap,
  htmlDocumentCacheControlHeaders,
} from "./upgrade-prompt.ts";
import { loadRouteModule } from "./load-route-module.ts";
import { tryRenderErrorSpecialPage } from "./error-special.ts";
import { getRender } from "./render.ts";
import { withRequestCookies } from "./ssr-request-cookie.ts";
import type { AppConfig, IApp } from "../types/app.ts";

/** loadCache: true 时的默认 TTL（毫秒） */
const DEFAULT_LOAD_CACHE_TTL_MS = 1000;

/** load 缓存值：仅缓存纯数据对象，不缓存 Response */
interface LoadCacheEntry {
  value: Record<string, unknown>;
  expiresAt: number;
}

/** 生成 load 缓存 key（URL + params 序列化）——不含 session，故默认关闭 */
function getLoadCacheKey(
  url: string,
  params: Record<string, string> | undefined,
): string {
  try {
    return `${url}|${JSON.stringify(params ?? {})}`;
  } catch {
    return "";
  }
}

/** 解析 render.loadCache：默认关闭；true → 1s；或 { ttlMs } */
function resolveLoadCacheTtl(
  renderCfg: { loadCache?: boolean | { ttlMs?: number } },
): number | null {
  const lc = renderCfg.loadCache;
  if (lc === true) return DEFAULT_LOAD_CACHE_TTL_MS;
  if (
    lc && typeof lc === "object" && typeof lc.ttlMs === "number" &&
    lc.ttlMs > 0
  ) {
    return lc.ttlMs;
  }
  return null;
}

/** 客户端脚本路径（与 CSR/Hybrid 一致，由中间件提供） */
const SSR_CLIENT_SCRIPT = "/_client.js";
/** 挂载容器 ID（与 _app 内一致） */
const SSR_CONTAINER_ID = "app";

/**
 * 创建 SSR 渲染处理器
 *
 * 动态加载页面与布局组件，调用 @dreamer/render 进行服务端渲染；
 * 注入 __DATA__ 与客户端脚本，支持客户端激活（纯事件响应，不走路由）。
 *
 * @param container 服务容器
 * @param router 路由实例
 * @param config 应用配置（用于注入客户端路由、engine、containerId）
 * @returns SSR 渲染回调函数（接收 ctx、match，返回 Response 或 null）
 */
export function createRendererSSR(
  container: ServiceContainer,
  router: Router,
  config: AppConfig,
): (ctx: HttpContext, match: RouteMatch) => Promise<Response | null> {
  const app = container.get<IApp>("app");
  // 获取渲染服务与配置
  const renderService = getRender(container);
  const resolvedConfig = getConfig(container);
  /** load 结果短期缓存（URL + params → 1 秒内复用，减轻重 I/O） */
  const loadCache = new Map<string, LoadCacheEntry>();
  const renderConfig = (resolvedConfig.render || {}) as {
    debug?: boolean;
    engine?: "react" | "preact" | "view";
    ssr?: { hydrate?: boolean; stream?: boolean };
    loadCache?: boolean | { ttlMs?: number };
    hydration?: {
      mismatchMode?: "continue" | "assert" | "remount";
      when?: "load" | "idle" | "visible" | "interaction";
    };
  };
  const loadCacheTtlMs = resolveLoadCacheTtl(renderConfig);
  const engine = renderConfig.engine ?? "preact";
  const routerConfig = (config.router || {}) as { routesDir?: string };
  const routesDirPath = resolveRouterRoutesDirPath(
    cwd(),
    routerConfig.routesDir ?? "./src/routes",
  );
  const clientRoutes = collectClientRoutes(router, routesDirPath);
  const containerId = SSR_CONTAINER_ID;
  const clientScript = SSR_CLIENT_SCRIPT;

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

      // 并行加载页面、App 与布局链（支持嵌套布局：从根到当前路径的 _layout）
      const appPath = router.getSpecialFile("_app");
      const layoutPaths = (
        typeof router.getLayoutPathsForPath === "function"
          ? router.getLayoutPathsForPath(match.route.path)
          : collectLayoutPathsForRoute(routesDirPath, match.route)
      ) ?? [];
      const loadOpts = {
        cssCollector,
        logger: container.has("logger") ? getLogger(container) : undefined,
        engine: renderConfig.engine ?? undefined,
        routesDirPath,
      };
      const [pageModule, appModule, ...layoutModulesRaw] = await Promise.all([
        loadRouteModule(match.route.fullPath, loadOpts),
        appPath ? loadRouteModule(appPath, loadOpts) : Promise.resolve(null),
        ...layoutPaths.map((p) => loadRouteModule(p, loadOpts)),
      ]);
      // 若某层 _layout 导出 inheritLayout = false，则不继承其之上的父级 layout，仅保留从该层起的链
      const inheritBreakIndex = layoutModulesRaw.findIndex(
        (m) => m && (m as Record<string, unknown>).inheritLayout === false,
      );
      const layoutModules = inheritBreakIndex >= 0
        ? layoutModulesRaw.slice(inheritBreakIndex)
        : layoutModulesRaw;
      const layoutComponents =
        (layoutModules as Array<Record<string, unknown> | null>)
          .map((m) => m?.default ?? m?.Layout)
          .filter((c): c is NonNullable<typeof c> => c != null);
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

      // 路由匹配只用 pathname 时 match.query 是空对象。GET 参数从 ctx.query 或请求 URL 取。
      const requestParams = match.params ?? {};
      const requestQuery = resolvePageQuery({
        matchQuery: match.query,
        ctxQuery: ctx.query,
        href: ctx.url?.href || ctx.path,
      });

      const url = ctx.url?.href || ctx.path;
      const loadContext = createLoadContext({
        app,
        container,
        req: requestFromHttpContext(ctx),
        url,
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
        for (
          const mod of layoutModules as Array<Record<string, unknown> | null>
        ) {
          const loaded = await callModuleLoad(mod, loadContext);
          if (loaded instanceof Response) return loaded;
          layoutPropsList.push(routeViewProps(loadContext, loaded?.data));
        }
      }

      // 调用 load 函数获取服务端数据（若存在）；缓存默认关闭（见 render.loadCache）
      // 若返回 Response 则直接作为响应（服务端跳转等）
      if (typeof pageModule.load === "function") {
        const cacheKey = loadCacheTtlMs != null
          ? getLoadCacheKey(url, match.params)
          : "";
        const now = Date.now();
        let serverData: Record<string, unknown> | Response | null = null;

        if (cacheKey && loadCacheTtlMs != null) {
          const entry = loadCache.get(cacheKey);
          if (entry && entry.expiresAt > now) {
            serverData = entry.value;
          } else if (entry) {
            loadCache.delete(cacheKey);
          }
        }

        if (serverData === null) {
          const raw = await pageModule.load(loadContext);
          if (raw instanceof Response) {
            return raw;
          }
          serverData = raw as Record<string, unknown> | null;
          if (
            serverData && cacheKey && loadCacheTtlMs != null &&
            !(serverData instanceof Response)
          ) {
            loadCache.set(cacheKey, {
              value: serverData,
              expiresAt: now + loadCacheTtlMs,
            });
            // 懒清理：超过 200 条时移除过期项，避免内存无限增长
            if (loadCache.size > 200) {
              for (const [k, v] of loadCache) {
                if (v.expiresAt <= now) loadCache.delete(k);
              }
            }
          }
        }

        if (serverData && !(serverData instanceof Response)) {
          pageProps.data = serverData;
        }
      }

      // 构建布局数组（从外到内：App -> Layout -> Page）
      const layouts: Array<
        { component: unknown; props?: Record<string, unknown> }
      > = [];

      // App 组件作为最外层布局
      if (AppComponent) {
        layouts.push({ component: AppComponent, props: appProps });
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

      // 调用 SSR 渲染（engine 从 config 读取，debug 支持 config.render.debug 或开发模式）
      const isDev = getEnv("RUNTIME_ENV") === "dev";
      const ssrOptions: SSROptions = {
        engine,
        component: PageComponent,
        props: pageProps,
        layouts,
        loadContext,
        contextData,
        debug: renderConfig.debug === true,
      };

      const ssrHydrate = renderConfig.ssr?.hydrate !== false;
      // 生产同样流式：资源路径用 manifest 变换在流上替换，不再整页缓冲。
      const wantStream = renderConfig.ssr?.stream === true &&
        engine === "view";

      const buildHydrationScript = (): string | null => {
        if (!ssrHydrate) return null;
        const normalizedComponent = clientRouteComponentKey(
          match.route,
          routesDirPath,
        );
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
        const debugRender = renderConfig.debug === true;
        const routerDebug =
          (resolvedConfig.router as { debug?: boolean } | undefined)
            ?.debug === true;

        const bootstrapStatements: string[] = [];
        if (debugRender) {
          bootstrapStatements.push("globalThis.__DWEB_DEBUG__ = true;");
        }
        if (routerDebug) {
          bootstrapStatements.push(
            "globalThis.__DWEB_ROUTER_DEBUG__ = globalThis.__DWEB_ROUTER_DEBUG__ ?? true;",
          );
        }
        bootstrapStatements.push(
          `globalThis.__DATA__ = ${
            serializeJsonForInlineScript(hydrationData)
          };`,
        );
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
          `globalThis.__DWEB_CONTAINER_ID__ = "${containerId}";`,
        );
        bootstrapStatements.push(`globalThis.__DWEB_MODE__ = "ssr";`);
        bootstrapStatements.push(
          `globalThis.__DWEB_LOADING__ = ${
            isCsrLoadingEnabled(resolvedConfig)
          };`,
        );
        bootstrapStatements.push(
          `globalThis.__DWEB_PRELOAD__ = ${
            serializeJsonForInlineScript(
              serializeCsrPreloadConfig(resolvedConfig),
            )
          };`,
        );
        bootstrapStatements.push(
          `globalThis.__DWEB_TRANSITION__ = ${
            serializeJsonForInlineScript(
              normalizePageTransition(
                (resolvedConfig.render as
                  | { transition?: PageTransitionConfig }
                  | undefined)
                  ?.transition,
              ),
            )
          };`,
        );
        appendHydrationBootstrap(
          bootstrapStatements,
          renderConfig.hydration,
        );
        appendUpgradePromptBootstrap(
          bootstrapStatements,
          resolvedConfig,
          isDev,
        );
        const bootstrapScript = wrapInlineClientBootstrapScript(
          bootstrapStatements,
          { isDev },
        );
        return isDev
          ? `${bootstrapScript}
<script type="module" src="${clientScript}"></script>`
          : `${bootstrapScript}<script type="module" src="${clientScript}"></script>`;
      };

      const responseHeaders: HeadersInit = {
        "Content-Type": "text/html; charset=utf-8",
        ...htmlDocumentCacheControlHeaders(isDev, resolvedConfig),
      };

      const failMissingMountContainer = (htmlLength: number): never => {
        const logger = container.has("logger")
          ? getLogger(container)
          : undefined;
        if (logger) {
          logger.error(
            $tr("log.ssrMountContainerCheckFailed"),
            `containerId=${containerId}, html.length=${htmlLength}`,
          );
        }
        throw new Error(
          $tr("errors.hybridMountContainerRequired", { containerId }),
        );
      };

      if (wantStream) {
        const streamResult = await withRequestCookies(
          loadContext.req,
          () => renderService.renderSSRStream(ssrOptions),
        );
        const styleTags = routeCss.length > 0
          ? routeCss
            .map((c) =>
              `<style data-dweb-route-css>${escapeHtmlInStyle(c)}</style>`
            )
            .join("")
          : "";
        const clientConfigScript = buildHydrationScript();
        // 与整页路径同序：先注入 head CSS，再替换 manifest，最后注入 hydration。
        let body: ReadableStream<Uint8Array> = streamResult.body.pipeThrough(
          createEnsureHtmlDoctypeTransform(),
        );
        if (styleTags) {
          body = body.pipeThrough(
            createHtmlInjectTransform([{
              content: styleTags,
              options: { type: "meta", inHead: true },
            }]),
          );
        }
        if (!isDev) {
          const manifest = await readAssetManifest(resolvedConfig);
          if (manifest) {
            body = body.pipeThrough(createAssetPathReplaceTransform(manifest));
          }
        }
        // 与整页路径一样：hydration 开启时必须先看到挂载容器，否则不返回 200。
        if (ssrHydrate) {
          try {
            body = await streamAfterMountContainer(body, containerId);
          } catch (err) {
            if (err instanceof MountContainerMissingError) {
              failMissingMountContainer(err.htmlLength);
            }
            throw err;
          }
        }
        if (clientConfigScript) {
          body = body.pipeThrough(
            createHtmlInjectTransform([{
              content: clientConfigScript,
              options: { type: "script" },
            }]),
          );
        }
        return new Response(body, { status: 200, headers: responseHeaders });
      }

      const result = await withRequestCookies(
        loadContext.req,
        () => renderService.renderSSR(ssrOptions),
      );

      // 注入路由 CSS 到 </head> 前
      let html = result.html;
      if (routeCss.length > 0 && html.includes("</head>")) {
        const styleTags = routeCss
          .map((c) =>
            `<style data-dweb-route-css>${escapeHtmlInStyle(c)}</style>`
          )
          .join("");
        html = html.replace("</head>", `${styleTags}</head>`);
      }

      // 生产模式下用 asset-manifest.json 替换 SSR HTML 中的资源路径
      if (!isDev) {
        html = await replaceAssetPathsInHtml(html, resolvedConfig);
      }

      // 客户端激活（仅当 render.ssr.hydrate 不为 false 时注入 __DATA__ 与 _client.js）
      if (ssrHydrate) {
        if (!hasContainerElementInHtml(html, containerId)) {
          failMissingMountContainer(html?.length ?? 0);
        }
        const clientConfigScript = buildHydrationScript();
        if (clientConfigScript) {
          if (html.includes("</body>")) {
            html = html.replace("</body>", `${clientConfigScript}</body>`);
          } else {
            html += clientConfigScript;
          }
        }
      }

      return new Response(ensureHtmlDoctype(html), {
        status: 200,
        headers: responseHeaders,
      });
    } catch (error) {
      console.error($tr("log.ssrError"), error);

      // Prefer project `_500`, fall back to legacy `_error`, else default HTML.
      const isDev = getEnv("RUNTIME_ENV") === "dev";
      const special = await tryRenderErrorSpecialPage({
        router,
        container,
        renderService,
        engine,
        routesDirPath,
        error,
        debug: renderConfig.debug === true,
        headers: (() => {
          const h = htmlDocumentCacheControlHeaders(isDev, resolvedConfig);
          return Object.keys(h).length ? h : undefined;
        })(),
      });
      if (special) return special;

      return new Response(
        createDefaultErrorHtml(error),
        {
          status: 500,
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            ...htmlDocumentCacheControlHeaders(isDev, resolvedConfig),
          },
        },
      );
    }
  };
}
