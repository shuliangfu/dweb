/**
 * CSR client.dep.tsx 内容生成
 *
 * 从 csr-client-builder 拆出：ROUTE_LOADERS / hydrate / HMR 等客户端依赖源码模板。
 * generateClientDepContent 保持与拆分前逻辑一致，不改生成内容。
 */

import { DWEB_DATA_PATH, DWEB_DATA_PATH_HEADER } from "../utils/constants.ts";
import { $tr } from "../utils/i18n.ts";
import {
  extractComponentPathFromRouteFile,
  subpathFromRoutesDirMarker,
} from "../utils/path.ts";
import { fromFileUrl } from "../utils/version.ts";
import type { RouteComponentInfo } from "./csr-client-route-manifest.ts";
import { RESOLVE_HMR_PAGE_MODULE_SOURCE } from "./hmr-refresh.ts";
import { isRemotePluginModuleSpecifier } from "./plugin-page-routes.ts";
import { toRemotePluginPackageSpecifier } from "./remote-plugin-module.ts";

/** JSR 包作为后备说明符，避免把 https URL 写进浏览器代码 */
export const UPGRADE_PROMPT_PACKAGE_SPECIFIER =
  "@dreamer/dweb/upgrade-prompt-client";

/**
 * 把模块 URL 收成 esbuild 可打包的说明符。
 * `file://` 转为文件系统路径；`http(s):` 改为包导出。
 */
export function upgradePromptClientSpecifierFromUrl(moduleUrl: string): string {
  const url = new URL(moduleUrl);
  if (url.protocol === "file:") {
    return fromFileUrl(url.href).replaceAll("\\", "/");
  }
  return UPGRADE_PROMPT_PACKAGE_SPECIFIER;
}

/** 当前运行中的升级提示客户端模块说明符 */
export function upgradePromptClientSpecifier(): string {
  return upgradePromptClientSpecifierFromUrl(
    new URL("./upgrade-prompt-client.ts", import.meta.url).href,
  );
}

/** 防御：生成入口前再次去掉 file:// 与远程 URL */
export function toBundledUpgradePromptSpecifier(specifier: string): string {
  const trimmed = specifier.trim();
  if (trimmed.startsWith("file:")) {
    return fromFileUrl(trimmed).replaceAll("\\", "/");
  }
  if (trimmed.startsWith("http:") || trimmed.startsWith("https:")) {
    return UPGRADE_PROMPT_PACKAGE_SPECIFIER;
  }
  return trimmed;
}

/** 渲染引擎对应的 @dreamer/render 客户端适配路径（与 generateStaticClientEntry 一致） */
const ENGINE_RENDER_ADAPTER: Record<string, string> = {
  preact: "@dreamer/render/client/preact",
  react: "@dreamer/render/client/react",
  view: "@dreamer/render/client/view",
};

/** View 引擎按 renderMode 的适配路径：csr 用 view-csr；hybrid/ssr/ssg 用 view-hybrid（现仅从中取 buildViewTree，激活路径为 view 的 mount/insert） */
const VIEW_ADAPTER_BY_MODE: Record<ClientDepRenderMode, string> = {
  csr: "@dreamer/render/client/view-csr",
  hybrid: "@dreamer/render/client/view-hybrid",
  ssr: "@dreamer/render/client/view-hybrid",
  ssg: "@dreamer/render/client/view-hybrid",
};

/** 渲染模式：csr 仅客户端渲染；hybrid/ssr/ssg 均需客户端 hydrate，故 view 用 hybrid 入口 */
export type ClientDepRenderMode = "csr" | "hybrid" | "ssr" | "ssg";

/**
 * 生成 ROUTE_LOADERS 的 key 与 `import(\`./routes/...\`)` 相对段。
 * 必须以 `fullPath` + `routesDirPath` 用 {@link extractComponentPathFromRouteFile} 收束，
 * 不得单独信任 `componentPath`（Windows 上曾被写成整段 `D:/...`）。
 * 已提取串若仍带盘符或起始于 `/`（整段绝对路径作 key）则丢弃，并用
 * {@link subpathFromRoutesDirMarker} 作最后手段；**禁止**在兜底处把 `D:/...` 写进源码。
 */
function looksLikeAbsoluteRouteKey(s: string): boolean {
  const n = s.replace(/\\/g, "/").trim();
  if (!n) return true;
  if (n.startsWith("/")) return true;
  if (/^[A-Za-z]:\//.test(n) || n.startsWith("\\\\") || n.startsWith("//")) {
    return true;
  }
  return false;
}

function isUnderHostRoutesDir(
  routesDirPath: string,
  fullPath: string,
): boolean {
  const root = routesDirPath.replace(/\\/g, "/").replace(/\/$/, "");
  let full = fullPath.replace(/\\/g, "/");
  if (full.startsWith("file://")) {
    try {
      full = decodeURIComponent(new URL(full).pathname);
      if (full.match(/^\/[A-Za-z]:/)) full = full.slice(1);
    } catch {
      return false;
    }
  }
  if (!root || !full) return false;
  const r = root.toLowerCase();
  const f = full.toLowerCase();
  return f === r || f.startsWith(`${r}/`);
}

/** ROUTE_LOADERS key for a host or plugin page. Exported for unit tests. */
export function routeLoaderKeyForClientDep(
  routesDirPath: string,
  c: RouteComponentInfo,
): string {
  const remote = isRemotePluginModuleSpecifier(c.fullPath) ||
    isRemotePluginModuleSpecifier(c.clientFullPath ?? "");
  const hostFile = isUnderHostRoutesDir(routesDirPath, c.fullPath) ||
    isUnderHostRoutesDir(routesDirPath, c.clientFullPath ?? "");
  // Plugin pages live outside the host routes dir. Trust meta.component —
  // extractComponentPathFromRouteFile would otherwise cut on a package-local
  // "/routes/" folder (e.g. plugins/src/rbac/routes/assign/index.tsx → assign/index).
  if (remote || !hostFile) {
    const cp = c.componentPath.replace(/\\/g, "/");
    if (cp && !looksLikeAbsoluteRouteKey(cp)) return cp;
  }
  const fromFull = extractComponentPathFromRouteFile(
    routesDirPath,
    c.fullPath,
  );
  if (fromFull && !looksLikeAbsoluteRouteKey(fromFull)) {
    return fromFull;
  }
  const cp = c.componentPath.replace(/\\/g, "/");
  if (cp && !looksLikeAbsoluteRouteKey(cp)) {
    return cp;
  }
  {
    const fromMarker = subpathFromRoutesDirMarker(c.fullPath);
    if (fromMarker && !looksLikeAbsoluteRouteKey(fromMarker)) {
      return fromMarker;
    }
  }
  {
    const fromMarkerCp = subpathFromRoutesDirMarker(c.componentPath);
    if (fromMarkerCp && !looksLikeAbsoluteRouteKey(fromMarkerCp)) {
      return fromMarkerCp;
    }
  }
  return "index";
}

/**
 * Import specifier for a ROUTE_LOADERS entry.
 * Host pages stay as `./routes/<key>.tsx` (resolved next to client.dep.tsx).
 * Remote plugin pages (jsr.io / jsr:) become a bare package+subpath
 * (`@scope/name/src/...`); never write `jsr:` or `https://jsr.io/...`.
 * Local plugin pages outside the host routes dir keep their file path.
 */
export function clientRouteImportSpecifier(
  routesDirPath: string,
  c: RouteComponentInfo,
  key: string,
  routeExt = ".tsx",
): string {
  const full = (c.clientFullPath || c.fullPath || "").replace(/\\/g, "/");
  const pkg = toRemotePluginPackageSpecifier(full);
  if (pkg) return pkg;
  if (isRemotePluginModuleSpecifier(full)) {
    throw new Error(
      `Cannot resolve plugin page module to a package specifier: ${full}`,
    );
  }
  const root = routesDirPath.replace(/\\/g, "/").replace(/\/$/, "");
  const isRemote = full.startsWith("file://");
  const isAbs = full.startsWith("/") || /^[A-Za-z]:\//.test(full) ||
    isRemote;
  if (
    isAbs &&
    (isRemote || (root && full !== root && !full.startsWith(`${root}/`)))
  ) {
    return full;
  }
  return `./routes/${key}${routeExt}`;
}

/**
 * 生成 client.dep.tsx 内容（路由加载器、缓存、HMR CSS、loadLayouts、loadPageModule、renderNotFound、renderError、setupHydrationRouterAndHmr 等）
 * 此文件每次构建/启动都会重新生成；client.tsx 仅不存在时生成，便于用户修改入口逻辑。
 *
 * 注意：客户端 loadLayouts 仅加载 _layout，不加载 _app。_app 是服务端文档根（输出 html/body），容器 #app 在其内部，
 * 故 hydrate/CSR 只需 Layout(Page)，否则会将 App 渲染进容器导致嵌套 html/body 或 hydrate 不匹配。
 *
 * View 引擎按 renderMode 区分：csr 用 @dreamer/render/client/view-csr（仅 **buildViewTree**；
 * 首屏与路由由 **mount/insert** 接管，不调用 **renderCSR**）；hybrid/ssr/ssg 用
 * @dreamer/render/client/view-hybrid（同样仅 **buildViewTree**）。
 * 客户端根挂载与 @dreamer/view 一致：默认 `mount(() => () => …, container)`；
 * 当 `__DWEB_MISMATCH_MODE__` 为 `continue`|`assert` 时首屏改走 `hydrate(..., { mismatchMode })`。
 *
 * @param engine 渲染引擎（用于 hydrate/renderCSR 导入及 setupHydrationRouterAndHmr）
 * @param components 路由组件列表
 * @param routesDirPath 与 {@link getRouteClientManifest} 中一致的 routes 绝对路径
 * @param hasLayout 是否存在 _layout 文件
 * @param hmrCssEntries 开发态 HMR CSS 配置
 * @param renderMode 渲染模式（view 时用于选择 view/csr 或 view/hybrid）
 * @param routeLayoutKeys 可选，路由路径 -> 布局 key 链（支持嵌套布局）；有则生成 loadLayouts(pathname)
 * @param isDev 是否为 DEV 构建；view+DEV 时零调用注入 DevTools overlay（prod 不引入）
 * @returns client.dep.tsx 的完整源码
 */
export function generateClientDepContent(
  engine: "react" | "preact" | "view",
  components: RouteComponentInfo[],
  routesDirPath: string,
  hasLayout: boolean,
  hmrCssEntries: Array<{ url: string; styleId: string }>,
  renderMode: ClientDepRenderMode = "hybrid",
  routeLayoutKeys?: Record<string, string[]>,
  /** 仅 DEV 构建为 true；prod／build 不得静态 import overlay */
  isDev: boolean = false,
  /** When true, include `_404` in ROUTE_LOADERS and prefer it in renderNotFound */
  has404: boolean = false,
  /** When true, include `_500` in ROUTE_LOADERS and prefer it in renderError */
  has500: boolean = false,
  /** 为 true 时在生成的入口中启动升级提示 */
  enableUpgradePrompt: boolean = false,
  /** 升级提示客户端的打包说明符；缺省时按运行中的模块解析，并去掉远程 URL */
  upgradePromptSpecifier?: string,
  /** route.path -> nearest _loading import key (e.g. admin/_loading) */
  routeLoadingKeys?: Record<string, string>,
  /** render.loading === true enables #dweb-loading-overlay on client navigations. Default false. */
  loadingEnabled: boolean = false,
  /** render.preload config (boolean or serialized object). Default off. */
  preloadConfig: boolean | {
    enabled: boolean;
    depth?: number;
    routes?: Array<string | { source: string; flags: string }>;
    exclude?: Array<string | { source: string; flags: string }>;
    concurrency?: number;
  } = false,
): string {
  const useNestedLayouts = Boolean(
    routeLayoutKeys && Object.keys(routeLayoutKeys).length > 0,
  );
  const routeLoadingKeysJson = JSON.stringify(routeLoadingKeys ?? {});
  const _preloadCfg = typeof preloadConfig === "boolean"
    ? { enabled: preloadConfig }
    : (preloadConfig ?? { enabled: false });
  const preloadConfigJson = JSON.stringify(_preloadCfg);
  const adapterImport = ENGINE_RENDER_ADAPTER[engine] ??
    "@dreamer/render/client/preact";
  const isViewEngine = engine === "view";
  /** view + csr：从 view-csr 仅取 buildViewTree；view + hybrid|ssr|ssg：从 view-hybrid 取 buildViewTree；激活与路由均由主包 `mount` + 函数子，不导入 renderCSR */
  const viewAdapterPath = isViewEngine
    ? VIEW_ADAPTER_BY_MODE[renderMode]
    : adapterImport;
  /**
   * View 客户端：仅从主包 `@dreamer/view` 导入 `createSignal`、`mount`、`Signal`（不再使用已移除的
   * `@dreamer/view/hybrid`、`@dreamer/view/csr` 等子路径，避免 esbuild 解析失败）。
   */
  const renderAdapterImport = isViewEngine
    ? `import { buildViewTree } from "${viewAdapterPath}";
import { createSignal, hydrate, mount, type Signal } from "@dreamer/view";`
    : `import { hydrate, renderCSR } from "${adapterImport}";`;
  /**
   * view + DEV：对齐 view prepareDevBuild 的零调用浮标挂载。
   * 仅生成期 isDev 时静态 import overlay；prod／build 路径不得带入。
   */
  const viewDevtoolsBoot = isViewEngine && isDev
    ? `import { mountDevtoolsOverlay } from "@dreamer/view/devtools/overlay";

${$tr("generatedClient.c056")}
(globalThis as { VIEW_DEV?: boolean }).VIEW_DEV = true;
(function __dwebBootViewDevtools() {
  function mountSafe() {
    try {
      mountDevtoolsOverlay();
    } catch (err) {
      console.warn("[dweb] View DevTools overlay failed to mount:", err);
    }
  }
  if (typeof document === "undefined") return;
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountSafe, { once: true });
  } else {
    mountSafe();
  }
})();
`
    : "";
  /** API 路由（api/ 下）仅服务端使用，不加入 ROUTE_LOADERS，避免客户端 bundle 解析 .ts 或错误引用 */
  const pageComponents = components.filter(
    (c) => !routeLoaderKeyForClientDep(routesDirPath, c).startsWith("api/"),
  );
  const routeExt = ".tsx";
  const routeLoadersBase = pageComponents
    .map((c) => {
      const k = routeLoaderKeyForClientDep(routesDirPath, c);
      const spec = clientRouteImportSpecifier(routesDirPath, c, k, routeExt);
      return `  ${JSON.stringify(k)}: () => import(${JSON.stringify(spec)}),`;
    })
    .join("\n");
  const notFoundLoaderLine = has404
    ? `  "_404": () => import("./routes/_404${routeExt}"),`
    : "";
  const error500LoaderLine = has500
    ? `  "_500": () => import("./routes/_500${routeExt}"),`
    : "";
  const specialLoaderLines = [notFoundLoaderLine, error500LoaderLine].filter(
    Boolean,
  ).join("\n");
  const routeLoaders = specialLoaderLines
    ? (routeLoadersBase
      ? `${routeLoadersBase}\n${specialLoaderLines}`
      : specialLoaderLines)
    : routeLoadersBase;

  const layoutExt = ".tsx";
  const routeLayoutKeysJson = useNestedLayouts && routeLayoutKeys
    ? JSON.stringify(routeLayoutKeys)
    : "{}";
  /** 嵌套布局时 loadLayouts 接收 match，由调用方传入 router.match(pathname) 或当前 match */
  const loadLayoutsArgInit = useNestedLayouts
    ? 'router.match((typeof _win.location !== "undefined" && _win.location?.pathname) ? _win.location.pathname : "/")'
    : "";
  const loadLayoutsCallInit = useNestedLayouts
    ? `loadLayouts(${loadLayoutsArgInit})`
    : "loadLayouts()";
  const loadLayoutsCallRender = useNestedLayouts
    ? "loadLayouts(match)"
    : "loadLayouts()";
  const layoutCode = useNestedLayouts
    ? `
${$tr("generatedClient.c095")}
const ROUTE_LAYOUT_KEYS: Record<string, string[]> = ${routeLayoutKeysJson};

export async function loadLayouts(match: { route: { path?: string } } | null): Promise<LayoutComponent[]> {
  if (!match) return [];
  const pathKey = match.route?.path ?? "";
  const keys = ROUTE_LAYOUT_KEYS[pathKey] ?? ROUTE_LAYOUT_KEYS["/"] ?? [];
  const result: LayoutComponent[] = [];
  let inheritBreakIndex = -1;
  for (let i = 0; i < keys.length; i++) {
    try {
      const mod = await import("./routes/" + keys[i] + "${layoutExt}");
      const C = mod?.default ?? mod?.Layout;
      if (C && (typeof C === "function" || typeof C === "object")) result.push({ component: C, props: {} });
      if ((mod as Record<string, unknown>)?.inheritLayout === false) inheritBreakIndex = i;
    } catch (e) {
      console.warn(${
      JSON.stringify($tr("client.layoutLoadFailed"))
    }, keys[i], e);
    }
  }
  return inheritBreakIndex >= 0 ? result.slice(inheritBreakIndex) : result;
}

export function clearLayoutCache(): void { /* no-op for nested */ }`
    : hasLayout
    ? `
let cachedLayouts: LayoutComponent[] | null = null;

export async function loadLayouts(_pathname?: string): Promise<LayoutComponent[]> {
  if (cachedLayouts) return cachedLayouts;
  try {
    const LayoutModule = await import("./routes/_layout${layoutExt}");
    const LayoutComponent = LayoutModule?.default ?? LayoutModule?.Layout;
    if (LayoutComponent && (typeof LayoutComponent === "function" || typeof LayoutComponent === "object")) {
      cachedLayouts = [{ component: LayoutComponent, props: {} }];
      return cachedLayouts;
    }
    console.warn(${JSON.stringify($tr("client.layoutDefaultExport"))});
  } catch (error) {
    console.warn(${JSON.stringify($tr("client.layoutLoadFailed"))}, error);
  }
  cachedLayouts = [];
  return cachedLayouts;
}

/** ${$tr("generatedClient.c140")} */
export function clearLayoutCache(): void {
  cachedLayouts = null;
}`
    : `
let cachedLayouts: LayoutComponent[] | null = null;

export async function loadLayouts(_pathname?: string): Promise<LayoutComponent[]> {
  return [];
}

export function clearLayoutCache(): void {
  cachedLayouts = null;
}`;

  const routeLoadingHelpersCode = `
/** ${$tr("generatedClient.c130")} */
const ROUTE_LOADING_KEYS: Record<string, string> = ${routeLoadingKeysJson};
let _dwebLoadingUnmount: (() => void) | null = null;
function _dwebEnsureLoadingStyles(): void {
  if (typeof document === "undefined") return;
  if (document.getElementById("dweb-loading-styles")) return;
  const s = document.createElement("style");
  s.id = "dweb-loading-styles";
  s.textContent = "#dweb-loading-overlay{position:fixed;inset:0;z-index:99999;display:flex;justify-content:center;align-items:center;background:transparent;font-family:system-ui,sans-serif;transition:opacity .15s ease-out}#dweb-loading-overlay.dweb-loading-done{opacity:0;pointer-events:none}.dweb-spinner{width:40px;height:40px;border:3px solid #e5e7eb;border-top:3px solid #3b82f6;border-radius:50%;animation:dweb-spin .8s linear infinite}@keyframes dweb-spin{0%{transform:rotate(0deg)}100%{transform:rotate(360deg)}}";
  document.head.appendChild(s);
}
function _dwebHideRouteLoading(force?: boolean): void {
  if (_dwebLoadingHoldUntilData && force !== true) return;
  _dwebLoadingHoldUntilData = false;
  _dwebPtLoadingToken++;
  if (_dwebLoadingUnmount) {
    try { _dwebLoadingUnmount(); } catch { /* ignore */ }
    _dwebLoadingUnmount = null;
  }
  if (typeof document === "undefined") return;
  const el = document.getElementById("dweb-loading-overlay");
  if (!el) return;
  el.style.pointerEvents = "none";
  el.setAttribute("aria-hidden", "true");
  el.classList.add("dweb-loading-done");
  let done = false;
  const finish = (): void => {
    if (done) return;
    done = true;
    if (el.isConnected) el.remove();
  };
  el.addEventListener("transitionend", finish, { once: true });
  if (typeof setTimeout === "function") setTimeout(finish, 200);
  else finish();
}
function _dwebFinishRouteLoading(): void {
  if (_dwebLoadingHoldUntilData) return;
  _dwebHideRouteLoading(true);
  try { (globalThis as DwebGlobal).__DWEB_ON_READY__?.(); } catch { /* ignore */ }
}
let _dwebPtLoadingToken = 0;
let _dwebPtAnimActive = false;
let _dwebLoadingHoldUntilData = false;
const _dwebDataStore = new BrowserStorage({ adapter: "localStorage" });
const _DWEB_DATA_CACHE_PREFIX = "dweb:__data:";
type _DwebCachedNavProps = {
  params?: Record<string, string>;
  query?: Record<string, string>;
  layoutData?: unknown[];
  data?: unknown;
  metadata?: Record<string, unknown>;
  metadataTagsHtml?: string;
  metadataTitleHtml?: string;
};
async function _dwebReadDataCache(routeKey: string): Promise<_DwebCachedNavProps | null> {
  try {
    const v = await _dwebDataStore.get<_DwebCachedNavProps>(_DWEB_DATA_CACHE_PREFIX + routeKey);
    if (v && typeof v === "object") return v;
  } catch { /* ignore quota / private mode */ }
  return null;
}
async function _dwebWriteDataCache(routeKey: string, props: _DwebCachedNavProps): Promise<void> {
  try {
    await _dwebDataStore.set(_DWEB_DATA_CACHE_PREFIX + routeKey, props);
  } catch { /* ignore quota / private mode */ }
}

function _dwebPtSuppressLoading(): void {
  _dwebPtAnimActive = true;
}
function _dwebPtReleaseLoading(): void {
  _dwebPtAnimActive = false;
}
/** ${$tr("generatedClient.c141")} */
const _dwebLoadingEnabledBuilt = ${loadingEnabled ? "true" : "false"};
function _dwebIsLoadingEnabled(): boolean {
  const flag = typeof globalThis !== "undefined" ? (globalThis as DwebGlobal).__DWEB_LOADING__ : undefined;
  return typeof flag === "boolean" ? flag : _dwebLoadingEnabledBuilt;
}
let _dwebLoadingModulesPreloaded = false;
const _dwebLoadingModuleCache: Record<string, Record<string, unknown>> = {};
function _dwebPreloadLoadingModules(): void {
  if (_dwebLoadingModulesPreloaded) return;
  if (!_dwebIsLoadingEnabled()) return;
  _dwebLoadingModulesPreloaded = true;
  const keys = Array.from(new Set(Object.values(ROUTE_LOADING_KEYS).filter(Boolean)));
  for (let i = 0; i < keys.length; i++) {
    const _lk = keys[i];
    void import("./routes/" + _lk + ".tsx").then((mod) => {
      _dwebLoadingModuleCache[_lk] = mod as Record<string, unknown>;
    }).catch(() => {});
  }
}
/** ${$tr("generatedClient.c142")} */
const _dwebPreloadConfigBuilt = ${preloadConfigJson} as {
  enabled: boolean;
  depth?: number;
  routes?: Array<string | { source: string; flags: string }>;
  exclude?: Array<string | { source: string; flags: string }>;
  concurrency?: number;
};
function _dwebGetPreloadConfig(): typeof _dwebPreloadConfigBuilt {
  const flag = typeof globalThis !== "undefined" ? (globalThis as DwebGlobal).__DWEB_PRELOAD__ : undefined;
  if (flag === true) return { enabled: true };
  if (flag === false) return { enabled: false };
  if (flag && typeof flag === "object" && typeof (flag as { enabled?: unknown }).enabled === "boolean") {
    return flag as typeof _dwebPreloadConfigBuilt;
  }
  return _dwebPreloadConfigBuilt;
}
function _dwebIsPreloadEnabled(): boolean {
  const cfg = _dwebGetPreloadConfig();
  if (cfg.enabled !== true) return false;
  const hasRoutes = Array.isArray(cfg.routes) && cfg.routes.length > 0;
  if (hasRoutes) return true;
  // ${$tr("generatedClient.c143")}
  // ${$tr("generatedClient.c144")}
  if (typeof cfg.depth === "number") return false;
  if (Array.isArray(cfg.exclude) && cfg.exclude.length > 0) return false;
  if (typeof cfg.concurrency === "number") return false;
  return true;
}
let _dwebRoutePreloadStarted = false;
function _dwebNormPreloadPath(path: string | null | undefined): string {
  if (path == null) return "/";
  let s = String(path).trim().replace(/\\\\+/g, "/");
  if (!s) return "/";
  if (!s.startsWith("/")) s = "/" + s;
  if (s.length > 1 && s.endsWith("/")) s = s.replace(/\\/+$/, "");
  return s || "/";
}
function _dwebRoutePathDepth(path: string | null | undefined): number {
  const n = _dwebNormPreloadPath(path);
  if (n === "/") return 0;
  return n.split("/").filter((seg) => seg.length > 0).length;
}
function _dwebRevivePreloadPattern(pattern: string | { source: string; flags: string } | RegExp): string | RegExp {
  if (typeof pattern === "string") return pattern;
  if (pattern instanceof RegExp) return pattern;
  return new RegExp(pattern.source, pattern.flags ?? "");
}
function _dwebMatchPreloadPattern(pattern: string | { source: string; flags: string } | RegExp, routePath: string): boolean {
  const path = _dwebNormPreloadPath(routePath);
  const revived = _dwebRevivePreloadPattern(pattern);
  if (revived instanceof RegExp) return revived.test(path);
  const pat = _dwebNormPreloadPath(revived);
  if (pat === "/*") return true;
  if (!pat.includes("*")) return pat === path;
  const patSegs = pat === "/" ? [] : pat.split("/").filter((s) => s.length > 0);
  const pathSegs = path === "/" ? [] : path.split("/").filter((s) => s.length > 0);
  if (patSegs.length !== pathSegs.length) return false;
  for (let i = 0; i < patSegs.length; i++) {
    if (patSegs[i] === "*") continue;
    if (patSegs[i] !== pathSegs[i]) return false;
  }
  return true;
}
function _dwebMatchesAnyPreloadPattern(patterns: Array<string | { source: string; flags: string }> | undefined, routePath: string): boolean {
  if (!patterns || patterns.length === 0) return false;
  for (const p of patterns) {
    if (_dwebMatchPreloadPattern(p, routePath)) return true;
  }
  return false;
}
function _dwebHasPreloadPathFilters(cfg: typeof _dwebPreloadConfigBuilt): boolean {
  if (typeof cfg.depth === "number") return true;
  if (Array.isArray(cfg.routes) && cfg.routes.length > 0) return true;
  if (Array.isArray(cfg.exclude) && cfg.exclude.length > 0) return true;
  return false;
}
function _dwebNormPreloadComponentKey(component: string | null | undefined): string {
  if (component == null) return "";
  const s = String(component).trim();
  if (!s) return "";
  return s.replace(/\\\\+/g, "/").replace(/^\\.\\//, "").replace(/\\.(tsx?|jsx?)$/i, "").trim();
}
function _dwebRouteKeysToPreload(loaderKeys: string[], currentComponent?: string | null): string[] {
  const skip = new Set<string>();
  const raw = _dwebNormPreloadComponentKey(currentComponent);
  if (raw) {
    skip.add(raw);
    skip.add(raw.toLowerCase());
  }
  const out: string[] = [];
  for (const key of loaderKeys) {
    if (!key) continue;
    if (key.startsWith("api/") || key === "api") continue;
    if (skip.has(key) || skip.has(key.toLowerCase())) continue;
    out.push(key);
  }
  return out;
}
function _dwebSelectPreloadKeys(
  loaderKeys: string[],
  routeEntries: Array<{ path: string; component: string }>,
  currentComponent: string | null | undefined,
  cfg: typeof _dwebPreloadConfigBuilt,
): string[] {
  if (!cfg.enabled) return [];
  if (!_dwebHasPreloadPathFilters(cfg)) {
    return _dwebRouteKeysToPreload(loaderKeys, currentComponent);
  }
  const skip = new Set<string>();
  const raw = _dwebNormPreloadComponentKey(currentComponent);
  if (raw) {
    skip.add(raw);
    skip.add(raw.toLowerCase());
  }
  const loaderSet = new Set(loaderKeys.map((k) => String(k).trim()).filter(Boolean));
  const hasRoutesFilter = Array.isArray(cfg.routes) && cfg.routes.length > 0;
  const hasExclude = Array.isArray(cfg.exclude) && cfg.exclude.length > 0;
  const depth = typeof cfg.depth === "number" ? cfg.depth : undefined;
  const picked: string[] = [];
  const seen = new Set<string>();
  const tryAdd = (component: string, pathForMatch: string): void => {
    const key = _dwebNormPreloadComponentKey(component);
    if (!key) return;
    if (key.startsWith("api/") || key === "api") return;
    if (skip.has(key) || skip.has(key.toLowerCase())) return;
    if (!loaderSet.has(key)) return;
    if (depth != null && _dwebRoutePathDepth(pathForMatch) > depth) return;
    if (hasRoutesFilter && !_dwebMatchesAnyPreloadPattern(cfg.routes, pathForMatch)) {
      if (!(key === "_404" || key === "_500") || !_dwebMatchesAnyPreloadPattern(cfg.routes, key)) return;
    }
    if (hasExclude) {
      if (
        _dwebMatchesAnyPreloadPattern(cfg.exclude, pathForMatch) ||
        ((key === "_404" || key === "_500") && _dwebMatchesAnyPreloadPattern(cfg.exclude, key))
      ) return;
    }
    if (seen.has(key)) return;
    seen.add(key);
    picked.push(key);
  };
  for (const entry of routeEntries) {
    if (!entry) continue;
    tryAdd(entry.component, _dwebNormPreloadPath(entry.path));
  }
  if (hasRoutesFilter) {
    for (const special of ["_404", "_500"]) {
      if (!loaderSet.has(special)) continue;
      const asPath = "/" + special;
      const explicit = (cfg.routes || []).some((pat) => {
        const revived = _dwebRevivePreloadPattern(pat);
        if (typeof revived === "string") {
          const n = _dwebNormPreloadPath(revived);
          if (n === "/*") return false;
        }
        return _dwebMatchPreloadPattern(pat, asPath) || _dwebMatchPreloadPattern(pat, special);
      });
      if (!explicit) continue;
      tryAdd(special, asPath);
    }
  }


  return picked;
}
function _dwebResolvePreloadConcurrency(concurrency: number | null | undefined): number {
  if (typeof concurrency === "number" && Number.isFinite(concurrency) && concurrency > 0) {
    return Math.floor(concurrency);
  }
  return Number.POSITIVE_INFINITY;
}
function _dwebPreloadWithConcurrency(keys: string[], concurrency: number | undefined): Promise<void> {
  if (keys.length === 0) return Promise.resolve();
  const limit = Math.min(_dwebResolvePreloadConcurrency(concurrency), keys.length);
  let next = 0;
  const run = async (): Promise<void> => {
    while (next < keys.length) {
      const index = next++;
      const key = keys[index]!;
      try { await loadPageModule(key); } catch { /* ${
    $tr("generatedClient.c145")
  } */ }
    }
  };
  const runners: Promise<void>[] = [];
  for (let i = 0; i < limit; i++) runners.push(run());
  return Promise.all(runners).then(() => undefined);
}
function _dwebPreloadOtherRoutes(currentComponent?: string | null): void {
  const cfg = _dwebGetPreloadConfig();
  if (!cfg.enabled) return;
  if (_dwebRoutePreloadStarted) return;
  _dwebRoutePreloadStarted = true;
  const routes = (typeof globalThis !== "undefined" ? (globalThis as DwebGlobal).__DWEB_ROUTES__ : undefined) || [];
  const keys = _dwebSelectPreloadKeys(
    Object.keys(ROUTE_LOADERS),
    routes.map((r) => ({ path: r.path, component: r.component })),
    currentComponent,
    cfg,
  );
  void _dwebPreloadWithConcurrency(keys, cfg.concurrency);
}
/** ${$tr("generatedClient.c146")} */
function _dwebScheduleRoutePreload(currentComponent?: string | null): void {
  if (!_dwebIsPreloadEnabled()) return;
  const run = () => { _dwebPreloadOtherRoutes(currentComponent); };
  if (typeof setTimeout === "function") setTimeout(run, 0);
  else run();
}
async function _dwebMountLoadingContent(_key: string, el: HTMLElement, mod: Record<string, unknown>): Promise<void> {
  const C = mod?.default ?? mod?.Loading;
  if (!C) {
    el.innerHTML = '<div class="dweb-spinner"></div>';
    return;
  }
  el.innerHTML = "";
  ${
    isViewEngine
      ? `_dwebLoadingUnmount = mount(() => () => (typeof C === "function" ? (C as (p: Record<string, unknown>) => unknown)({}) : C), el);`
      : `const _lr = await renderCSR({ engine, component: C, container: "#dweb-loading-overlay", props: {}, debug: false });
    _dwebLoadingUnmount = _lr?.unmount ?? null;`
  }
}
async function _dwebShowRouteLoading(match: { route?: { path?: string } } | null): Promise<void> {
  if (typeof document === "undefined" || !match) return;
  if (!_dwebIsLoadingEnabled()) return;
  const _ptToken = ++_dwebPtLoadingToken;
  _dwebEnsureLoadingStyles();
  const pathKey = match.route?.path ?? "";
  const key = ROUTE_LOADING_KEYS[pathKey] || ROUTE_LOADING_KEYS["/"] || "";
  // ${$tr("generatedClient.c147")}
  const ensureEl = (): HTMLElement => {
    let el = document.getElementById("dweb-loading-overlay") as HTMLElement | null;
    if (!el) {
      el = document.createElement("div");
      el.id = "dweb-loading-overlay";
      el.setAttribute("aria-hidden", "true");
      document.body.appendChild(el);
    } else {
      el.classList.remove("dweb-loading-done");
      el.style.pointerEvents = "";
    }
    if (_dwebLoadingUnmount) {
      try { _dwebLoadingUnmount(); } catch { /* ignore */ }
      _dwebLoadingUnmount = null;
    }
    return el;
  };
  if (!key) {
    const el = ensureEl();
    el.innerHTML = '<div class="dweb-spinner"></div>';
    return;
  }
  try {
    let mod = _dwebLoadingModuleCache[key];
    if (!mod) {
      mod = await import("./routes/" + key + ".tsx") as Record<string, unknown>;
      if (_ptToken !== _dwebPtLoadingToken) return;
      _dwebLoadingModuleCache[key] = mod;
    }
    if (_ptToken !== _dwebPtLoadingToken) return;
    const el = ensureEl();
    await _dwebMountLoadingContent(key, el, mod);
    if (_ptToken !== _dwebPtLoadingToken) {
      if (_dwebLoadingUnmount) {
        try { _dwebLoadingUnmount(); } catch { /* ignore */ }
        _dwebLoadingUnmount = null;
      }
      if (el.isConnected) el.remove();
    }
  } catch {
    if (_ptToken !== _dwebPtLoadingToken) return;
    const el = ensureEl();
    el.innerHTML = '<div class="dweb-spinner"></div>';
  }
}
`;
  /**
   * Client navigation class deferral: html/body class changes made before the next page is
   * rendered (app click handler before navigate, or afterRoute, which the router runs before
   * onRouteChange renders) are reverted to the class from before the navigation. The latest
   * class the app asked for is remembered and applied when the new page is rendered.
   * The stable class is sampled once per frame while idle and at pointerdown/keydown/click
   * capture (before app handlers), because a pre-navigate class change happens in the same
   * task as history.pushState.
   */
  const pageBackgroundHoldHelpersCode = `
type _DwebClsSnap = { html: string | null; body: string | null };
let _dwebClsStable: _DwebClsSnap | null = null;
let _dwebClsHolding = false;
let _dwebClsWanted: _DwebClsSnap | null = null;
let _dwebClsRestoring = false;
let _dwebClsObserver: MutationObserver | null = null;
let _dwebClsLastPath = "";
function _dwebClsPathKey(): string {
  if (typeof location === "undefined") return "";
  return (location.pathname || "/") + (location.search || "");
}
function _dwebClsRead(): _DwebClsSnap | null {
  if (typeof document === "undefined" || !document.body || !document.documentElement) return null;
  return {
    html: document.documentElement.getAttribute("class"),
    body: document.body.getAttribute("class"),
  };
}
function _dwebClsSample(): void {
  if (_dwebClsHolding) return;
  const s = _dwebClsRead();
  if (s) _dwebClsStable = s;
}
function _dwebClsWrite(el: Element, value: string | null): void {
  if (value === null) el.removeAttribute("class");
  else el.setAttribute("class", value);
}
/** ${$tr("generatedClient.c149")} */
function _dwebClsRevertEarlyChanges(): void {
  if (!_dwebClsHolding || !document.body) return;
  const base = _dwebClsStable;
  if (!base) return;
  const html = document.documentElement;
  const body = document.body;
  const curHtml = html.getAttribute("class");
  const curBody = body.getAttribute("class");
  if (curHtml === base.html && curBody === base.body) return;
  _dwebClsWanted = { html: curHtml, body: curBody };
  _dwebClsRestoring = true;
  try {
    if (curHtml !== base.html) _dwebClsWrite(html, base.html);
    if (curBody !== base.body) _dwebClsWrite(body, base.body);
  } finally {
    _dwebClsRestoring = false;
  }
}
function _dwebClsBeginHold(): void {
  if (typeof document === "undefined" || !document.body) return;
  if (!_dwebClsStable) _dwebClsStable = _dwebClsRead();
  if (!_dwebClsHolding) {
    _dwebClsHolding = true;
    _dwebClsWanted = null;
    if (!_dwebClsObserver && typeof MutationObserver === "function") {
      _dwebClsObserver = new MutationObserver(() => {
        if (_dwebClsRestoring) return;
        _dwebClsRevertEarlyChanges();
      });
    }
    if (_dwebClsObserver) {
      _dwebClsObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
      _dwebClsObserver.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    }
  }
  // ${$tr("generatedClient.c150")}
  _dwebClsRevertEarlyChanges();
}
/**
 * ${$tr("generatedClient.c151")}
 */
function _dwebReleasePageBackground(): void {
  if (!_dwebClsHolding) return;
  _dwebApplyDeferredPageClass();
}
function _dwebApplyDeferredPageClass(): void {
  if (!_dwebClsHolding) return;
  _dwebClsHolding = false;
  if (_dwebClsObserver) {
    _dwebClsObserver.disconnect();
    // ${$tr("generatedClient.c152")}
    _dwebClsObserver.takeRecords();
  }
  const wanted = _dwebClsWanted;
  _dwebClsWanted = null;
  if (wanted && document.body) {
    if (document.documentElement.getAttribute("class") !== wanted.html) {
      _dwebClsWrite(document.documentElement, wanted.html);
    }
    if (document.body.getAttribute("class") !== wanted.body) {
      _dwebClsWrite(document.body, wanted.body);
    }
  }
  _dwebClsSample();
}
function _dwebClsOnHistoryChange(): void {
  const now = _dwebClsPathKey();
  if (now === _dwebClsLastPath) return;
  _dwebClsLastPath = now;
  _dwebClsBeginHold();
}
(function _dwebInstallPageClassDeferral(): void {
  if (typeof window === "undefined" || typeof document === "undefined" || typeof history === "undefined") return;
  const g = globalThis as unknown as { __DWEB_BG_HOLD_INSTALLED__?: boolean };
  if (g.__DWEB_BG_HOLD_INSTALLED__) return;
  g.__DWEB_BG_HOLD_INSTALLED__ = true;
  _dwebClsLastPath = _dwebClsPathKey();
  const startSampling = (): void => {
    _dwebClsSample();
    if (typeof requestAnimationFrame === "function") {
      const tick = (): void => {
        _dwebClsSample();
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  };
  if (document.body) startSampling();
  else document.addEventListener("DOMContentLoaded", startSampling, { once: true });
  for (const type of ["pointerdown", "mousedown", "touchstart", "keydown", "click"]) {
    document.addEventListener(type, () => { _dwebClsSample(); }, true);
  }
  const wrap = (name: "pushState" | "replaceState"): void => {
    const orig = history[name];
    if (typeof orig !== "function") return;
    history[name] = function (this: History, ...args: Parameters<History["pushState"]>) {
      const ret = orig.apply(this, args);
      _dwebClsOnHistoryChange();
      return ret;
    } as History["pushState"];
  };
  wrap("pushState");
  wrap("replaceState");
  globalThis.addEventListener("popstate", () => { _dwebClsOnHistoryChange(); }, true);
  // ${$tr("generatedClient.c153")}
  // ${$tr("generatedClient.c158")}
  const isRoot = (el: Element | null | undefined): boolean =>
    !!el && (el === document.documentElement || el === document.body);
  const afterChange = (el: Element | null | undefined): void => {
    if (_dwebClsHolding && !_dwebClsRestoring && isRoot(el)) _dwebClsRevertEarlyChanges();
  };
  // ${$tr("generatedClient.c154")}
  // ${$tr("generatedClient.c159")}
  const pendingRoot = (el: Element | null | undefined): el is Element =>
    _dwebClsHolding && !_dwebClsRestoring && isRoot(el);
  // ${$tr("generatedClient.c155")}
  const showIntended = (_el: Element): void => {
    const wanted = _dwebClsWanted;
    if (!wanted || !document.body) return;
    _dwebClsRestoring = true;
    try {
      const html = document.documentElement;
      if (html.getAttribute("class") !== wanted.html) _dwebClsWrite(html, wanted.html);
      if (document.body.getAttribute("class") !== wanted.body) {
        _dwebClsWrite(document.body, wanted.body);
      }
    } finally {
      _dwebClsRestoring = false;
    }
  };
  const listProto = typeof DOMTokenList === "function" ? DOMTokenList.prototype : null;
  const listOwner = typeof WeakMap === "function" ? new WeakMap<DOMTokenList, Element>() : null;
  if (listProto && listOwner && typeof Element === "function") {
    const classListDesc = Object.getOwnPropertyDescriptor(Element.prototype, "classList");
    if (classListDesc && typeof classListDesc.get === "function") {
      const origGet = classListDesc.get;
      Object.defineProperty(Element.prototype, "classList", {
        ...classListDesc,
        get: function (this: Element) {
          const list = origGet.call(this) as DOMTokenList;
          if (list && isRoot(this)) listOwner.set(list, this);
          return list;
        },
      });
    }
    for (const name of ["add", "remove", "toggle", "replace"] as const) {
      const orig = listProto[name] as unknown as (...a: unknown[]) => unknown;
      if (typeof orig !== "function") continue;
      Object.defineProperty(listProto, name, {
        configurable: true,
        writable: true,
        value: function (this: DOMTokenList, ...args: unknown[]) {
          const el = listOwner.get(this);
          if (pendingRoot(el)) showIntended(el);
          const ret = orig.apply(this, args);
          afterChange(el);
          return ret;
        },
      });
    }
    const valueDesc = Object.getOwnPropertyDescriptor(listProto, "value");
    if (valueDesc && valueDesc.set && valueDesc.get) {
      const origSet = valueDesc.set;
      Object.defineProperty(listProto, "value", {
        ...valueDesc,
        set: function (this: DOMTokenList, v: string) {
          origSet.call(this, v);
          afterChange(listOwner.get(this));
        },
      });
    }
  }
  if (typeof Element === "function") {
    const classDesc = Object.getOwnPropertyDescriptor(Element.prototype, "className");
    if (classDesc && classDesc.set && classDesc.get) {
      const origSet = classDesc.set;
      Object.defineProperty(Element.prototype, "className", {
        ...classDesc,
        set: function (this: Element, v: string) {
          origSet.call(this, v);
          afterChange(this);
        },
      });
    }
    const origSetAttribute = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function (this: Element, name: string, value: string): void {
      origSetAttribute.call(this, name, value);
      if (String(name).toLowerCase() === "class") afterChange(this);
    };
    const origRemoveAttribute = Element.prototype.removeAttribute;
    Element.prototype.removeAttribute = function (this: Element, name: string): void {
      origRemoveAttribute.call(this, name);
      if (String(name).toLowerCase() === "class") afterChange(this);
    };
  }
})();
`;

  const pageTransitionHelpersCode = `/** ${$tr("generatedClient.c131")} */` +
    "\n" +
    'type _DwebPtOpts = { type: string; durationMs: number; easing: string; origin?: string };\nfunction _dwebNormalizePt(raw: unknown): _DwebPtOpts {\n  if (raw == null || raw === "none") return { type: "none", durationMs: 0, easing: "ease" };\n  if (typeof raw === "string") {\n    const type = raw || "fade";\n    const spring = type === "spring";\n    return { type, durationMs: spring ? 480 : 320, easing: spring ? "cubic-bezier(0.22, 1.2, 0.36, 1)" : "cubic-bezier(0.22, 0.61, 0.36, 1)" };\n  }\n  const obj = raw as Record<string, unknown>;\n  const type = String(obj.type ?? obj.name ?? "fade");\n  const spring = type === "spring";\n  return {\n    type,\n    durationMs: typeof obj.durationMs === "number" ? obj.durationMs : (spring ? 480 : 320),\n    easing: typeof obj.easing === "string" ? obj.easing : (spring ? "cubic-bezier(0.22, 1.2, 0.36, 1)" : "cubic-bezier(0.22, 0.61, 0.36, 1)"),\n    origin: typeof obj.origin === "string" ? obj.origin : undefined,\n  };\n}\nlet _dwebPrevPagePt: unknown = undefined;\nfunction _dwebResolvePt(pageRaw: unknown): _DwebPtOpts {\n  const app = (typeof globalThis !== "undefined" ? (globalThis as DwebGlobal).__DWEB_TRANSITION__ : undefined);\n  if (pageRaw != null) return _dwebNormalizePt(pageRaw);\n  if (_dwebPrevPagePt != null) return _dwebNormalizePt(_dwebPrevPagePt);\n  return _dwebNormalizePt(app);\n}\nfunction _dwebEnsurePtStyles(): void {\n  if (typeof document === "undefined") return;\n  if (document.getElementById("dweb-page-transition-styles")) return;\n  const tpl = document.createElement("template");\n  tpl.innerHTML = "<style id=\\"dweb-page-transition-styles\\">\\n.dweb-pt-host{position:relative;isolation:isolate}\\n.dweb-pt-host.dweb-pt-front{z-index:1}\\n.dweb-pt-outgoing{position:fixed;inset:0;z-index:0;pointer-events:none;overflow:hidden}\\n.dweb-pt-outgoing.dweb-pt-front{z-index:1}\\n.dweb-pt-outgoing > *{height:100%}\\n.dweb-pt-dim{position:absolute;inset:0;background:#000;opacity:0;pointer-events:none}\\n@keyframes dweb-pt-enter-push{from{transform:translate3d(100%,0,0)}to{transform:translate3d(0,0,0)}}\\n@keyframes dweb-pt-leave-push{from{transform:translate3d(0,0,0)}to{transform:translate3d(-22%,0,0)}}\\n@keyframes dweb-pt-enter-pop{from{transform:translate3d(-100%,0,0)}to{transform:translate3d(0,0,0)}}\\n@keyframes dweb-pt-leave-pop{from{transform:translate3d(0,0,0)}to{transform:translate3d(100%,0,0)}}\\n@keyframes dweb-pt-enter-up{from{transform:translate3d(0,100vh,0)}to{transform:translate3d(0,0,0)}}\\n@keyframes dweb-pt-leave-up{from{transform:translate3d(0,0,0)}to{transform:translate3d(0,12vh,0)}}\\n@keyframes dweb-pt-enter-down{from{clip-path:inset(0 0 100% 0)}to{clip-path:inset(0 0 0 0)}}\\n@keyframes dweb-pt-leave-down{from{transform:translate3d(0,0,0)}to{transform:translate3d(0,12vh,0)}}\\n@keyframes dweb-pt-fade-in{from{opacity:0}to{opacity:1}}\\n@keyframes dweb-pt-fade-out{from{opacity:1}to{opacity:0}}\\n@keyframes dweb-pt-fade-shift-in{from{opacity:0;transform:translate3d(0,16px,0)}to{opacity:1;transform:translate3d(0,0,0)}}\\n@keyframes dweb-pt-fade-shift-out{from{opacity:1;transform:translate3d(0,0,0)}to{opacity:0;transform:translate3d(0,-10px,0)}}\\n@keyframes dweb-pt-zoom-in{from{opacity:0;transform:scale(.86)}to{opacity:1;transform:scale(1)}}\\n@keyframes dweb-pt-zoom-out-leave{from{opacity:1;transform:scale(1)}to{opacity:0;transform:scale(.88)}}\\n@keyframes dweb-pt-parallax-in{from{transform:translate3d(100%,0,0)}to{transform:translate3d(0,0,0)}}\\n@keyframes dweb-pt-parallax-out{from{transform:translate3d(0,0,0)}to{transform:translate3d(-40%,0,0)}}\\n@keyframes dweb-pt-flip-in{from{transform:perspective(1200px) rotateY(-90deg)}to{transform:perspective(1200px) rotateY(0)}}\\n@keyframes dweb-pt-flip-out{from{transform:perspective(1200px) rotateY(0)}to{transform:perspective(1200px) rotateY(90deg)}}\\n@keyframes dweb-pt-curl-in{from{transform:perspective(1400px) rotateY(-28deg) translate3d(40%,0,0)}to{transform:none}}\\n@keyframes dweb-pt-curl-out{from{transform:none}to{transform:perspective(1400px) rotateY(18deg) translate3d(-18%,0,0)}}\\n@keyframes dweb-pt-fold-in{from{transform:scaleY(.08);transform-origin:top}to{transform:scaleY(1);transform-origin:top}}\\n@keyframes dweb-pt-fold-out{from{transform:scaleY(1);transform-origin:top}to{transform:scaleY(.08);transform-origin:top}}\\n@keyframes dweb-pt-wipe-in{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}\\n@keyframes dweb-pt-wipe-out{from{clip-path:inset(0 0 0 0)}to{clip-path:inset(0 0 0 100%)}}\\n@keyframes dweb-pt-circle-in{from{clip-path:circle(0% at var(--dweb-pt-ox,50%) var(--dweb-pt-oy,50%))}to{clip-path:circle(150% at var(--dweb-pt-ox,50%) var(--dweb-pt-oy,50%))}}\\n@keyframes dweb-pt-circle-out{from{clip-path:circle(150% at var(--dweb-pt-ox,50%) var(--dweb-pt-oy,50%))}to{clip-path:circle(0% at var(--dweb-pt-ox,50%) var(--dweb-pt-oy,50%))}}\\n@keyframes dweb-pt-container-in{from{opacity:0;transform:scale(.92);border-radius:24px}to{opacity:1;transform:scale(1);border-radius:0}}\\n@keyframes dweb-pt-container-out{from{opacity:1;transform:scale(1)}to{opacity:0;transform:scale(1.04)}}\\n.dweb-pt-enter-push{animation:dweb-pt-enter-push var(--dweb-pt-ms,320ms) var(--dweb-pt-ease, ease) both}\\n.dweb-pt-leave-push{animation:dweb-pt-leave-push var(--dweb-pt-ms,320ms) var(--dweb-pt-ease, ease) both}\\n.dweb-pt-enter-pop{animation:dweb-pt-enter-pop var(--dweb-pt-ms,320ms) var(--dweb-pt-ease, ease) both}\\n.dweb-pt-leave-pop{animation:dweb-pt-leave-pop var(--dweb-pt-ms,320ms) var(--dweb-pt-ease, ease) both}\\n.dweb-pt-enter-slide-up{animation:dweb-pt-enter-up var(--dweb-pt-ms,320ms) var(--dweb-pt-ease, ease) both}\\n.dweb-pt-leave-slide-up{animation:dweb-pt-leave-up var(--dweb-pt-ms,320ms) var(--dweb-pt-ease, ease) both}\\n.dweb-pt-enter-slide-top,.dweb-pt-enter-slide-down{animation:dweb-pt-enter-down var(--dweb-pt-ms,320ms) var(--dweb-pt-ease, ease) both}\\n.dweb-pt-leave-slide-top,.dweb-pt-leave-slide-down{animation:dweb-pt-leave-down var(--dweb-pt-ms,320ms) var(--dweb-pt-ease, ease) both}\\n.dweb-pt-enter-fade,.dweb-pt-enter-shared-element,.dweb-pt-enter-hero{animation:dweb-pt-fade-in var(--dweb-pt-ms,320ms) var(--dweb-pt-ease, ease) both}\\n.dweb-pt-leave-fade,.dweb-pt-leave-shared-element,.dweb-pt-leave-hero{animation:dweb-pt-fade-out var(--dweb-pt-ms,320ms) var(--dweb-pt-ease, ease) both}\\n.dweb-pt-enter-fade-shift{animation:dweb-pt-fade-shift-in var(--dweb-pt-ms,320ms) var(--dweb-pt-ease, ease) both}\\n.dweb-pt-leave-fade-shift{animation:dweb-pt-fade-shift-out var(--dweb-pt-ms,320ms) var(--dweb-pt-ease, ease) both}\\n.dweb-pt-enter-zoom-in,.dweb-pt-enter-spring{animation:dweb-pt-zoom-in var(--dweb-pt-ms,320ms) var(--dweb-pt-ease, ease) both}\\n.dweb-pt-leave-zoom-in,.dweb-pt-leave-spring{animation:dweb-pt-fade-out var(--dweb-pt-ms,320ms) var(--dweb-pt-ease, ease) both}\\n.dweb-pt-enter-scale-down,.dweb-pt-enter-zoom-out{animation:dweb-pt-fade-in var(--dweb-pt-ms,320ms) var(--dweb-pt-ease, ease) both}\\n.dweb-pt-leave-scale-down,.dweb-pt-leave-zoom-out{animation:dweb-pt-zoom-out-leave var(--dweb-pt-ms,320ms) var(--dweb-pt-ease, ease) both}\\n.dweb-pt-enter-parallax{animation:dweb-pt-parallax-in var(--dweb-pt-ms,360ms) var(--dweb-pt-ease, ease) both}\\n.dweb-pt-leave-parallax{animation:dweb-pt-parallax-out var(--dweb-pt-ms,360ms) var(--dweb-pt-ease, ease) both}\\n.dweb-pt-enter-flip{animation:dweb-pt-flip-in var(--dweb-pt-ms,420ms) var(--dweb-pt-ease, ease) both;transform-style:preserve-3d;backface-visibility:hidden}\\n.dweb-pt-leave-flip{animation:dweb-pt-flip-out var(--dweb-pt-ms,420ms) var(--dweb-pt-ease, ease) both;transform-style:preserve-3d;backface-visibility:hidden}\\n.dweb-pt-enter-page-curl{animation:dweb-pt-curl-in var(--dweb-pt-ms,480ms) var(--dweb-pt-ease, ease) both;transform-origin:left center}\\n.dweb-pt-leave-page-curl{animation:dweb-pt-curl-out var(--dweb-pt-ms,480ms) var(--dweb-pt-ease, ease) both;transform-origin:left center}\\n.dweb-pt-enter-fold{animation:dweb-pt-fold-in var(--dweb-pt-ms,380ms) var(--dweb-pt-ease, ease) both}\\n.dweb-pt-leave-fold{animation:dweb-pt-fold-out var(--dweb-pt-ms,380ms) var(--dweb-pt-ease, ease) both}\\n.dweb-pt-enter-wipe{animation:dweb-pt-wipe-in var(--dweb-pt-ms,360ms) var(--dweb-pt-ease, ease) both}\\n.dweb-pt-leave-wipe{animation:dweb-pt-wipe-out var(--dweb-pt-ms,360ms) var(--dweb-pt-ease, ease) both}\\n.dweb-pt-enter-circular-reveal{animation:dweb-pt-circle-in var(--dweb-pt-ms,420ms) var(--dweb-pt-ease, ease) both}\\n.dweb-pt-leave-circular-reveal{animation:dweb-pt-circle-out var(--dweb-pt-ms,420ms) var(--dweb-pt-ease, ease) both}\\n.dweb-pt-enter-container-transform{animation:dweb-pt-container-in var(--dweb-pt-ms,380ms) var(--dweb-pt-ease, ease) both}\\n.dweb-pt-leave-container-transform{animation:dweb-pt-container-out var(--dweb-pt-ms,380ms) var(--dweb-pt-ease, ease) both}\\n.dweb-pt-leave-push .dweb-pt-dim,.dweb-pt-leave-parallax .dweb-pt-dim{opacity:.18;transition:opacity var(--dweb-pt-ms,320ms) var(--dweb-pt-ease, ease)}\\n</style>";\n  const node = tpl.content.firstElementChild;\n  if (node) document.head.appendChild(node);\n}\nfunction _dwebPtWait(ms: number): Promise<void> {\n  return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));\n}\nfunction _dwebPtSetVars(el: HTMLElement, opts: _DwebPtOpts): void {\n  el.style.setProperty("--dweb-pt-ms", opts.durationMs + "ms");\n  el.style.setProperty("--dweb-pt-ease", opts.easing);\n  const origin = opts.origin || "50% 50%";\n  const parts = origin.trim().split(/\\s+/);\n  el.style.setProperty("--dweb-pt-ox", parts[0] || "50%");\n  el.style.setProperty("--dweb-pt-oy", parts[1] || parts[0] || "50%");\n  }\nfunction _dwebResolvePtHost(host: HTMLElement | string | null | undefined): HTMLElement | null {\n  if (!host) return null;\n  if (typeof host !== "string") return host;\n  if (typeof document === "undefined") return null;\n  return document.querySelector("#" + host) as HTMLElement | null;\n}\nfunction _dwebMarkSharedElements(root: ParentNode | null): Array<{ el: HTMLElement; prev: string }> {\n  const marked: Array<{ el: HTMLElement; prev: string }> = [];\n  if (!root || typeof document === "undefined") return marked;\n  const nodes = root.querySelectorAll("[data-dweb-shared]");\n  nodes.forEach((node) => {\n    const el = node as HTMLElement;\n    const id = (el.getAttribute("data-dweb-shared") || "").trim();\n    if (!id) return;\n    const prev = el.style.viewTransitionName || "";\n    el.style.viewTransitionName = "dweb-shared-" + id.replace(/[^a-zA-Z0-9_-]/g, "-");\n    marked.push({ el, prev });\n  });\n  return marked;\n}\nfunction _dwebClearSharedMarks(marked: Array<{ el: HTMLElement; prev: string }>): void {\n  for (const m of marked) {\n    if (m.prev) m.el.style.viewTransitionName = m.prev;\n    else m.el.style.viewTransitionName = "";\n  }\n}\nfunction _dwebPtFixedRoots(root: HTMLElement): HTMLElement[] {\n  const out: HTMLElement[] = [];\n  const nodes = root.querySelectorAll("*");\n  for (let i = 0; i < nodes.length; i++) {\n    const n = nodes[i];\n    if (!(n instanceof HTMLElement)) continue;\n    if (getComputedStyle(n).position !== "fixed") continue;\n    let nested = false;\n    let p = n.parentElement;\n    while (p && p !== root) {\n      if (getComputedStyle(p).position === "fixed") { nested = true; break; }\n      p = p.parentElement;\n    }\n    if (!nested) out.push(n);\n  }\n  return out;\n}\nfunction _dwebPtLiftFixed(\n  root: HTMLElement,\n  store: Array<{ el: HTMLElement; parent: Node; next: Node | null }>,\n): void {\n  const fixed = _dwebPtFixedRoots(root);\n  for (const el of fixed) {\n    const parent = el.parentNode;\n    if (!parent) continue;\n    store.push({ el, parent, next: el.nextSibling });\n    document.body.appendChild(el);\n  }\n}\nfunction _dwebPtRestoreFixed(\n  store: Array<{ el: HTMLElement; parent: Node; next: Node | null }>,\n): void {\n  for (const h of store) {\n    if (!h.el.isConnected) continue;\n    if (h.parent.isConnected) {\n      const next = h.next && h.next.parentNode === h.parent ? h.next : null;\n      h.parent.insertBefore(h.el, next);\n    } else {\n      h.el.remove();\n    }\n  }\n  store.length = 0;\n}\nfunction _dwebBuildPageContext(match: { params?: Record<string, string>; query?: Record<string, string> } | null | undefined): Record<string, unknown> {\n  const loc = typeof location !== "undefined" ? location : { href: "/", pathname: "/", search: "" };\n  const pathnameRaw = loc.pathname || "/";\n  const pathname = pathnameRaw.replace(/\\/$/, "") || "/";\n  const search = loc.search || "";\n  const url = loc.href || (pathname + search);\n  const cookies: Record<string, string> = {};\n  if (typeof document !== "undefined" && document.cookie) {\n    const parts = document.cookie.split(";");\n    for (let i = 0; i < parts.length; i++) {\n      const part = parts[i];\n      const eq = part.indexOf("=");\n      if (eq < 0) continue;\n      const key = part.slice(0, eq).trim();\n      let value = part.slice(eq + 1).trim();\n      if (!key) continue;\n      try { value = decodeURIComponent(value); } catch (_e) { /* keep raw */ }\n      cookies[key] = value;\n    }\n  }\n  let req: Request | undefined;\n  try { req = new Request(url); } catch (_e) { req = undefined; }\n  return {\n    url,\n    pathname,\n    path: pathname,\n    search,\n    params: (match && match.params) || {},\n    query: (match && match.query) || {},\n    cookies,\n    req,\n    request: req,\n    method: "GET",\n    headers: req ? req.headers : undefined,\n  };\n}\nasync function _dwebResolvePageTransitionRaw(\n  pageRaw: unknown,\n  match: { params?: Record<string, string>; query?: Record<string, string> } | null | undefined,\n): Promise<unknown> {\n  if (typeof pageRaw !== "function") return pageRaw;\n  try {\n    return await (pageRaw as (ctx: Record<string, unknown>) => unknown)(_dwebBuildPageContext(match));\n  } catch (_e) {\n    return undefined;\n  }\n}\nlet _dwebPtSeq = 0;\nlet _dwebPtCleanup: (() => void) | null = null;\nfunction _dwebPtAbortActive(): void {\n  const c = _dwebPtCleanup;\n  _dwebPtCleanup = null;\n  if (c) c();\n}\nfunction _dwebPtClearHostAnim(host: HTMLElement): void {\n  const drop: string[] = [];\n  host.classList.forEach((name) => {\n    if (\n      name === "dweb-pt-host" ||\n      name === "dweb-pt-front" ||\n      name.indexOf("dweb-pt-enter-") === 0 ||\n      name.indexOf("dweb-pt-leave-") === 0\n    ) drop.push(name);\n  });\n  for (let i = 0; i < drop.length; i++) host.classList.remove(drop[i]);\n  host.style.removeProperty("transform");\n  host.style.removeProperty("animation");\n  host.style.removeProperty("clip-path");\n  host.style.removeProperty("opacity");\n  host.style.removeProperty("border-radius");\n  host.style.removeProperty("--dweb-pt-ms");\n  host.style.removeProperty("--dweb-pt-ease");\n  host.style.removeProperty("--dweb-pt-ox");\n  host.style.removeProperty("--dweb-pt-oy");\n}\nasync function _dwebWithPageTransition(\n  hostIn: HTMLElement | string,\n  pageRaw: unknown,\n  renderNext: () => Promise<void> | void,\n  match?: { params?: Record<string, string>; query?: Record<string, string> } | null,\n): Promise<void> {\n  _dwebEnsurePtStyles();\n  const host = _dwebResolvePtHost(hostIn);\n  pageRaw = await _dwebResolvePageTransitionRaw(pageRaw, match);\n  const opts = _dwebResolvePt(pageRaw);\n  ' +
    `// ${$tr("generatedClient.c132")}` +
    "\n" +
    '  _dwebPtAbortActive();\n  const seq = ++_dwebPtSeq;\n  if (!host || !opts.type || opts.type === "none" || opts.durationMs <= 0) {\n    _dwebPtSuppressLoading();\n    try {\n      await renderNext();\n    } finally {\n      if (seq === _dwebPtSeq) _dwebPtReleaseLoading();\n    }\n    return;\n  }\n  const sharedTypes = new Set(["shared-element", "hero"]);\n  const vtTypes = new Set(["fade", "shared-element", "hero"]);\n  const useVT = typeof (document as Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } }).startViewTransition === "function"\n    && vtTypes.has(opts.type);\n  if (useVT) {\n    let marked: Array<{ el: HTMLElement; prev: string }> = [];\n    if (sharedTypes.has(opts.type)) marked = _dwebMarkSharedElements(host);\n    _dwebPtSuppressLoading();\n    const vt = (document as Document & { startViewTransition: (cb: () => void | Promise<void>) => { finished: Promise<void> } }).startViewTransition(async () => {\n      await renderNext();\n      if (sharedTypes.has(opts.type)) {\n        _dwebClearSharedMarks(marked);\n        marked = _dwebMarkSharedElements(host);\n      }\n    });\n    try { await vt.finished; } catch { /* aborted */ }\n    _dwebClearSharedMarks(marked);\n    if (seq === _dwebPtSeq) _dwebPtReleaseLoading();\n    return;\n  }\n  _dwebPtSuppressLoading();\n  const outgoingOnTop = new Set(["pop", "zoom-out", "scale-down", "fade", "fade-shift", "hero", "shared-element"]);\n  const frontOutgoing = outgoingOnTop.has(opts.type);\n  host.classList.add("dweb-pt-host");\n  if (!frontOutgoing) host.classList.add("dweb-pt-front");\n  _dwebPtSetVars(host, opts);\n  const prevBg = host.style.background;\n  const prevHtmlOverflow = document.documentElement.style.overflow;\n  const prevBodyOverflow = document.body.style.overflow;\n  document.documentElement.style.overflow = "hidden";\n  document.body.style.overflow = "hidden";\n  const hostBg = getComputedStyle(host).backgroundColor || "";\n  const hostCompact = hostBg.split(" ").join("");\n  const isTransparent = !hostBg || hostBg === "transparent" || hostCompact === "rgba(0,0,0,0)";\n  const readBg = (el: Element) => {\n    const cs = getComputedStyle(el);\n    const color = cs.backgroundColor || "";\n    const compact = color.split(" ").join("");\n    const transparent = !color || color === "transparent" || compact === "rgba(0,0,0,0)";\n    const image = cs.backgroundImage || "";\n    const hasImage = !!image && image !== "none";\n    return { background: cs.background, transparent, hasImage };\n  };\n  const paintHostFromPage = (): void => {\n    const bodyBg = readBg(document.body);\n    const htmlBg = readBg(document.documentElement);\n    const src = (bodyBg.hasImage || !bodyBg.transparent) ? bodyBg : htmlBg;\n    if (src.hasImage || !src.transparent) host.style.background = src.background;\n    else host.style.backgroundColor = "#ffffff";\n  };\n  if (isTransparent) paintHostFromPage();\n  const outgoing = document.createElement("div");\n  outgoing.className = "dweb-pt-outgoing dweb-pt-leave-" + opts.type + (frontOutgoing ? " dweb-pt-front" : "");\n  _dwebPtSetVars(outgoing, opts);\n  const clone = host.cloneNode(true) as HTMLElement;\n  clone.removeAttribute("id");\n  clone.classList.remove("dweb-pt-front");\n  clone.style.pointerEvents = "none";\n  const dim = document.createElement("div");\n  dim.className = "dweb-pt-dim";\n  outgoing.appendChild(clone);\n  outgoing.appendChild(dim);\n  const parent = host.parentElement || document.body;\n  parent.appendChild(outgoing);\n  const cloneFixed = _dwebPtFixedRoots(clone);\n  for (let i = 0; i < cloneFixed.length; i++) cloneFixed[i].style.visibility = "hidden";\n  _dwebPtSuppressLoading();\n  const liftedFixed: Array<{ el: HTMLElement; parent: Node; next: Node | null }> = [];\n  let cleaned = false;\n  const cleanup = (): void => {\n    if (cleaned) return;\n    cleaned = true;\n    _dwebPtClearHostAnim(host);\n    _dwebPtRestoreFixed(liftedFixed);\n    host.style.background = prevBg;\n    host.style.removeProperty("background-color");\n    document.documentElement.style.overflow = prevHtmlOverflow;\n    document.body.style.overflow = prevBodyOverflow;\n    if (outgoing.isConnected) outgoing.remove();\n    if (typeof document !== "undefined") {\n      document.querySelectorAll(".dweb-pt-outgoing").forEach((el) => { el.remove(); });\n    }\n    _dwebPtReleaseLoading();\n  };\n  _dwebPtCleanup = cleanup;\n  try {\n    await renderNext();\n    if (seq !== _dwebPtSeq) return;\n    ' +
    `// ${$tr("generatedClient.c133")}` +
    "\n" +
    "    " +
    `// ${$tr("generatedClient.c134")}` +
    "\n" +
    '    if (isTransparent) paintHostFromPage();\n    _dwebPtLiftFixed(host, liftedFixed);\n    host.classList.add("dweb-pt-enter-" + opts.type);\n    _dwebPtSetVars(host, opts);\n    await _dwebPtWait(opts.durationMs + 32);\n    if (seq !== _dwebPtSeq) return;\n  } finally {\n    if (seq === _dwebPtSeq && _dwebPtCleanup === cleanup) {\n      _dwebPtCleanup = null;\n      cleanup();\n    }\n  }\n}\n';
  /** View：只更新 reactive root 的 viewState；非 view：卸载旧渲染树后重新 renderCSR。 */
  const hmrRenderSnippet = isViewEngine
    ? `RENDER_STATE.lastLayouts = skipLayouts ? [] : _hmrLayouts;
    setViewState({ page: PageComponent, routeComponent: match.route.component, props: _hmrPageProps, layouts: _hmrLayouts, skipLayouts }, { force: true });
    if (!_viewReactiveRoot) {
      _viewEnsureReactiveRoot(containerId);
    }`
    : `const _container = typeof document !== "undefined" ? document.querySelector("#" + containerId) : null;
    if (_container && typeof _container.replaceChildren === "function") _container.replaceChildren();
    RENDER_STATE.lastLayouts = skipLayouts ? [] : _hmrLayouts;
    const csrResult = await renderCSR({
      engine,
      component: PageComponent,
      container: "#" + containerId,
      props: _hmrPageProps,
      layouts: skipLayouts ? undefined : _hmrLayouts,
      skipLayouts,
      debug: !!(_win.__DWEB_DEBUG__),
    });
    RENDER_STATE.lastUnmount = csrResult?.unmount ?? null;`;
  const hmrBeforeRenderSnippet = isViewEngine
    ? `/* ${$tr("generatedClient.c148")} */`
    : `unmountPrevious();`;

  // 将服务端注入的 layoutData 合并到各 layout 的 props，使 hydrate 时 Layout 能收到 data
  const mergeLayoutDataSnippet =
    `const _layoutData = (hydrationData.layoutData && Array.isArray(hydrationData.layoutData)) ? hydrationData.layoutData : [];
      const _layouts: LayoutComponent[] = layouts.map((l, i) => ({ component: l.component, props: (_layoutData[i] ?? l.props ?? {}) as Record<string, unknown> }));`;
  /** View Hybrid：首屏 setViewState + _viewEnsureReactiveRoot（mount/insert/buildViewTree）；非 View 走 render 的 hydrate()。 */
  const hybridInitBlock = isViewEngine
    ? `${mergeLayoutDataSnippet}
      RENDER_STATE.lastLayouts = skipLayouts ? [] : _layouts;
      setViewState({ page: PageComponent, routeComponent: componentPath, props: hydrationData.page || { params: hydrationData.params || {}, query: hydrationData.query || {}, cookies: {}, path: hydrationData.pathname || "/", pathname: hydrationData.pathname || "/", search: "", url: hydrationData.pathname || "/", method: "GET", requestId: "" }, layouts: skipLayouts ? [] : _layouts, skipLayouts });
      _viewEnsureReactiveRoot(containerId);
      isHydratedRef.current = true;`
    : `${mergeLayoutDataSnippet}
      const hydResult = await hydrate({
        engine,
        component: PageComponent,
        container: \`#\${containerId}\`,
        props: hydrationData.page || {
          params: hydrationData.params || {},
          query: hydrationData.query || {},
          cookies: {},
          path: hydrationData.pathname || "/",
          pathname: hydrationData.pathname || "/",
          search: "",
          url: hydrationData.pathname || "/",
          method: "GET",
          requestId: "",
        },
        layouts: skipLayouts ? undefined : _layouts,
        skipLayouts,
        debug: !!(_win.__DWEB_DEBUG__),
      });
      RENDER_STATE.lastLayouts = skipLayouts ? [] : _layouts;
      RENDER_STATE.lastUnmount = hydResult?.unmount ?? null;
      isHydratedRef.current = true;`;

  // __data 仅在 onRouteChange 内请求。同 pathname+search（再点当前菜单，或 popstate 仅改 hash）
  // 不请求 __data，也不得用空的 params/query 重挂页面，否则 load 数据丢失。
  // 保留 pathname 保留字(/_*、/__data 等)也不请求。
  /**
   * 两阶段导航（deferred）：先只 await 路由 chunk，首帧即渲染 shell（params/query），
   * __data 与 chunk 并行发起但不阻塞首帧；到达后 patch document.head 并二次渲染。
   */
  const deferredNavLoadModuleSnippet = `const _navSeq = ++_DWEB_NAV_DATA_SEQ;
      const _pathname = (typeof _win.location !== "undefined" && _win.location.pathname) ? _win.location.pathname : "/";
      const _search = (typeof _win.location !== "undefined" && _win.location.search) ? _win.location.search : "";
      const _pathAndSearch = _pathname + _search;
      const _samePageHashOnly = (typeof (g as DwebGlobal).__DWEB_LAST_PATHNAME__ === "string" && (g as DwebGlobal).__DWEB_LAST_PATHNAME__ === _pathAndSearch);
      const _reservedOrInvalid = !_pathname || _pathname === "${DWEB_DATA_PATH}" || _pathname.indexOf("/_") === 0 || _pathname.indexOf("//") !== -1 || _samePageHashOnly;
      type _NavProps = { params?: Record<string, string>; query?: Record<string, string>; cookies?: Record<string, string>; path?: string; pathname?: string; search?: string; url?: string; method?: string; requestId?: string; layoutData?: unknown[]; data?: unknown; metadata?: Record<string, unknown>; metadataTagsHtml?: string; metadataTitleHtml?: string };
      let _navProps: _NavProps = { params: match.params || {}, query: match.query || {}, cookies: {}, path: _pathname, pathname: _pathname, search: _search, url: (typeof _win.location !== "undefined" && _win.location.href) ? _win.location.href : (_pathname + _search), method: "GET", requestId: "" };
      ${$tr("generatedClient.c089")}
      let _navDataPromise: Promise<_NavProps> | null = null;
      ${$tr("generatedClient.c043")}
      const _spaDataMode = _win.__DWEB_MODE__ === "csr" || _win.__DWEB_MODE__ === "hybrid";
      if (_spaDataMode && !_reservedOrInvalid) {
        const _dataUrl = "${DWEB_DATA_PATH}" + _search;
        _navDataPromise = fetch(_dataUrl, { headers: { "${DWEB_DATA_PATH_HEADER}": _pathname } }).then(async (_dataRes): Promise<_NavProps> => {
          return (_dataRes && _dataRes.ok)
            ? (await _dataRes.json()) as _NavProps
            : { params: match.params || {}, query: match.query || {}, cookies: {}, path: _pathname, pathname: _pathname, search: _search, url: (typeof _win.location !== "undefined" && _win.location.href) ? _win.location.href : (_pathname + _search), method: "GET", requestId: "" };
        });
      }
      const module = await loadPageModule(match.route.component) as Record<string, unknown>;
      if (_navSeq !== _DWEB_NAV_DATA_SEQ) return;
      (g as DwebGlobal).__DWEB_LAST_PATHNAME__ = _pathAndSearch;`;
  /** 阶段 2：await 已在阶段 1 发起的 __data Promise，结果写入 _fullNavProps */
  const deferredNavFetchDataSnippet =
    `const _fullNavProps: _NavProps = _navDataPromise != null
            ? await _navDataPromise
            : { params: match.params || {}, query: match.query || {}, cookies: {}, path: _pathname, pathname: _pathname, search: _search, url: (typeof _win.location !== "undefined" && _win.location.href) ? _win.location.href : (_pathname + _search), method: "GET", requestId: "" };`;
  /** 在已有 `_navProps` 时写入 document.head（由 applyRouteMetadataHeadSnippet 使用） */
  const applyRouteMetadataHeadSnippet =
    `const _routeMetaHtml = (_navProps && typeof _navProps.metadataTagsHtml === "string") ? _navProps.metadataTagsHtml : "";
      const _routeTitleHtml = (_navProps && typeof _navProps.metadataTitleHtml === "string") ? _navProps.metadataTitleHtml : "";
      ${$tr("generatedClient.c013")}
      const _legacyMetaCombined = typeof _navProps.metadataTitleHtml === "undefined" && _routeMetaHtml.indexOf("<title") !== -1;
      const _routeMetaObj = _navProps && typeof _navProps.metadata === "object" && _navProps.metadata !== null ? _navProps.metadata : null;
      if (typeof document !== "undefined") {
        const _head = document.head;
        ${$tr("generatedClient.c055")}
        _head.querySelectorAll("[data-dweb-route-meta]").forEach((el) => { el.remove(); });
        /**
         ${$tr("generatedClient.c090")}
         ${$tr("generatedClient.c039")}
         ${$tr("generatedClient.c028")}
         */
        _head.querySelectorAll("title").forEach((el) => { el.remove(); });
        _head.querySelectorAll(
          'meta[name="description"], meta[name="keywords"], meta[name="author"], meta[property^="og:"], meta[name^="twitter:"]',
        ).forEach((el) => { el.remove(); });
        const _vpAnchor = _head.querySelector('meta[name="viewport"]') ||
          _head.querySelector("meta[charset]");
        if (_legacyMetaCombined && _routeMetaHtml.length > 0) {
          const _tplLegacy = document.createElement("template");
          _tplLegacy.innerHTML = _routeMetaHtml.trim();
          const _legacyFrag = Array.from(_tplLegacy.content.childNodes);
          if (_vpAnchor != null && typeof _vpAnchor.after === "function") {
            _vpAnchor.after(..._legacyFrag);
          } else {
            document.head.append(..._legacyFrag);
          }
        } else if (_routeMetaHtml.length > 0 || _routeTitleHtml.length > 0) {
          ${$tr("generatedClient.c034")}
          let _insertTail: ChildNode | null = _vpAnchor;
          if (_routeMetaHtml.length > 0) {
            const _tplM = document.createElement("template");
            _tplM.innerHTML = _routeMetaHtml.trim();
            const _nodesM = Array.from(_tplM.content.childNodes);
            if (_insertTail != null && typeof _insertTail.after === "function") {
              _insertTail.after(..._nodesM);
              _insertTail = _nodesM[_nodesM.length - 1];
            } else {
              document.head.append(..._nodesM);
              _insertTail = document.head.lastChild;
            }
          }
          if (_routeTitleHtml.length > 0) {
            const _tplT = document.createElement("template");
            _tplT.innerHTML = _routeTitleHtml.trim();
            const _nodesT = Array.from(_tplT.content.childNodes);
            if (_insertTail != null && typeof _insertTail.after === "function") {
              _insertTail.after(..._nodesT);
            } else {
              document.head.append(..._nodesT);
            }
          }
        } else if (_routeMetaObj != null) {
          const _metaTitle = _routeMetaObj["title"];
          const _metaDesc = _routeMetaObj["description"];
          const _anchorFb = _head.querySelector('meta[name="viewport"]') ||
            _head.querySelector("meta[charset]");
          if (typeof _metaTitle === "string" && _metaTitle.length > 0) {
            document.title = _metaTitle;
          }
          if (typeof _metaDesc === "string") {
            let _desEl = document.querySelector('meta[name="description"]');
            if (!_desEl) {
              _desEl = document.createElement("meta");
              _desEl.setAttribute("name", "description");
              if (_anchorFb != null && typeof _anchorFb.after === "function") {
                _anchorFb.after(_desEl);
              } else {
                document.head.appendChild(_desEl);
              }
            }
            _desEl.setAttribute("content", _metaDesc);
          }
        }
      }`;
  // 客户端导航：将 __data 返回的 layoutData 合并到 layouts。页面、layout 都收 params/query/cookies/data；layout 另有 children
  // 嵌套布局时按当前 match 加载 layoutListNav，避免回到首页等仍用初始路由的 layouts 导致侧栏残留
  const onRouteChangeMergeLayoutSnippet = useNestedLayouts
    ? `const layoutListNav = await loadLayouts(match);
      const _navLayoutData = (_navProps && Array.isArray(_navProps.layoutData)) ? _navProps.layoutData : [];
      /**
       ${$tr("generatedClient.c051")}
       ${$tr("generatedClient.c047")}
       */
      let _layoutsNav: LayoutComponent[];
      if (_navLayoutData.length) {
        _layoutsNav = layoutListNav.map((l, i) => ({ component: l.component, props: (_navLayoutData[i] ?? l.props ?? {}) as Record<string, unknown> }));
      } else {
        const _prevLayouts = RENDER_STATE.lastLayouts ?? [];
        const _pathNow = (typeof _win.location !== "undefined" && _win.location.pathname)
          ? (_win.location.pathname.replace(/\\/$/, "") || "/")
          : "/";
        const _refreshLayoutPath = (prev: Record<string, unknown>): Record<string, unknown> => {
          const out = Object.assign({}, prev);
          const raw = out["data"];
          const nested = raw != null && typeof raw === "object" && !Array.isArray(raw)
            ? (raw as Record<string, unknown>)
            : null;
          const hasPath = Object.prototype.hasOwnProperty.call(out, "pathname") ||
            (nested != null && Object.prototype.hasOwnProperty.call(nested, "pathname"));
          if (!hasPath) return out;
          if (Object.prototype.hasOwnProperty.call(out, "pathname")) out.pathname = _pathNow;
          if (nested != null) out["data"] = Object.assign({}, nested, { pathname: _pathNow });
          return out;
        };
        _layoutsNav = (!skipLayouts && _prevLayouts.length === layoutListNav.length && _prevLayouts.length > 0)
          ? layoutListNav.map((l, i) => ({
            component: l.component,
            props: _refreshLayoutPath((_prevLayouts[i]?.props ?? l.props ?? {}) as Record<string, unknown>),
          }))
          : layoutListNav;
      }
      const _locPath = (typeof _win.location !== "undefined" && _win.location.pathname) ? (_win.location.pathname.replace(/\\/$/, "") || "/") : "/";
      const _locSearch = (typeof _win.location !== "undefined" && _win.location.search) ? _win.location.search : "";
      const _locUrl = (typeof _win.location !== "undefined" && _win.location.href) ? _win.location.href : (_locPath + _locSearch);
      const _pageProps = _navProps
        ? { params: _navProps.params || {}, query: _navProps.query || {}, cookies: _navProps.cookies || {}, path: _navProps.path || _locPath, pathname: _navProps.pathname || _locPath, search: _navProps.search != null ? _navProps.search : _locSearch, url: _navProps.url || _locUrl, method: _navProps.method || "GET", requestId: _navProps.requestId || "", data: _navProps.data }
        : { params: match.params || {}, query: match.query || {}, cookies: {}, path: _locPath, pathname: _locPath, search: _locSearch, url: _locUrl, method: "GET", requestId: "" };`
    : `const _navLayoutData = (_navProps && Array.isArray(_navProps.layoutData)) ? _navProps.layoutData : [];
      let _layoutsNav: LayoutComponent[];
      if (_navLayoutData.length) {
        _layoutsNav = layouts.map((l, i) => ({ component: l.component, props: (_navLayoutData[i] ?? l.props ?? {}) as Record<string, unknown> }));
      } else {
        const _prevLayouts = RENDER_STATE.lastLayouts ?? [];
        const _pathNow = (typeof _win.location !== "undefined" && _win.location.pathname)
          ? (_win.location.pathname.replace(/\\/$/, "") || "/")
          : "/";
        const _refreshLayoutPath = (prev: Record<string, unknown>): Record<string, unknown> => {
          const out = Object.assign({}, prev);
          const raw = out["data"];
          const nested = raw != null && typeof raw === "object" && !Array.isArray(raw)
            ? (raw as Record<string, unknown>)
            : null;
          const hasPath = Object.prototype.hasOwnProperty.call(out, "pathname") ||
            (nested != null && Object.prototype.hasOwnProperty.call(nested, "pathname"));
          if (!hasPath) return out;
          if (Object.prototype.hasOwnProperty.call(out, "pathname")) out.pathname = _pathNow;
          if (nested != null) out["data"] = Object.assign({}, nested, { pathname: _pathNow });
          return out;
        };
        _layoutsNav = (!skipLayouts && _prevLayouts.length === layouts.length && _prevLayouts.length > 0)
          ? layouts.map((l, i) => ({
            component: l.component,
            props: _refreshLayoutPath((_prevLayouts[i]?.props ?? l.props ?? {}) as Record<string, unknown>),
          }))
          : layouts;
      }
      const _locPath = (typeof _win.location !== "undefined" && _win.location.pathname) ? (_win.location.pathname.replace(/\\/$/, "") || "/") : "/";
      const _locSearch = (typeof _win.location !== "undefined" && _win.location.search) ? _win.location.search : "";
      const _locUrl = (typeof _win.location !== "undefined" && _win.location.href) ? _win.location.href : (_locPath + _locSearch);
      const _pageProps = _navProps
        ? { params: _navProps.params || {}, query: _navProps.query || {}, cookies: _navProps.cookies || {}, path: _navProps.path || _locPath, pathname: _navProps.pathname || _locPath, search: _navProps.search != null ? _navProps.search : _locSearch, url: _navProps.url || _locUrl, method: _navProps.method || "GET", requestId: _navProps.requestId || "", data: _navProps.data }
        : { params: match.params || {}, query: match.query || {}, cookies: {}, path: _locPath, pathname: _locPath, search: _locSearch, url: _locUrl, method: "GET", requestId: "" };`;
  /**
   * View / React/Preact：由 _renderNavPage 调用；合并 layout、unmount、渲染正文。
   * 首帧可在无 __data 时先渲染 shell，__data 到达后同函数二次执行以 patch 数据与 head。
   */
  const onRouteChangeRenderSnippet = isViewEngine
    ? `if (_win.__DWEB_DEBUG__) console.log("[dweb:view] onRouteChange", { component: match.route.component, hasPage: !!PageComponent });
      ${onRouteChangeMergeLayoutSnippet}
      /**
       ${$tr("generatedClient.c010")}
       */
      const _nextViewRoot: _ViewStateRoot = { page: PageComponent, routeComponent: match.route.component, props: _pageProps, layouts: skipLayouts ? [] : _layoutsNav, skipLayouts };
      if (_isSameViewStateRoot(getViewState(), _nextViewRoot)) {
        _dwebReleasePageBackground(); _dwebFinishRouteLoading();
        return;
      }
      ${$tr("generatedClient.c040")}
      RENDER_STATE.lastLayouts = skipLayouts ? [] : _layoutsNav;
      setViewState(_nextViewRoot);
      if (!_viewReactiveRoot) {
        _viewEnsureReactiveRoot(containerId);
      }
      _dwebReleasePageBackground(); _dwebFinishRouteLoading();`
    : `${onRouteChangeMergeLayoutSnippet}
      RENDER_STATE.lastLayouts = skipLayouts ? [] : _layoutsNav;
      unmountPrevious();
      const _container = typeof document !== "undefined" ? document.querySelector("#" + containerId) : null;
      if (_container && typeof _container.replaceChildren === "function") _container.replaceChildren();
      const csrResult = await renderCSR({
        engine,
        component: PageComponent,
        container: "#" + containerId,
        props: _pageProps,
        layouts: skipLayouts ? undefined : _layoutsNav,
        skipLayouts,
        debug: !!(_win.__DWEB_DEBUG__),
      });
      RENDER_STATE.lastUnmount = csrResult?.unmount ?? null;
      _dwebReleasePageBackground(); _dwebFinishRouteLoading();`;

  /**
   * CSR `renderCurrentRoute`：首屏有服务端注入的 `__DATA__` 时用其 `page`/`layoutData`（按 `pathname`
   * 对齐，与 hybrid hydrate 门控一致），用后即清空，避免 `onRouteChange` 误用；若已清空则仅在
   * CSR/Hybrid 下请求 `/__data` 恢复 layout `load()` 数据。SSR/SSG 不发 `/__data`。
   */
  const csrRenderCurrentRouteDataSnippet =
    `const __d = (g as DwebGlobal).__DATA__;
      ${$tr("generatedClient.c036")}
      const __dPathRaw = (typeof __d?.pathname === "string" && __d.pathname.length > 0) ? __d.pathname : (__d?.route ?? "");
      const __use = __d != null && ((pathname || "/").replace(/\\/$/, "") || "/") === (String(__dPathRaw).replace(/\\/$/, "") || "/");
      type _CsrRcrDataProps = { params?: Record<string, string>; query?: Record<string, string>; cookies?: Record<string, string>; path?: string; pathname?: string; search?: string; url?: string; method?: string; requestId?: string; layoutData?: unknown[]; data?: unknown };
      let _layoutData: unknown[] = [];
      let _props: Record<string, unknown>;
      if (__use) {
        _layoutData = __d && Array.isArray(__d.layoutData) ? __d.layoutData : [];
        _props = (() => { (g as DwebGlobal).__DATA__ = undefined; return __d?.page ?? { params: match.params, query: match.query, cookies: {}, path: pathname, pathname, search: "", url: pathname, method: "GET", requestId: "" }; })() as Record<string, unknown>;
      } else {
        const _search = (typeof _win.location !== "undefined" && _win.location?.search) ? _win.location.search : "";
        let _rcrNav: _CsrRcrDataProps = {};
        ${$tr("generatedClient.c066")}
        const _spaDataMode = _win.__DWEB_MODE__ === "csr" || _win.__DWEB_MODE__ === "hybrid";
        if (_spaDataMode) {
          try {
            const _dataUrl = "${DWEB_DATA_PATH}" + _search;
            const _dataRes = await fetch(_dataUrl, { headers: { "${DWEB_DATA_PATH_HEADER}": pathname } });
            if (_dataRes && _dataRes.ok) {
              _rcrNav = (await _dataRes.json()) as _CsrRcrDataProps;
            }
          } catch {
            ${$tr("generatedClient.c097")}
          }
        }
        _layoutData = Array.isArray(_rcrNav.layoutData) ? _rcrNav.layoutData : [];
        _props = { params: _rcrNav.params || (match.params || {}), query: _rcrNav.query || (match.query || {}), cookies: _rcrNav.cookies || {}, path: _rcrNav.path || pathname, pathname: _rcrNav.pathname || pathname, search: _rcrNav.search != null ? _rcrNav.search : _search, url: _rcrNav.url || (pathname + _search), method: _rcrNav.method || "GET", requestId: _rcrNav.requestId || "", data: _rcrNav.data } as Record<string, unknown>;
      }
      const _layoutsCsr: LayoutComponent[] = skipLayouts ? [] : (_layoutData.length
        ? layoutList.map((l, i) => ({ component: l.component, props: (_layoutData[i] ?? l.props ?? {}) as Record<string, unknown> }))
        : layoutList);`;
  const setLastPathSnippet =
    `(g as DwebGlobal).__DWEB_LAST_PATHNAME__ = (typeof _win.location !== "undefined" && _win.location.pathname ? _win.location.pathname : "/") + (typeof _win.location !== "undefined" && _win.location.search ? _win.location.search : "");`;
  const renderCurrentRouteSnippet = isViewEngine
    ? `${setLastPathSnippet}
      ${csrRenderCurrentRouteDataSnippet}
      const _rcrNext: _ViewStateRoot = { page: PageComponent, routeComponent: match.route.component, props: _props, layouts: skipLayouts ? [] : _layoutsCsr, skipLayouts };
      if (_isSameViewStateRoot(getViewState(), _rcrNext)) {
        if (!_viewReactiveRoot) {
          _viewEnsureReactiveRoot(containerId);
          _dwebFinishRouteLoading();
        }
        return;
      }
      RENDER_STATE.lastLayouts = skipLayouts ? [] : _layoutsCsr;
      setViewState(_rcrNext);
      if (!_viewReactiveRoot && RENDER_STATE.lastUnmount) { RENDER_STATE.lastUnmount(); RENDER_STATE.lastUnmount = null; }
      if (!_viewReactiveRoot) {
        _viewEnsureReactiveRoot(containerId);
        _dwebFinishRouteLoading();
      } else {
        if (typeof queueMicrotask === "function") {
          queueMicrotask(() => { _viewEnsureReactiveRoot(containerId); _dwebFinishRouteLoading(); });
        } else {
          _viewEnsureReactiveRoot(containerId);
          _dwebFinishRouteLoading();
        }
      }`
    : `if (RENDER_STATE.lastUnmount) { RENDER_STATE.lastUnmount(); RENDER_STATE.lastUnmount = null; }
      const _container = typeof document !== "undefined" ? document.querySelector("#" + containerId) : null;
      if (_container && typeof _container.replaceChildren === "function") _container.replaceChildren();
      ${setLastPathSnippet}
      ${csrRenderCurrentRouteDataSnippet}
      RENDER_STATE.lastLayouts = skipLayouts ? [] : _layoutsCsr;
      const csrResult = await renderCSR({
        engine,
        component: PageComponent,
        container: "#" + containerId,
        props: _props,
        layouts: skipLayouts ? undefined : _layoutsCsr,
        skipLayouts,
        debug: !!(_win.__DWEB_DEBUG__),
      });
      RENDER_STATE.lastUnmount = csrResult?.unmount ?? null;
      _dwebReleasePageBackground(); _dwebFinishRouteLoading();`;

  /** initApp 内 layouts 加载后至 setupHydration 前：View Hybrid 预合并 layoutData，消除 viewState 初始 layouts=[] 与 hydrate 的 layouts.length 抖动 */
  const initAppLayoutsAndHydrateBody = isViewEngine
    ? `  const layouts = await ${loadLayoutsCallInit};
  if (isHybridMode) {
    try {
      const __dPre = g.__DATA__;
      if (__dPre) {
        const _ldPre = Array.isArray(__dPre.layoutData) ? __dPre.layoutData : [];
        const _mergedPre: LayoutComponent[] = _ldPre.length
          ? layouts.map((l, i) => ({ component: l.component, props: (_ldPre[i] ?? l.props ?? {}) as Record<string, unknown> }))
          : layouts;
        const _vs0 = getViewState();
        RENDER_STATE.lastLayouts = _mergedPre;
        setViewState({
          page: _vs0.page,
          routeComponent: _vs0.routeComponent,
          props: _vs0.props,
          layouts: _mergedPre,
          skipLayouts: _vs0.skipLayouts,
        });
      }
    } catch {
      ${$tr("generatedClient.c084")}
    }
  }
  const isHydratedRef = { current: false };
  await setupHydrationRouterAndHmr({ g, router, containerId, engine, layouts, isHydratedRef, isHybridMode });`
    : `  const layouts = await ${loadLayoutsCallInit};
  const isHydratedRef = { current: false };
  await setupHydrationRouterAndHmr({ g, router, containerId, engine, layouts, isHydratedRef, isHybridMode });`;

  return `/// <reference lib="dom" />
/**
 * @generated by @dreamer/dweb
 ${$tr("generatedClient.c129")}
 *
 ${$tr("generatedClient.c100")}
 ${$tr("generatedClient.c104")}
 ${$tr("generatedClient.c094")}
 *
 ${$tr("generatedClient.c068")}
 ${$tr("generatedClient.c042")}
 */

import { createRouter } from "@dreamer/router/client";
import { BrowserStorage } from "@dreamer/storage/client";
${
    enableUpgradePrompt
      ? `import { startUpgradePrompt } from ${
        JSON.stringify(
          toBundledUpgradePromptSpecifier(
            upgradePromptSpecifier ?? upgradePromptClientSpecifier(),
          ),
        )
      };
void startUpgradePrompt();
`
      : ""
  }
${renderAdapterImport}
${viewDevtoolsBoot}
${$tr("generatedClient.c086")}
export type RouteType = "static" | "dynamic" | "wildcard" | "optional";

${$tr("generatedClient.c123")}
export interface DwebGlobal {
  __DWEB_ROUTES__?: Array<{ path: string; component: string; type?: RouteType }>;
  __DWEB_ENGINE__?: "react" | "preact" | "view";
  __DWEB_CONTAINER_ID__?: string;
  __DATA__?: {
    route?: string;
    ${$tr("generatedClient.c032")}
    pathname?: string;
    page?: Record<string, unknown>;
    params?: Record<string, string>;
    query?: Record<string, string>;
    component?: string;
    ${$tr("generatedClient.c080")}
    layoutData?: unknown[];
  };
  __DWEB_MODE__?: "csr" | "hybrid" | "ssr" | "ssg";
  ${$tr("generatedClient.c061")}
  __DWEB_LOADING__?: boolean;
  ${$tr("generatedClient.c045")}
  __DWEB_PRELOAD__?: boolean | {
    enabled: boolean;
    depth?: number;
    routes?: Array<string | { source: string; flags: string }>;
    exclude?: Array<string | { source: string; flags: string }>;
    concurrency?: number;
  };
  ${$tr("generatedClient.c018")}
  __DWEB_MISMATCH_MODE__?: "continue" | "assert" | "remount";
  __DWEB_HYDRATE_WHEN__?: "load" | "idle" | "visible" | "interaction";
  ${$tr("generatedClient.c064")}
  __DWEB_DEV__?: boolean;
  __HMR_REFRESH__?: (options?: {
    chunkUrl?: string;
    routeChunkUrls?: Record<string, string>;
  }) => void | Promise<void>;
  ${$tr("generatedClient.c105")}
  __DWEB_ON_READY__?: () => void;
  ${$tr("generatedClient.c031")}
  __DWEB_HMR_DEBUG__?: boolean;
  ${$tr("generatedClient.c046")}
  __DWEB_DEBUG__?: boolean;
  /**
   ${$tr("generatedClient.c085")}
   ${$tr("generatedClient.c019")}
   */
  __DWEB_ROUTER_DEBUG__?: boolean;
  ${$tr("generatedClient.c049")}
  __DWEB_LAST_PATHNAME__?: string;
  ${$tr("generatedClient.c106")}
  __DWEB_TRANSITION__?: {
    type: string;
    durationMs: number;
    easing: string;
    origin?: string;
  };
}

${$tr("generatedClient.c067")}
const _win = globalThis as unknown as Window & typeof globalThis & DwebGlobal;

${$tr("generatedClient.c121")}
export const ROUTE_LOADERS: Record<string, () => Promise<unknown>> = {
${routeLoaders}
};

${$tr("generatedClient.c069")}
const ROUTE_LOADER_KEY_BY_LOWER: Record<string, string> = {};
${$tr("generatedClient.c122")}
const ROUTE_LOADERS_BY_LOWER: Record<string, () => Promise<unknown>> = {};
for (const _loaderKey of Object.keys(ROUTE_LOADERS)) {
  const _lk = _loaderKey.toLowerCase();
  if (ROUTE_LOADER_KEY_BY_LOWER[_lk] === undefined) {
    ROUTE_LOADER_KEY_BY_LOWER[_lk] = _loaderKey;
    ROUTE_LOADERS_BY_LOWER[_lk] = ROUTE_LOADERS[_loaderKey];
  }
}

function setRouteLoader(key: string, loader: () => Promise<unknown>): void {
  ROUTE_LOADERS[key] = loader;
  const lk = key.toLowerCase();
  ROUTE_LOADERS_BY_LOWER[lk] = loader;
  if (ROUTE_LOADER_KEY_BY_LOWER[lk] === undefined) {
    ROUTE_LOADER_KEY_BY_LOWER[lk] = key;
  }
}

${$tr("generatedClient.c124")}
export const MODULE_CACHE: Record<string, unknown> = {};

${$tr("generatedClient.c078")}
export const HMR_CSS_ENTRIES: Array<{ url: string; styleId: string }> = ${
    JSON.stringify(hmrCssEntries)
  };

export interface LayoutComponent {
  component: unknown;
  props?: Record<string, unknown>;
}

${layoutCode}
${routeLoadingHelpersCode}
${pageTransitionHelpersCode}
${pageBackgroundHoldHelpersCode}

/**
 ${$tr("generatedClient.c102")}
 ${$tr("generatedClient.c059")}
 */
function normalizeComponentPathForLookup(componentPath: string): string {
  return componentPath
    .replace(/\\\\+/g, "/") ${$tr("generatedClient.c117")}
    .replace(/^\\.\\//, "") ${$tr("generatedClient.c114")}
    .replace(/\\.(tsx?|jsx?)$/, "")
    .trim();
}

/**
 ${$tr("generatedClient.c087")}
 ${$tr("generatedClient.c053")}
 */
function findLoaderForPath(cleanPath: string): (() => Promise<unknown>) | undefined {
  let loader = ROUTE_LOADERS[cleanPath];
  if (loader) return loader;
  ${$tr("generatedClient.c115")}
  loader = ROUTE_LOADERS_BY_LOWER[cleanPath.toLowerCase()];
  if (loader) return loader;
  ${$tr("generatedClient.c112")}
  if (cleanPath.startsWith("routes/")) {
    const sliced = cleanPath.slice(7);
    loader = ROUTE_LOADERS[sliced] ?? ROUTE_LOADERS_BY_LOWER[sliced.toLowerCase()];
    if (loader) return loader;
  }
  ${$tr("generatedClient.c098")}
  if (cleanPath.startsWith("src/routes/")) {
    const sliced = cleanPath.slice(11);
    loader = ROUTE_LOADERS[sliced] ?? ROUTE_LOADERS_BY_LOWER[sliced.toLowerCase()];
    if (loader) return loader;
  }
  // ${$tr("generatedClient.c135")}
  // ${$tr("generatedClient.c136")}
  const isRemote = /^https?:/i.test(cleanPath) || cleanPath.startsWith("jsr:");
  const lower = cleanPath.toLowerCase();
  const needle = "/routes/";
  const first = lower.indexOf(needle);
  const last = lower.lastIndexOf(needle);
  if (!isRemote && first >= 0 && first === last) {
    const afterRoutes = cleanPath.slice(first + needle.length);
    loader = ROUTE_LOADERS[afterRoutes] ?? ROUTE_LOADERS_BY_LOWER[afterRoutes.toLowerCase()];
    if (loader) return loader;
  }
  return undefined;
}

/**
 ${$tr("generatedClient.c128")}
 ${$tr("generatedClient.c072")}
 */
export async function loadPageModule(componentPath: string): Promise<unknown> {
  if (componentPath == null || String(componentPath).trim() === "") {
    return null;
  }
  const cleanPath = normalizeComponentPathForLookup(componentPath);
  if (MODULE_CACHE[cleanPath]) return MODULE_CACHE[cleanPath];
  const loader = findLoaderForPath(cleanPath);
  if (!loader) {
    if (typeof _win.__DWEB_HMR_DEBUG__ !== "undefined" && _win.__DWEB_HMR_DEBUG__) {
      console.warn(${
    JSON.stringify(
      "[dweb] loadPageModule: no loader for path (Windows path mismatch?)",
    )
  }, { componentPath, cleanPath, availableKeys: Object.keys(ROUTE_LOADERS) });
    }
    return null;
  }
  const module = await loader();
  MODULE_CACHE[cleanPath] = module;
  return module;
}

${$tr("generatedClient.c110")}
export async function renderNotFound(containerId: string): Promise<void> {
  const container = _win.document?.getElementById(containerId);
  if (!container) return;
  const loader = ROUTE_LOADERS["_404"];
  if (loader) {
    try {
      const mod = await loader() as Record<string, unknown>;
      const PageComponent = (mod?.default ?? mod?.Page) as unknown;
      if (PageComponent && (typeof PageComponent === "function" || typeof PageComponent === "object")) {
        const skipLayouts = (mod as Record<string, unknown>).inheritLayout === false;
        const layouts = skipLayouts ? [] : await loadLayouts(null);
        const pageProps = { params: {}, query: {}, cookies: {}, path: "/", pathname: "/", search: "", url: "/", method: "GET", requestId: "" };
        ${
    isViewEngine
      ? 'setViewState({ page: PageComponent as never, routeComponent: "_404", props: pageProps, layouts, skipLayouts });\n        _viewEnsureReactiveRoot(containerId);'
      : "renderCSR(PageComponent as never, pageProps, { target: container, layouts, skipLayouts });"
  }
        return;
      }
    } catch (e) {
      console.warn("[dweb] renderNotFound: _404 load failed", e);
    }
  }
  container.innerHTML = \`
      <div style="display:flex;flex-direction:column;justify-content:center;align-items:center;height:100vh;font-family:system-ui,sans-serif;">
        <h1 style="font-size:72px;margin:0;color:#e5e5e5;">404</h1>
        <p style="color:#666;margin-top:16px;">${$tr("client.pageNotFound")}</p>
        <a href="/" style="color:#3b82f6;text-decoration:none;margin-top:24px;">${
    $tr("client.backToHome")
  }</a>
      </div>
    \`;
}

${$tr("generatedClient.c116")}
function escapeHtml(s: string): string {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

${$tr("generatedClient.c065")}
export async function renderError(containerId: string, error: unknown): Promise<void> {
  const container = _win.document?.getElementById(containerId);
  if (!container) return;
  const message = error instanceof Error ? error.message : String(error);
  const loader = ROUTE_LOADERS["_500"];
  if (loader) {
    try {
      const mod = await loader() as Record<string, unknown>;
      const PageComponent = (mod?.default ?? mod?.Page ?? mod?.Error) as unknown;
      if (PageComponent && (typeof PageComponent === "function" || typeof PageComponent === "object")) {
        const skipLayouts = (mod as Record<string, unknown>).inheritLayout === false;
        const layouts = skipLayouts ? [] : await loadLayouts(null);
        const pageProps = { params: {}, query: {}, cookies: {}, path: "/", pathname: "/", search: "", url: "/", method: "GET", requestId: "", error: message, stack: error instanceof Error ? error.stack : undefined };
        ${
    isViewEngine
      ? 'setViewState({ page: PageComponent as never, routeComponent: "_500", props: pageProps, layouts, skipLayouts });\n        _viewEnsureReactiveRoot(containerId);'
      : "renderCSR(PageComponent as never, pageProps, { target: container, layouts, skipLayouts });"
  }
        return;
      }
    } catch (e) {
      console.warn("[dweb] renderError: _500 load failed", e);
    }
  }
  container.innerHTML = \`
      <div style="display:flex;flex-direction:column;justify-content:center;align-items:center;height:100vh;font-family:system-ui,sans-serif;">
        <h1 style="font-size:48px;margin:0;color:#ef4444;">${
    $tr("client.errorOccurred")
  }</h1>
        <p style="color:#666;margin-top:16px;">\${escapeHtml(message)}</p>
        <button type="button" onclick="location.reload()" style="margin-top:24px;padding:8px 24px;background:#3b82f6;color:white;border:none;border-radius:6px;cursor:pointer;">
          ${$tr("client.reload")}
        </button>
      </div>
    \`;
}

${$tr("generatedClient.c113")}
export type ClientRouteMatch = { route: { component: string; path?: string }; params: Record<string, string>; query: Record<string, string> } | null;

${$tr("generatedClient.c081")}
export type ClientRouteGuard = (to: ClientRouteMatch, from: ClientRouteMatch | null) => boolean | string | Promise<boolean | string> | void | Promise<void>;

${$tr("generatedClient.c007")}
export interface ClientRouterLike {
  start(): void;
  match(pathname: string): ClientRouteMatch;
  ${$tr("generatedClient.c070")}
  getCurrentRoute?(): ClientRouteMatch;
  onRouteChange(cb: (match: ClientRouteMatch) => void | Promise<void>): void;
  beforeRoute(guard: ClientRouteGuard): () => void;
  afterRoute(guard: ClientRouteGuard): () => void;
  navigate(path: string, options?: { replace?: boolean; state?: unknown }): Promise<void>;
}

/**
 ${$tr("generatedClient.c088")}
 ${$tr("generatedClient.c093")}
 */
${$tr("generatedClient.c021")}
export const RENDER_STATE: { lastUnmount: (() => void) | null; lastLayouts: LayoutComponent[] | null } = { lastUnmount: null, lastLayouts: null };
${$tr("generatedClient.c071")}
let _DWEB_NAV_DATA_SEQ = 0;
${
    isViewEngine
      ? `
${$tr("generatedClient.c035")}
/**
 ${$tr("generatedClient.c022")}
 ${$tr("generatedClient.c027")}
 */
type _ViewPageState = { page: unknown; routeComponent: string; props: Record<string, unknown> };
type _ViewLayoutState = { layouts: LayoutComponent[]; skipLayouts: boolean };
type _ViewStateRoot = _ViewPageState & _ViewLayoutState;
${$tr("generatedClient.c006")}
const _viewStateBootRoute = ((): string => {
  try {
    const _g = globalThis as unknown as DwebGlobal;
    const _c = _g.__DATA__?.component;
    return typeof _c === "string" && _c.length > 0 ? _c : "";
  } catch {
    return "";
  }
})();
/**
 ${$tr("generatedClient.c033")}
 ${$tr("generatedClient.c037")}
 */
const pageState: Signal<_ViewPageState> = createSignal<_ViewPageState>({ page: null as unknown, routeComponent: _viewStateBootRoute, props: {} as Record<string, unknown> });
const layoutState: Signal<_ViewLayoutState> = createSignal<_ViewLayoutState>({ layouts: [] as LayoutComponent[], skipLayouts: false });
function getPageState(): _ViewPageState {
  return pageState.value;
}
function getLayoutState(): _ViewLayoutState {
  return layoutState.value;
}
function getViewState(): _ViewStateRoot {
  const p = pageState.value;
  const l = layoutState.value;
  return { page: p.page, routeComponent: p.routeComponent, props: p.props, layouts: l.layouts, skipLayouts: l.skipLayouts };
}
/**
 ${$tr("generatedClient.c054")}
 */
function _stableJsonForViewState(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    let out = "[";
    for (let i = 0; i < value.length; i++) {
      if (i > 0) out += ",";
      out += _stableJsonForViewState(value[i]);
    }
    return out + "]";
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  let out = "{";
  for (let i = 0; i < keys.length; i++) {
    if (i > 0) out += ",";
    const k = keys[i]!;
    out += JSON.stringify(k) + ":" + _stableJsonForViewState(obj[k]);
  }
  return out + "}";
}
/**
 ${$tr("generatedClient.c015")}
 ${$tr("generatedClient.c020")}
 */
function _canonicalPagePropsForViewState(p: Record<string, unknown>): string {
  const src = p ?? ({} as Record<string, unknown>);
  const rawParams = src["params"];
  const rawQuery = src["query"];
  const rawData = src["data"];
  const params = rawParams != null && typeof rawParams === "object" && !Array.isArray(rawParams)
    ? rawParams
    : {};
  const query = rawQuery != null && typeof rawQuery === "object" && !Array.isArray(rawQuery)
    ? rawQuery
    : {};
  const data = rawData === undefined || rawData === null ? {} : rawData;
  try {
    return _stableJsonForViewState({ params, query, data });
  } catch {
    return "__dweb:canonicalPagePropsError__";
  }
}
/**
 ${$tr("generatedClient.c082")}
 ${$tr("generatedClient.c009")}
 ${$tr("generatedClient.c012")}
 ${$tr("generatedClient.c118")}
 */
function _canonicalLayoutPropsForViewState(p: Record<string, unknown> | undefined): string {
  const src = p ?? {};
  const rawNested = src["data"];
  const nested =
    rawNested != null && typeof rawNested === "object" && !Array.isArray(rawNested)
      ? (rawNested as Record<string, unknown>)
      : {};
  try {
    return _stableJsonForViewState({
      pathname: src["pathname"] ?? nested["pathname"] ?? null,
      themeMode: src["themeMode"] ?? nested["themeMode"] ?? null,
      uiLocale: src["uiLocale"] ?? nested["uiLocale"] ?? null,
      user: src["user"] ?? nested["user"] ?? null,
    });
  } catch {
    return "__dweb:canonicalLayoutPropsError__";
  }
}
${$tr("generatedClient.c030")}
function _routeKeyForViewState(componentPath: string): string {
  if (componentPath == null || String(componentPath).trim() === "") return "";
  return normalizeComponentPathForLookup(String(componentPath));
}
/**
 ${$tr("generatedClient.c079")}
 ${$tr("generatedClient.c024")}
 ${$tr("generatedClient.c001")}
 */
function _isSameViewStateRoot(a: _ViewStateRoot, b: _ViewStateRoot): boolean {
  if (_routeKeyForViewState(a.routeComponent) !== _routeKeyForViewState(b.routeComponent) || a.skipLayouts !== b.skipLayouts) return false;
  if ((a.page == null) !== (b.page == null)) return false;
  if (a.layouts.length !== b.layouts.length) return false;
  for (let i = 0; i < a.layouts.length; i++) {
    if (
      _canonicalLayoutPropsForViewState(a.layouts[i].props) !==
        _canonicalLayoutPropsForViewState(b.layouts[i].props)
    ) {
      return false;
    }
  }
  return _canonicalPagePropsForViewState(a.props) === _canonicalPagePropsForViewState(b.props);
}
/**
 ${$tr("generatedClient.c025")}
 */
function setViewState(next: _ViewStateRoot, opts?: { force?: boolean }): void {
  const prev = getViewState();
  if (!opts?.force && _isSameViewStateRoot(prev, next)) {
    return;
  }
  const prevPage = pageState.value;
  const prevLayout = layoutState.value;
  const pageChanged = !!opts?.force ||
    _routeKeyForViewState(prevPage.routeComponent) !== _routeKeyForViewState(next.routeComponent) ||
    (prevPage.page == null) !== (next.page == null) ||
    _canonicalPagePropsForViewState(prevPage.props) !== _canonicalPagePropsForViewState(next.props) ||
    prevPage.page !== next.page;
  let layoutChanged = !!opts?.force || prevLayout.skipLayouts !== next.skipLayouts ||
    prevLayout.layouts.length !== next.layouts.length;
  if (!layoutChanged) {
    for (let i = 0; i < next.layouts.length; i++) {
      if (
        _canonicalLayoutPropsForViewState(prevLayout.layouts[i]?.props) !==
          _canonicalLayoutPropsForViewState(next.layouts[i]?.props)
      ) {
        layoutChanged = true;
        break;
      }
    }
  }
  if (pageChanged) {
    pageState.value = { page: next.page, routeComponent: next.routeComponent, props: next.props };
  }
  if (layoutChanged) {
    layoutState.value = { layouts: next.layouts, skipLayouts: next.skipLayouts };
  }
}
let _viewReactiveRoot: { unmount: () => void } | null = null;

${$tr("generatedClient.c003")}
function _viewPageContent(_props: Record<string, unknown>) {
  return () => {
    const s = getPageState();
    if (_win.__DWEB_DEBUG__) console.log("[dweb:view] PageContent getter", { hasPage: !!s.page });
    if (s.page == null && _win.__DWEB_DEBUG__) console.warn("[dweb:view] PageContent getter: s.page is null");
    return buildViewTree(s.page, s.props, [], true);
  };
}

${$tr("generatedClient.c004")}
function _viewEnsureReactiveRoot(containerId: string): void {
  const el = typeof document !== "undefined" ? document.querySelector("#" + containerId) : null;
  if (!el) {
    if (_win.__DWEB_DEBUG__) console.warn("[dweb:view] _viewEnsureReactiveRoot: container not found", containerId);
    return;
  }
  if (!_viewReactiveRoot) {
    const mode = _win.__DWEB_MODE__;
    const isHydrateMode = mode === "hybrid" || mode === "ssr" || mode === "ssg";
    const mismatchMode = _win.__DWEB_MISMATCH_MODE__;
    const reuseDom = isHydrateMode && (mismatchMode === "continue" || mismatchMode === "assert");
    const host = el as HTMLElement;
    const rootFn = () => {
      return () => {
        const s = getLayoutState();
        if (_win.__DWEB_DEBUG__) console.log("[dweb:view] root effect", { layoutsLen: s.layouts?.length ?? 0, skipLayouts: s.skipLayouts });
        return buildViewTree(_viewPageContent, {}, s.layouts, s.skipLayouts);
      };
    };
    let dispose: () => void;
    if (reuseDom) {
      ${$tr("generatedClient.c062")}
      if (_win.__DWEB_DEBUG__) console.log("[dweb:view] _viewEnsureReactiveRoot: hydrate #" + containerId, mismatchMode);
      const hydrateWhen = _win.__DWEB_HYDRATE_WHEN__;
      dispose = hydrate(rootFn, host, hydrateWhen === "load" || hydrateWhen === "idle" || hydrateWhen === "visible" || hydrateWhen === "interaction" ? { mismatchMode: mismatchMode, when: hydrateWhen } : { mismatchMode: mismatchMode });
    } else {
      ${$tr("generatedClient.c074")}
      if (_win.__DWEB_DEBUG__) console.log("[dweb:view] _viewEnsureReactiveRoot: clearing #" + containerId + (isHydrateMode ? " (mount mode)" : " (csr, replace loading shell)"));
      if (typeof host.replaceChildren === "function") host.replaceChildren(); else host.innerHTML = "";
      dispose = mount(rootFn, host);
    }
    _viewReactiveRoot = { unmount: dispose };
    if (_win.__DWEB_DEBUG__) console.log("[dweb:view] _viewEnsureReactiveRoot: done, container childCount=" + (el as HTMLElement).childNodes.length);
    RENDER_STATE.lastUnmount = () => {
      _viewReactiveRoot?.unmount();
      _viewReactiveRoot = null;
    };
  }
}
`
      : ""
  }

${RESOLVE_HMR_PAGE_MODULE_SOURCE}

export async function setupHydrationRouterAndHmr(opts: {
  g: DwebGlobal;
  router: ClientRouterLike;
  containerId: string;
  engine: "react" | "preact" | "view";
  layouts: LayoutComponent[];
  isHydratedRef: { current: boolean };
  isHybridMode: boolean;
}): Promise<void> {
  const { g, router, containerId,${
    isViewEngine ? "" : " engine,"
  } layouts, isHydratedRef, isHybridMode } = opts;
  ${$tr("generatedClient.c017")}
  await new Promise<void>((resolve) => {
    const sel = "#" + containerId;
    if (typeof document !== "undefined" && document.querySelector(sel)) {
      resolve();
      return;
    }
    if (typeof document !== "undefined" && document.readyState === "complete") {
      resolve();
      return;
    }
    ${$tr("generatedClient.c063")}
    if (typeof globalThis.addEventListener === "function") {
      globalThis.addEventListener("DOMContentLoaded", () => resolve(), { once: true });
    } else {
      resolve();
    }
  });
  const unmountPrevious = (): void => {
    if (RENDER_STATE.lastUnmount) {
      RENDER_STATE.lastUnmount();
      RENDER_STATE.lastUnmount = null;
    }
  };
  if (isHybridMode && !isHydratedRef.current) {
    const currentPath = (typeof _win.location !== "undefined" && _win.location?.pathname) ? _win.location.pathname.replace(/\\/$/, "") || "/" : "/";
    const dataPath = ((g.__DATA__?.pathname ?? g.__DATA__?.route) ?? "").replace(/\\/$/, "") || "/";
    if (dataPath === currentPath) {
      try {
        const hydrationData = g.__DATA__!;
        const componentPath = hydrationData.component || "";
        const module = await loadPageModule(componentPath) as Record<string, unknown>;
        _dwebPrevPagePt = (module as Record<string, unknown>)?.transition ?? (module as Record<string, unknown>)?.pageTransition;
        const PageComponent = module?.default ?? module?.Page;
        if (!PageComponent) {
          const msg = ${
    JSON.stringify($tr("client.hydrationFailed"))
  } + (componentPath ? \`: component "\${componentPath}" not found\` : "");
          console.error(msg);
          await renderError(containerId, new Error(msg));
          return;
        }
        const skipLayouts = module?.inheritLayout === false;
        ${hybridInitBlock}
      } catch (error) {
        console.error(${
    JSON.stringify($tr("client.hydrationFailed"))
  } + ":", error);
        await renderError(containerId, error);
      }
    }
  }
  g.__HMR_REFRESH__ = async (hmrOpts) => {
    const chunkUrl = hmrOpts?.chunkUrl;
    const routeChunkUrls = hmrOpts?.routeChunkUrls;
    if (typeof _win.__DWEB_HMR_DEBUG__ !== "undefined" && _win.__DWEB_HMR_DEBUG__) {
      console.log(${JSON.stringify($tr("client.hmrDebugEnabled"))});
    }
    const pathname = (typeof _win.location !== "undefined" && _win.location?.pathname) ? _win.location.pathname : "/";
    const match = router.match(pathname);
    if (!match) {
      if (typeof _win.__DWEB_HMR_DEBUG__ !== "undefined" && _win.__DWEB_HMR_DEBUG__) {
        console.log(${JSON.stringify($tr("client.hmrNoMatchRenderNotFound"))});
      }
      unmountPrevious(); await renderNotFound(containerId); return;
    }
    const comp = match.route.component;
    const hmrMod = resolveHmrPageModule(
      typeof chunkUrl === "string" ? chunkUrl : undefined,
      routeChunkUrls && typeof routeChunkUrls === "object"
        ? routeChunkUrls
        : undefined,
      comp,
    );
    if (typeof _win.__DWEB_HMR_DEBUG__ !== "undefined" && _win.__DWEB_HMR_DEBUG__) {
      console.log(${JSON.stringify($tr("client.hmrChunkUrlMatch"))}, {
        chunkUrl,
        comp,
        hmrMod,
      });
    }
    if (hmrMod.action === "preload") {
      const path = hmrMod.url.startsWith("/") ? hmrMod.url : "/" + hmrMod.url;
      const busted = path + (path.includes("?") ? "&" : "?") + "t=" + Date.now();
      if (typeof _win.__DWEB_HMR_DEBUG__ !== "undefined" && _win.__DWEB_HMR_DEBUG__) {
        console.log("[dweb:hmr] preload other route page", { chunkUrl, comp, busted, component: hmrMod.component });
      }
      try {
        const mod = await import(/* @vite-ignore */ busted);
        const cleanPath = normalizeComponentPathForLookup(hmrMod.component);
        MODULE_CACHE[cleanPath] = mod;
        if (Object.prototype.hasOwnProperty.call(ROUTE_LOADERS, hmrMod.component)) {
          setRouteLoader(hmrMod.component, () => Promise.resolve(mod));
        } else {
          const loaderKey = ROUTE_LOADER_KEY_BY_LOWER[cleanPath.toLowerCase()];
          if (loaderKey) {
            setRouteLoader(loaderKey, () => Promise.resolve(mod));
          }
        }
      } catch (err) {
        console.warn("[dweb:hmr] preload failed", err);
      }
      return;
    }
    if (hmrMod.action === "skip") {
      if (typeof _win.__DWEB_HMR_DEBUG__ !== "undefined" && _win.__DWEB_HMR_DEBUG__) {
        console.log("[dweb:hmr] skip other route page", { chunkUrl, comp });
      }
      return;
    }
    for (const key of Object.keys(MODULE_CACHE)) delete MODULE_CACHE[key];
    clearLayoutCache();
    const loadModule = () => {
      if (hmrMod.action === "import") {
        const path = hmrMod.url.startsWith("/") ? hmrMod.url : "/" + hmrMod.url;
        const busted = path + (path.includes("?") ? "&" : "?") + "t=" + Date.now();
        if (typeof _win.__DWEB_HMR_DEBUG__ !== "undefined" && _win.__DWEB_HMR_DEBUG__) {
          console.log(${
    JSON.stringify($tr("client.hmrForceFetchWithChunkUrl"))
  }, busted);
        }
        return import(/* @vite-ignore */ busted);
      }
      ${$tr("generatedClient.c083")}
      return loadPageModule(match.route.component);
    };
    const scrollX = typeof _win.scrollX === "number" ? _win.scrollX : 0;
    const scrollY = typeof _win.scrollY === "number" ? _win.scrollY : 0;
    ${$tr("generatedClient.c057")}
    const oldCssEls = typeof _win.document !== "undefined"
      ? Array.from(_win.document.querySelectorAll("[data-dweb-route-css]"))
      : [];
    ${$tr("generatedClient.c048")}
    loadModule()
      .then(async (mod) => {
        if (typeof _win.__DWEB_HMR_DEBUG__ !== "undefined" && _win.__DWEB_HMR_DEBUG__) {
          console.log(${
    JSON.stringify($tr("client.hmrLoadModuleComplete"))
  }, { hasDefault: !!(mod as Record<string, unknown>)?.default, componentPath: match.route.component });
        }
        const modObj = mod as Record<string, unknown>;
        if (!modObj) { await renderNotFound(containerId); return; }
        const PageComponent = modObj.default ?? modObj.Page;
        if (!PageComponent) { await renderNotFound(containerId); return; }
        const skipLayouts = modObj.inheritLayout === false;
        return ${loadLayoutsCallRender}.then(async (layoutList) => {
          type _HmrNavProps = { params?: Record<string, string>; query?: Record<string, string>; cookies?: Record<string, string>; path?: string; pathname?: string; search?: string; url?: string; method?: string; requestId?: string; layoutData?: unknown[]; data?: unknown };
          let _hmrNavProps: _HmrNavProps = { params: match.params || {}, query: match.query || {}, cookies: {}, path: "/", pathname: "/", search: "", url: "/", method: "GET", requestId: "" };
          try {
            const _hmrPathname = (typeof _win.location !== "undefined" && _win.location.pathname) ? _win.location.pathname : "/";
            const _hmrSearch = (typeof _win.location !== "undefined" && _win.location.search) ? _win.location.search : "";
            ${$tr("generatedClient.c075")}
            const _spaDataMode = _win.__DWEB_MODE__ === "csr" || _win.__DWEB_MODE__ === "hybrid";
            if (_spaDataMode && _hmrPathname && _hmrPathname !== "${DWEB_DATA_PATH}" && _hmrPathname.indexOf("/_") !== 0 && _hmrPathname.indexOf("//") === -1) {
              const _hmrDataUrl = "${DWEB_DATA_PATH}" + _hmrSearch;
              const _hmrDataRes = await fetch(_hmrDataUrl, { headers: { "${DWEB_DATA_PATH_HEADER}": _hmrPathname } });
              if (_hmrDataRes && _hmrDataRes.ok) {
                _hmrNavProps = (await _hmrDataRes.json()) as _HmrNavProps;
              }
            }
          } catch {
            /* ${$tr("generatedClient.c137")} */
          }
          const _hmrLayoutData = (_hmrNavProps && Array.isArray(_hmrNavProps.layoutData)) ? _hmrNavProps.layoutData : [];
          const _hmrLayouts: LayoutComponent[] = skipLayouts ? [] : (_hmrLayoutData.length
            ? layoutList.map((l, i) => ({ component: l.component, props: (_hmrLayoutData[i] ?? l.props ?? {}) as Record<string, unknown> }))
            : layoutList);
          const _hmrPath = (typeof _win.location !== "undefined" && _win.location.pathname) ? _win.location.pathname : "/";
          const _hmrQuery = (typeof _win.location !== "undefined" && _win.location.search) ? _win.location.search : "";
          const _hmrHref = (typeof _win.location !== "undefined" && _win.location.href) ? _win.location.href : (_hmrPath + _hmrQuery);
          const _hmrPageProps = _hmrNavProps
            ? { params: _hmrNavProps.params || (match.params || {}), query: _hmrNavProps.query || (match.query || {}), cookies: _hmrNavProps.cookies || {}, path: _hmrNavProps.path || _hmrPath, pathname: _hmrNavProps.pathname || _hmrPath, search: _hmrNavProps.search != null ? _hmrNavProps.search : _hmrQuery, url: _hmrNavProps.url || _hmrHref, method: _hmrNavProps.method || "GET", requestId: _hmrNavProps.requestId || "", data: _hmrNavProps.data }
            : { params: match.params || {}, query: match.query || {}, cookies: {}, path: _hmrPath, pathname: _hmrPath, search: _hmrQuery, url: _hmrHref, method: "GET", requestId: "" };
          if (typeof _win.__DWEB_HMR_DEBUG__ !== "undefined" && _win.__DWEB_HMR_DEBUG__) {
            console.log(${
    JSON.stringify($tr("client.hmrRenderCsrBefore"))
  }, { componentPath: match.route.component });
          }
          ${$tr("generatedClient.c101")}
          ${hmrBeforeRenderSnippet}
          oldCssEls.forEach((el) => { el.remove(); });
          ${hmrRenderSnippet}
          if (typeof _win.__DWEB_HMR_DEBUG__ !== "undefined" && _win.__DWEB_HMR_DEBUG__) {
            console.log(${JSON.stringify($tr("client.hmrRenderCsrComplete"))});
          }
          if (typeof _win.scrollTo === "function") {
            const sx = scrollX;
            const sy = scrollY;
            if (typeof _win.requestAnimationFrame === "function") {
              _win.requestAnimationFrame(() => {
                _win.scrollTo(sx, sy);
              });
            } else {
              _win.scrollTo(sx, sy);
            }
          }
          if (typeof _win.document !== "undefined") {
            HMR_CSS_ENTRIES.forEach((entry) => {
              const el = _win.document.getElementById(entry.styleId);
              if (!el) return;
              ${$tr("generatedClient.c073")}
              if (el.tagName === "LINK") {
                const oldLink = el as HTMLLinkElement;
                const nextHref = entry.url + "?t=" + Date.now();
                const nextLink = oldLink.cloneNode(false) as HTMLLinkElement;
                nextLink.removeAttribute("id");
                nextLink.href = nextHref;
                nextLink.onload = () => {
                  oldLink.remove();
                  nextLink.id = entry.styleId;
                };
                nextLink.onerror = () => {
                  nextLink.remove();
                };
                oldLink.after(nextLink);
              } else {
                fetch(entry.url + "?t=" + Date.now())
                  .then((r) => r.ok ? r.text() : Promise.reject(new Error(${
    JSON.stringify($tr("client.hmrCssFetchFailedPrefix"))
  } + r.statusText)))
                  .then((css) => { el.textContent = css; })
                  .catch(() => {});
              }
            });
          }
        });
      })
      .catch((err) => {
        if (typeof _win.__DWEB_HMR_DEBUG__ !== "undefined" && _win.__DWEB_HMR_DEBUG__) {
          console.error(${
    JSON.stringify($tr("client.hmrLoadModuleRenderFailed"))
  }, err);
        }
        console.warn(${
    JSON.stringify($tr("client.hmrFallback"))
  } + ":", err?.message || err);
      });
  };

  ${$tr("generatedClient.c002")}
  const _routeChangeReadyPath = (typeof _win.location !== "undefined" && _win.location?.pathname) ? _win.location.pathname.replace(/\\/$/, "") || "/" : "/";
  let skipNextRouteChange = true;
  router.onRouteChange(async (match) => {
    if (!match) { unmountPrevious(); await renderNotFound(containerId); _dwebReleasePageBackground(); return; }
    if (skipNextRouteChange) {
      skipNextRouteChange = false;
      const _cbPath = (typeof _win.location !== "undefined" && _win.location?.pathname) ? _win.location.pathname.replace(/\\/$/, "") || "/" : "/";
      if (_cbPath === _routeChangeReadyPath) return;
    }
    if (isHybridMode && !isHydratedRef.current) {
      isHydratedRef.current = true;
      const _hydPath = (typeof _win.location !== "undefined" && _win.location?.pathname) ? _win.location.pathname.replace(/\\/$/, "") || "/" : "/";
      const _dataPath = ((g.__DATA__?.pathname ?? g.__DATA__?.route) ?? "").replace(/\\/$/, "") || "/";
      if (_hydPath === _dataPath) return;
    }
    try {
      // Same pathname+search (re-click current menu / hash-only): do not flash loading.
      const _showPath = (typeof _win.location !== "undefined" && _win.location.pathname) ? _win.location.pathname : "/";
      const _showSearch = (typeof _win.location !== "undefined" && _win.location.search) ? _win.location.search : "";
      const _showPathAndSearch = _showPath + _showSearch;
      const _skipLoadingSamePage = (typeof (g as DwebGlobal).__DWEB_LAST_PATHNAME__ === "string" && (g as DwebGlobal).__DWEB_LAST_PATHNAME__ === _showPathAndSearch);
      if (!_skipLoadingSamePage) _dwebPreloadLoadingModules();
      const _loadingShown = !_skipLoadingSamePage ? _dwebShowRouteLoading(match) : Promise.resolve();
      // Await mount so overlay is visible before module/__data wait (custom-only; no default flash).
      if (!_skipLoadingSamePage) await _loadingShown;
      ${deferredNavLoadModuleSnippet}
      if (!module) { _dwebLoadingHoldUntilData = false; unmountPrevious(); await renderNotFound(containerId); _dwebHideRouteLoading(true); _dwebReleasePageBackground(); return; }
      const PageComponent = module.default ?? module.Page;
      if (!PageComponent) { _dwebLoadingHoldUntilData = false; unmountPrevious(); await renderNotFound(containerId); _dwebHideRouteLoading(true); _dwebReleasePageBackground(); return; }
      // Loading close depends on __data cache: hit closes after cache render; miss waits for __data+render.
      void _loadingShown;
      const _destTransitionRaw = (module as Record<string, unknown>).transition ?? (module as Record<string, unknown>).pageTransition;
      // ${$tr("generatedClient.c138")}
      const _pageTransitionRaw = _destTransitionRaw != null ? _destTransitionRaw : _dwebPrevPagePt;
      _dwebPrevPagePt = _destTransitionRaw;
      const skipLayouts = module.inheritLayout === false;
      /**
       ${$tr("generatedClient.c038")}
       ${$tr("generatedClient.c050")}
       ${$tr("generatedClient.c044")}
       */
      const _renderNavPage = async (_props: _NavProps, _withHead: boolean, _animate: boolean = false): Promise<void> => {
        _navProps = _props;
        if (_withHead) {
      ${applyRouteMetadataHeadSnippet}
        }
        const _doNavRender = async (): Promise<void> => {
      ${onRouteChangeRenderSnippet}
        };
        if (_animate) {
          const _ptHost = (typeof document !== "undefined" ? document.querySelector("#" + containerId) : null) as HTMLElement | null;
          if (_ptHost) {
            await _dwebWithPageTransition(_ptHost, _pageTransitionRaw, _doNavRender, match);
          } else {
            await _doNavRender();
          }
        } else {
          await _doNavRender();
        }
      };
      if (_samePageHashOnly) {
        ${$tr("generatedClient.c108")}
        ${$tr("generatedClient.c109")}
        ${$tr("generatedClient.c111")}
        _dwebLoadingHoldUntilData = false;
        _dwebHideRouteLoading(true);
        _dwebReleasePageBackground();
        return;
      }
      if (_reservedOrInvalid) {
        _dwebLoadingHoldUntilData = false;
        await _renderNavPage(_navProps, false, false);
        return;
      }
      // Cache-aware __data: cache hit -> render cache + close loading; miss -> hold until __data + render.
      ${$tr("generatedClient.c092")}
      const _navSeqCapture = _navSeq;
      const _cachedNavProps = (_spaDataMode && !_reservedOrInvalid)
        ? await _dwebReadDataCache(_pathAndSearch)
        : null;
      if (_cachedNavProps) {
        _dwebLoadingHoldUntilData = false;
        await _renderNavPage({
          ..._cachedNavProps,
          params: _cachedNavProps.params || match.params || {},
          query: _cachedNavProps.query || match.query || {},
        }, true, true);
        ${$tr("generatedClient.c096")}
        void (async (): Promise<void> => {
          try {
      ${deferredNavFetchDataSnippet}
            if (_navSeqCapture !== _DWEB_NAV_DATA_SEQ) return;
            await _dwebWriteDataCache(_pathAndSearch, _fullNavProps);
            await _renderNavPage(_fullNavProps, true, false);
          } catch (_navDataErr) {
            if (_navSeqCapture !== _DWEB_NAV_DATA_SEQ) return;
            if (_win.__DWEB_DEBUG__) console.warn("[dweb] deferred __data fetch failed:", _navDataErr);
          }
        })();
      } else {
        _dwebLoadingHoldUntilData = true;
        try {
      ${deferredNavFetchDataSnippet}
          if (_navSeqCapture !== _DWEB_NAV_DATA_SEQ) return;
          if (_spaDataMode && !_reservedOrInvalid) {
            await _dwebWriteDataCache(_pathAndSearch, _fullNavProps);
          }
          _dwebLoadingHoldUntilData = false;
          await _renderNavPage(_fullNavProps, true, true);
        } catch (_navDataErr) {
          if (_navSeqCapture !== _DWEB_NAV_DATA_SEQ) return;
          _dwebLoadingHoldUntilData = false;
          if (_win.__DWEB_DEBUG__) console.warn("[dweb] __data fetch failed:", _navDataErr);
          await _renderNavPage(_navProps, false, true);
        }
      }
    } catch (error) {
      console.error(${
    JSON.stringify($tr("client.pageLoadError"))
  } + ":", error);
      unmountPrevious();
      await renderError(containerId, error);
      _dwebLoadingHoldUntilData = false;
      _dwebHideRouteLoading(true);
      _dwebReleasePageBackground();
    }
  });
  ${$tr("generatedClient.c076")}
  ${$tr("generatedClient.c060")}
  ${$tr("generatedClient.c103")}
  _dwebPreloadLoadingModules();
  router.start();
}

${$tr("generatedClient.c026")}
export interface DwebApp {
  renderCurrentRoute(): Promise<void>;
  router: ClientRouterLike;
}

/**
 ${$tr("generatedClient.c023")}
 ${$tr("generatedClient.c008")}
 */
export async function initApp(): Promise<DwebApp> {
  const g = globalThis as unknown as DwebGlobal;
  const routes = g.__DWEB_ROUTES__ || [];
  const engine = g.__DWEB_ENGINE__ || "${engine}";
  const containerId = g.__DWEB_CONTAINER_ID__ || "app";
  const isHybridMode = (g.__DWEB_MODE__ === "hybrid" || g.__DWEB_MODE__ === "ssr" || g.__DWEB_MODE__ === "ssg") && !!g.__DATA__;
  const router = createRouter({
    routes,
    engine,
    ${$tr("generatedClient.c016")}
    debug: !!(_win.__DWEB_DEBUG__) || !!(_win.__DWEB_ROUTER_DEBUG__),
    ${$tr("generatedClient.c091")}
    interceptLinks: _win.__DWEB_MODE__ !== "ssr" && _win.__DWEB_MODE__ !== "ssg",
  });
  ${$tr("generatedClient.c029")}
  ${$tr("generatedClient.c107")}
${initAppLayoutsAndHydrateBody}

  /**
   ${$tr("generatedClient.c014")}
   */
  let _dwebRcrCoalesceToken = 0;
  async function renderCurrentRouteImpl(): Promise<void> {
    const myToken = _dwebRcrCoalesceToken;
    const pathname = (typeof _win.location !== "undefined" && _win.location?.pathname) ? _win.location.pathname : "/";
    const match = router.match(pathname);
    if (!match) {
      if (RENDER_STATE.lastUnmount) { RENDER_STATE.lastUnmount(); RENDER_STATE.lastUnmount = null; }
      await renderNotFound(containerId);
      return;
    }
    try {
      const module = await loadPageModule(match.route.component) as Record<string, unknown>;
      _dwebPrevPagePt = (module as Record<string, unknown>)?.transition ?? (module as Record<string, unknown>)?.pageTransition;
      if (myToken !== _dwebRcrCoalesceToken) return;
      if (!module) {
        if (RENDER_STATE.lastUnmount) { RENDER_STATE.lastUnmount(); RENDER_STATE.lastUnmount = null; }
        await renderNotFound(containerId);
        return;
      }
      const PageComponent = module.default ?? module.Page;
      if (!PageComponent) {
        if (RENDER_STATE.lastUnmount) { RENDER_STATE.lastUnmount(); RENDER_STATE.lastUnmount = null; }
        await renderNotFound(containerId);
        return;
      }
      const skipLayouts = module.inheritLayout === false;
      const layoutList = await ${loadLayoutsCallRender};
      if (myToken !== _dwebRcrCoalesceToken) return;
      ${renderCurrentRouteSnippet}
    } catch (error) {
      if (myToken !== _dwebRcrCoalesceToken) return;
      console.error(${
    JSON.stringify($tr("client.pageLoadError"))
  } + ":", error);
      if (RENDER_STATE.lastUnmount) { RENDER_STATE.lastUnmount(); RENDER_STATE.lastUnmount = null; }
      await renderError(containerId, error);
    }
  }

  async function renderCurrentRoute(): Promise<void> {
    const t = ++_dwebRcrCoalesceToken;
    await Promise.resolve();
    if (t !== _dwebRcrCoalesceToken) {
      return;
    }
    await renderCurrentRouteImpl();
  }

  ${$tr("generatedClient.c052")}
  if (!isHybridMode) await renderCurrentRoute();
${
    isViewEngine
      ? `  ${$tr("generatedClient.c005")}
  else if (!_viewReactiveRoot) await renderCurrentRoute();
`
      : ""
  }  ${$tr("generatedClient.c099")}
  {
    const _pp = (typeof _win.location !== "undefined" && _win.location?.pathname) ? _win.location.pathname : "/";
    const _pm = router.match(_pp);
    _dwebScheduleRoutePreload(_pm && _pm.route ? _pm.route.component : null);
  }
  return { renderCurrentRoute, router };
}
`;
}
