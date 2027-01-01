/**
 * @dreamer/middleware 集成
 *
 * 初始化中间件链、注册全局/路径中间件、提供 registerMiddleware 等 API。
 * 插件事件中间件由 plugin-events.ts 提供，此处重导出。
 * 健康检查中间件在此实现（调用 plugin-events 的 emitOnHealthCheck）。
 *
 * @module
 */

/** 服务容器中中间件链的注册键 */
export const SERVICE_KEY_MIDDLEWARE_CHAIN = "middlewareChain";

/** 服务容器中待同步到 HTTP 服务器的中间件列表的注册键 */
export const SERVICE_KEY_SERVER_MIDDLEWARES = "serverMiddlewares";

import {
  createMiddlewareChain,
  type Middleware,
  type MiddlewareChain,
  type MiddlewareContext,
} from "@dreamer/middleware";
import type { HttpContext } from "@dreamer/server";
import type { ServiceContainer } from "@dreamer/service";
import type { AppConfig, SecurityHeadersConfig } from "../types/app.ts";
import { DEV_NO_CACHE_CONTROL } from "../utils/constants.ts";
import { createDwebError, DwebErrorCode } from "../utils/errors.ts";
import {
  emitOnError,
  emitOnHealthCheck,
  emitOnRequest,
  emitOnRequestEnd,
  emitOnResponse,
} from "./plugin-events.ts";

/**
 * 待注册到 HTTP 服务器的中间件项
 *
 * 用于在 init 时同步到 server，包含中间件函数、匹配条件与名称。
 *
 * @example
 * ```ts
 * const reg: ServerMiddlewareRegistration = {
 *   middleware: (ctx, next) => next(),
 *   name: "my-middleware",
 * };
 * ```
 */
export interface ServerMiddlewareRegistration {
  middleware: Middleware<MiddlewareContext>;
  condition?: unknown;
  name?: string;
}

/**
 * 初始化中间件系统
 *
 * @param container 服务容器
 * @param config 应用配置
 * @returns 中间件链实例
 *
 * @example
 * ```ts
 * const chain = initializeMiddleware(container, config);
 * chain.use(requestLogger);
 * ```
 */
export function initializeMiddleware(
  container: ServiceContainer,
  _config: AppConfig,
): MiddlewareChain<MiddlewareContext> {
  // 创建中间件链实例
  const middlewareChain = createMiddlewareChain<MiddlewareContext>();

  // 将中间件链注册到服务容器
  container.registerSingleton(
    SERVICE_KEY_MIDDLEWARE_CHAIN,
    () => middlewareChain,
  );

  // 待同步到 HTTP 服务器的中间件列表（registerMiddleware 时追加，init 时应用到 server）
  container.registerSingleton(
    SERVICE_KEY_SERVER_MIDDLEWARES,
    (): ServerMiddlewareRegistration[] => [],
  );

  return middlewareChain;
}

/**
 * 获取中间件链实例
 *
 * @param container 服务容器
 * @returns 中间件链实例
 *
 * @example
 * ```ts
 * const chain = getMiddlewareChain(container);
 * chain.use(myMiddleware);
 * ```
 */
export function getMiddlewareChain(
  container: ServiceContainer,
): MiddlewareChain<MiddlewareContext> {
  return container.get<MiddlewareChain<MiddlewareContext>>(
    SERVICE_KEY_MIDDLEWARE_CHAIN,
  );
}

/**
 * 获取待同步到 HTTP 服务器的中间件列表
 *
 * @param container 服务容器
 * @returns 中间件注册项数组
 *
 * @example
 * ```ts
 * const list = getServerMiddlewares(container);
 * for (const { middleware } of list) { ... }
 * ```
 */
export function getServerMiddlewares(
  container: ServiceContainer,
): ServerMiddlewareRegistration[] {
  return container.get<ServerMiddlewareRegistration[]>(
    SERVICE_KEY_SERVER_MIDDLEWARES,
  );
}

/**
 * 注册中间件
 *
 * @param container 服务容器
 * @param middleware 中间件函数
 * @param condition 匹配条件（可选）
 * @param name 中间件名称（可选）
 * @returns void
 *
 * @example
 * ```ts
 * registerMiddleware(container, (ctx, next) => next(), undefined, "logger");
 * ```
 */
export function registerMiddleware(
  container: ServiceContainer,
  middleware: Middleware<MiddlewareContext>,
  condition?: unknown,
  name?: string,
): void {
  const chain = getMiddlewareChain(container);
  chain.use(middleware, condition as never, name);
  // 同步到待注册列表，init 时会应用到 HTTP server
  getServerMiddlewares(container).push({ middleware, condition, name });
}

// ============================================================================
// 内置中间件
// ============================================================================

/**
 * 插件事件中间件
 *
 * 在 HTTP 请求处理过程中触发插件的 onRequest、onResponse、onError 事件。
 * 框架应通过此中间件让插件感知每个 HTTP 请求的生命周期。
 *
 * @param container 服务容器
 * @returns 中间件函数
 */
export function pluginEventsMiddleware(
  container: ServiceContainer,
): Middleware<HttpContext> {
  return async (ctx: HttpContext, next: () => Promise<void>): Promise<void> => {
    const started = performance.now();
    // 触发 onRequest 事件（请求处理前）；若插件返回 Response 则短路后续中间件
    const response = await emitOnRequest(container, ctx);
    if (response) {
      ctx.response = response;
      await emitOnResponse(container, ctx);
      await emitOnRequestEnd(container, {
        path: ctx.path,
        method: ctx.method,
        status: ctx.response?.status ?? 0,
        durationMs: Math.round(performance.now() - started),
      });
      return;
    }

    try {
      // 执行后续中间件
      await next();
    } catch (error) {
      // 触发 onError 事件（请求处理出错时）
      const errorResponse = await emitOnError(
        container,
        error instanceof Error
          ? error
          : createDwebError(DwebErrorCode.UNKNOWN_ERROR, {
            message: String(error),
          }),
        ctx,
      );

      // 如果插件返回了错误响应，设置到上下文
      if (errorResponse) {
        ctx.response = errorResponse;
      } else {
        // 没有插件处理错误，继续抛出
        throw error;
      }
    }

    // 触发 onResponse 事件（请求处理完成后）
    await emitOnResponse(container, ctx);
    await emitOnRequestEnd(container, {
      path: ctx.path,
      method: ctx.method,
      status: ctx.response?.status ?? 0,
      durationMs: Math.round(performance.now() - started),
    });
  };
}
/**
 * 创建健康检查中间件
 *
 * 处理 GET /health 请求，调用 emitOnHealthCheck 聚合插件健康状态并返回 JSON。
 *
 * @param container 服务容器
 * @returns 中间件函数
 */
export function createHealthCheckMiddleware(
  container: ServiceContainer,
): Middleware<HttpContext> {
  return async (ctx: HttpContext, next: () => Promise<void>): Promise<void> => {
    if (ctx.path === "/health" && ctx.request.method === "GET") {
      const status = await emitOnHealthCheck(container);
      const httpStatus = status.status === "healthy" ? 200 : 503;
      ctx.response = new Response(JSON.stringify(status), {
        status: httpStatus,
        headers: {
          "Content-Type": "application/json",
        },
      });
      return;
    }
    await next();
  };
}

/**
 * 开发模式禁用 HTTP 缓存中间件
 *
 * 仅在 isDev 为 true 时生效：在整条中间件链执行完毕后，为当前响应统一加上
 * Cache-Control: no-cache, no-store, must-revalidate 与 Pragma: no-cache，
 * 避免开发时浏览器或代理缓存 HTML、/__data、/_client.js、静态资源等导致改代码不生效。
 * 生产环境不注册此中间件。
 *
 * @param isDev 是否为开发模式（非 prod 即视为 dev）
 * @returns 中间件函数（dev 时在 next() 后为 ctx.response 追加禁用缓存头；prod 时仅 next()）
 */
export function createDevNoCacheMiddleware(
  isDev: boolean,
): (ctx: HttpContext, next: () => Promise<void>) => Promise<void> {
  if (!isDev) {
    return async (_ctx: HttpContext, next: () => Promise<void>) => {
      await next();
    };
  }
  return async (ctx: HttpContext, next: () => Promise<void>): Promise<void> => {
    await next();
    if (ctx.response) {
      const h = new Headers(ctx.response.headers);
      h.set("Cache-Control", DEV_NO_CACHE_CONTROL);
      h.set("Pragma", "no-cache");
      ctx.response = new Response(ctx.response.body, {
        status: ctx.response.status,
        statusText: ctx.response.statusText,
        headers: h,
      });
    }
  };
}

/**
 * 解析安全响应头配置。
 *
 * - `true` / 对象：启用（对象可关 `enabled: false`）
 * - `false`：显式关闭（逃生）
 * - `undefined`：非 dev（start/build）默认启用；dev 默认关闭
 *
 * 意图：生产默认更安全；dev 少干扰 HMR／内联。不变量：显式 false 永远关。
 * 为何不默认开 CSP：内联脚本／HMR 易碎，CSP 仍 opt-in。
 *
 * @param input 用户配置
 * @param isRuntimeDev RUNTIME_ENV===dev
 */
function resolveSecurityHeadersConfig(
  input: AppConfig["securityHeaders"],
  isRuntimeDev: boolean,
): SecurityHeadersConfig | null {
  if (input === false) return null;
  if (input === true) return { enabled: true };
  if (input != null) return input.enabled === false ? null : input;
  // undefined：生产默认开；dev 关
  return isRuntimeDev ? null : { enabled: true };
}

/**
 * 创建可选安全响应头中间件。
 *
 * 默认头避免 MIME sniffing、减少 referrer 泄露、禁用高风险浏览器特性；
 * CSP 默认不设置，避免破坏现有内联脚本、HMR 与用户自定义资源策略。
 *
 * @param config 应用配置
 * @param isRuntimeDev RUNTIME_ENV===dev（影响「未配置」时的默认）
 */
export function createSecurityHeadersMiddleware(
  config: AppConfig,
  isRuntimeDev: boolean = false,
): (ctx: HttpContext, next: () => Promise<void>) => Promise<void> {
  const security = resolveSecurityHeadersConfig(
    config.securityHeaders,
    isRuntimeDev,
  );
  if (!security) {
    return async (_ctx: HttpContext, next: () => Promise<void>) => {
      await next();
    };
  }

  const defaults: Record<string, string> = {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": security.referrerPolicy === false
      ? ""
      : security.referrerPolicy ?? "strict-origin-when-cross-origin",
    "Permissions-Policy": security.permissionsPolicy === false
      ? ""
      : security.permissionsPolicy ??
        "camera=(), microphone=(), geolocation=(), payment=()",
  };
  if (security.frameOptions !== false) {
    defaults["X-Frame-Options"] = security.frameOptions ?? "SAMEORIGIN";
  }
  if (typeof security.contentSecurityPolicy === "string") {
    defaults["Content-Security-Policy"] = security.contentSecurityPolicy;
  }
  for (const [key, value] of Object.entries(security.headers ?? {})) {
    if (value === false || value == null) {
      delete defaults[key];
    } else {
      defaults[key] = value;
    }
  }

  const defaultHeaderList: Array<[string, string]> = Object.entries(defaults)
    .filter(([, value]) => value.length > 0);
  const hstsDisabled =
    security.headers?.["Strict-Transport-Security"] === false;
  const hstsValue = "max-age=15552000; includeSubDomains";
  return async (ctx: HttpContext, next: () => Promise<void>): Promise<void> => {
    await next();
    if (!ctx.response) return;
    const current = ctx.response.headers;
    let missing = false;
    for (const [key] of defaultHeaderList) {
      if (!current.has(key)) {
        missing = true;
        break;
      }
    }
    // 生产 HTTPS 默认 HSTS（纯 HTTP 本地开发不会写入，避免破坏）。
    let needHsts = false;
    if (
      !isRuntimeDev &&
      !hstsDisabled &&
      !current.has("Strict-Transport-Security")
    ) {
      const forwardedProto = ctx.headers?.get("x-forwarded-proto")
        ?.split(",")[0]?.trim().toLowerCase();
      const https = ctx.url?.protocol === "https:" ||
        (config.trustProxy === true && forwardedProto === "https");
      needHsts = https;
    }
    // 头已经齐时不要再拷贝 Response。Fetch 的 headers 不可变，缺头时仍须克隆。
    if (!missing && !needHsts) return;
    const headers = new Headers(current);
    if (missing) {
      for (const [key, value] of defaultHeaderList) {
        if (!headers.has(key)) headers.set(key, value);
      }
    }
    if (needHsts) headers.set("Strict-Transport-Security", hstsValue);
    ctx.response = new Response(ctx.response.body, {
      status: ctx.response.status,
      statusText: ctx.response.statusText,
      headers,
    });
  };
}
