/**
 * init 脚手架常量：菜单选项顺序、默认端口、第三方版本等
 */

import type {
  ApiMode,
  AppKind,
  Engine,
  ExampleLevel,
  RenderMode,
  Style,
} from "./types.ts";

/** 运行时菜单顺序（下标 0 为默认） */
export const RUNTIMES = ["deno", "bun"] as const;

/** 应用种类菜单顺序（下标 0 为默认 Web） */
export const APP_KINDS: AppKind[] = ["web", "api", "console"];

/** 多应用下 api 固定目录名（一项目至多一个） */
export const API_APP_NAME = "api";

/** 多应用下 console 固定目录名（一项目至多一个） */
export const CONSOLE_APP_NAME = "console";

/** 模板引擎菜单顺序（与 interactiveMenu 选项一致），下标 0 为默认 */
export const ENGINES: Engine[] = ["view", "preact", "react"];

/** 渲染模式菜单顺序 */
export const RENDER_MODES: RenderMode[] = ["hybrid", "ssr", "csr", "ssg"];

/** 样式方案菜单顺序 */
export const STYLES: Style[] = ["tailwind", "unocss", "none"];

/** 示例粒度菜单顺序 */
export const EXAMPLE_LEVELS: ExampleLevel[] = ["with-about", "minimal"];

/** API 模式菜单顺序（下标 0 为默认 action） */
export const API_MODES: ApiMode[] = ["action", "restful"];

/** 多应用端口起始值，单应用固定 3000 */
export const DEFAULT_PORT_BASE = 3000;

/** fetchDreamerVersions 失败时 view 引擎的兜底版本 */
export const FALLBACK_VIEW_VERSION = "3.0.0";

/** fetchDreamerVersions 失败时 @dreamer/store 的兜底版本（Web 应用才写入依赖） */
export const FALLBACK_STORE_VERSION = "2.0.0";

/**
 * Preact 基准版本（模板中写成 `^${PREACT_VERSION}`，与根项目一致；与 @dreamer/render@^1.5（Preact 11）对齐）
 */
export const PREACT_VERSION = "11.1.1";

/** React / React-DOM 的范围起点必须一致，React 19 会在实际版本不一致时拒绝启动。 */
export const REACT_VERSION = "19.3.1";
export const REACT_DOM_VERSION = "19.3.1";
export const SCHEDULER_VERSION = "0.28.0";

/** Tailwind v4 / PostCSS 基准版本（输出带 ^） */
export const TAILWIND_VERSION = "4.3.4";
export const POSTCSS_VERSION = "8.5.32";

/** UnoCSS 基准版本（输出带 ^） */
export const UNOCSS_CORE_VERSION = "66.12.0";

/**
 * 脚手架写入的 `@dreamer/test` 版本（与 dweb 本仓 imports 对齐）
 * 用例层 describe/it/expect；执行仍由 `dweb-cli test` → 宿主 test
 */
export const DREAMER_TEST_VERSION = "1.2.3";
