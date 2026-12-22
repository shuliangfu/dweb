/**
 * View Hybrid/SSR 水合错位策略（AppConfig.render.hydration.mismatchMode）。
 * 未设置时客户端保持清空再 mount；仅 continue|assert 走 view hydrate。
 */

export type DwebMismatchMode = "continue" | "assert" | "remount";

/**
 * 整页 view `hydrate` 的时机。省略或非法值不注入，客户端立刻水合。
 * `when` 推迟的是整页根（含布局），只在 continue|assert 复用 DOM 时生效。
 */
export type DwebHydrateWhen = "load" | "idle" | "visible" | "interaction";

/** 规范化配置/全局注入值；非法则 undefined（视为未设置）。 */
export function normalizeMismatchMode(
  value: unknown,
): DwebMismatchMode | undefined {
  if (value === "continue" || value === "assert" || value === "remount") {
    return value;
  }
  return undefined;
}

/** 仅接受 view 的四种时机；其它值视为未设置。 */
export function normalizeHydrateWhen(
  value: unknown,
): DwebHydrateWhen | undefined {
  if (
    value === "load" || value === "idle" || value === "visible" ||
    value === "interaction"
  ) {
    return value;
  }
  return undefined;
}

/**
 * 把已规范化的水合配置写成客户端引导语句。
 * 未设置的字段不注入，避免改掉默认的立刻水合和 wipe+mount。
 */
export function appendHydrationBootstrap(
  statements: string[],
  hydration: { mismatchMode?: unknown; when?: unknown } | undefined,
): void {
  const mismatchMode = normalizeMismatchMode(hydration?.mismatchMode);
  if (mismatchMode) {
    statements.push(
      `globalThis.__DWEB_MISMATCH_MODE__ = ${JSON.stringify(mismatchMode)};`,
    );
  }
  const when = normalizeHydrateWhen(hydration?.when);
  if (when) {
    statements.push(
      `globalThis.__DWEB_HYDRATE_WHEN__ = ${JSON.stringify(when)};`,
    );
  }
}

/** continue|assert 时 View 首屏应 hydrate 复用 SSR DOM；remount/未设置走 wipe+mount。 */
export function shouldViewHydrateReuseDom(
  mode: DwebMismatchMode | undefined,
): boolean {
  return mode === "continue" || mode === "assert";
}
