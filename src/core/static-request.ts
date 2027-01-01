/**
 * 限流是否应跳过该路径。
 *
 * 静态资源不占 60s/100 的额度：一页里的脚本、样式、图片、字体不能把 HTML、
 * `/__data` 和 API 打成 429。`/health` 是探针，同样不计数。
 *
 * 前缀 `/` 与 `/*` 是整站回退，不能把页面和 API 一并跳过；那种挂载只按文件扩展名判断。
 *
 * @module
 */

import { isClientChunkFile } from "../feature/csr-client-chunk.ts";
import { isHashedAssetFilename } from "../utils/constants.ts";

/**
 * 常见静态资源扩展名。不含 html/htm：文档页仍要限流。
 * json/xml/txt 算静态文件；`/api` 与 `/__data` 在前面已经排除。
 */
const STATIC_FILE_EXT =
  /\.(?:avif|bmp|css|eot|gif|ico|jpeg|jpg|js|json|map|mjs|mp3|mp4|ogg|otf|png|svg|ttf|txt|wasm|wav|webm|webmanifest|webp|woff2?|xml)$/i;

/** 去掉 query/hash，保证前导 `/`，去掉多余的结尾 `/`。 */
export function normalizeRequestPath(pathname: string): string {
  let path = pathname || "/";
  const hash = path.indexOf("#");
  if (hash >= 0) path = path.slice(0, hash);
  const query = path.indexOf("?");
  if (query >= 0) path = path.slice(0, query);
  if (!path.startsWith("/")) path = `/${path}`;
  if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  return path;
}

/** `/` 与 `/*` 会吞掉页面和 API，不能整段当作静态目录。 */
export function isCatchAllStaticPrefix(prefix: string): boolean {
  const value = prefix.trim();
  return value === "" || value === "/" || value === "/*";
}

/**
 * 规范化静态 URL 前缀。整站前缀返回 null。
 *
 * @param prefix 插件里的 `prefix`，例如 `/assets`
 */
export function normalizeStaticPrefix(prefix: string): string | null {
  let value = prefix.trim();
  if (isCatchAllStaticPrefix(value)) return null;
  if (!value.startsWith("/")) value = `/${value}`;
  if (value.length > 1 && value.endsWith("/")) value = value.slice(0, -1);
  if (value === "/") return null;
  return value;
}

/** 框架健康检查。只匹配 `/health`，不匹配 `/healthcheck`。 */
export function isHealthCheckPath(pathname: string): boolean {
  return normalizeRequestPath(pathname) === "/health";
}

function isCountedApiOrData(path: string): boolean {
  return path === "/api" || path.startsWith("/api/") ||
    path === "/__data" || path.startsWith("/__data/") ||
    path === "/__version" || path.startsWith("/__version/");
}

/**
 * 该路径是静态资源，限流不计数。
 *
 * HTML 文档、`/__data`、`/__version` 和 `/api` 返回 false。
 *
 * @param pathname 请求路径
 * @param prefixes 静态目录 URL 前缀（含默认 `/assets` 与插件配置）
 */
export function isRateLimitStaticPath(
  pathname: string,
  prefixes: readonly string[],
): boolean {
  const path = normalizeRequestPath(pathname);
  if (isCountedApiOrData(path)) return false;
  if (
    path === "/_client.js" || path === "/_client.js.map" ||
    path.startsWith("/_client/")
  ) {
    return true;
  }
  if (isHashedAssetFilename(path) || isClientChunkFile(path)) return true;
  for (const prefix of prefixes) {
    const normalized = normalizeStaticPrefix(prefix);
    if (!normalized) continue;
    if (path === normalized || path.startsWith(`${normalized}/`)) return true;
  }
  return STATIC_FILE_EXT.test(path);
}
