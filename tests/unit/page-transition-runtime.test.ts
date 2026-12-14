/**
 * Page transition runtime: overlapping navigations must abort the previous
 * transition (DEN-40 leftover transform / DEN-41 background loss), and the
 * generated client must refresh layout pathname on phase-1 render so chrome
 * like a bottom TabBar can update active state immediately (DEN-41 delay).
 */
import { SKIP_WINDOWS_BUN_BROWSER } from "../setup.ts";
import { describe, expect, it } from "@dreamer/test";
import { esbuild } from "@dreamer/esbuild";
import { chromium } from "playwright";
import { generateClientDepContent } from "../../src/feature/csr-client-dep.ts";

function generatedClient(engine: "view" | "preact" = "view"): string {
  return generateClientDepContent(
    engine,
    [{
      componentPath: "index",
      fullPath: "/tmp/routes/index.tsx",
      importName: "Index",
    }],
    "/tmp/routes",
    false,
    [],
    "csr",
  );
}

/** Extract transition runtime and expose withTransition for the browser test. */
async function transitionHelperJs(): Promise<string> {
  const src = generatedClient("view");
  const startMarker = "type _DwebPtOpts = ";
  const start = src.indexOf(startMarker);
  if (start < 0) throw new Error("page transition runtime missing");
  const endMarker = "_dwebPtCleanup = null;\n      cleanup();\n    }\n  }\n}\n";
  const end = src.indexOf(endMarker, start);
  if (end < 0) throw new Error("_dwebWithPageTransition end missing");
  const i = end + endMarker.length;
  const stubs = [
    "type DwebGlobal = Record<string, unknown>;",
    "function _dwebPtSuppressLoading(): void {}",
    "function _dwebPtReleaseLoading(): void {}",
    "(globalThis as unknown as Record<string, unknown>).__pt = {",
    "  withTransition: _dwebWithPageTransition,",
    "  abort: _dwebPtAbortActive,",
    "  seq: () => _dwebPtSeq,",
    "};",
  ].join("\n");
  const ts = src.slice(start, i) + "\n" + stubs;
  const result = await esbuild.transform(ts, {
    loader: "ts",
    format: "esm",
    target: "es2022",
  });
  return result.code;
}

describe("page transition runtime (overlap + layout pathname)", () => {
  it("generated client aborts in-flight transitions and refreshes layout pathname", () => {
    for (const engine of ["view", "preact"] as const) {
      const src = generatedClient(engine);
      expect(src).toContain("_dwebPtAbortActive");
      expect(src).toContain("_dwebPtSeq");
      expect(src).toContain("_refreshLayoutPath");
      expect(src).toContain(
        'Object.prototype.hasOwnProperty.call(out, "pathname")',
      );
      expect(src).toContain("_dwebReleasePageBackground");
    }
  });

  it.skipIf(
    SKIP_WINDOWS_BUN_BROWSER,
    "overlapping transitions leave no outgoing clone or host transform",
    async () => {
      const helper = await transitionHelperJs();
      const browser = await chromium.launch({ headless: true });
      try {
        const page = await browser.newPage();
        await page.setContent(
          '<!DOCTYPE html><html><body style="margin:0">' +
            '<div id="app" style="width:100%;height:200px;background:#0a0">page</div>' +
            "</body></html>",
        );
        await page.addScriptTag({ content: helper });
        await page.addScriptTag({
          content: "globalThis.__name = (target) => target;",
        });
        const result = await page.evaluate(async () => {
          const g = globalThis as unknown as {
            __pt: {
              withTransition: (
                host: HTMLElement | string,
                raw: unknown,
                renderNext: () => void | Promise<void>,
              ) => Promise<void>;
            };
          };
          const host = document.getElementById("app")!;
          let renderCount = 0;
          const run = (label: string) =>
            g.__pt.withTransition(
              host,
              { type: "push", durationMs: 400 },
              () => {
                renderCount++;
                host.textContent = label;
              },
            );
          const p1 = run("A");
          await new Promise((r) => setTimeout(r, 40));
          await run("B");
          await p1.catch(() => {});
          await new Promise((r) => setTimeout(r, 50));
          const cs = getComputedStyle(host);
          return {
            renderCount,
            text: host.textContent,
            outgoing: document.querySelectorAll(".dweb-pt-outgoing").length,
            transform: cs.transform,
            hasEnter: host.className.includes("dweb-pt-enter"),
            hasHost: host.classList.contains("dweb-pt-host"),
            overflowHtml: document.documentElement.style.overflow,
            overflowBody: document.body.style.overflow,
          };
        });
        expect(result.renderCount).toBeGreaterThanOrEqual(2);
        expect(result.text).toBe("B");
        expect(result.outgoing).toBe(0);
        expect(result.hasEnter).toBe(false);
        expect(result.hasHost).toBe(false);
        expect(
          result.transform === "none" ||
            result.transform === "matrix(1, 0, 0, 1, 0, 0)",
        ).toBe(true);
        expect(result.overflowHtml).toBe("");
        expect(result.overflowBody).toBe("");
      } finally {
        await browser.close();
      }
    },
  );
});
