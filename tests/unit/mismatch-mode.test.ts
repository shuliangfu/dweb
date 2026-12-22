/**
 * render.hydration.mismatchMode 规范化与 View 首屏策略
 */

import "../setup.ts";
import { fromFileUrl, join, readTextFile } from "@dreamer/runtime-adapter";
import { describe, expect, it } from "@dreamer/test";
import {
  appendHydrationBootstrap,
  normalizeHydrateWhen,
  normalizeMismatchMode,
  shouldViewHydrateReuseDom,
} from "../../src/utils/mismatch-mode.ts";

describe("mismatch-mode", () => {
  it("normalizeMismatchMode：仅接受 continue|assert|remount", () => {
    expect(normalizeMismatchMode("continue")).toBe("continue");
    expect(normalizeMismatchMode("assert")).toBe("assert");
    expect(normalizeMismatchMode("remount")).toBe("remount");
    expect(normalizeMismatchMode(undefined)).toBeUndefined();
    expect(normalizeMismatchMode("")).toBeUndefined();
    expect(normalizeMismatchMode("wipe")).toBeUndefined();
    expect(normalizeMismatchMode(1)).toBeUndefined();
  });

  it("normalizeHydrateWhen：仅接受 load|idle|visible|interaction", () => {
    expect(normalizeHydrateWhen("load")).toBe("load");
    expect(normalizeHydrateWhen("idle")).toBe("idle");
    expect(normalizeHydrateWhen("visible")).toBe("visible");
    expect(normalizeHydrateWhen("interaction")).toBe("interaction");
    expect(normalizeHydrateWhen(undefined)).toBeUndefined();
    expect(normalizeHydrateWhen("soon")).toBeUndefined();
    expect(normalizeHydrateWhen(1)).toBeUndefined();
  });

  it("appendHydrationBootstrap：未设置的字段不注入", () => {
    const statements: string[] = [];
    appendHydrationBootstrap(statements, undefined);
    appendHydrationBootstrap(statements, {
      when: "soon",
      mismatchMode: "nope",
    });
    expect(statements).toEqual([]);
    appendHydrationBootstrap(statements, {
      mismatchMode: "continue",
      when: "idle",
    });
    expect(statements).toEqual([
      'globalThis.__DWEB_MISMATCH_MODE__ = "continue";',
      'globalThis.__DWEB_HYDRATE_WHEN__ = "idle";',
    ]);
    const onlyWhen: string[] = [];
    appendHydrationBootstrap(onlyWhen, { when: "visible" });
    expect(onlyWhen).toEqual([
      'globalThis.__DWEB_HYDRATE_WHEN__ = "visible";',
    ]);
  });

  it("SSR、hybrid、SSG 都把水合配置交给 appendHydrationBootstrap", async () => {
    const srcRoot = fromFileUrl(new URL("../../src/", import.meta.url));
    for (
      const rel of [
        "feature/render-ssr.ts",
        "feature/render-hybrid.ts",
        "core/app.ts",
      ]
    ) {
      const text = await readTextFile(join(srcRoot, rel));
      expect(text).toContain("appendHydrationBootstrap(");
    }
  });

  it("shouldViewHydrateReuseDom：仅 continue|assert 为 true（默认/remount 保持 wipe+mount）", () => {
    expect(shouldViewHydrateReuseDom(undefined)).toBe(false);
    expect(shouldViewHydrateReuseDom("remount")).toBe(false);
    expect(shouldViewHydrateReuseDom("continue")).toBe(true);
    expect(shouldViewHydrateReuseDom("assert")).toBe(true);
  });
});
