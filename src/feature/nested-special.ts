/**
 * Nested `_layout.tsx` / `_middleware.ts` for dweb.
 * Chains are resolved from the matched route file directory upward.
 * File existence is indexed in memory at scan/startup; requests read that index.
 */

import {
  getRoutesSpecialIndex,
  rebuildRoutesSpecialIndex,
} from "./routes-special-cache.ts";
import {
  normalizeRouteRelativePath,
  routeRelativeHintFromMatch,
} from "./loading-special.ts";

export { rebuildRoutesSpecialIndex };

export type NestedSpecialKind = "layout" | "middleware";

export type NestedSpecialChain = {
  keys: string[];
  paths: string[];
};

const SPECIAL_KEY: Record<NestedSpecialKind, "_layout" | "_middleware"> = {
  layout: "_layout",
  middleware: "_middleware",
};

const chainMemo = new Map<string, NestedSpecialChain>();

function normalizeRoot(routesDirPath: string): string {
  return routesDirPath.replace(/\\/g, "/").replace(/\/$/, "");
}

export function isPathInsideRoutesDir(
  routesDirPath: string,
  absPath: string,
): boolean {
  const root = normalizeRoot(routesDirPath);
  const p = absPath.replace(/\\/g, "/").replace(/\/$/, "");
  return p === root || p.startsWith(root + "/");
}

export function shouldWalkRouteFileForSpecials(
  routesDirPath: string,
  routeRelativeFile?: string | null,
  fullPath?: string | null,
): boolean {
  if (fullPath && fullPath.trim()) {
    const fp = fullPath.replace(/\\/g, "/");
    if (
      fp.startsWith("file:") ||
      fp.includes("://") ||
      (!isPathInsideRoutesDir(routesDirPath, fp) &&
        (fp.startsWith("/") || /^[A-Za-z]:[\\/]/.test(fp)))
    ) {
      return false;
    }
  }
  if (!routeRelativeFile || !routeRelativeFile.trim()) return false;
  const rel = normalizeRouteRelativePath(routeRelativeFile);
  if (!rel || rel.startsWith("..") || rel.includes("/../")) return false;
  if (rel.startsWith("/") || /^[A-Za-z]:[\\/]/.test(rel)) {
    return isPathInsideRoutesDir(routesDirPath, rel);
  }
  return true;
}

function copyChain(chain: NestedSpecialChain): NestedSpecialChain {
  return { keys: chain.keys.slice(), paths: chain.paths.slice() };
}

function routeDirFromFile(
  routeRelativeFile: string | null | undefined,
): string {
  if (!routeRelativeFile || !routeRelativeFile.trim()) return "";
  let rel = normalizeRouteRelativePath(routeRelativeFile);
  const root = rel;
  if (/\.(tsx|jsx|ts|js)$/i.test(rel)) {
    const i = rel.lastIndexOf("/");
    rel = i >= 0 ? rel.slice(0, i) : "";
  }
  void root;
  return rel;
}

function chainFromDir(
  routesDirPath: string,
  dir: string,
  kind: NestedSpecialKind,
): NestedSpecialChain {
  const index = getRoutesSpecialIndex(routesDirPath);
  const table = kind === "layout" ? index.layouts : index.middlewares;
  const special = SPECIAL_KEY[kind];
  const nearestFirst: NestedSpecialChain = { keys: [], paths: [] };
  let current = dir;
  while (true) {
    const key = current ? current + "/" + special : special;
    const full = table.get(key);
    if (full) {
      nearestFirst.keys.push(key);
      nearestFirst.paths.push(full);
    }
    if (!current) break;
    const i = current.lastIndexOf("/");
    current = i >= 0 ? current.slice(0, i) : "";
  }
  nearestFirst.keys.reverse();
  nearestFirst.paths.reverse();
  return nearestFirst;
}

export function collectSpecialChainFromRouteFile(
  routesDirPath: string,
  routeRelativeFile: string | null | undefined,
  kind: NestedSpecialKind,
): NestedSpecialChain {
  const rel = routeRelativeFile
    ? normalizeRouteRelativePath(routeRelativeFile)
    : "";
  const memoKey = normalizeRoot(routesDirPath) + "|" + kind + "|file|" + rel;
  const hit = chainMemo.get(memoKey);
  if (hit) return copyChain(hit);
  const built = chainFromDir(routesDirPath, routeDirFromFile(rel), kind);
  chainMemo.set(memoKey, built);
  return copyChain(built);
}

export function collectSpecialChainByStaticPathname(
  routesDirPath: string,
  pathname: string,
  kind: NestedSpecialKind,
): NestedSpecialChain {
  const memoKey = normalizeRoot(routesDirPath) + "|" + kind + "|path|" +
    (pathname || "");
  const hit = chainMemo.get(memoKey);
  if (hit) return copyChain(hit);

  const index = getRoutesSpecialIndex(routesDirPath);
  const table = kind === "layout" ? index.layouts : index.middlewares;
  const special = SPECIAL_KEY[kind];
  const segments = (pathname || "")
    .replace(/^\/+|\/+$/g, "")
    .split("/")
    .filter(Boolean);
  const keys: string[] = [];
  const paths: string[] = [];
  const rootPath = table.get(special);
  if (rootPath) {
    keys.push(special);
    paths.push(rootPath);
  }
  let prefix = "";
  for (const seg of segments) {
    if (seg === "*" || seg.startsWith(":")) break;
    prefix = prefix ? prefix + "/" + seg : seg;
    const key = prefix + "/" + special;
    const full = table.get(key);
    if (full) {
      keys.push(key);
      paths.push(full);
    }
  }
  const built = { keys, paths };
  chainMemo.set(memoKey, built);
  return copyChain(built);
}

type RouteLike = {
  file?: string;
  fullPath?: string;
  path?: string;
  component?: string;
};

export function collectSpecialChainForRoute(
  routesDirPath: string,
  route: RouteLike | null | undefined,
  kind: NestedSpecialKind,
): NestedSpecialChain {
  const hint = routeRelativeHintFromMatch(
    { route: route ?? undefined },
    routesDirPath,
  );
  if (shouldWalkRouteFileForSpecials(routesDirPath, hint, route?.fullPath)) {
    return collectSpecialChainFromRouteFile(routesDirPath, hint, kind);
  }
  return collectSpecialChainByStaticPathname(
    routesDirPath,
    route?.path ?? "/",
    kind,
  );
}

export function collectLayoutPathsForRoute(
  routesDirPath: string,
  route: RouteLike | null | undefined,
): string[] {
  return collectSpecialChainForRoute(routesDirPath, route, "layout").paths;
}

export function collectLayoutKeysForRoute(
  routesDirPath: string,
  route: RouteLike | null | undefined,
): string[] {
  return collectSpecialChainForRoute(routesDirPath, route, "layout").keys;
}

export function collectMiddlewarePathsForRoute(
  routesDirPath: string,
  route: RouteLike | null | undefined,
): string[] {
  return collectSpecialChainForRoute(routesDirPath, route, "middleware").paths;
}

type MatchLike = { isApi?: boolean; route?: RouteLike } | null;

/** Drop memoized chains when the routes index is rebuilt. */
export function clearNestedSpecialChainMemo(): void {
  chainMemo.clear();
}

export function warmNestedSpecialCache(routesDirPath: string): void {
  rebuildRoutesSpecialIndex(routesDirPath);
  chainMemo.clear();
  const index = getRoutesSpecialIndex(routesDirPath);
  for (const file of index.pageFiles) {
    collectSpecialChainFromRouteFile(routesDirPath, file, "layout");
    collectSpecialChainFromRouteFile(routesDirPath, file, "middleware");
  }
}

export async function collectMiddlewarePathsForPathname(
  router: { match(pathname: string): Promise<MatchLike> },
  routesDirPath: string,
  pathname: string,
): Promise<string[]> {
  try {
    const match = await router.match(pathname);
    if (match && !match.isApi && match.route) {
      const hint = routeRelativeHintFromMatch(match, routesDirPath);
      if (
        shouldWalkRouteFileForSpecials(
          routesDirPath,
          hint,
          match.route.fullPath,
        )
      ) {
        return collectSpecialChainFromRouteFile(
          routesDirPath,
          hint,
          "middleware",
        ).paths;
      }
    }
  } catch {
    // static fallback
  }
  return collectSpecialChainByStaticPathname(
    routesDirPath,
    pathname,
    "middleware",
  ).paths;
}

export async function collectLayoutPathsForPathname(
  router: { match(pathname: string): Promise<MatchLike> },
  routesDirPath: string,
  pathnameOrRoutePath: string,
): Promise<string[]> {
  const pathname = (pathnameOrRoutePath || "/").split("?")[0] || "/";
  try {
    const match = await router.match(pathname);
    if (match && !match.isApi && match.route) {
      const hint = routeRelativeHintFromMatch(match, routesDirPath);
      if (
        shouldWalkRouteFileForSpecials(
          routesDirPath,
          hint,
          match.route.fullPath,
        )
      ) {
        return collectSpecialChainFromRouteFile(
          routesDirPath,
          hint,
          "layout",
        ).paths;
      }
    }
  } catch {
    // fall through
  }
  return collectSpecialChainByStaticPathname(
    routesDirPath,
    pathname,
    "layout",
  ).paths;
}
