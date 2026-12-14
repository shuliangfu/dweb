/**
 * render.loading switch for #dweb-loading-overlay (default off).
 */
import "../setup.ts";
import type { RouteMatch, Router } from "@dreamer/router";
import { describe, expect, it } from "@dreamer/test";
import {
  join,
  makeTempDir,
  mkdir,
  remove,
  writeTextFile,
} from "../../src/core/runtime-adapter.ts";
import { initializeServiceContainer } from "../../src/core/service.ts";
import { generateClientDepContent } from "../../src/feature/csr-client-dep.ts";
import { isCsrLoadingEnabled } from "../../src/feature/loading-special.ts";
import { createRendererCSR } from "../../src/feature/render-csr.ts";
import { initializeRender } from "../../src/feature/render.ts";
import type { AppConfig } from "../../src/types/app.ts";

function registerMockApp(
  container: ReturnType<typeof initializeServiceContainer>,
) {
  container.registerSingleton("app", () => ({
    name: "test-app",
    version: "0.0.0",
    container,
    stage: "init",
    use() {},
    registerPlugin() {},
    on() {},
    start: async () => {},
    stop: async () => {},
    shutdown: async () => {},
  }));
}

async function renderShell(
  routesDir: string,
  loading: boolean | undefined,
  withApp: boolean,
): Promise<string> {
  const container = initializeServiceContainer();
  registerMockApp(container);
  const config: AppConfig = {
    name: "test",
    router: { routesDir },
    render: {
      engine: "view",
      mode: "csr",
      ...(loading === undefined ? {} : { loading }),
    },
  } as AppConfig;
  initializeRender(container, config);
  const router = {
    getSpecialFile: (name: string) =>
      withApp && name === "_app" ? join(routesDir, "_app.tsx") : null,
    getRoutes: () => [],
  } as unknown as Router;
  const renderer = createRendererCSR(container, router, config);
  const match = {
    isApi: false,
    route: { path: "/user", file: "user/index.tsx" },
    params: {},
    query: {},
    fullPath: "/user",
    meta: {},
  } as unknown as RouteMatch;
  const res = await renderer(
    { url: new URL("http://localhost/user") } as never,
    match,
  );
  expect(res).not.toBeNull();
  return await res!.text();
}

describe("render.loading switch", () => {
  it("isCsrLoadingEnabled: default off; only explicit true enables", () => {
    expect(isCsrLoadingEnabled(undefined)).toBe(false);
    expect(isCsrLoadingEnabled({})).toBe(false);
    expect(isCsrLoadingEnabled({ render: {} })).toBe(false);
    expect(isCsrLoadingEnabled({ render: { loading: false } })).toBe(false);
    expect(isCsrLoadingEnabled({ render: { loading: true } })).toBe(true);
  });

  it("generated client runtime: loading off by default, on when enabled", () => {
    const args = [
      [{
        componentPath: "index",
        fullPath: "/tmp/routes/index.tsx",
        importName: "Index",
      }],
      "/tmp/routes",
    ] as const;
    const def = generateClientDepContent(
      "preact",
      [...args[0]],
      args[1],
      false,
      [],
      "csr",
    );
    expect(def).toContain("const _dwebLoadingEnabledBuilt = false;");
    expect(def).toContain("if (!_dwebIsLoadingEnabled()) return;");
    const on = generateClientDepContent(
      "preact",
      [...args[0]],
      args[1],
      false,
      [],
      "csr",
      undefined,
      false,
      false,
      false,
      false,
      undefined,
      { "/": "user/_loading" },
      true,
    );
    expect(on).toContain("const _dwebLoadingEnabledBuilt = true;");
  });

  for (const withApp of [false, true]) {
    const label = withApp ? "with _app" : "fallback shell";

    it(
      "CSR first paint default off: no overlay, no styles, _loading ignored (" +
        label + ")",
      async () => {
        const tmp = await makeTempDir({
          dir: "tests",
          prefix: "dweb-loading-off-",
        });
        try {
          await mkdir(join(tmp, "user"), { recursive: true });
          await writeTextFile(
            join(tmp, "user/_loading.tsx"),
            'export default function L(){return <div data-testid="custom-user-loading">CUSTOM_USER_LOADING</div>}',
          );
          if (withApp) {
            await writeTextFile(
              join(tmp, "_app.tsx"),
              'export default function App(){return <html><head></head><body><div id="app"></div></body></html>}',
            );
          }
          for (const loading of [undefined, false]) {
            const html = await renderShell(tmp, loading, withApp);
            expect(html).not.toContain('id="dweb-loading-overlay"');
            expect(html).not.toContain('id="dweb-loading-styles"');
            expect(html).not.toContain("CUSTOM_USER_LOADING");
            expect(html).toContain("globalThis.__DWEB_LOADING__ = false;");
          }
        } finally {
          await remove(tmp, { recursive: true });
        }
      },
    );

    it(
      "CSR first paint render.loading true: overlay with directory _loading (" +
        label + ")",
      async () => {
        const tmp = await makeTempDir({
          dir: "tests",
          prefix: "dweb-loading-on-",
        });
        try {
          await mkdir(join(tmp, "user"), { recursive: true });
          await writeTextFile(
            join(tmp, "user/_loading.tsx"),
            'export default function L(){return <div data-testid="custom-user-loading">CUSTOM_USER_LOADING</div>}',
          );
          if (withApp) {
            await writeTextFile(
              join(tmp, "_app.tsx"),
              'export default function App(){return <html><head></head><body><div id="app"></div></body></html>}',
            );
          }
          const html = await renderShell(tmp, true, withApp);
          expect(html).toContain('id="dweb-loading-overlay"');
          expect(html).toContain("dweb-loading-styles");
          expect(html).toContain("CUSTOM_USER_LOADING");
          expect(html).toContain("globalThis.__DWEB_LOADING__ = true;");
        } finally {
          await remove(tmp, { recursive: true });
        }
      },
    );
  }

  it("CSR first paint render.loading true without _loading: default spinner", async () => {
    const tmp = await makeTempDir({
      dir: "tests",
      prefix: "dweb-loading-spin-",
    });
    try {
      await mkdir(join(tmp, "user"), { recursive: true });
      const html = await renderShell(tmp, true, false);
      expect(html).toContain('id="dweb-loading-overlay"');
      expect(html).toContain("dweb-spinner");
    } finally {
      await remove(tmp, { recursive: true });
    }
  });
});
