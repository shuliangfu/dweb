/**
 * Client navigation class deferral (DEN-36):
 * html/body class changes made on click (before navigate) or in afterRoute (before render)
 * must not take effect until the next page is rendered, and must be applied
 * in that render, not after the page has already been shown.
 * Runs the helper emitted into the generated client runtime in a real browser.
 */
import { SKIP_WINDOWS_BUN_BROWSER } from "../setup.ts";
import { describe, expect, it } from "@dreamer/test";
import { esbuild } from "@dreamer/esbuild";
import { chromium } from "playwright";
import { generateClientDepContent } from "../../src/feature/csr-client-dep.ts";

function generatedClient(engine: "view" | "preact"): string {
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

/** Extract the emitted class-deferral runtime and expose release for the test. */
async function helperJs(): Promise<string> {
  const src = generatedClient("view");
  const startMarker = "type _DwebClsSnap = ";
  const start = src.indexOf(startMarker);
  if (start < 0) throw new Error("class deferral runtime missing");
  const endMarker = "})();\n";
  const end = src.indexOf(endMarker, start) + endMarker.length;
  const ts = src.slice(start, end) +
    "\n(globalThis as unknown as Record<string, unknown>).__release = _dwebReleasePageBackground;\n";
  const result = await esbuild.transform(ts, {
    loader: "ts",
    format: "esm",
    target: "es2022",
  });
  return result.code;
}

const PAGE = '<!DOCTYPE html><html class="home"><head><style>' +
  "html.home, body.home { background: rgb(0, 100, 0); }" +
  "html.inner, body.inner { background: rgb(240, 240, 240); }" +
  '</style></head><body class="home"><div id="app">Home</div></body></html>';

type Cls = { html: string | null; body: string | null };

function cls(): Cls {
  return {
    html: document.documentElement.getAttribute("class"),
    body: document.body.getAttribute("class"),
  };
}

const HOME: Cls = { html: "home", body: "home" };
const INNER: Cls = { html: "inner", body: "inner" };

describe("client navigation class deferral", () => {
  it("generated client runtime defers html/body class and applies it with render", () => {
    for (const engine of ["view", "preact"] as const) {
      const src = generatedClient(engine);
      expect(src).toContain("_dwebInstallPageClassDeferral");
      expect(src).not.toContain("_dwebBgHold");
      expect(src).toContain("history[name] = function");
      const navRender = src.slice(src.indexOf("const _doNavRender"));
      expect(navRender).toContain("_dwebReleasePageBackground();");
    }
  });

  it.skipIf(
    SKIP_WINDOWS_BUN_BROWSER,
    "class stays on the current page after click and changes when the next page renders",
    async () => {
      const helper = await helperJs();
      const browser = await chromium.launch({ headless: true });
      try {
        const page = await browser.newPage();
        await page.route(
          "http://dweb.test/**",
          (route) =>
            route.fulfill({
              status: 200,
              contentType: "text/html",
              body: PAGE,
            }),
        );
        await page.goto("http://dweb.test/");
        await page.addScriptTag({ content: helper });
        await page.addScriptTag({
          content: "globalThis.__name = (target) => target;",
        });
        await page.waitForTimeout(100);
        expect(await page.evaluate(cls)).toEqual(HOME);

        // 1) Click handler changes class before navigate; afterRoute changes it again
        //    before the page renders. Both must be deferred.
        const beforeSwitch = await page.evaluate(() => {
          const setInner = () => {
            for (const el of [document.documentElement, document.body]) {
              el.classList.remove("home");
              el.classList.add("inner");
            }
          };
          setInner(); // goTab: before router.navigate
          const afterClick = {
            html: document.documentElement.getAttribute("class"),
            body: document.body.getAttribute("class"),
          };
          history.pushState(null, "", "/submit");
          const afterPush = {
            html: document.documentElement.getAttribute("class"),
            body: document.body.getAttribute("class"),
          };
          setInner(); // afterRoute, before render
          const afterAfterRoute = {
            html: document.documentElement.getAttribute("class"),
            body: document.body.getAttribute("class"),
          };
          return { afterClick, afterPush, afterAfterRoute };
        });
        // Before pushState the click already changed class in meyou; once navigation
        // starts it is restored. Assert right after navigation start:
        expect(beforeSwitch.afterPush).toEqual(HOME);
        expect(beforeSwitch.afterAfterRoute).toEqual(HOME);

        await page.waitForTimeout(80);
        expect(await page.evaluate(cls)).toEqual(HOME);

        // 2) The render itself applies the deferred class.
        const atRenderStart = await page.evaluate(() => {
          (globalThis as unknown as { __release: () => void }).__release();
          return {
            html: document.documentElement.getAttribute("class"),
            body: document.body.getAttribute("class"),
          };
        });
        expect(atRenderStart).toEqual(INNER);

        // 3) It stays on the rendered page; no later rewrite.
        await page.waitForTimeout(50);
        expect(await page.evaluate(cls)).toEqual(INNER);
        expect(
          await page.evaluate(() =>
            document.body.style.getPropertyValue("background")
          ),
        ).toBe("");
        expect(
          await page.evaluate(() =>
            document.documentElement.style.getPropertyValue("background")
          ),
        ).toBe("");

        // 4) Back (popstate): afterRoute flips class to home before render; keep inner.
        const back = await page.evaluate(async () => {
          const read = () => ({
            html: document.documentElement.getAttribute("class"),
            body: document.body.getAttribute("class"),
          });
          const done = new Promise<void>((r) =>
            addEventListener("popstate", () => r(), { once: true })
          );
          history.back();
          await done;
          for (const el of [document.documentElement, document.body]) {
            el.classList.remove("inner");
            el.classList.add("home");
          }
          const held = read();
          (globalThis as unknown as { __release: () => void }).__release();
          const atStart = read();
          await new Promise((r) => setTimeout(r, 50));
          return { held, atStart, released: read() };
        });
        expect(back.held).toEqual(INNER);
        expect(back.atStart).toEqual(HOME);
        expect(back.released).toEqual(HOME);
      } finally {
        await browser.close();
      }
    },
  );
});
