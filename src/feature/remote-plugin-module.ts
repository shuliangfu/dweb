/**
 * Load JSR-hosted plugin page modules on Deno, Bun, and Node.
 *
 * Deno can `import()` `https://jsr.io/...` and exact-version `jsr:` URLs.
 * Bun and Node share one npm compatibility path: resolve the specifier onto
 * the host `node_modules` (`@scope/name` / `@jsr/scope__name` from
 * package.json `npm:@jsr/...` maps) and `import()` the local file URL.
 *
 * Generated client entries use a bare package+subpath specifier
 * (`@scope/name/src/...`) rather than `jsr:` or `https://jsr.io/...`.
 * Bundling resolves that specifier via node_modules when present, or via
 * the host `deno.json` import map and `deno.lock` (Deno JSR cache / fetch).
 *
 * @module dweb/feature/remote-plugin-module
 */

import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import {
  cwd,
  dirname,
  existsSync,
  IS_DENO,
  join,
  readTextFileSync,
} from "../core/runtime-adapter.ts";

/** `jsr:@scope/name@version/sub` → `@scope/name/sub`; `npm:pkg@version` → `pkg`. */
export function mapRemotePluginSpecifier(specifier: string): string | null {
  const raw = specifier.trim();
  const jsr = /^jsr:(?:@([^/]+)\/)?([^@/]+)(?:@[^/]+)?(\/.*)?$/.exec(raw);
  if (jsr) {
    const pkg = jsr[1] ? `@${jsr[1]}/${jsr[2]}` : jsr[2]!;
    return `${pkg}${jsr[3] ?? ""}`;
  }
  const npm = /^npm:((?:@[^/]+\/)?[^@/]+)(?:@[^/]+)?(\/.*)?$/.exec(raw);
  if (npm) return `${npm[1]}${npm[2] ?? ""}`;
  return null;
}

/**
 * Rewrite JSX pragmas and import specifiers so the npm compatibility layer
 * can resolve packages published with `jsr:` / `npm:` protocol URLs.
 */
export function rewriteRemotePluginSource(code: string): string {
  return code
    .replace(
      /(@jsxImportSource(?:Types)?)\s+((?:jsr|npm):[^\s*]+)/g,
      (_match, pragma: string, spec: string) =>
        `${pragma} ${mapRemotePluginSpecifier(spec) ?? spec}`,
    )
    .replace(
      /((?:from|import)\s*\(?\s*)(["'])((?:jsr|npm):[^"']+)\2/g,
      (_match, prefix: string, quote: string, spec: string) =>
        `${prefix}${quote}${mapRemotePluginSpecifier(spec) ?? spec}${quote}`,
    );
}

export interface RemotePluginNpmLocator {
  /** Candidate package names, e.g. `@dreamer/plugins`, `@jsr/dreamer__plugins`. */
  packages: string[];
  /** Path inside the package, e.g. `src/rbac/routes/api-path.ts`. */
  subpath: string;
}

/** Canonical generated import: `@scope/name/subpath` (no version, no jsr URL). */
export function toRemotePluginPackageSpecifier(
  specifier: string,
): string | null {
  const locator = parseRemotePluginNpmLocator(specifier);
  if (!locator) return null;
  const pkg = locator.packages[0];
  if (!pkg) return null;
  return `${pkg}/${locator.subpath}`;
}

/** True when two locators name the same package file (ignore version / alias). */
export function remotePluginLocatorsMatch(
  a: RemotePluginNpmLocator,
  b: RemotePluginNpmLocator,
): boolean {
  if (a.subpath !== b.subpath) return false;
  return a.packages.some((name) => b.packages.includes(name));
}

/** Parse a `https://jsr.io/...`, `jsr:`, or bare `@scope/name/subpath`. */
export function parseRemotePluginNpmLocator(
  specifier: string,
): RemotePluginNpmLocator | null {
  const raw = specifier.trim();
  const https = /^https?:\/\/jsr\.io\/(?:@([^/]+)\/)?([^/]+)\/[^/]+\/(.+)$/i
    .exec(raw);
  if (https) {
    return locatorFromParts(https[1], https[2]!, https[3]!);
  }
  const jsr = /^jsr:(?:@([^/]+)\/)?([^@/]+)(?:@[^/]+)?(\/.*)$/.exec(raw);
  if (jsr) {
    return locatorFromParts(jsr[1], jsr[2]!, jsr[3]!.replace(/^\//, ""));
  }
  const jsrNpm = /^@jsr\/([^/]+)__([^/]+)\/(.+)$/.exec(raw);
  if (jsrNpm) {
    return locatorFromParts(jsrNpm[1], jsrNpm[2]!, jsrNpm[3]!);
  }
  const bare = /^@([^/]+)\/([^/]+)\/(.+)$/.exec(raw);
  if (bare) {
    return locatorFromParts(bare[1], bare[2]!, bare[3]!);
  }
  return parseNodeModulesPluginLocator(raw);
}

/** Pull `@scope/name/subpath` out of a `node_modules` filesystem path. */
export function parseNodeModulesPluginLocator(
  filePath: string,
): RemotePluginNpmLocator | null {
  const n = filePath.replace(/\\/g, "/");
  const marker = "/node_modules/";
  const at = n.lastIndexOf(marker);
  if (at < 0) return null;
  const rest = n.slice(at + marker.length);
  const jsrNpm = /^@jsr\/([^/]+)__([^/]+)\/(.+)$/.exec(rest);
  if (jsrNpm) {
    return locatorFromParts(jsrNpm[1], jsrNpm[2]!, jsrNpm[3]!);
  }
  const scoped = /^@([^/]+)\/([^/]+)\/(.+)$/.exec(rest);
  if (scoped) {
    return locatorFromParts(scoped[1], scoped[2]!, scoped[3]!);
  }
  return null;
}

function locatorFromParts(
  scope: string | undefined,
  name: string,
  subpath: string,
): RemotePluginNpmLocator | null {
  if (!name || !subpath) return null;
  const packages = scope
    ? [`@${scope}/${name}`, `@jsr/${scope}__${name}`]
    : [name, `@jsr/${name}`];
  return { packages, subpath };
}

function packageRootFromFile(file: string): string | null {
  let dir = dirname(file);
  while (true) {
    if (existsSync(join(dir, "package.json"))) return dir;
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

/**
 * Shared Bun/Node resolution: `createRequire` from the host cwd, then join
 * the page subpath under the installed package root.
 * `package.json` is often blocked by exports, so resolve the package name
 * and walk up to the root.
 */
function resolveNpmCompatFile(
  locator: RemotePluginNpmLocator,
): string | null {
  const require = createRequire(join(cwd(), "package.json"));
  for (const name of locator.packages) {
    try {
      const root = packageRootFromFile(require.resolve(name));
      if (!root) continue;
      const file = join(root, locator.subpath);
      if (existsSync(file)) return file;
    } catch {
      // try the next candidate package name
    }
  }
  return null;
}

/**
 * Resolve a remote plugin page specifier to a file under the host
 * `node_modules` npm compatibility layer when the package is installed.
 * Works on Deno too if `node_modules` is present; returns null otherwise
 * (Deno-only apps may have no local copy and should use the JSR cache).
 */
export function resolveRemotePluginPageToNpmFile(
  specifier: string,
): string | null {
  const locator = parseRemotePluginNpmLocator(specifier);
  if (!locator) return null;
  return resolveNpmCompatFile(locator);
}

const EXACT_VERSION = /^[0-9]+\.[0-9]+\.[0-9]+(?:[-+][0-9A-Za-z.-]+)?$/;

/** `jsr:@scope/name@1.2.3/sub` → `https://jsr.io/@scope/name/1.2.3/sub`. */
export function toJsrIoUrlFromExactSpecifier(specifier: string): string | null {
  const raw = specifier.trim();
  if (/^https?:\/\/jsr\.io\//i.test(raw)) return raw;
  const jsr = /^jsr:(?:@([^/]+)\/)?([^@/]+)@([^/]+)\/(.+)$/.exec(raw);
  if (!jsr) return null;
  const version = jsr[3]!;
  if (!EXACT_VERSION.test(version)) return null;
  const subpath = jsr[4]!;
  return jsr[1]
    ? `https://jsr.io/@${jsr[1]}/${jsr[2]}/${version}/${subpath}`
    : `https://jsr.io/${jsr[2]}/${version}/${subpath}`;
}

function isRangeOperatorVersion(version: string): boolean {
  return /[\^~*<>= ]/.test(version);
}

/**
 * Build a jsr.io URL from an import-map entry and optional lockfile
 * specifier table (Deno 2 `deno.lock` `specifiers` map).
 */
export function resolveJsrIoUrlFromImportMap(
  locator: RemotePluginNpmLocator,
  imports: Record<string, string>,
  lockSpecifiers: Record<string, string> = {},
): string | null {
  const pkg = locator.packages[0];
  if (!pkg) return null;
  const raw = (imports[pkg] ?? imports[`${pkg}/`] ?? "").trim().replace(
    /\/+$/,
    "",
  );
  const mapped = /^jsr:(@[^/]+\/[^@/]+|[^@/]+)(?:@([^/]+))?$/.exec(raw);
  if (!mapped) return null;
  const jsrPkg = mapped[1]!;
  const range = mapped[2];
  let version: string | undefined;
  if (range && EXACT_VERSION.test(range) && !isRangeOperatorVersion(range)) {
    version = range;
  }
  if (!version && range) {
    version = lockSpecifiers[`jsr:${jsrPkg}@${range}`] ??
      lockSpecifiers[raw];
  }
  if (!version) {
    version = lockSpecifiers[`jsr:${jsrPkg}`] ?? lockSpecifiers[raw];
  }
  if (!version || !EXACT_VERSION.test(version)) return null;
  return jsrPkg.startsWith("@")
    ? `https://jsr.io/${jsrPkg}/${version}/${locator.subpath}`
    : `https://jsr.io/${jsrPkg}/${version}/${locator.subpath}`;
}

function readJsonObject(filePath: string): Record<string, unknown> | null {
  try {
    const raw = readTextFileSync(filePath);
    const data = JSON.parse(raw) as unknown;
    if (data && typeof data === "object" && !Array.isArray(data)) {
      return data as Record<string, unknown>;
    }
  } catch {
    // unreadable or not JSON
  }
  return null;
}

function findHostDenoConfig(
  startDir = cwd(),
): { denoJson?: string; denoLock?: string } {
  let dir = startDir;
  while (true) {
    const json = join(dir, "deno.json");
    const jsonc = join(dir, "deno.jsonc");
    const lock = join(dir, "deno.lock");
    const foundJson = existsSync(json) ? json : existsSync(jsonc) ? jsonc : "";
    if (foundJson) {
      return {
        denoJson: foundJson,
        denoLock: existsSync(lock) ? lock : undefined,
      };
    }
    const parent = dirname(dir);
    if (parent === dir) return {};
    dir = parent;
  }
}

/** Resolve a jsr.io URL from the host project's deno.json + deno.lock. */
export function resolveJsrIoUrlFromHostConfig(
  locator: RemotePluginNpmLocator,
  startDir = cwd(),
): string | null {
  const found = findHostDenoConfig(startDir);
  if (!found.denoJson) return null;
  const config = readJsonObject(found.denoJson);
  const imports = config?.imports;
  if (!imports || typeof imports !== "object" || Array.isArray(imports)) {
    return null;
  }
  const importMap: Record<string, string> = {};
  for (
    const [key, value] of Object.entries(imports as Record<string, unknown>)
  ) {
    if (typeof value === "string") importMap[key] = value;
  }
  const lockSpecifiers: Record<string, string> = {};
  if (found.denoLock) {
    const lock = readJsonObject(found.denoLock);
    const specs = lock?.specifiers;
    if (specs && typeof specs === "object" && !Array.isArray(specs)) {
      for (
        const [key, value] of Object.entries(specs as Record<string, unknown>)
      ) {
        if (typeof value === "string") lockSpecifiers[key] = value;
      }
    }
  }
  return resolveJsrIoUrlFromImportMap(locator, importMap, lockSpecifiers);
}

/**
 * Internal bundle target for a plugin page (never written into `_client.dep`).
 * Prefer a local `node_modules` file; otherwise a jsr.io URL derived from
 * an exact specifier, registered metadata, or the host deno.json / lock.
 */
export function resolvePluginPageBundleTarget(
  specifier: string,
  registeredSpecifiers: string[] = [],
): { kind: "file"; path: string } | { kind: "url"; url: string } | null {
  const local = resolveRemotePluginPageToNpmFile(specifier);
  if (local) return { kind: "file", path: local };

  const locator = parseRemotePluginNpmLocator(specifier);
  if (locator) {
    for (const name of locator.packages) {
      const viaBare = resolveRemotePluginPageToNpmFile(
        `${name}/${locator.subpath}`,
      );
      if (viaBare) return { kind: "file", path: viaBare };
    }
  }

  const direct = toJsrIoUrlFromExactSpecifier(specifier);
  if (direct) return { kind: "url", url: direct };

  if (locator) {
    for (const registered of registeredSpecifiers) {
      const other = parseRemotePluginNpmLocator(registered);
      if (!other || !remotePluginLocatorsMatch(locator, other)) continue;
      const url = toJsrIoUrlFromExactSpecifier(registered);
      if (url) return { kind: "url", url };
    }
    const fromConfig = resolveJsrIoUrlFromHostConfig(locator);
    if (fromConfig) return { kind: "url", url: fromConfig };
  }

  return null;
}

/**
 * Import a registered remote plugin page.
 * Deno: native `import()` of the https / jsr URL.
 * Bun and Node: shared npm-layer file URL, never `import(https://...)`.
 */
export async function importRemotePluginModule(
  specifier: string,
): Promise<Record<string, unknown>> {
  const raw = specifier.trim();
  if (IS_DENO) {
    return await import(raw) as Record<string, unknown>;
  }
  const local = resolveRemotePluginPageToNpmFile(raw);
  if (!local) {
    throw new Error(
      `Cannot resolve plugin page module via npm compatibility layer: ${specifier}`,
    );
  }
  return await import(pathToFileURL(local).href) as Record<string, unknown>;
}
