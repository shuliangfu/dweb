/**
 * CSR custom loading: routes/<dir>/_loading.tsx (also .jsx/.ts/.js).
 *
 * Not a router special file. Any _-prefixed unknown file is skipped as a route;
 * dweb resolves _loading itself (root + per-directory, nearest wins).
 *
 * Resolution (nearest first):
 * 1. routes/<route-dir>/_loading.*
 * 2. walk parents up to routes/_loading.*
 * 3. else framework built-in spinner
 */

import type { Logger } from "@dreamer/logger";
import { join } from "../core/runtime-adapter.ts";
import { getRoutesSpecialIndex } from "./routes-special-cache.ts";
import { loadRouteModule } from "./load-route-module.ts";

/** Candidate basenames under a directory (first hit wins). */
export const LOADING_SPECIAL_CANDIDATES = [
  "_loading.tsx",
  "_loading.jsx",
  "_loading.ts",
  "_loading.js",
] as const;

/**
 * \`render.loading\` switch for #dweb-loading-overlay. Default off: only an
 * explicit \`true\` enables the overlay and \`_loading\` files.
 */
export function isCsrLoadingEnabled(
  config: { render?: { loading?: boolean } } | null | undefined,
): boolean {
  return config?.render?.loading === true;
}

/** Default spinner markup inside #dweb-loading-overlay. */
export const DEFAULT_LOADING_OVERLAY_INNER = `<div class="dweb-spinner"></div>`;

/** Shared overlay + spinner CSS used by CSR shells. */
export const CSR_LOADING_STYLES = `<style id="dweb-loading-styles">
#dweb-loading-overlay{position:fixed;inset:0;z-index:99999;display:flex;justify-content:center;align-items:center;background:transparent;font-family:system-ui,sans-serif;transition:opacity .15s ease-out}
#dweb-loading-overlay.dweb-loading-done{opacity:0;pointer-events:none}
.dweb-spinner{width:40px;height:40px;border:3px solid #e5e7eb;border-top:3px solid #3b82f6;border-radius:50%;animation:dweb-spin .8s linear infinite}
@keyframes dweb-spin{0%{transform:rotate(0deg)}100%{transform:rotate(360deg)}}
</style>`;

/** Normalize to POSIX-ish relative path without leading ./ */
export function normalizeRouteRelativePath(rel: string): string {
  return rel.replace(/\\/g, "/").replace(/^\.\//, "").replace(/^\//, "");
}

/**
 * Directories to search for _loading.*, nearest (route dir) first, then parents,
 * ending at routesDirPath.
 */
export function loadingSearchDirs(
  routesDirPath: string,
  routeRelativeFile?: string | null,
): string[] {
  const rootDir = routesDirPath.replace(/\\/g, "/").replace(/\/$/, "");
  const dirs: string[] = [];
  const seen = new Set<string>();
  const push = (d: string) => {
    const key = d.replace(/\\/g, "/").replace(/\/$/, "") || rootDir;
    if (seen.has(key)) return;
    seen.add(key);
    dirs.push(key);
  };

  if (routeRelativeFile && routeRelativeFile.trim()) {
    let rel = normalizeRouteRelativePath(routeRelativeFile);
    if (
      LOADING_SPECIAL_CANDIDATES.some((n) => rel.endsWith("/" + n) || rel === n)
    ) {
      const i = rel.lastIndexOf("/");
      rel = i >= 0 ? rel.slice(0, i) : "";
    } else if (/\.(tsx|jsx|ts|js)$/i.test(rel)) {
      const i = rel.lastIndexOf("/");
      rel = i >= 0 ? rel.slice(0, i) : "";
    }
    while (true) {
      push(rel ? join(rootDir, rel) : rootDir);
      if (!rel) break;
      const i = rel.lastIndexOf("/");
      rel = i >= 0 ? rel.slice(0, i) : "";
    }
  } else {
    push(rootDir);
  }
  return dirs;
}

/**
 * Resolve nearest _loading.* for a route (directory override beats root).
 */
export function resolveLoadingSpecialFile(
  routesDirPath: string,
  routeRelativeFile?: string | null,
): Promise<string | undefined> {
  const index = getRoutesSpecialIndex(routesDirPath);
  const root = routesDirPath.replace(/\\/g, "/").replace(/\/$/, "");
  for (const dir of loadingSearchDirs(routesDirPath, routeRelativeFile)) {
    const d = dir.replace(/\\/g, "/").replace(/\/$/, "");
    const rel = d === root
      ? ""
      : (d.startsWith(root + "/") ? d.slice(root.length + 1) : d);
    const hit = index.loadings.get(rel);
    if (hit) return Promise.resolve(hit);
  }
  return Promise.resolve(undefined);
}

/**
 * Relative import key without extension (e.g. _loading or user/_loading).
 */
export function loadingFileToImportKey(
  routesDirPath: string,
  absLoadingFile: string,
): string {
  const rootDir = routesDirPath.replace(/\\/g, "/").replace(/\/$/, "");
  let rel = absLoadingFile.replace(/\\/g, "/");
  if (rel.startsWith(rootDir + "/")) rel = rel.slice(rootDir.length + 1);
  return rel.replace(/\.(tsx|jsx|ts|js)$/i, "");
}

/**
 * Derive a routes-relative file hint from a RouteMatch-like object.
 */
export function routeRelativeHintFromMatch(
  match:
    | {
      route?: {
        file?: string;
        fullPath?: string;
        path?: string;
        component?: string;
      };
    }
    | null
    | undefined,
  routesDirPath?: string,
): string | undefined {
  const file = match?.route?.file;
  if (typeof file === "string" && file.trim()) {
    return normalizeRouteRelativePath(file);
  }
  const fullPath = match?.route?.fullPath;
  if (typeof fullPath === "string" && routesDirPath) {
    const rootDir = routesDirPath.replace(/\\/g, "/").replace(/\/$/, "");
    const fp = fullPath.replace(/\\/g, "/");
    if (fp.startsWith(rootDir + "/")) {
      return normalizeRouteRelativePath(fp.slice(rootDir.length + 1));
    }
  }
  const component = (match?.route as { component?: string } | undefined)
    ?.component;
  if (typeof component === "string" && component.trim()) {
    return normalizeRouteRelativePath(component);
  }
  return undefined;
}

export type LoadLoadingSpecialOptions = {
  routesDirPath: string;
  /** Route file relative to routes, for directory-level override */
  routeRelativeFile?: string | null;
  engine?: "react" | "preact" | "view";
  logger?: Logger;
};

/** Load nearest _loading default (or Loading) export. */
export async function loadLoadingSpecialComponent(
  opts: LoadLoadingSpecialOptions,
): Promise<unknown | undefined> {
  const path = await resolveLoadingSpecialFile(
    opts.routesDirPath,
    opts.routeRelativeFile,
  );
  if (!path) return undefined;
  try {
    const mod = await loadRouteModule(path, {
      logger: opts.logger,
      engine: opts.engine,
      routesDirPath: opts.routesDirPath,
    });
    const component = mod?.default ?? mod?.Loading;
    return component ?? undefined;
  } catch {
    return undefined;
  }
}

/**
 * Build route.path -> import key map (nearest _loading per route).
 */
export async function collectRouteLoadingKeys(
  routesDirPath: string,
  routes: Array<{ path: string; file?: string; fullPath?: string }>,
): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  const cache = new Map<string, string | undefined>();
  for (const r of routes) {
    const hint = r.file
      ? normalizeRouteRelativePath(r.file)
      : r.fullPath
      ? routeRelativeHintFromMatch({ route: r }, routesDirPath)
      : undefined;
    const cacheKey = hint ?? "";
    let abs: string | undefined;
    if (cache.has(cacheKey)) {
      abs = cache.get(cacheKey);
    } else {
      abs = await resolveLoadingSpecialFile(routesDirPath, hint);
      cache.set(cacheKey, abs);
    }
    if (abs) out[r.path] = loadingFileToImportKey(routesDirPath, abs);
  }
  return out;
}

/** Build overlay markup; custom inner HTML replaces the default spinner. */
export function buildCsrLoadingOverlayHtml(innerHtml?: string): string {
  const inner = innerHtml && innerHtml.trim().length > 0
    ? innerHtml
    : DEFAULT_LOADING_OVERLAY_INNER;
  return `<div id="dweb-loading-overlay" aria-hidden="true">${inner}</div>`;
}

/** Keep a fragment safe to nest inside #dweb-loading-overlay. */
export function loadingHtmlToOverlayInner(html: string): string {
  const trimmed = html.trim();
  if (!trimmed) return DEFAULT_LOADING_OVERLAY_INNER;
  const bodyMatch = trimmed.match(/<body[^>]*>([\s\S]*)<\/body>/i);
  if (bodyMatch?.[1] != null) {
    return bodyMatch[1].trim() || DEFAULT_LOADING_OVERLAY_INNER;
  }
  if (/<!doctype|<html[\s>]/i.test(trimmed)) {
    return DEFAULT_LOADING_OVERLAY_INNER;
  }
  return trimmed;
}

/**
 * Build loading-key map from client route components (componentPath like user/[id]).
 * Path keys approximate router paths (/user/:id) for ROUTE_LOADING_KEYS lookup.
 */
export async function collectRouteLoadingKeysFromComponents(
  routesDirPath: string,
  components: Array<{ componentPath: string; fullPath?: string }>,
): Promise<Record<string, string>> {
  const routes = components.map((c) => {
    const file = c.componentPath.replace(/\\/g, "/") + ".tsx";
    let pathSeg = c.componentPath.replace(/\\/g, "/");
    if (pathSeg === "index" || pathSeg.endsWith("/index")) {
      pathSeg = pathSeg.replace(/\/?index$/, "") || "";
    }
    pathSeg = pathSeg.replace(
      /\[(\.\.\.)?([^\]]+)\]/g,
      (_m: string, dots: string, name: string) =>
        dots ? (":" + name + "*") : (":" + name),
    );
    return {
      path: pathSeg ? ("/" + pathSeg) : "/",
      file,
      fullPath: c.fullPath,
    };
  });
  return await collectRouteLoadingKeys(routesDirPath, routes);
}
