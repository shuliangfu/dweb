/**
 * 带内容哈希的 JS/CSS 压缩结果缓存。
 *
 * 压缩中间件在每次请求上重新 gzip。哈希文件名的字节不会变，第一次压缩后按
 * 路径和编码复用。未命中仍走原来的压缩中间件。HTML、`/__data` 和不带哈希的
 * `/_client.js` 不进这个缓存。
 *
 * @module
 */

import type { Middleware } from "@dreamer/middleware";
import { compression, type CompressionOptions } from "@dreamer/middlewares";
import type { HttpContext } from "@dreamer/server";
import { isHashedAssetFilename } from "../utils/constants.ts";

/** 与生产客户端文件缓存同一量级，避免压缩副本把进程撑大。 */
const IMMUTABLE_COMPRESSION_CACHE_MAX = 64;

interface CachedCompressed {
  status: number;
  statusText: string;
  headers: Array<[string, string]>;
  body: Uint8Array;
}

function selectedEncoding(
  accept: string,
  enableBrotli: boolean,
): "br" | "gzip" | null {
  if (enableBrotli && accept.includes("br")) return "br";
  if (accept.includes("gzip")) return "gzip";
  return null;
}

function remember(
  cache: Map<string, CachedCompressed>,
  key: string,
  value: CachedCompressed,
): void {
  if (cache.has(key)) cache.delete(key);
  cache.set(key, value);
  while (cache.size > IMMUTABLE_COMPRESSION_CACHE_MAX) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
}

function cacheableContentType(contentType: string): boolean {
  return contentType.includes("javascript") ||
    contentType.includes("text/css") ||
    contentType.includes("application/json");
}

/**
 * 包装 `@dreamer/middlewares` 的 compression。
 * 哈希且已压缩的 JS/CSS（含 source map）命中后不再调用后续中间件，也不再压缩。
 *
 * @param options 传给 compression 的配置（含 dweb 的 filter）
 */
export function createImmutableAssetCompression(
  options: CompressionOptions = {},
): Middleware<HttpContext> {
  const compress = compression(options);
  const enableBrotli = options.enableBrotli === true;
  const cache = new Map<string, CachedCompressed>();

  return async (ctx, next) => {
    const method = ctx.method || ctx.request?.method || "GET";
    const pathname = ctx.url?.pathname || ctx.path || "";
    const accept = ctx.headers?.get("accept-encoding") ?? "";
    const encoding = method === "GET"
      ? selectedEncoding(accept, enableBrotli)
      : null;
    const key = encoding && isHashedAssetFilename(pathname)
      ? `${encoding} ${pathname}`
      : "";

    if (key) {
      const hit = cache.get(key);
      if (hit) {
        cache.delete(key);
        cache.set(key, hit);
        ctx.response = new Response(hit.body as BodyInit, {
          status: hit.status,
          statusText: hit.statusText,
          headers: hit.headers,
        });
        return;
      }
    }

    await compress(ctx, next);

    if (!key || !ctx.response || ctx.response.status !== 200) return;
    const encoded = ctx.response.headers.get("Content-Encoding");
    if (encoded !== encoding) return;
    const contentType = ctx.response.headers.get("Content-Type") ?? "";
    if (!cacheableContentType(contentType)) return;
    const body = new Uint8Array(await ctx.response.clone().arrayBuffer());
    remember(cache, key, {
      status: ctx.response.status,
      statusText: ctx.response.statusText,
      headers: [...ctx.response.headers.entries()],
      body,
    });
  };
}
