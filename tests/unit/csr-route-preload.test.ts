/**
 * render.preload: CSR route-module preload (boolean | object config).
 */
import "../setup.ts";
import type { RouteMatch, Router } from "@dreamer/router";
import { describe, expect, it } from "@dreamer/test";
import {
  join,
  makeTempDir,
  mkdir,
  remove,
} from "../../src/core/runtime-adapter.ts";
import { initializeServiceContainer } from "../../src/core/service.ts";
import { generateClientDepContent } from "../../src/feature/csr-client-dep.ts";
import {
  isCsrPreloadEnabled,
  matchPreloadPattern,
  preloadWithConcurrency,
  resolvePreloadConcurrency,
  revivePreloadPattern,
  routeKeysToPreload,
  routePathDepth,
  selectPreloadRouteKeys,
  serializeCsrPreloadConfig,
} from "../../src/feature/csr-route-preload.ts";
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

const SAMPLE_LOADERS = [
  "index",
  "about",
  "docs/index",
  "docs/[slug]",
  "docs/[slug]/index",
  "docs/a/b",
  "user/[id]",
  "admin",
  "admin/settings",
  "api/hello",
  "api",
  "_404",
  "_500",
] as const;

const SAMPLE_ROUTES = [
  { path: "/", component: "index" },
  { path: "/about", component: "about" },
  { path: "/docs", component: "docs/index" },
  { path: "/docs/[slug]", component: "docs/[slug]" },
  { path: "/docs/[slug]/index", component: "docs/[slug]/index" },
  { path: "/docs/a/b", component: "docs/a/b" },
  { path: "/user/[id]", component: "user/[id]" },
  { path: "/admin", component: "admin" },
  { path: "/admin/settings", component: "admin/settings" },
] as const;

describe("render.preload switch", () => {
  it("isCsrPreloadEnabled: default off; true enables; object needs routes", () => {
    expect(isCsrPreloadEnabled(undefined)).toBe(false);
    expect(isCsrPreloadEnabled({})).toBe(false);
    expect(isCsrPreloadEnabled({ render: {} })).toBe(false);
    expect(isCsrPreloadEnabled({ render: { preload: false } })).toBe(false);
    expect(isCsrPreloadEnabled({ render: { preload: true } })).toBe(true);
    expect(isCsrPreloadEnabled({ render: { preload: {} as never } })).toBe(
      false,
    );
    expect(isCsrPreloadEnabled({ render: { preload: { depth: 1 } as never } }))
      .toBe(
        false,
      );
    expect(
      isCsrPreloadEnabled({ render: { preload: { routes: ["/*"] } } }),
    ).toBe(true);
  });

  it("serializeCsrPreloadConfig: false/true/object; RegExp → source/flags", () => {
    expect(serializeCsrPreloadConfig(undefined)).toEqual({ enabled: false });
    expect(serializeCsrPreloadConfig({ render: { preload: true } })).toEqual({
      enabled: true,
    });
    expect(serializeCsrPreloadConfig({ render: { preload: {} as never } }))
      .toEqual({
        enabled: false,
      });
    expect(
      serializeCsrPreloadConfig({ render: { preload: { depth: 1 } as never } }),
    ).toEqual({ enabled: false });
    const ser = serializeCsrPreloadConfig({
      render: {
        preload: {
          depth: 1,
          routes: ["/", "/docs/*", /^\/about$/],
          exclude: ["/admin", /admin/],
          concurrency: 3,
        },
      },
    });
    expect(ser.enabled).toBe(true);
    expect(ser.depth).toBe(1);
    expect(ser.concurrency).toBe(3);
    expect(ser.routes).toEqual([
      "/",
      "/docs/*",
      { source: "^\\/about$", flags: "" },
    ]);
    expect(ser.exclude?.[0]).toBe("/admin");
    expect(ser.exclude?.[1]).toEqual({ source: "admin", flags: "" });
    const revived = revivePreloadPattern(ser.routes![2]!);
    expect(revived).toBeInstanceOf(RegExp);
    expect((revived as RegExp).test("/about")).toBe(true);
    expect((revived as RegExp).test("/about/x")).toBe(false);
  });

  it("routePathDepth: / is 0, /about is 1, deeper paths count segments", () => {
    expect(routePathDepth("/")).toBe(0);
    expect(routePathDepth("/about")).toBe(1);
    expect(routePathDepth("/docs/a")).toBe(2);
    expect(routePathDepth("/a/b/c")).toBe(3);
    expect(routePathDepth("/docs/[slug]/index")).toBe(3);
  });

  it("matchPreloadPattern: /, /*, segment wildcards, exact, regex", () => {
    expect(matchPreloadPattern("/", "/")).toBe(true);
    expect(matchPreloadPattern("/", "/about")).toBe(false);
    expect(matchPreloadPattern("/*", "/")).toBe(true);
    expect(matchPreloadPattern("/*", "/about")).toBe(true);
    expect(matchPreloadPattern("/*", "/a/b/c")).toBe(true);

    expect(matchPreloadPattern("/docs/*", "/docs/a")).toBe(true);
    expect(matchPreloadPattern("/docs/*", "/docs/[slug]")).toBe(true);
    expect(matchPreloadPattern("/docs/*", "/docs")).toBe(false);
    expect(matchPreloadPattern("/docs/*", "/docs/a/b")).toBe(false);

    expect(matchPreloadPattern("/docs/*/index", "/docs/a/index")).toBe(true);
    expect(matchPreloadPattern("/docs/*/index", "/docs/[slug]/index")).toBe(
      true,
    );
    expect(matchPreloadPattern("/docs/*/index", "/docs/a")).toBe(false);

    expect(matchPreloadPattern("/docs/*/*", "/docs/a/b")).toBe(true);
    expect(matchPreloadPattern("/docs/*/*", "/docs/a")).toBe(false);
    expect(matchPreloadPattern("/docs/*/*", "/docs/a/b/c")).toBe(false);

    expect(matchPreloadPattern("/about", "/about")).toBe(true);
    expect(matchPreloadPattern(/^\/docs(\/|$)/, "/docs")).toBe(true);
    expect(matchPreloadPattern(/^\/docs(\/|$)/, "/docs/a")).toBe(true);
    expect(matchPreloadPattern(/^\/docs(\/|$)/, "/about")).toBe(false);

    // serialized regex form
    expect(
      matchPreloadPattern({ source: "^\\/about$", flags: "" }, "/about"),
    ).toBe(true);
  });

  it("routeKeysToPreload skips current page and api keys; keeps dynamic modules", () => {
    const keys = [
      "index",
      "about",
      "user/[id]",
      "api/hello",
      "api",
      "_404",
      "_500",
    ];
    expect(routeKeysToPreload(keys, "index")).toEqual([
      "about",
      "user/[id]",
      "_404",
      "_500",
    ]);
    expect(routeKeysToPreload(keys, "user/[id]")).toEqual([
      "index",
      "about",
      "_404",
      "_500",
    ]);
    expect(routeKeysToPreload(keys, null)).toEqual([
      "index",
      "about",
      "user/[id]",
      "_404",
      "_500",
    ]);
  });

  it("selectPreloadRouteKeys: true = full; skips current; includes _404/_500", () => {
    const full = selectPreloadRouteKeys(
      SAMPLE_LOADERS,
      SAMPLE_ROUTES,
      "about",
      { enabled: true },
    );
    expect(full).toContain("index");
    expect(full).toContain("docs/a/b");
    expect(full).toContain("_404");
    expect(full).toContain("_500");
    expect(full).not.toContain("about");
    expect(full).not.toContain("api/hello");

    const emptyObj = selectPreloadRouteKeys(
      SAMPLE_LOADERS,
      SAMPLE_ROUTES,
      "about",
      { enabled: true },
    );
    expect(emptyObj).toEqual(full);

    expect(
      selectPreloadRouteKeys(SAMPLE_LOADERS, SAMPLE_ROUTES, "about", {
        enabled: false,
      }),
    ).toEqual([]);
  });

  it("selectPreloadRouteKeys: depth filters by path segment count", () => {
    const d0 = selectPreloadRouteKeys(
      SAMPLE_LOADERS,
      SAMPLE_ROUTES,
      null,
      { enabled: true, depth: 0 },
    );
    expect(d0).toEqual(["index"]);

    const d1 = selectPreloadRouteKeys(
      SAMPLE_LOADERS,
      SAMPLE_ROUTES,
      null,
      { enabled: true, depth: 1 },
    );
    expect(d1.sort()).toEqual(
      ["about", "admin", "docs/index", "index"].sort(),
    );
    expect(d1).not.toContain("_404");
    expect(d1).not.toContain("_500");
    expect(d1).not.toContain("docs/a/b");
  });

  it("selectPreloadRouteKeys: routes exact / wildcard / regex; / vs /*", () => {
    expect(
      selectPreloadRouteKeys(SAMPLE_LOADERS, SAMPLE_ROUTES, null, {
        enabled: true,
        routes: ["/"],
      }),
    ).toEqual(["index"]);

    const allViaStar = selectPreloadRouteKeys(
      SAMPLE_LOADERS,
      SAMPLE_ROUTES,
      null,
      { enabled: true, routes: ["/*"] },
    );
    expect(allViaStar).toContain("index");
    expect(allViaStar).toContain("docs/a/b");
    expect(allViaStar).toContain("admin/settings");
    expect(allViaStar).not.toContain("_404");

    expect(
      selectPreloadRouteKeys(SAMPLE_LOADERS, SAMPLE_ROUTES, null, {
        enabled: true,
        routes: ["/docs/*"],
      }).sort(),
    ).toEqual(["docs/[slug]"].sort());

    expect(
      selectPreloadRouteKeys(SAMPLE_LOADERS, SAMPLE_ROUTES, null, {
        enabled: true,
        routes: ["/docs/*/index"],
      }),
    ).toEqual(["docs/[slug]/index"]);

    expect(
      selectPreloadRouteKeys(SAMPLE_LOADERS, SAMPLE_ROUTES, null, {
        enabled: true,
        routes: ["/docs/*/*"],
      }).sort(),
    ).toEqual(["docs/[slug]/index", "docs/a/b"].sort());

    expect(
      selectPreloadRouteKeys(SAMPLE_LOADERS, SAMPLE_ROUTES, null, {
        enabled: true,
        routes: [/^\/admin(\/|$)/],
      }).sort(),
    ).toEqual(["admin", "admin/settings"].sort());
  });

  it("selectPreloadRouteKeys: exclude uses same rules; depth ∩ routes", () => {
    const noAdmin = selectPreloadRouteKeys(
      SAMPLE_LOADERS,
      SAMPLE_ROUTES,
      null,
      { enabled: true, depth: 1, exclude: ["/admin"] },
    );
    expect(noAdmin).toContain("index");
    expect(noAdmin).toContain("about");
    expect(noAdmin).not.toContain("admin");

    const exclWild = selectPreloadRouteKeys(
      SAMPLE_LOADERS,
      SAMPLE_ROUTES,
      null,
      { enabled: true, routes: ["/*"], exclude: ["/admin/*"] },
    );
    expect(exclWild).toContain("admin");
    expect(exclWild).not.toContain("admin/settings");

    const exclRe = selectPreloadRouteKeys(
      SAMPLE_LOADERS,
      SAMPLE_ROUTES,
      null,
      { enabled: true, routes: ["/*"], exclude: [/\/docs/] },
    );
    expect(exclRe).not.toContain("docs/index");
    expect(exclRe).not.toContain("docs/a/b");
    expect(exclRe).toContain("about");

    // depth ∩ routes
    const inter = selectPreloadRouteKeys(
      SAMPLE_LOADERS,
      SAMPLE_ROUTES,
      null,
      {
        enabled: true,
        depth: 1,
        routes: ["/*"],
      },
    );
    expect(inter.sort()).toEqual(
      ["about", "admin", "docs/index", "index"].sort(),
    );

    const inter2 = selectPreloadRouteKeys(
      SAMPLE_LOADERS,
      SAMPLE_ROUTES,
      "about",
      {
        enabled: true,
        depth: 2,
        routes: ["/docs/*", "/user/[id]"],
      },
    );
    expect(inter2.sort()).toEqual(["docs/[slug]", "user/[id]"].sort());
  });

  it("selectPreloadRouteKeys: path filters do not auto-include _404/_500 unless routes match", () => {
    const filtered = selectPreloadRouteKeys(
      SAMPLE_LOADERS,
      SAMPLE_ROUTES,
      null,
      { enabled: true, depth: 5 },
    );
    expect(filtered).not.toContain("_404");
    expect(filtered).not.toContain("_500");

    const explicit = selectPreloadRouteKeys(
      SAMPLE_LOADERS,
      SAMPLE_ROUTES,
      null,
      { enabled: true, routes: ["/_404", "_500"] },
    );
    expect(explicit).toContain("_404");
    expect(explicit).toContain("_500");
  });

  it("resolvePreloadConcurrency is unlimited when unset; limits when set", async () => {
    expect(resolvePreloadConcurrency(undefined)).toBe(
      Number.POSITIVE_INFINITY,
    );
    expect(resolvePreloadConcurrency(0)).toBe(Number.POSITIVE_INFINITY);
    expect(resolvePreloadConcurrency(3)).toBe(3);

    let inFlight = 0;
    let maxInFlight = 0;
    const items = Array.from({ length: 20 }, (_, i) => i);
    await preloadWithConcurrency(items, 4, async () => {
      inFlight++;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((r) => setTimeout(r, 5));
      inFlight--;
    });
    expect(maxInFlight).toBeLessThanOrEqual(4);
    expect(maxInFlight).toBeGreaterThan(0);
  });

  it("generated client runtime: config object, concurrency pool, schedule after first screen", () => {
    const components = [{
      componentPath: "index",
      fullPath: "/tmp/routes/index.tsx",
      importName: "Index",
    }, {
      componentPath: "about",
      fullPath: "/tmp/routes/about.tsx",
      importName: "About",
    }];
    const def = generateClientDepContent(
      "preact",
      components,
      "/tmp/routes",
      false,
      [],
      "csr",
    );
    expect(def).toContain(
      'const _dwebPreloadConfigBuilt = {"enabled":false}',
    );
    expect(def).toContain("function _dwebScheduleRoutePreload");
    expect(def).toContain("function _dwebPreloadWithConcurrency");
    expect(def).toContain("function _dwebSelectPreloadKeys");
    expect(def).toContain("function _dwebMatchPreloadPattern");
    expect(def).toContain("if (!_dwebIsPreloadEnabled()) return;");
    expect(def).toContain("_dwebScheduleRoutePreload(_pm");
    expect(def).not.toContain("void Promise.all(keys.map(");

    const firstRenderAt = def.indexOf(
      "if (!isHybridMode) await renderCurrentRoute();",
    );
    const scheduleAt = def.indexOf("_dwebScheduleRoutePreload(_pm");
    expect(firstRenderAt).toBeGreaterThan(-1);
    expect(scheduleAt).toBeGreaterThan(firstRenderAt);

    const on = generateClientDepContent(
      "preact",
      components,
      "/tmp/routes",
      false,
      [],
      "csr",
      undefined,
      false,
      false,
      false,
      false,
      undefined,
      undefined,
      false,
      { enabled: true, depth: 1, concurrency: 3, routes: ["/docs/*"] },
    );
    expect(on).toContain('"enabled":true');
    expect(on).toContain('"depth":1');
    expect(on).toContain('"concurrency":3');
    expect(on).toContain('"/docs/*"');
    expect(on).toContain("setTimeout(run, 0)");
  });

  it("CSR first paint injects serialized __DWEB_PRELOAD__ config", async () => {
    const tmp = await makeTempDir({ dir: ".", prefix: "dweb-preload-" });
    try {
      await mkdir(join(tmp, "user"), { recursive: true });
      for (
        const preload of [
          undefined,
          false,
          true,
          { depth: 1, routes: ["/", "/about"] },
        ] as const
      ) {
        const container = initializeServiceContainer();
        registerMockApp(container);
        const config: AppConfig = {
          name: "test",
          router: { routesDir: tmp },
          render: {
            engine: "view",
            mode: "csr",
            ...(preload === undefined ? {} : { preload }),
          },
        } as AppConfig;
        initializeRender(container, config);
        const router = {
          getSpecialFile: () => null,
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
        const html = await res!.text();
        expect(html).toContain("globalThis.__DWEB_PRELOAD__ = ");
        if (preload === true) {
          expect(html).toContain('"enabled":true');
        } else if (preload && typeof preload === "object") {
          expect(html).toContain('"enabled":true');
          expect(html).toContain('"depth":1');
          expect(html).toContain('"/about"');
        } else {
          expect(html).toContain('"enabled":false');
        }
      }
    } finally {
      await remove(tmp, { recursive: true });
    }
  });
});
