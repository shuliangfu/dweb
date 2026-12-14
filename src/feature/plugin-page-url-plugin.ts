/**
 * Bundle plugin page modules whose fullPath is an http(s) URL, or whose
 * generated client import is a bare package+subpath specifier.
 *
 * Plugin metadata may still use `https://jsr.io/...` (`import.meta.url`).
 * `_client.dep.tsx` emits `@scope/name/src/...` instead. This plugin
 * resolves that specifier onto `node_modules` when present, or (on Deno)
 * onto a jsr.io URL derived from registered metadata / deno.json+lock so
 * `fetch` can hit the JSR cache. Relative imports stay in this plugin;
 * `jsr:` / `npm:` specifiers in page source are rewritten to package names.
 *
 * @module dweb/feature/plugin-page-url-plugin
 */

import type { BuildPlugin } from "@dreamer/esbuild";
import { fileURLToPath, pathToFileURL } from "node:url";
import { IS_DENO, readTextFile } from "../core/runtime-adapter.ts";
import {
  getRegisteredPluginPageFiles,
  isRemotePluginModuleSpecifier,
  normalizePluginPageFile,
} from "./plugin-page-routes.ts";
import {
  resolvePluginPageBundleTarget,
  rewriteRemotePluginSource,
  toRemotePluginPackageSpecifier,
} from "./remote-plugin-module.ts";
import { stripLoadExport } from "./strip-load-plugin.ts";

const NAMESPACE = "dweb-plugin-page-url";

function isHttpUrl(path: string): boolean {
  return /^https?:\/\//i.test(path);
}

function loaderFor(url: string): "tsx" | "ts" | "jsx" | "js" | "json" {
  const path = (url.split("?")[0] ?? url).toLowerCase();
  if (path.endsWith(".tsx")) return "tsx";
  if (path.endsWith(".jsx")) return "jsx";
  if (path.endsWith(".ts") || path.endsWith(".mts")) return "ts";
  if (path.endsWith(".json")) return "json";
  return "js";
}

function toPluginHref(path: string): string {
  if (isHttpUrl(path) || path.startsWith("file:")) return path;
  return pathToFileURL(path).href;
}

function addStripKeys(item: string, set: Set<string>): void {
  set.add(normalizePluginPageFile(item));
  const pkg = toRemotePluginPackageSpecifier(item);
  if (pkg) set.add(normalizePluginPageFile(pkg));
}

function isInStripSet(path: string, stripSet: Set<string>): boolean {
  if (stripSet.has(normalizePluginPageFile(path))) return true;
  const pkg = toRemotePluginPackageSpecifier(path);
  return Boolean(pkg && stripSet.has(normalizePluginPageFile(pkg)));
}

function resolveToNamespace(
  path: string,
  extraFiles: string[],
  stripSet: Set<string>,
):
  | { path: string; namespace: string }
  | { errors: Array<{ text: string }> }
  | undefined {
  const target = resolvePluginPageBundleTarget(path, extraFiles);
  if (target?.kind === "file") {
    return { path: pathToFileURL(target.path).href, namespace: NAMESPACE };
  }
  if (target?.kind === "url") {
    return { path: target.url, namespace: NAMESPACE };
  }
  if (isHttpUrl(path) && isInStripSet(path, stripSet)) {
    return { path, namespace: NAMESPACE };
  }
  // Registered package / jsr pages must resolve; unregistered http stays
  // unhandled here so the caller can keep it in-namespace or skip it.
  if (isInStripSet(path, stripSet)) {
    return {
      errors: [{
        text: `Cannot resolve plugin page module ${path}`,
      }],
    };
  }
  return undefined;
}

/**
 * esbuild plugin that inlines plugin page modules for the browser bundle.
 */
export function createPluginPageUrlPlugin(
  extraFiles: string[] = getRegisteredPluginPageFiles(),
): BuildPlugin {
  const stripSet = new Set<string>();
  for (const item of extraFiles) {
    if (
      isRemotePluginModuleSpecifier(item) ||
      isHttpUrl(item) ||
      toRemotePluginPackageSpecifier(item)
    ) {
      addStripKeys(item, stripSet);
    }
  }
  return {
    name: "dweb-plugin-page-url",
    setup(build) {
      build.onResolve({ filter: /^https?:\/\// }, (args) => {
        if (/\.css$/i.test(args.path)) return undefined;
        if (!isInStripSet(args.path, stripSet)) return undefined;
        return resolveToNamespace(args.path, extraFiles, stripSet);
      });

      build.onResolve({ filter: /^@/ }, (args) => {
        if (!isInStripSet(args.path, stripSet)) return undefined;
        return resolveToNamespace(args.path, extraFiles, stripSet);
      });

      build.onResolve({ filter: /.*/, namespace: NAMESPACE }, (args) => {
        if (args.path.startsWith("./") || args.path.startsWith("../")) {
          return {
            path: new URL(args.path, toPluginHref(args.importer)).href,
            namespace: NAMESPACE,
          };
        }
        if (isHttpUrl(args.path)) {
          return resolveToNamespace(args.path, extraFiles, stripSet) ??
            { path: args.path, namespace: NAMESPACE };
        }
        if (isInStripSet(args.path, stripSet)) {
          return resolveToNamespace(args.path, extraFiles, stripSet);
        }
        // Bare / rewritten package names: leave unresolved so the runtime resolver runs.
        return undefined;
      });

      build.onLoad({ filter: /.*/, namespace: NAMESPACE }, async (args) => {
        let contents: string;
        let loadPath = args.path;
        if (args.path.startsWith("file:")) {
          loadPath = fileURLToPath(args.path);
          contents = await readTextFile(loadPath);
        } else if (IS_DENO && isHttpUrl(args.path)) {
          const response = await fetch(args.path);
          if (!response.ok) {
            return {
              errors: [{
                text:
                  `Failed to fetch plugin page module ${args.path} (${response.status})`,
              }],
            };
          }
          contents = await response.text();
        } else {
          const target = resolvePluginPageBundleTarget(args.path, extraFiles);
          if (target?.kind === "file") {
            loadPath = target.path;
            contents = await readTextFile(target.path);
          } else if (target?.kind === "url" && IS_DENO) {
            const response = await fetch(target.url);
            if (!response.ok) {
              return {
                errors: [{
                  text:
                    `Failed to fetch plugin page module ${target.url} (${response.status})`,
                }],
              };
            }
            contents = await response.text();
            loadPath = target.url;
          } else {
            return {
              errors: [{
                text: `Cannot resolve plugin page module ${args.path}`,
              }],
            };
          }
        }
        const loader = loaderFor(loadPath);
        // JSON is data, not module source: skip source rewrites.
        if (loader !== "json") contents = rewriteRemotePluginSource(contents);
        if (
          loader !== "json" &&
          (
            isInStripSet(args.path, stripSet) ||
            isInStripSet(loadPath, stripSet)
          )
        ) {
          contents = stripLoadExport(contents);
        }
        return { contents, loader };
      });
    },
  };
}
