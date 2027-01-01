/**
 * 路由上下文类型定义
 *
 * 供 metadata、load、API 等路由方法使用，由框架在调用时注入。
 *
 * @module
 */

import type {
  ApiContext as ServerApiContext,
  ApiRouteContext as ServerApiRouteContext,
  HttpContext,
  MatchedRouteSnapshot,
} from "@dreamer/server";
import {
  pathnameFromHref,
  resolveClientIp,
  resolveRequestId,
  searchFromHref,
} from "@dreamer/server";
import type { SessionData } from "@dreamer/session";
import type { ServiceContainer } from "@dreamer/service";
import type { ContextConsole, IApp } from "./app.ts";

export type { MatchedRouteSnapshot };

/**
 * 与 `@dreamer/server` 的 {@link pathnameFromHref} 等价，保留旧名称供兼容。
 */
export { pathnameFromHref as pathnameFromLoadUrl } from "@dreamer/server";

/**
 * 服务端响应辅助对象
 * 由框架注入到 LoadContext.res / ApiContext.res，用于在 load() 中统一生成各类响应（含服务端跳转）。
 * 所有方法返回标准 Response，可直接 return 给框架使用。
 */
export interface ServerResponse {
  /**
   * 服务端跳转，返回 302/301/307 等重定向 Response
   * @param url 目标 URL（相对路径或绝对 URL）
   * @param status 状态码，默认 302；301 永久、307 临时保方法
   */
  redirect(url: string, status?: number): Response;
  /**
   * 返回 JSON 响应（Content-Type: application/json）。
   * 第一参原样序列化，不再包 `{ success, data }`。
   * 未传时 body 为 `null`。行为与 `@dreamer/server` 的 {@link createServerResponse} 中 `json` 一致。
   */
  json(data: unknown, init?: ResponseInit): Response;
  /**
   * 返回 HTML 响应（Content-Type: text/html; charset=utf-8）
   */
  html(body: string, init?: ResponseInit): Response;
  /**
   * 返回纯文本响应（Content-Type: text/plain; charset=utf-8）
   */
  text(body: string, init?: ResponseInit): Response;
  /**
   * 返回二进制数据响应（Content-Type 默认 application/octet-stream，可通过 init.headers 覆盖）
   */
  binary(data: Uint8Array | ArrayBuffer, init?: ResponseInit): Response;
  /**
   * 返回任意 body 与 init 的 Response（用于流、Blob、自定义 Content-Type 等）
   */
  body(
    body: string | ReadableStream<Uint8Array> | Blob | ArrayBuffer | null,
    init?: ResponseInit,
  ): Response;
  /**
   * 仅设置状态码（无 body），可选自定义 statusText
   */
  status(code: number, statusText?: string): Response;
}

/**
 * metadata 方法接收的上下文
 * 仅包含与生成 meta 相关的字段，用于服务端生成 title/description 等
 */
export interface MetaContext {
  /** 当前请求 URL（完整或 pathname+search） */
  url: string;
  /** 路由参数（如 [id] 解析后的键值） */
  params: Record<string, string>;
  /** 查询参数（从 URL search 解析的键值对） */
  query: Record<string, string>;
}

/**
 * dweb 路由上下文共享的框架对象。
 *
 * 说明：
 * - `app` 方便访问当前 App 实例。console 命令在 `app.console` 上。
 * - `container` 用于读取业务服务、配置、日志、数据库管理器等单例服务。
 */
export interface DwebContextServices {
  /** 当前 dweb App 实例。 */
  app: IApp;
  /** 当前 App 对应的服务容器。 */
  container: ServiceContainer;
}

/**
 * `load()` 收到的上下文。
 *
 * 在 {@link HttpContext} 上去掉中间件专用 **`response`**，并用字符串 **`url`**、
 * **`Record` 形式 cookies** 替代（与路由层快照一致）；其余 **`HttpContext` /
 * `MiddlewareContext`** 字段保留，可按需访问。
 *
 * **`req`** 与 **`request`** 指向同一 {@link Request}（`req` 与 API 上下文命名一致）。
 */
export type LoadContext = Omit<HttpContext, "cookies" | "url" | "response"> & {
  /** 当前 dweb App 实例。console 命令用 `ctx.app.console.run(...)`。 */
  app: IApp;
  /** 当前 App 对应的服务容器。 */
  container: ServiceContainer;
  /** 当前请求 URL 字符串（完整或 pathname+search），替代 `HttpContext.url`（`URL`） */
  url: string;
  /** 解析后的 Cookie 快照（替代 `HttpContext.cookies` 的方法对象） */
  cookies: Record<string, string>;
  /** 路由参数（框架保证注入对象） */
  params: Record<string, string>;
  /** 查询参数（框架保证注入对象） */
  query: Record<string, string>;
  /**
   * 规范化 pathname（去掉末尾 `/`，根为 `/`），便于导航与 `location.pathname` 对齐。
   */
  pathname: string;
  /** URL 的 `search` 段（含 `?`，无查询时为 `""`） */
  search: string;
  /** 链路 ID（`x-request-id` / `x-correlation-id` 或新生成 UUID） */
  requestId: string;
  /** 客户端地址：仅 `trustProxy` 时采信转发头，否则为真实远端地址（没有则为空） */
  clientIp?: string;
  /** 当前匹配路由快照（CSR 等场景可能缺省） */
  matchedRoute?: MatchedRouteSnapshot;
  /**
   * 与 {@link HttpContext.request} 相同引用；保留 `req` 以便与 {@link ApiContext} 一致。
   */
  req: Request;
  /**
   * 响应助手（部分 load-data 场景可能未注入）
   */
  res?: ServerResponse;
  /** 会话（未启用 session 中间件时为 `undefined`） */
  session?: SessionData;
};

/**
 * 文件路由 API 处理器参数类型：在 `@dreamer/server` 基础上下文上叠加 dweb 框架对象。
 *
 * - **页面 `load(ctx)`** 使用本文件的 {@link LoadContext}（`res` 在部分场景可选）。
 * - **文件路由 `export async function foo(ctx)`** 使用本别名，与 RouterAdapter 注入的上下文一致（`res` 必填）。
 * - 两者都带有 `app`。console 命令写 `ctx.app.console.run("hello/world")`。
 *
 * 字段命名统一为 `req` / `res`，避免与历史 `request` / `response` 混用。
 */
export type ApiRouteContext = ServerApiRouteContext & DwebContextServices;

/**
 * {@link ApiRouteContext} 别名。
 */
export type ApiContext = ServerApiContext & DwebContextServices;

/**
 * 判断是否为可用的 Web {@link Request}。
 * 在 Bun 等运行时中，跨 realm 的 `instanceof Request` 可能为 false，故用 duck typing。
 *
 * @param req - 待检测值
 */
function isUsableWebRequest(req: unknown): req is Request {
  if (req == null || typeof req !== "object") return false;
  const r = req as Partial<Request>;
  return typeof r.method === "string" && typeof r.headers?.get === "function";
}

/**
 * 当未传入有效 `req` 时，用 `url` 合成最小 `Request`（默认 GET），供 {@link createLoadContext} 使用。
 *
 * @param url - 完整 URL 或以 `/` 开头的路径
 */
function syntheticRequestForLoad(url: string): Request {
  const urlStr = (url ?? "").trim() || "/";
  const href = urlStr.startsWith("http://") || urlStr.startsWith("https://")
    ? urlStr
    : `http://127.0.0.1${urlStr.startsWith("/") ? urlStr : `/${urlStr}`}`;
  return new Request(href, { method: "GET", headers: new Headers() });
}

/**
 * 把 URL search 解析成字符串表。
 *
 * 接受 `?a=1&b=` 或 `a=1&b=`。空字符串保留。重复键保留最后一个值。
 */
export function queryRecordFromSearch(
  search: string | undefined | null,
): Record<string, string> {
  if (!search) return {};
  const raw = search.startsWith("?") ? search.slice(1) : search;
  if (!raw) return {};
  const out: Record<string, string> = {};
  for (const [key, value] of new URLSearchParams(raw)) {
    out[key] = value;
  }
  return out;
}

/**
 * 从 Request 的 Cookie 头解析出键值对
 * 用于在构建 LoadContext / ApiContext 时填充 cookies 字段
 *
 * @param request 请求对象
 * @returns Cookie 名到值的映射，重复键时保留最后一个值
 */
export function parseCookies(request: Request): Record<string, string> {
  const cookieHeader = request.headers.get("Cookie");
  if (!cookieHeader || !cookieHeader.trim()) {
    return {};
  }
  const out: Record<string, string> = {};
  const pairs = cookieHeader.split(";");
  for (const pair of pairs) {
    const idx = pair.indexOf("=");
    if (idx <= 0) continue;
    const name = pair.slice(0, idx).trim();
    const value = pair.slice(idx + 1).trim();
    if (name) out[name] = value;
  }
  return out;
}

/**
 * 从 {@link HttpContext} 得到供 `load()` 使用的标准 `Request`。
 *
 * 正常由 `@dreamer/server` 创建上下文时注入 `ctx.request`；在部分运行环境
 * （如部分 Bun 链路上）该字段可能未挂上，但同对象上通常已有 `url` / `path` / `method` /
 * `headers`，此时用其合成最小 `Request`，避免 `createLoadContext` 读 `req.method` 抛错。
 * 同时兼容历史别名字段 `req`（与部分 Node 风格中间件命名一致）。
 *
 * @param ctx HTTP 请求上下文
 * @returns Web 标准 Request
 */
export function requestFromHttpContext(ctx: HttpContext): Request {
  const legacy = ctx as unknown as { req?: Request };
  const direct = ctx.request ?? legacy.req;
  if (isUsableWebRequest(direct)) {
    return direct;
  }
  const pathname = ctx.path ?? "/";
  const safePath = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const href = ctx.url?.href ?? `http://127.0.0.1${safePath}`;
  const rawHdrs = ctx.headers;
  const hdrs = rawHdrs != null && typeof (rawHdrs as Headers).get === "function"
    ? (rawHdrs as Headers)
    : new Headers();
  return new Request(href, {
    method: (ctx.method ?? "GET").toUpperCase(),
    headers: hdrs,
  });
}

/**
 * 构建 {@link LoadContext}（供框架在调用 `load()` 时注入）
 *
 * 文件路由 API 的上下文由 `@dreamer/server` 的 `buildApiRouteContext` 构造，类型为 {@link ApiContext}。
 *
 * @param options url、params、query、req（可缺省，将按 url 合成）及可选 session、res、matchedRoute
 */

/** 与限流一致：仅当配置明确打开 trustProxy 时才采信转发头。 */
function trustProxyFromContainer(container: ServiceContainer): boolean {
  if (!container.has("config")) return false;
  const cfg = container.get("config") as {
    trustProxy?: boolean;
    rateLimit?: boolean | { trustProxy?: boolean };
  };
  return cfg?.trustProxy === true ||
    (typeof cfg?.rateLimit === "object" &&
      cfg.rateLimit?.trustProxy === true);
}

/**
 * 绑定到当前 App 的 console 入口。
 * 真正解析路由的模块在第一次 `run` 时再加载，避免页面上下文把 console 解析器拉进启动图。
 */
export function createContextConsole(app: IApp): ContextConsole {
  return {
    run(route, input) {
      return import("../feature/context-console.ts").then((mod) =>
        mod.runContextConsole(app, route, input)
      );
    },
  };
}

export function createLoadContext(options: {
  app: IApp;
  container: ServiceContainer;
  req?: Request;
  url: string;
  params: Record<string, string>;
  query: Record<string, string>;
  session?: SessionData;
  res?: ServerResponse;
  matchedRoute?: MatchedRouteSnapshot | null;
}): LoadContext {
  const req = isUsableWebRequest(options.req)
    ? options.req
    : syntheticRequestForLoad(options.url);
  const pathname = pathnameFromHref(options.url);
  const search = searchFromHref(options.url);
  const query = Object.keys(options.query).length > 0
    ? options.query
    : queryRecordFromSearch(search);
  const requestId = resolveRequestId(req.headers);
  const clientIp = resolveClientIp(req.headers, {
    trustProxy: trustProxyFromContainer(options.container),
  });
  const cookiesRecord = parseCookies(req);
  /** 与 `pathname` 一致，作为 {@link HttpContext.path} 注入 */
  const pathForCtx = pathname;
  return {
    app: options.app,
    container: options.container,
    request: req,
    req,
    path: pathForCtx,
    method: req.method,
    headers: req.headers,
    params: options.params,
    query,
    body: undefined,
    error: undefined,
    url: options.url,
    cookies: cookiesRecord,
    pathname,
    search,
    requestId,
    clientIp,
    matchedRoute: options.matchedRoute ?? undefined,
    res: options.res,
    session: options.session,
  };
}

/**
 * 构建 MetaContext
 * 供框架在解析 metadata 方法时使用
 *
 * @param options url、params、query
 * @returns MetaContext
 */
export function createMetaContext(options: {
  url: string;
  params: Record<string, string>;
  query: Record<string, string>;
}): MetaContext {
  return {
    url: options.url,
    params: options.params,
    query: options.query,
  };
}

/** 默认 JSON 响应头 */
const JSON_HEADERS = new Headers({
  "Content-Type": "application/json; charset=utf-8",
});
/** 默认 HTML 响应头 */
const HTML_HEADERS = new Headers({
  "Content-Type": "text/html; charset=utf-8",
});
/** 默认文本响应头 */
const TEXT_HEADERS = new Headers({
  "Content-Type": "text/plain; charset=utf-8",
});
/** 默认二进制响应头 */
const BINARY_HEADERS = new Headers({
  "Content-Type": "application/octet-stream",
});

/**
 * 创建服务端响应辅助对象
 * 供框架在构建 LoadContext 时注入，使 load() 可统一使用 redirect、json、html 等
 *
 * @returns ServerResponse 实例，所有方法返回标准 Web Response
 */
export function createServerResponse(): ServerResponse {
  return {
    redirect(url: string, status = 302): Response {
      if (/[\r\n]/.test(url)) {
        throw new TypeError("Location must not contain CR or LF");
      }
      return new Response(null, {
        status,
        headers: new Headers({ Location: url }),
      });
    },
    json(data: unknown, init?: ResponseInit): Response {
      const body = JSON.stringify(data === undefined ? null : data);
      const headers = new Headers(init?.headers ?? JSON_HEADERS);
      return new Response(body, { ...init, headers });
    },
    html(body: string, init?: ResponseInit): Response {
      const headers = new Headers(init?.headers ?? HTML_HEADERS);
      return new Response(body, { ...init, headers });
    },
    text(body: string, init?: ResponseInit): Response {
      const headers = new Headers(init?.headers ?? TEXT_HEADERS);
      return new Response(body, { ...init, headers });
    },
    binary(data: Uint8Array | ArrayBuffer, init?: ResponseInit): Response {
      const headers = new Headers(init?.headers ?? BINARY_HEADERS);
      return new Response(data as BodyInit, { ...init, headers });
    },
    body(
      body: string | ReadableStream<Uint8Array> | Blob | ArrayBuffer | null,
      init?: ResponseInit,
    ): Response {
      return new Response(body, init);
    },
    status(code: number, statusText?: string): Response {
      return new Response(null, { status: code, statusText });
    },
  };
}
