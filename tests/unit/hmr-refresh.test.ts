/**
 * HMR current-route chunk resolution
 */

import { describe, expect, it } from "@dreamer/test";
import { generateClientDepContent } from "../../src/feature/csr-client-dep.ts";
import {
  RESOLVE_HMR_PAGE_MODULE_SOURCE,
  resolveHmrPageModule,
} from "../../src/feature/hmr-refresh.ts";

const routeChunkUrls = {
  about: "/about-aaaaaa.js",
  index: "/index-bbbbbb.js",
  "about/index": "/about-index-cccccc.js",
};

describe("resolveHmrPageModule", () => {
  it("preloads a different route page chunk while viewing /about", () => {
    expect(
      resolveHmrPageModule("/index-bbbbbb.js", routeChunkUrls, "about"),
    ).toEqual({
      action: "preload",
      url: "/index-bbbbbb.js",
      component: "index",
    });
  });

  it("does not confuse about/index with the root index chunk", () => {
    expect(
      resolveHmrPageModule("/index-bbbbbb.js", routeChunkUrls, "about/index"),
    ).toEqual({
      action: "preload",
      url: "/index-bbbbbb.js",
      component: "index",
    });
  });

  it("skips an unknown chunk that is not in the route map", () => {
    expect(
      resolveHmrPageModule("/missing-dddddd.js", routeChunkUrls, "about"),
    ).toEqual({ action: "skip" });
  });

  it("imports the current route chunk when chunkUrl matches it", () => {
    expect(
      resolveHmrPageModule("/about-aaaaaa.js", routeChunkUrls, "about"),
    ).toEqual({ action: "import", url: "/about-aaaaaa.js" });
  });

  it("treats leading slash and query as the same chunk url", () => {
    expect(
      resolveHmrPageModule("about-aaaaaa.js?t=1", routeChunkUrls, "about"),
    ).toEqual({ action: "import", url: "/about-aaaaaa.js" });
  });

  it("refreshes the current route when a shared update has no chunkUrl", () => {
    expect(
      resolveHmrPageModule(undefined, routeChunkUrls, "about"),
    ).toEqual({ action: "import", url: "/about-aaaaaa.js" });
  });

  it("falls back to the route loader when no chunk map is available", () => {
    expect(resolveHmrPageModule(undefined, undefined, "about")).toEqual({
      action: "loader",
    });
  });
});

describe("generated client.dep HMR helper", () => {
  it("inlines the same resolver used by unit tests", () => {
    const src = generateClientDepContent(
      "view",
      [{
        componentPath: "about",
        fullPath: "/tmp/routes/about.tsx",
        importName: "About",
      }],
      "/tmp/routes",
      false,
      [],
      "hybrid",
    );
    expect(src).toContain("function resolveHmrPageModule(");
    expect(src).toContain('action === "skip"');
    expect(src).toContain('action === "preload"');
    expect(src).toContain(RESOLVE_HMR_PAGE_MODULE_SOURCE);
    expect(src).toContain(
      "function normalizeHmrChunkUrl(url: string): string {",
    );
    expect(src).toContain("chunkUrl: string | undefined");
    expect(src).toContain("currentComponent: string");
    expect(src).toContain(
      '  | { action: "preload"; url: string; component: string }',
    );
  });
});

describe("generated client.dep /__data mode gates", () => {
  const components = [{
    componentPath: "index",
    fullPath: "/tmp/routes/index.tsx",
    importName: "Index",
  }];

  it("CSR/Hybrid 客户端才请求 /__data；生成码含 spaDataMode 门控", () => {
    const src = generateClientDepContent(
      "view",
      components,
      "/tmp/routes",
      false,
      [],
      "csr",
    );
    expect(src).toContain("_spaDataMode");
    expect(src).toContain('__DWEB_MODE__ === "csr"');
    expect(src).toContain('__DWEB_MODE__ === "hybrid"');
    expect(src).toContain("x-dweb-pathname");
    expect(src.match(/const _spaDataMode = /g)?.length ?? 0)
      .toBeGreaterThanOrEqual(3);
  });

  it("CSR renderCurrentRoute 用 pathname 对齐 __DATA__，避免 route 图案误判", () => {
    const src = generateClientDepContent(
      "view",
      components,
      "/tmp/routes",
      false,
      [],
      "csr",
    );
    expect(src).toContain("__dPathRaw");
    expect(src).toContain('pathname || "/"');
    expect(src).not.toContain(
      '(match.route?.path ?? "") === (__d.route ?? "")',
    );
  });

  it("hybrid 生成码同样带 spaDataMode（可拉 /__data）", () => {
    const src = generateClientDepContent(
      "view",
      components,
      "/tmp/routes",
      false,
      [],
      "hybrid",
    );
    expect(src).toContain("_spaDataMode");
    expect(src).toContain("x-dweb-pathname");
  });
});
