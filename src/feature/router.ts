/**
 * @dreamer/router 集成
 *
 * 初始化文件路由系统，扫描路由、匹配分发、解析参数，触发 onRoute 并挂载插件提供的页面路由。
 * 导出 initializeRouter、getRouter。
 *
 * @module
 */

import {
  createRouter,
  type Route,
  type Router,
  type RouterOptions,
} from "@dreamer/router";
import type { ServiceContainer } from "@dreamer/service";
import { cwd } from "../core/runtime-adapter.ts";
import { pluginEvents, type RouteDefinition } from "../core/plugin-events.ts";
import { applyOnRoutePageDefinitions } from "./plugin-page-routes.ts";
import type { AppConfig } from "../types/app.ts";
import { resolveRouterRoutesDirPath } from "../utils/path.ts";
import { warmNestedSpecialCache } from "./nested-special.ts";

/**
 * 初始化路由系统
 *
 * 扫描 routesDir 下的路由文件，创建 Router 实例并注册到容器。
 *
 * @param container 服务容器
 * @param config 应用配置
 * @returns 路由实例
 *
 * @example
 * ```ts
 * const router = await initializeRouter(container, config);
 * const match = router.match("/users/1");
 * ```
 */
export async function initializeRouter(
  container: ServiceContainer,
  config: AppConfig,
): Promise<Router> {
  // 从配置中获取路由选项（engine、ssr 由 render 提供，服务端路由不接收）
  const routerConfig = (config.router || {}) as RouterOptions;
  const routesDirAbs = resolveRouterRoutesDirPath(
    cwd(),
    routerConfig.routesDir || "./src/routes",
  );
  /** 纯 API 应用：整棵 routes/ 为 handler（@dreamer/router ≥1.2.1 的 apiOnly） */
  const apiOnly = config.kind === "api" || routerConfig.apiOnly === true;
  const router = createRouter({
    routesDir: routesDirAbs,
    apiMode: routerConfig.apiMode || "restful",
    debug: routerConfig.debug === true,
    apiOnly,
    skipAppValidation: apiOnly || routerConfig.skipAppValidation === true,
  });

  // 扫描路由文件
  await router.scan();
  warmNestedSpecialCache(routesDirAbs);

  // 将扫描结果交给 onRoute。插件可追加带 meta.fullPath 的页面路由；
  // 这些页面由 applyOnRoutePageDefinitions 挂到 Router 上（匹配、getRoutes、CSR）。
  const routes = router.getRoutes();
  const routeDefinitions: RouteDefinition[] = (routes ?? []).map(
    (route: Route) => ({
      path: route.path,
      meta: {
        file: route.file,
        fullPath: route.fullPath,
        type: route.type,
        isApi: route.isApi,
        isSpecial: route.isSpecial,
        specialType: route.specialType,
      },
    }),
  );
  const modified = await pluginEvents.emitOnRoute(container, routeDefinitions);
  applyOnRoutePageDefinitions(
    container,
    router,
    modified,
    (routes ?? []).map((route: Route) => route.path),
  );

  // 将路由注册到服务容器
  container.registerSingleton("router", () => router);

  return router;
}

/**
 * 生产 `--build` 跳过 HTTP init，默认不会调用 {@link initializeRouter}。
 * 客户端 ROUTE_LOADERS 需要 onRoute 插件页（如 rbac/*、menus.pagePath）；
 * 打包前必须先跑一遍，否则生产包水合会报 component not found 并落到 404。
 *
 * 若容器里已有 router（例如 dev 启动或 SSG 已初始化），则不再扫描。
 */
export async function ensureRouterForClientBuild(
  container: ServiceContainer,
  config: AppConfig,
): Promise<void> {
  if (container.has("router")) return;
  await initializeRouter(container, config);
}

/**
 * 获取路由实例
 *
 * @param container 服务容器
 * @returns 路由实例
 *
 * @example
 * ```ts
 * const router = getRouter(container);
 * const match = router.match("/users/1");
 * ```
 */
export function getRouter(container: ServiceContainer): Router {
  return container.get<Router>("router");
}
