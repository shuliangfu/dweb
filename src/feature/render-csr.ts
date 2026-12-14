/**
 * CSR 渲染器
 *
 * 职责：
 * - 与 Hybrid 相同流程：加载 _app、_layout，调用 renderSSR
 * - 区别：不渲染页面内容，仅渲染 loading 占位符（无服务端渲染）
 * - Tailwind 插件 onResponse 可正确注入 CSS
 *
 * CSR 工作流程：
 * 1. 服务端用 _app.tsx 渲染 HTML 外壳（含 loading 占位）
 * 2. 若存在 routes/_loading 或目录级 routes/<dir>/_loading，就近覆盖内置 loading
 *    （全屏 overlay + 壳内占位；客户端切页同样使用）
 * 3. 客户端加载 _client.js
 * 4. 客户端脚本根据路由渲染页面；就绪后 __DWEB_ON_READY__ 淡出 overlay
 */

import { resolveMetadata } from "@dreamer/render";
import { type HttpContext, snapshotMatchedRoute } from "@dreamer/server";
import type { RouteMatch, Router } from "@dreamer/router";
import type { ServiceContainer } from "@dreamer/service";
import type { SessionData } from "@dreamer/session";
import { jsx as viewJsx } from "@dreamer/view/jsx-runtime";
import { createElement as createElementPreact } from "preact";
import { createElement as createElementReact } from "react";
import { cwd, getEnv } from "../core/runtime-adapter.ts";
import type { AppConfig, IApp } from "../types/app.ts";
import {
  createLoadContext,
  createServerResponse,
  requestFromHttpContext,
} from "../types/context.ts";
import { $tr } from "../utils/i18n.ts";
import { getLogger } from "../utils/logger.ts";
import {
  extractComponentPathFromRouteFile,
  resolveRouterRoutesDirPath,
} from "../utils/path.ts";
import {
  createDefaultErrorHtml,
  serializeJsonForInlineScript,
} from "../utils/security.ts";
import { loadRouteModule } from "./load-route-module.ts";
import { collectLayoutPathsForRoute } from "./nested-special.ts";
import {
  buildCsrLoadingOverlayHtml,
  CSR_LOADING_STYLES,
  isCsrLoadingEnabled,
  loadingHtmlToOverlayInner,
  loadLoadingSpecialComponent,
  routeRelativeHintFromMatch,
} from "./loading-special.ts";
import { serializeCsrPreloadConfig } from "./csr-route-preload.ts";
import {
  normalizePageTransition,
  type PageTransitionConfig,
} from "./page-transition.ts";
import { tryRenderErrorSpecialPage } from "./error-special.ts";
import {
  collectClientRoutes,
  ensureHtmlDoctype,
  hasContainerElementInHtml,
  wrapInlineClientBootstrapScript,
} from "./render-utils.ts";
import {
  appendUpgradePromptBootstrap,
  htmlDocumentCacheControlHeaders,
} from "./upgrade-prompt.ts";
import { getRender } from "./render.ts";

/** 转义 meta 内容中的 HTML 与引号，避免注入与断签 */
function escapeHtmlForMeta(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * CSR 渲染选项
 *
 * 配置客户端脚本路径、容器 ID、标题及额外 head/body 标签。
 *
 * @example
 * ```ts
 * render: {
 *   mode: "csr",
 *   csr: {
 *     clientScript: "/_client.js",
 *     containerId: "app",
 *     title: "My App",
 *   },
 * }
 * ```
 */
export interface RenderCSROptions {
  /** 客户端脚本路径（默认："/_client.js"） */
  clientScript?: string;
  /** 挂载容器元素 ID（默认："app"） */
  containerId?: string;
  /** 页面标题 */
  title?: string;
  /** 额外 head 标签 */
  headTags?: string;
  /** 额外 body 标签 */
  bodyTags?: string;
}

/**
 * 创建 CSR 渲染器
 *
 * 与 Hybrid 结构一致，仅将 PageComponent 替换为 loading 占位符，不进行页面内容的服务端渲染。
 *
 * @param container 服务容器
 * @param router 路由实例
 * @param config 应用配置
 * @returns CSR 渲染回调函数（接收 ctx、match，返回 Response 或 null）
 *
 * @example
 * ```ts
 * const renderer = createRendererCSR(container, router, config);
 * const response = await renderer(ctx, match);
 * ```
 */
export function createRendererCSR(
  container: ServiceContainer,
  router: Router,
  config: AppConfig,
): (ctx: unknown, match: RouteMatch) => Promise<Response | null> {
  const app = container.get<IApp>("app");
  const renderService = getRender(container);
  const renderConfig = (config.render || {}) as {
    debug?: boolean;
    engine?: "react" | "preact" | "view";
    mode?: "ssr" | "csr" | "ssg";
    csr?: RenderCSROptions;
  };
  const csrOptions: RenderCSROptions = {
    clientScript: "/_client.js",
    containerId: "app",
    title: config.name || "App",
    ...renderConfig.csr,
  };
  const engine = renderConfig.engine || "preact";
  const routerConfig = (config.router || {}) as { routesDir?: string };
  /** 注入 `__DWEB_ROUTER_DEBUG__`，与 Hybrid 行为一致 */
  const routerDebug =
    (config.router as { debug?: boolean } | undefined)?.debug === true;
  const routesDirPath = resolveRouterRoutesDirPath(
    cwd(),
    routerConfig.routesDir ?? "./src/routes",
  );
  const clientRoutes = collectClientRoutes(router, routesDirPath);
  /** render.loading (default false): #dweb-loading-overlay and _loading files. */
  const loadingEnabled = isCsrLoadingEnabled(config);
  const preloadConfig = serializeCsrPreloadConfig(config);

  /** 根据 engine 选择 createElement（仅 React/Preact 使用） */
  const createElement = engine === "react"
    ? createElementReact
    : createElementPreact;
  /** className (React) vs class (Preact/View) */

  /** CSR shell page slot stays empty. The visible loading is #dweb-loading-overlay. */
  function EmptyPageSlotReactPreact() {
    return createElement("div", null);
  }

  /** View engine empty page slot for the CSR shell. */
  function EmptyPageSlotView() {
    return viewJsx("div", {});
  }

  return async (_ctx: unknown, match: RouteMatch): Promise<Response | null> => {
    try {
      if (match.isApi) return null;

      const ctx = _ctx as {
        url?: { href?: string };
        request?: Request;
        path?: string;
      };
      const appPath = router.getSpecialFile("_app");
      const layoutPaths = (
        typeof router.getLayoutPathsForPath === "function"
          ? router.getLayoutPathsForPath(match.route.path)
          : collectLayoutPathsForRoute(routesDirPath, match.route)
      ) ?? [];
      const loadOpts = {
        logger: container.has("logger") ? getLogger(container) : undefined,
        engine: renderConfig.engine,
        routesDirPath,
      };

      let AppComponent: unknown = null;
      if (appPath) {
        const appModule = await loadRouteModule(appPath, loadOpts);
        AppComponent = appModule?.default ?? appModule?.App;
      }

      if (!AppComponent) {
        const routeHintFb = routeRelativeHintFromMatch(
          match as { route?: { file?: string; fullPath?: string } },
          routesDirPath,
        );
        let fallbackOverlayInner: string | undefined;
        const fallbackLoading = loadingEnabled
          ? await loadLoadingSpecialComponent({
            routesDirPath,
            routeRelativeFile: routeHintFb,
            engine: engine as "react" | "preact" | "view",
            logger: loadOpts.logger,
          })
          : undefined;
        if (fallbackLoading) {
          try {
            const overlayResult = await renderService.renderSSR({
              engine,
              component: fallbackLoading,
              props: {},
            });
            fallbackOverlayInner = loadingHtmlToOverlayInner(
              overlayResult.html,
            );
          } catch {
            fallbackOverlayInner = undefined;
          }
        }
        return new Response(
          ensureHtmlDoctype(generateFallbackCSRHtml(
            csrOptions,
            clientRoutes,
            engine,
            routerDebug,
            config,
            fallbackOverlayInner,
          )),
          {
            status: 200,
            headers: {
              "Content-Type": "text/html; charset=utf-8",
              "Cache-Control": "no-cache, no-store, must-revalidate",
            },
          },
        );
      }

      // Probe page inheritLayout before layout loads (fullpage `_404`/`_500` must not run layout guards).
      const fullPathEarly = (match.route as { fullPath?: string }).fullPath;
      let pageSkipLayouts = false;
      let pageModuleEarly: Record<string, unknown> | null = null;
      if (fullPathEarly) {
        pageModuleEarly = await loadRouteModule(fullPathEarly, loadOpts);
        if (pageModuleEarly) {
          pageSkipLayouts = pageModuleEarly.inheritLayout === false;
        }
      }

      const layoutModulesRaw = pageSkipLayouts ? [] : await Promise.all(
        layoutPaths.map((p) => loadRouteModule(p, loadOpts)),
      );
      // 若某层 _layout 导出 inheritLayout = false，则不继承其之上的父级 layout，仅保留从该层起的链
      const inheritBreakIndex = layoutModulesRaw.findIndex(
        (m) => m && (m as Record<string, unknown>).inheritLayout === false,
      );
      const layoutModules = inheritBreakIndex >= 0
        ? layoutModulesRaw.slice(inheritBreakIndex)
        : layoutModulesRaw;
      const layoutComponents = layoutModules
        .map((m) => m?.default ?? m?.Layout)
        .filter((c): c is NonNullable<typeof c> => c != null);

      // 为每个 _layout 模块调用 load（若存在），并将返回值作为该层 layout 的 props.data（CSR 首屏 shell 使用）
      /** Bun 等环境下 `ctx.request` 可能未挂接，与 hybrid 一致用 {@link requestFromHttpContext} 兜底 */
      const csrLoadContext = createLoadContext({
        app,
        container,
        req: requestFromHttpContext(ctx as HttpContext),
        url: ctx?.url?.href ?? ctx?.path ?? "/",
        params: match.params ?? {},
        query: match.query ?? {},
        session: (ctx as { session?: SessionData }).session,
        res: createServerResponse(),
        matchedRoute: snapshotMatchedRoute(match.route),
      });
      const layoutPropsList: Array<Record<string, unknown>> = [];
      for (const mod of layoutModules as Array<Record<string, unknown>>) {
        if (!mod || typeof mod.load !== "function") {
          layoutPropsList.push({});
          continue;
        }
        const raw = await mod.load(csrLoadContext);
        if (raw instanceof Response) {
          return raw;
        }
        const data = (raw as Record<string, unknown> | null) ?? {};
        layoutPropsList.push({ data });
      }

      // CSR 首屏：执行当前路由的 load()，将结果注入 __DATA__；并解析 metadata 注入 head（title/description）
      let hydrationData: {
        page: Record<string, unknown>;
        route: string;
        /** 与 location.pathname 一致，供客户端首屏与 hydrate 门控 */
        pathname?: string;
        params: Record<string, string>;
        query: Record<string, string>;
        component: string;
        layoutData?: Array<Record<string, unknown>>;
      } | null = null;
      let csrMetaTags = "";
      const fullPath = fullPathEarly;
      if (fullPath) {
        const pageModule = pageModuleEarly;
        if (pageModule) {
          const loadContext = createLoadContext({
            app,
            container,
            req: requestFromHttpContext(ctx as HttpContext),
            url: ctx?.url?.href ?? ctx?.path ?? "/",
            params: match.params ?? {},
            query: match.query ?? {},
            session: (ctx as { session?: SessionData }).session,
            res: createServerResponse(),
            matchedRoute: snapshotMatchedRoute(match.route),
          });
          if (typeof pageModule.load === "function") {
            const pageProps: Record<string, unknown> = {
              params: match.params,
              query: match.query,
            };
            const raw = await pageModule.load(loadContext);
            if (raw instanceof Response) {
              return raw;
            }
            const serverData = raw as Record<string, unknown> | null;
            if (serverData) pageProps.data = serverData;
            const rawComponent =
              (match.route as { file?: string; path?: string }).file ||
              (match.route as { path?: string }).path || "";
            const normalizedComponent = typeof rawComponent === "string"
              ? extractComponentPathFromRouteFile(
                routesDirPath,
                rawComponent,
              ) ||
                rawComponent.replace(/\\/g, "/").replace(/\.(tsx?|jsx?)$/, "")
                  .trim()
              : rawComponent;
            hydrationData = {
              page: pageProps,
              route: (match.route as { path?: string }).path ?? "",
              pathname: (ctx.path || "/").replace(/\/$/, "") || "/",
              params: match.params,
              query: match.query,
              component: normalizedComponent,
              layoutData: pageSkipLayouts ? [] : layoutPropsList,
            };
          } else if (layoutPropsList.length > 0) {
            // 页面无 load 时仍注入 layoutData，供客户端首屏合并到 Layout props
            const rawComponent =
              (match.route as { file?: string; path?: string }).file ||
              (match.route as { path?: string }).path || "";
            const normalizedComponent = typeof rawComponent === "string"
              ? extractComponentPathFromRouteFile(
                routesDirPath,
                rawComponent,
              ) ||
                rawComponent.replace(/\\/g, "/").replace(/\.(tsx?|jsx?)$/, "")
                  .trim()
              : rawComponent;
            hydrationData = {
              page: { params: match.params, query: match.query },
              route: (match.route as { path?: string }).path ?? "",
              pathname: (ctx.path || "/").replace(/\/$/, "") || "/",
              params: match.params,
              query: match.query,
              component: normalizedComponent,
              layoutData: pageSkipLayouts ? [] : layoutPropsList,
            };
          }
          // 从已 import 的路由模块读取 metadata（常量或方法），注入首屏 head
          const metadataExport =
            (pageModule as Record<string, unknown>).metadata;
          if (
            metadataExport !== undefined && metadataExport !== null &&
            loadContext
          ) {
            const resolved = await resolveMetadata(
              metadataExport as Parameters<typeof resolveMetadata>[0],
              loadContext,
            );
            if (resolved?.title) {
              csrMetaTags += `<title>${
                escapeHtmlForMeta(resolved.title)
              }</title>`;
            }
            if (resolved?.description) {
              csrMetaTags += `<meta name="description" content="${
                escapeHtmlForMeta(resolved.description)
              }" />`;
            }
          }
        }
      }

      const routeHint = routeRelativeHintFromMatch(
        match as {
          route?: { file?: string; fullPath?: string; component?: string };
        },
        routesDirPath,
      );
      const customLoadingComponent = loadingEnabled
        ? await loadLoadingSpecialComponent({
          routesDirPath,
          routeRelativeFile: routeHint,
          engine: engine as "react" | "preact" | "view",
          logger: loadOpts.logger,
        })
        : undefined;

      const PageSlot = engine === "view"
        ? EmptyPageSlotView
        : EmptyPageSlotReactPreact;

      const layouts: Array<
        { component: unknown; props?: Record<string, unknown> }
      > = [
        { component: AppComponent },
      ];
      if (!pageSkipLayouts) {
        layoutComponents.forEach((LayoutComponent, i) => {
          layouts.push({
            component: LayoutComponent,
            props: layoutPropsList[i],
          });
        });
      }

      const result = await renderService.renderSSR({
        engine,
        component: PageSlot,
        props: {},
        layouts,
      });

      let html = result.html;

      // Fullscreen overlay: nearest _loading SSR fragment, else built-in spinner
      let overlayInnerHtml: string | undefined;
      if (customLoadingComponent) {
        try {
          const overlayResult = await renderService.renderSSR({
            engine,
            component: customLoadingComponent,
            props: {},
          });
          overlayInnerHtml = loadingHtmlToOverlayInner(overlayResult.html);
        } catch {
          overlayInnerHtml = undefined;
        }
      }

      // 强制要求 _app 必须渲染挂载容器，未找到则抛错（不自动注入）
      const containerId = csrOptions.containerId ?? "app";
      if (!hasContainerElementInHtml(html, containerId)) {
        throw new Error(
          $tr("errors.hybridMountContainerRequired", { containerId }),
        );
      }

      // 关键 CSS 放 head 最前；_loading 可替换 overlay 内容
      const loadingStyles = loadingEnabled ? CSR_LOADING_STYLES : "";
      const overlayHtml = loadingEnabled
        ? buildCsrLoadingOverlayHtml(overlayInnerHtml)
        : "";

      const isDevCsr = getEnv("RUNTIME_ENV") === "dev";
      const debugRender = renderConfig.debug === true;
      const bootstrapStatements: string[] = [];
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
      if (hydrationData) {
        bootstrapStatements.push(
          `globalThis.__DATA__ = ${
            serializeJsonForInlineScript(hydrationData)
          };`,
        );
      }
      bootstrapStatements.push(`globalThis.__DWEB_DEV__ = ${isDevCsr};`);
      if (isDevCsr && engine === "view") {
        bootstrapStatements.push("globalThis.VIEW_DEV = true;");
      }
      bootstrapStatements.push(`globalThis.__DWEB_MODE__ = "csr";`);
      bootstrapStatements.push(
        `globalThis.__DWEB_LOADING__ = ${loadingEnabled};`,
        `globalThis.__DWEB_PRELOAD__ = ${
          serializeJsonForInlineScript(preloadConfig)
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
      bootstrapStatements.push(
        `globalThis.__DWEB_ROUTES__ = ${
          serializeJsonForInlineScript(clientRoutes)
        };`,
      );
      bootstrapStatements.push(`globalThis.__DWEB_ENGINE__ = "${engine}";`);
      bootstrapStatements.push(
        `globalThis.__DWEB_CONTAINER_ID__ = "${csrOptions.containerId}";`,
      );
      bootstrapStatements.push(
        'globalThis.__DWEB_ON_READY__ = function(){var el=document.getElementById("dweb-loading-overlay");if(el){el.classList.add("dweb-loading-done");el.addEventListener("transitionend",function(){el.remove();var s=document.getElementById("dweb-loading-styles");if(s)s.remove()},{once:true})}};',
      );
      appendUpgradePromptBootstrap(bootstrapStatements, config, isDevCsr);
      const bootstrapScript = wrapInlineClientBootstrapScript(
        bootstrapStatements,
        { isDev: isDevCsr },
      );
      const clientConfigScript = isDevCsr
        ? `${overlayHtml}
${bootstrapScript}
<script type="module" src="${csrOptions.clientScript}"></script>
${csrOptions.bodyTags || ""}`
        : `${overlayHtml}${bootstrapScript}<script type="module" src="${csrOptions.clientScript}"></script>${
          csrOptions.bodyTags || ""
        }`;

      if (html.includes("<head>")) {
        html = html.replace("<head>", `<head>${loadingStyles}${csrMetaTags}`);
      } else if (html.includes("</head>")) {
        html = html.replace("</head>", `${loadingStyles}${csrMetaTags}</head>`);
      }
      if (html.includes("</body>")) {
        html = html.replace("</body>", `${clientConfigScript}</body>`);
      } else {
        html += clientConfigScript;
      }

      return new Response(ensureHtmlDoctype(html), {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          ...htmlDocumentCacheControlHeaders(isDevCsr, config),
        },
      });
    } catch (error) {
      console.error($tr("log.csrError"), error);
      const isDevCsr = getEnv("RUNTIME_ENV") === "dev";
      const special = await tryRenderErrorSpecialPage({
        router,
        container,
        renderService,
        engine: engine as "react" | "preact" | "view",
        routesDirPath,
        error,
        debug: renderConfig.debug === true,
        headers: (() => {
          const h = htmlDocumentCacheControlHeaders(isDevCsr, config);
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
            ...htmlDocumentCacheControlHeaders(isDevCsr, config),
          },
        },
      );
    }
  };
}

/** 无 _app.tsx 时的降级 HTML 外壳（静态模板），与主路径一致：全屏遮罩 + __DWEB_ON_READY__ */
/**
 * 无 _app 时的 CSR 外壳 HTML
 * @param routerDebug 为 true 时注入 `__DWEB_ROUTER_DEBUG__`，便于调试客户端路由
 */
function generateFallbackCSRHtml(
  options: RenderCSROptions,
  routes: Array<{ path: string; component: string; type: string }>,
  engine: "react" | "preact" | "view",
  routerDebug: boolean,
  config: AppConfig,
  overlayInnerHtml?: string,
): string {
  const { clientScript, containerId, title, headTags, bodyTags } = options;
  const loadingEnabled = isCsrLoadingEnabled(config);
  const preloadConfig = serializeCsrPreloadConfig(config);
  const loadingStyles = loadingEnabled ? CSR_LOADING_STYLES : "";
  const overlayHtml = loadingEnabled
    ? buildCsrLoadingOverlayHtml(overlayInnerHtml)
    : "";

  const isDev = getEnv("RUNTIME_ENV") === "dev";
  const bootstrapStatements: string[] = [];
  if (routerDebug) {
    bootstrapStatements.push(
      "globalThis.__DWEB_ROUTER_DEBUG__ = globalThis.__DWEB_ROUTER_DEBUG__ ?? true;",
    );
  }
  bootstrapStatements.push(`globalThis.__DWEB_MODE__ = "csr";`);
  bootstrapStatements.push(`globalThis.__DWEB_LOADING__ = ${loadingEnabled};`);
  bootstrapStatements.push(
    `globalThis.__DWEB_PRELOAD__ = ${
      serializeJsonForInlineScript(preloadConfig)
    };`,
  );
  bootstrapStatements.push(
    `globalThis.__DWEB_TRANSITION__ = ${
      serializeJsonForInlineScript(
        normalizePageTransition(
          (config.render as { transition?: PageTransitionConfig } | undefined)
            ?.transition,
        ),
      )
    };`,
  );
  bootstrapStatements.push(
    `globalThis.__DWEB_ROUTES__ = ${serializeJsonForInlineScript(routes)};`,
  );
  bootstrapStatements.push(`globalThis.__DWEB_ENGINE__ = "${engine}";`);
  bootstrapStatements.push(
    `globalThis.__DWEB_CONTAINER_ID__ = "${containerId}";`,
  );
  bootstrapStatements.push(
    `globalThis.__DWEB_ON_READY__=function(){var el=document.getElementById("dweb-loading-overlay");if(el){el.classList.add("dweb-loading-done");el.addEventListener("transitionend",function(){el.remove();var s=document.getElementById("dweb-loading-styles");if(s)s.remove()},{once:true})}};`,
  );
  appendUpgradePromptBootstrap(bootstrapStatements, config, isDev);
  const bootstrapScript = wrapInlineClientBootstrapScript(bootstrapStatements, {
    isDev,
  });
  const bodyTail = isDev
    ? `${overlayHtml}
  ${bootstrapScript}
  <script type="module" src="${clientScript}"></script>
  ${bodyTags || ""}`
    : `${overlayHtml}${bootstrapScript}<script type="module" src="${clientScript}"></script>${
      bodyTags || ""
    }`;
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  ${headTags || ""}
  ${loadingStyles}
</head>
<body>
  <div id="${containerId}"></div>
  ${bodyTail}
</body>
</html>`;
}
