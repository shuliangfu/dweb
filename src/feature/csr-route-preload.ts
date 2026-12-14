/**
 * CSR route-module preload (`render.preload`).
 *
 * Default off. Supports `boolean | CsrPreloadOptions`:
 * - `true`: after first screen, preload other page modules
 * - object: `routes` is required; omitted `depth` / `exclude` / `concurrency` do not limit
 * - `concurrency`: when set, limit parallel module loads; unset means no limit
 *
 * Matching uses route-table paths (e.g. `/about`, `/user/[id]`), not a
 * concrete request URL. Wildcard `*` matches one path segment; `/*` means
 * every route. `/` alone is only the homepage.
 */

/** Unset concurrency means no parallel limit. Kept for callers that still import the name. */
export const DEFAULT_CSR_PRELOAD_CONCURRENCY = Number.POSITIVE_INFINITY;

/** One include/exclude entry: exact path, segment wildcard, or RegExp. */
export type CsrPreloadRoutePattern = string | RegExp;

/** Object form of `render.preload` (presence enables preload). */
export interface CsrPreloadOptions {
  /**
   * Max path-segment depth. `/` is 0, `/about` is 1, `/docs/a` is 2,
   * `/a/b/c` is 3. Keep routes whose depth is `<= depth`.
   */
  depth?: number;
  /**
   * Required when `render.preload` is an object.
   * Include patterns (AND with `depth` when both are set).
   * Strings: exact path, or wildcard where `*` is one segment.
   * `/*` means all routes; `/` means only the homepage.
   * RegExp: tested against the route-table path.
   */
  routes: CsrPreloadRoutePattern[];
  /** Exclude with the same pattern rules as `routes` (applied last). */
  exclude?: CsrPreloadRoutePattern[];
  /** Max concurrent `loadPageModule` calls. Unset means no limit. */
  concurrency?: number;
}

/** JSON-safe pattern: plain string or RegExp source/flags. */
export type SerializedPreloadPattern =
  | string
  | { source: string; flags: string };

/** JSON-safe preload config injected as `globalThis.__DWEB_PRELOAD__`. */
export interface SerializedCsrPreloadConfig {
  enabled: boolean;
  depth?: number;
  routes?: SerializedPreloadPattern[];
  exclude?: SerializedPreloadPattern[];
  concurrency?: number;
}

type PreloadConfigSource =
  | {
    render?: { preload?: boolean | CsrPreloadOptions };
  }
  | null
  | undefined;

/** `render.preload` switch. Default off; `true` enables. An object enables only when `routes` is present. */
export function isCsrPreloadEnabled(
  config: PreloadConfigSource,
): boolean {
  const p = config?.render?.preload;
  if (p === true) return true;
  if (p != null && typeof p === "object") {
    return Array.isArray(p.routes) && p.routes.length > 0;
  }
  return false;
}

/** Whether the object form sets any path filter (`depth` / `routes` / `exclude`). */
export function hasCsrPreloadPathFilters(
  config: SerializedCsrPreloadConfig | CsrPreloadOptions | null | undefined,
): boolean {
  if (config == null) return false;
  if (typeof (config as SerializedCsrPreloadConfig).depth === "number") {
    return true;
  }
  const routes = (config as CsrPreloadOptions).routes;
  const exclude = (config as CsrPreloadOptions).exclude;
  if (Array.isArray(routes) && routes.length > 0) return true;
  if (Array.isArray(exclude) && exclude.length > 0) return true;
  return false;
}

function serializePatterns(
  patterns: readonly CsrPreloadRoutePattern[] | undefined,
): SerializedPreloadPattern[] | undefined {
  if (!patterns || patterns.length === 0) return undefined;
  const out: SerializedPreloadPattern[] = [];
  for (const p of patterns) {
    if (typeof p === "string") {
      out.push(p);
      continue;
    }
    if (p instanceof RegExp) {
      out.push({ source: p.source, flags: p.flags });
      continue;
    }
    if (
      p != null && typeof p === "object" &&
      typeof (p as { source?: unknown }).source === "string"
    ) {
      const o = p as { source: string; flags?: string };
      out.push({ source: o.source, flags: o.flags ?? "" });
    }
  }
  return out.length > 0 ? out : undefined;
}

/**
 * Build a JSON-safe preload config for HTML bootstrap / client build.
 * `false` / unset → `{ enabled: false }`; `true` → `{ enabled: true }`;
 * object → enabled with optional filters (RegExp → source/flags).
 */
export function serializeCsrPreloadConfig(
  config: PreloadConfigSource,
): SerializedCsrPreloadConfig {
  const p = config?.render?.preload;
  if (p === true) return { enabled: true };
  if (p != null && typeof p === "object") {
    const routes = serializePatterns(p.routes);
    if (!routes) return { enabled: false };
    const out: SerializedCsrPreloadConfig = { enabled: true };
    if (typeof p.depth === "number" && Number.isFinite(p.depth)) {
      out.depth = p.depth;
    }
    out.routes = routes;
    const exclude = serializePatterns(p.exclude);
    if (exclude) out.exclude = exclude;
    if (
      typeof p.concurrency === "number" && Number.isFinite(p.concurrency) &&
      p.concurrency > 0
    ) {
      out.concurrency = Math.floor(p.concurrency);
    }
    return out;
  }
  return { enabled: false };
}

/** Normalize a ROUTE_LOADERS / hydration component key for skip comparison. */
export function normalizePreloadComponentKey(
  component: string | null | undefined,
): string {
  if (component == null) return "";
  const s = String(component).trim();
  if (!s) return "";
  return s
    .replace(/\\+/g, "/")
    .replace(/^\.\//, "")
    .replace(/\.(tsx?|jsx?)$/i, "")
    .trim();
}

/** Normalize a route-table path to leading `/`, no trailing slash (except `/`). */
export function normalizePreloadRoutePath(
  path: string | null | undefined,
): string {
  if (path == null) return "/";
  let s = String(path).trim().replace(/\\+/g, "/");
  if (!s) return "/";
  if (!s.startsWith("/")) s = `/${s}`;
  if (s.length > 1 && s.endsWith("/")) s = s.replace(/\/+$/, "");
  return s || "/";
}

/**
 * Path-segment depth: `/` → 0, `/about` → 1, `/docs/a` → 2, `/a/b/c` → 3.
 */
export function routePathDepth(path: string | null | undefined): number {
  const n = normalizePreloadRoutePath(path);
  if (n === "/") return 0;
  return n.split("/").filter((seg) => seg.length > 0).length;
}

/** Restore a serialized pattern to a matcher (string or RegExp). */
export function revivePreloadPattern(
  pattern: SerializedPreloadPattern | CsrPreloadRoutePattern,
): string | RegExp {
  if (typeof pattern === "string") return pattern;
  if (pattern instanceof RegExp) return pattern;
  return new RegExp(pattern.source, pattern.flags ?? "");
}

/**
 * Match a route-table path against one include/exclude pattern.
 *
 * - `/` → homepage only
 * - `/*` → every route
 * - `/docs/*` → one segment under `/docs` (not `/docs`, not `/docs/a/b`)
 * - `*` in other positions → exactly one path segment
 * - RegExp → `RegExp.test(path)`
 * - other strings → exact path match
 */
export function matchPreloadPattern(
  pattern: SerializedPreloadPattern | CsrPreloadRoutePattern,
  routePath: string,
): boolean {
  const path = normalizePreloadRoutePath(routePath);
  const revived = revivePreloadPattern(pattern);
  if (revived instanceof RegExp) {
    return revived.test(path);
  }
  const pat = normalizePreloadRoutePath(revived);
  if (pat === "/*") return true;
  if (!pat.includes("*")) {
    return pat === path;
  }
  const patSegs = pat === "/" ? [] : pat.split("/").filter((s) => s.length > 0);
  const pathSegs = path === "/"
    ? []
    : path.split("/").filter((s) => s.length > 0);
  if (patSegs.length !== pathSegs.length) return false;
  for (let i = 0; i < patSegs.length; i++) {
    if (patSegs[i] === "*") continue;
    if (patSegs[i] !== pathSegs[i]) return false;
  }
  return true;
}

function matchesAnyPattern(
  patterns:
    | readonly (SerializedPreloadPattern | CsrPreloadRoutePattern)[]
    | undefined,
  routePath: string,
): boolean {
  if (!patterns || patterns.length === 0) return false;
  for (const p of patterns) {
    if (matchPreloadPattern(p, routePath)) return true;
  }
  return false;
}

/**
 * Pick ROUTE_LOADERS keys to preload after the first screen is ready.
 * Skips the current page, `api/` keys, and empty keys. Dynamic route modules
 * (e.g. `user/[id]`) are included — the page module itself has no params.
 * `_404` / `_500` are included when present (they are page modules).
 *
 * Full-mode helper (no path filters). Prefer {@link selectPreloadRouteKeys}
 * when `depth` / `routes` / `exclude` may apply.
 */
export function routeKeysToPreload(
  loaderKeys: readonly string[],
  currentComponent?: string | null,
): string[] {
  const skip = new Set<string>();
  const raw = normalizePreloadComponentKey(currentComponent);
  if (raw) {
    skip.add(raw);
    skip.add(raw.toLowerCase());
  }
  const out: string[] = [];
  for (const key of loaderKeys) {
    if (key == null) continue;
    const k = String(key).trim();
    if (!k) continue;
    if (k.startsWith("api/") || k === "api") continue;
    if (skip.has(k) || skip.has(k.toLowerCase())) continue;
    out.push(k);
  }
  return out;
}

export interface PreloadRouteEntry {
  path: string;
  component: string;
}

/**
 * Select component keys to preload given serialized config + route table.
 *
 * - disabled → `[]`
 * - no path filters → all loader keys except current/api (includes `_404`/`_500`)
 * - with `depth` / `routes` / `exclude` → filter `__DWEB_ROUTES__` paths;
 *   `_404`/`_500` only if `routes` explicitly matches them
 * - `depth` ∩ `routes` when both set; `exclude` applied last
 */
export function selectPreloadRouteKeys(
  loaderKeys: readonly string[],
  routeEntries: readonly PreloadRouteEntry[],
  currentComponent: string | null | undefined,
  config: SerializedCsrPreloadConfig,
): string[] {
  if (!config.enabled) return [];

  if (!hasCsrPreloadPathFilters(config)) {
    return routeKeysToPreload(loaderKeys, currentComponent);
  }

  const skip = new Set<string>();
  const raw = normalizePreloadComponentKey(currentComponent);
  if (raw) {
    skip.add(raw);
    skip.add(raw.toLowerCase());
  }
  const loaderSet = new Set(
    loaderKeys.map((k) => String(k).trim()).filter(Boolean),
  );
  const hasRoutesFilter = Array.isArray(config.routes) &&
    config.routes.length > 0;
  const hasExclude = Array.isArray(config.exclude) &&
    config.exclude.length > 0;
  const depth = typeof config.depth === "number" ? config.depth : undefined;

  const picked: string[] = [];
  const seen = new Set<string>();

  const tryAdd = (component: string, pathForMatch: string): void => {
    const key = normalizePreloadComponentKey(component);
    if (!key) return;
    if (key.startsWith("api/") || key === "api") return;
    if (skip.has(key) || skip.has(key.toLowerCase())) return;
    if (!loaderSet.has(key)) return;
    if (depth != null && routePathDepth(pathForMatch) > depth) return;
    if (hasRoutesFilter && !matchesAnyPattern(config.routes, pathForMatch)) {
      if (
        !(key === "_404" || key === "_500") ||
        !matchesAnyPattern(config.routes, key)
      ) {
        return;
      }
    }
    if (hasExclude) {
      if (
        matchesAnyPattern(config.exclude, pathForMatch) ||
        ((key === "_404" || key === "_500") &&
          matchesAnyPattern(config.exclude, key))
      ) {
        return;
      }
    }
    if (seen.has(key)) return;
    seen.add(key);
    picked.push(key);
  };

  for (const entry of routeEntries) {
    if (!entry) continue;
    const path = normalizePreloadRoutePath(entry.path);
    tryAdd(entry.component, path);
  }

  // Special pages are outside the route table. /* means all table routes
  // only - do not pull in _404/_500 unless a pattern explicitly targets them.
  if (hasRoutesFilter) {
    for (const special of ["_404", "_500"] as const) {
      if (!loaderSet.has(special)) continue;
      const asPath = `/${special}`;
      const explicit = (config.routes ?? []).some((pat) => {
        const revived = revivePreloadPattern(pat);
        if (typeof revived === "string") {
          const n = normalizePreloadRoutePath(revived);
          if (n === "/*") return false;
        }
        return matchPreloadPattern(pat, asPath) ||
          matchPreloadPattern(pat, special);
      });
      if (!explicit) continue;
      tryAdd(special, asPath);
    }
  }

  return picked;
}

/** Resolve concurrency. Missing or invalid means no limit. */
export function resolvePreloadConcurrency(
  concurrency: number | null | undefined,
): number {
  if (
    typeof concurrency === "number" && Number.isFinite(concurrency) &&
    concurrency > 0
  ) {
    return Math.floor(concurrency);
  }
  return Number.POSITIVE_INFINITY;
}

/**
 * Run `worker` over `items` with at most `concurrency` in flight.
 * Used by unit tests and mirrored in the client runtime.
 */
export async function preloadWithConcurrency<T>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<void> | void,
): Promise<void> {
  if (items.length === 0) return;
  const limit = Math.min(
    resolvePreloadConcurrency(concurrency),
    items.length,
  );
  let next = 0;
  const run = async (): Promise<void> => {
    while (next < items.length) {
      const index = next++;
      const item = items[index]!;
      await worker(item, index);
    }
  };
  const runners: Promise<void>[] = [];
  for (let i = 0; i < limit; i++) {
    runners.push(run());
  }
  await Promise.all(runners);
}
