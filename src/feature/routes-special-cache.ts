/**
 * In-memory index of routes special files (_layout / _middleware / _loading).
 * Built once per routes directory (startup / scan). Request lookups only read memory.
 */

import { join, readdirSync } from "../core/runtime-adapter.ts";

export const LOADING_CACHE_CANDIDATES = [
  "_loading.tsx",
  "_loading.jsx",
  "_loading.ts",
  "_loading.js",
] as const;

export type RoutesSpecialIndex = {
  root: string;
  /** special key -> absolute path. Keys: _layout, user/[id]/_layout */
  layouts: Map<string, string>;
  middlewares: Map<string, string>;
  /** directory relative to routes ("" = root) -> absolute _loading file */
  loadings: Map<string, string>;
  /** page file relative to routes -> absolute path */
  pageFiles: Set<string>;
};

const indexes = new Map<string, RoutesSpecialIndex>();

function normalizeRoot(routesDirPath: string): string {
  return routesDirPath.replace(/\\/g, "/").replace(/\/$/, "");
}

function walk(
  absDir: string,
  relDir: string,
  index: RoutesSpecialIndex,
): void {
  let entries: Array<{ name: string; isDirectory: boolean; isFile: boolean }>;
  try {
    entries = readdirSync(absDir) as Array<{
      name: string;
      isDirectory: boolean;
      isFile: boolean;
    }>;
  } catch {
    return;
  }
  const loadingHits = new Map<string, number>();
  for (const entry of entries) {
    const full = join(absDir, entry.name);
    if (entry.isDirectory) {
      const childRel = relDir ? relDir + "/" + entry.name : entry.name;
      walk(full, childRel, index);
      continue;
    }
    if (!entry.isFile) continue;
    if (entry.name === "_layout.tsx") {
      const key = relDir ? relDir + "/_layout" : "_layout";
      index.layouts.set(key, full);
    } else if (entry.name === "_middleware.ts") {
      const key = relDir ? relDir + "/_middleware" : "_middleware";
      index.middlewares.set(key, full);
    } else {
      const rank = (LOADING_CACHE_CANDIDATES as readonly string[]).indexOf(
        entry.name,
      );
      if (rank >= 0) {
        const prev = loadingHits.get(relDir);
        if (prev === undefined || rank < prev) {
          loadingHits.set(relDir, rank);
          index.loadings.set(relDir, full);
        }
      }
      const lower = entry.name.toLowerCase();
      if (
        !entry.name.startsWith("_") &&
        (lower.endsWith(".tsx") || lower.endsWith(".jsx"))
      ) {
        const fileRel = relDir ? relDir + "/" + entry.name : entry.name;
        index.pageFiles.add(fileRel);
      }
    }
  }
}

function buildIndex(routesDirPath: string): RoutesSpecialIndex {
  const root = normalizeRoot(routesDirPath);
  const index: RoutesSpecialIndex = {
    root,
    layouts: new Map(),
    middlewares: new Map(),
    loadings: new Map(),
    pageFiles: new Set(),
  };
  walk(routesDirPath, "", index);
  return index;
}

/** Return cached index, building it once if needed. */
export function getRoutesSpecialIndex(
  routesDirPath: string,
): RoutesSpecialIndex {
  const root = normalizeRoot(routesDirPath);
  let index = indexes.get(root);
  if (!index) {
    index = buildIndex(routesDirPath);
    indexes.set(root, index);
  }
  return index;
}

/** Rebuild memory index. Call after startup scan or a later rescan. */
export function rebuildRoutesSpecialIndex(
  routesDirPath: string,
): RoutesSpecialIndex {
  const root = normalizeRoot(routesDirPath);
  const index = buildIndex(routesDirPath);
  indexes.set(root, index);
  return index;
}
