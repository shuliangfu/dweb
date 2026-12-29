/**
 * 页面、布局、`_app` 共用的组件 props。
 *
 * 能放进 HTML 和 `/__data` 的请求字段会写上：`params`、`query`、`cookies`、
 * `path`、`pathname`、`search`、`url`、`method`、`requestId`，以及 `load()` 的 `data`。
 * 布局和 `_app` 另外由渲染器包入 `children`。
 *
 * 不写入 props：`headers`、`req` / `request`、`res`、`session`、`body`、`app`、
 * `container`、`clientIp`、`matchedRoute`。这些要么带 Authorization，要么是服务端对象，
 * 要么会把访问者地址或磁盘路径带进文档。
 *
 * @module
 */

import { searchFromHref } from "@dreamer/server";
import type { LoadContext } from "../types/context.ts";
import { queryRecordFromSearch } from "../types/context.ts";
import { sanitizeRequestParams } from "../utils/sanitize.ts";

/**
 * 页面 GET 参数。
 *
 * 路由匹配经常只拿到 pathname，这时 `match.query` 是空对象。
 * 非空的匹配结果优先；否则用 HTTP 上下文里已经解析好的 query；再否则从请求 URL 的 search 解析。
 * 空字符串保留（`?a=` 的值是 `""`）。
 */
export function resolvePageQuery(input: {
  matchQuery?: Record<string, string> | null;
  ctxQuery?: Record<string, string> | null;
  href?: string | null;
}): Record<string, string> {
  const matchQuery = input.matchQuery ?? {};
  if (Object.keys(matchQuery).length > 0) return matchQuery;
  const ctxQuery = input.ctxQuery ?? {};
  if (Object.keys(ctxQuery).length > 0) return ctxQuery;
  return queryRecordFromSearch(searchFromHref(input.href ?? ""));
}

/**
 * 组件 props 用到的、可以序列化的请求字段。
 * 与 {@link LoadContext} 同名，渲染器直接把 load 上下文传进来。
 */
export type RoutePropsInput = {
  params?: Record<string, string> | null;
  query?: Record<string, string> | null;
  cookies?: Record<string, string> | null;
  /** 规范化 pathname，与 `pathname` 相同。 */
  path?: string | null;
  pathname?: string | null;
  /** 含 `?`，没有查询时为 `""`。 */
  search?: string | null;
  /** 请求 URL 字符串。 */
  url?: string | null;
  method?: string | null;
  requestId?: string | null;
};

/**
 * 传给页面、布局或 `_app` 的路由视图 props。
 *
 * 名字是路由视图，不表示只给 View 引擎。View、Preact、React 用同一份。
 * 始终写入可序列化的请求字段。第二参省略时不写 `data`。
 * 传入 `data`（包括 `{}`）时写上。
 */
export function routeViewProps(
  source: RoutePropsInput,
  data?: unknown,
): Record<string, unknown> {
  const pathname = source.pathname || source.path || "/";
  const props: Record<string, unknown> = {
    params: sanitizeRequestParams(source.params ?? {}),
    query: sanitizeRequestParams(source.query ?? {}),
    cookies: sanitizeRequestParams(source.cookies ?? {}),
    path: source.path || pathname,
    pathname,
    search: source.search ?? "",
    url: source.url ?? "",
    method: (source.method || "GET").toUpperCase(),
    requestId: source.requestId ?? "",
  };
  if (data !== undefined) {
    props.data = data;
  }
  return props;
}

/**
 * 调用模块的 `load(ctx)`。
 *
 * 没有 `load` 时返回 `undefined`。返回 `Response` 时原样交给调用方（跳转等）。
 * 其它返回值放进 `{ data }`；`null` / `undefined` 记成 `{}`，和布局现有行为一致。
 */
export async function callModuleLoad(
  mod: Record<string, unknown> | null | undefined,
  ctx: LoadContext,
): Promise<Response | { data: unknown } | undefined> {
  const load = mod?.load;
  if (typeof load !== "function") return undefined;
  const raw = await (load as (ctx: LoadContext) => unknown)(ctx);
  if (raw instanceof Response) return raw;
  return { data: (raw as Record<string, unknown> | null) ?? {} };
}
