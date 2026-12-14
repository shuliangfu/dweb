/**
 * 嵌套路由中间件（routes/_middleware.ts 链式执行）
 *
 * 与嵌套 _layout 一致：按 pathname 从根到子目录依次加载并执行各层 _middleware.ts。
 * 例如访问 /hs-admin 时会依次执行 routes/_middleware.ts → routes/hs-admin/_middleware.ts。
 */

import type { Middleware } from "@dreamer/middleware";
import type { Router } from "@dreamer/router";
import type { HttpContext } from "@dreamer/server";
import type { ServiceContainer } from "@dreamer/service";
import type { App } from "../core/app.ts";
import { getRouter } from "./router.ts";

/**
 * 勿值导入 `getApp`：`app.ts` 已静态导入本模块，生产 bundle（含 i18n 顶层 await）
 * 会因此形成 App⇄routes-middleware TLA 死锁。运行时直接 `container.get("app")`。
 */
/** 路由中间件上下文：注入 container / app，供 routes/_middleware.ts 使用 */
type RouteMiddlewareContext = HttpContext & {
  container: ServiceContainer;
  app?: App;
};

/** 路由中间件函数：可返回 Response 以短路后续链 */
type RouteMiddlewareFn = (
  ctx: RouteMiddlewareContext,
  next: () => Promise<void>,
) => Promise<void | Response>;

/**
 * 为 routes/_middleware.ts 补齐 container / app（与 API extendApiContext 对齐）
 *
 * @param ctx HTTP 上下文
 * @param container 服务容器
 * @returns 扩展后的中间件上下文
 */
function ensureRouteMiddlewareContext(
  ctx: HttpContext,
  container: ServiceContainer,
): RouteMiddlewareContext {
  const routeCtx = ctx as RouteMiddlewareContext;
  if (!routeCtx.container) {
    routeCtx.container = container;
  }
  if (!routeCtx.app && container.has("app")) {
    try {
      routeCtx.app = container.get<App>("app");
    } catch {
      // app 尚未注册时忽略
    }
  }
  return routeCtx;
}

/**
 * 从 Router 扫描结果加载指定 pathname 对应的嵌套中间件函数列表（从外到内）
 *
 * @param router 已 scan 的路由实例
 * @param pathname 请求路径
 * @returns 中间件函数数组
 */
async function loadNestedRouteMiddlewares(
  router: Router,
  pathname: string,
): Promise<RouteMiddlewareFn[]> {
  // router@1.2.4+ caches middleware chains at scan; prefer API over disk walk
  const middlewarePaths = router.getMiddlewarePathsForPath(pathname);
  const middlewares: RouteMiddlewareFn[] = [];

  for (const filePath of middlewarePaths) {
    try {
      const module = await router.loadModule(filePath);
      if (module.default && typeof module.default === "function") {
        middlewares.push(module.default as RouteMiddlewareFn);
      }
      if (module.middleware && typeof module.middleware === "function") {
        middlewares.push(module.middleware as RouteMiddlewareFn);
      }
    } catch {
      // 单层加载失败时跳过，不影响其余层
    }
  }

  return middlewares;
}

/**
 * 创建嵌套路由中间件执行器
 *
 * 在 HTTP 中间件链中按 pathname 链式执行 routes 下各层 _middleware.ts；
 * 若某层返回 Response 实例则写入 ctx.response 并停止后续中间件。
 *
 * @param container 服务容器（运行时从中获取 Router）
 * @returns 注册到 HTTP 服务器的中间件函数
 */
export function createNestedRoutesMiddleware(
  container: ServiceContainer,
): Middleware<HttpContext> {
  return async (
    ctx: HttpContext,
    next: () => Promise<void>,
  ): Promise<void> => {
    let router: Router;
    try {
      router = getRouter(container);
    } catch {
      // Router 尚未初始化（如 build 阶段），直接放行
      await next();
      return;
    }

    const pathname = ctx.path ||
      new URL(ctx.request.url).pathname;
    const middlewares = await loadNestedRouteMiddlewares(router, pathname);
    const routeCtx = ensureRouteMiddlewareContext(ctx, container);

    if (middlewares.length === 0) {
      await next();
      return;
    }

    let index = 0;

    /**
     * 执行当前层及后续嵌套中间件；全部完成后调用 HTTP 链 next()
     */
    const runNestedChain = async (): Promise<void> => {
      if (ctx.response) {
        return;
      }

      if (index >= middlewares.length) {
        await next();
        return;
      }

      const middleware = middlewares[index++];
      const result = await middleware(routeCtx, runNestedChain);

      // 兼容 return Response.redirect(...) 等短路写法
      if (result instanceof Response) {
        ctx.response = result;
      }
    };

    await runNestedChain();
  };
}
