/**
 * Unit tests for page transition normalize/resolve (config name: transition).
 */
import "../setup.ts";
import { describe, expect, it } from "@dreamer/test";
import {
  normalizePageTransition,
  PAGE_TRANSITION_NAMES,
  resolvePageTransition,
} from "../../src/feature/page-transition.ts";

describe("page-transition (render.transition)", () => {
  it("normalize string names", () => {
    expect(normalizePageTransition("push").type).toBe("push");
    expect(normalizePageTransition("slide-top").type).toBe("slide-top");
    expect(normalizePageTransition("scale-down").type).toBe("scale-down");
    expect(normalizePageTransition("none").durationMs).toBe(0);
  });

  it("page export overrides render.transition", () => {
    const resolved = resolvePageTransition("push", "fade-shift");
    expect(resolved.type).toBe("fade-shift");
  });

  it("lists all built-in names", () => {
    expect(PAGE_TRANSITION_NAMES.includes("push")).toBe(true);
    expect(PAGE_TRANSITION_NAMES.includes("shared-element")).toBe(true);
    expect(PAGE_TRANSITION_NAMES.includes("spring")).toBe(true);
    expect(PAGE_TRANSITION_NAMES.includes("hero")).toBe(true);
  });
});
