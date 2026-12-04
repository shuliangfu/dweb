/**
 * Plugin page route registration: onRoute pages are matched like file routes,
 * included in the CSR manifest, and reach the strip-load plugin.
 */

import "../setup.ts";
import {
  ensureDir,
  join,
  makeTempDir,
  remove,
  writeTextFile,
} from "@dreamer/runtime-adapter";
import { afterEach, beforeEach, describe, expect, it } from "@dreamer/test";
import type { Plugin } from "@dreamer/plugin";
import { initializePlugin, registerPlugin } from "../../src/core/plugin.ts";
import { initializeServiceContainer } from "../../src/core/service.ts";
import {
  ensureRouterForClientBuild,
  getRouter,
  initializeRouter,
} from "../../src/feature/router.ts";
import {
  clientRouteImportSpecifier,
  generateClientDepContent,
  routeLoaderKeyForClientDep,
} from "../../src/feature/csr-client-dep.ts";
import { getRouteClientManifest } from "../../src/feature/csr-client-route-manifest.ts";
import {
  collectPluginPageRoutes,
  isRemotePluginModuleSpecifier,
  resetPluginPageFiles,
} from "../../src/feature/plugin-page-routes.ts";
import { shouldStripLoadPath as shouldStrip } from "../../src/feature/strip-load-plugin.ts";
import type { AppConfig } from "../../src/types/app.ts";

describe("plugin page routes", () => {
  let testDir: string;
  let routesDir: string;
  let pluginPage: string;

  beforeEach(async () => {
    resetPluginPageFiles();
    testDir = await makeTempDir({ prefix: "dweb-plugin-pages-" });
    routesDir = join(testDir, "routes");
    await ensureDir(routesDir);
    await writeTextFile(
      join(routesDir, "_app.tsx"),
      "export default function App({ children }: { children: unknown }) { return children; }",
    );
    await writeTextFile(
      join(routesDir, "_layout.tsx"),
      "export default function Layout({ children }: { children: unknown }) { return children; }",
    );
    await writeTextFile(
      join(routesDir, "index.tsx"),
      "export default function Home() { return null; }\nexport function load() { return { home: true }; }",
    );
    pluginPage = join(testDir, "plugin", "roles.tsx");
    await ensureDir(join(testDir, "plugin"));
    await writeTextFile(
      pluginPage,
      `export default function Roles() { return null; }
export async function load() { return { roles: true }; }
`,
    );
  });

  afterEach(async () => {
    resetPluginPageFiles();
    await remove(testDir, { recursive: true });
  });

  it("collectPluginPageRoutes skips API stubs and host paths", () => {
    const pages = collectPluginPageRoutes(
      [
        {
          path: "/rbac/roles",
          method: "GET",
          meta: {
            type: "page",
            fullPath: pluginPage,
            component: "rbac/roles",
          },
        },
        {
          path: "/api/rbac/*",
          method: "*",
          handler: () => new Response(null),
          meta: { type: "api" },
        },
        {
          path: "/index",
          meta: { type: "static", fullPath: join(routesDir, "index.tsx") },
        },
      ],
      ["/index"],
    );
    expect(pages).toHaveLength(1);
    expect(pages[0]?.path).toBe("/rbac/roles");
    expect(pages[0]?.component).toBe("rbac/roles");
    expect(pages[0]?.fullPath).toBe(pluginPage);
  });

  it("initializeRouter matches plugin pages and wraps them with host layouts", async () => {
    const container = initializeServiceContainer();
    initializePlugin(container);
    const plugin: Plugin = {
      name: "test-pages",
      version: "1.0.0",
      onRoute(routes) {
        return [
          ...routes,
          {
            path: "/rbac/roles",
            method: "GET",
            handler: () => new Response(null),
            meta: {
              type: "page",
              fullPath: pluginPage,
              component: "rbac/roles",
            },
          },
        ];
      },
    };
    await registerPlugin(container, plugin);

    const config: AppConfig = { router: { routesDir } };
    const router = await initializeRouter(container, config);
    expect(getRouter(container)).toBe(router);

    const match = await router.match("/rbac/roles?q=1");
    expect(match).toBeTruthy();
    expect(match?.route.path).toBe("/rbac/roles");
    expect(match?.route.fullPath).toBe(pluginPage);
    expect(match?.route.file).toBe("rbac/roles.tsx");
    expect(match?.query.q).toBe("1");
    expect(match?.isApi).toBe(false);

    const index = await router.match("/");
    expect(index?.route.fullPath).toContain("index.tsx");

    const client = router.getClientRoutes().find((r) =>
      r.path === "/rbac/roles"
    );
    expect(client?.component).toBe("rbac/roles");

    const layouts = router.getLayoutKeysForPath("/rbac/roles");
    expect(layouts).toContain("_layout");

    const manifest = await getRouteClientManifest(container, routesDir, "view");
    const roles = manifest.components.find((c) =>
      c.componentPath === "rbac/roles"
    );
    expect(roles?.fullPath).toBe(pluginPage);
    expect(manifest.routeLayoutKeys["/rbac/roles"]).toContain("_layout");
    expect(manifest.hasLayout).toBe(true);
  });

  it("host file routes win over a plugin page at the same path", async () => {
    await ensureDir(join(routesDir, "rbac", "roles"));
    const hostFile = join(routesDir, "rbac", "roles", "index.tsx");
    await writeTextFile(
      hostFile,
      "export default function HostRoles() { return null; }",
    );
    const container = initializeServiceContainer();
    initializePlugin(container);
    await registerPlugin(container, {
      name: "test-pages",
      version: "1.0.0",
      onRoute(routes) {
        return [
          ...routes,
          {
            path: "/rbac/roles",
            method: "GET",
            handler: () => new Response(null),
            meta: {
              type: "page",
              fullPath: pluginPage,
              component: "rbac/roles",
            },
          },
        ];
      },
    });
    const router = await initializeRouter(container, {
      router: { routesDir },
    });
    const match = await router.match("/rbac/roles");
    expect(match?.route.fullPath).toBe(hostFile);
  });

  it("clientRouteImportSpecifier uses the absolute path for plugin pages", () => {
    expect(
      clientRouteImportSpecifier(
        routesDir,
        {
          componentPath: "index",
          fullPath: join(routesDir, "index.tsx"),
          importName: "Route_index",
        },
        "index",
      ),
    ).toBe("./routes/index.tsx");
    expect(
      clientRouteImportSpecifier(
        routesDir,
        {
          componentPath: "rbac/roles",
          fullPath: pluginPage,
          importName: "Route_rbac_roles",
        },
        "rbac/roles",
      ),
    ).toBe(pluginPage.replace(/\\/g, "/"));

    const code = generateClientDepContent(
      "view",
      [{
        componentPath: "rbac/roles",
        fullPath: pluginPage,
        importName: "Route_rbac_roles",
      }],
      routesDir,
      true,
      [],
      "csr",
    );
    expect(code).toContain(JSON.stringify(pluginPage.replace(/\\/g, "/")));
    expect(code).not.toContain("./routes/rbac/roles.tsx");
  });

  it("ROUTE_LOADERS key keeps plugin component when the file is under a package routes/ folder", () => {
    const pluginAssign = join(
      testDir,
      "plugin",
      "src",
      "rbac",
      "routes",
      "assign",
      "index.tsx",
    );
    const info = {
      componentPath: "rbac2/assign",
      fullPath: pluginAssign,
      importName: "Route_rbac2_assign",
    };
    expect(routeLoaderKeyForClientDep(routesDir, info)).toBe("rbac2/assign");
    const code = generateClientDepContent(
      "view",
      [info],
      routesDir,
      true,
      [],
      "csr",
    );
    expect(code).toContain('"rbac2/assign"');
    expect(code).not.toContain('"assign/index"');
  });

  it("client loader lookup does not fall back last-segment index for plugin routes pages", () => {
    const code = generateClientDepContent(
      "view",
      [{
        componentPath: "index",
        fullPath: join(routesDir, "index.tsx"),
        importName: "Route_index",
      }, {
        componentPath: "rbac/routes",
        fullPath: join(
          testDir,
          "plugin",
          "src",
          "rbac",
          "routes",
          "routes",
          "index.tsx",
        ),
        importName: "Route_rbac_routes",
      }],
      routesDir,
      true,
      [],
      "csr",
    );
    expect(code).toContain('"index"');
    expect(code).toContain('"rbac/routes"');
    expect(code).not.toContain("lastSegment");
    expect(code).toContain("first === last");
  });

  it("clientRouteImportSpecifier prefers clientFullPath over the server entry", () => {
    const clientPage = join(testDir, "plugin", "roles-page.tsx");
    expect(
      clientRouteImportSpecifier(
        routesDir,
        {
          componentPath: "rbac/roles",
          fullPath: pluginPage,
          clientFullPath: clientPage,
          importName: "Route_rbac_roles",
        },
        "rbac/roles",
      ),
    ).toBe(clientPage.replace(/\\/g, "/"));

    const code = generateClientDepContent(
      "view",
      [{
        componentPath: "rbac/roles",
        fullPath: pluginPage,
        clientFullPath: clientPage,
        importName: "Route_rbac_roles",
      }],
      routesDir,
      true,
      [],
      "csr",
    );
    expect(code).toContain(JSON.stringify(clientPage.replace(/\\/g, "/")));
    expect(code).not.toContain(JSON.stringify(pluginPage.replace(/\\/g, "/")));
  });

  it("shouldStripLoadPath includes extra plugin files only", () => {
    expect(shouldStrip(pluginPage, routesDir)).toBe(false);
    expect(shouldStrip(pluginPage, routesDir, [pluginPage])).toBe(true);
    expect(shouldStrip(join(routesDir, "index.tsx"), routesDir)).toBe(true);
  });

  it("isRemotePluginModuleSpecifier recognizes jsr and http(s) URLs", () => {
    expect(isRemotePluginModuleSpecifier(
      "https://jsr.io/@dreamer/plugins/1.2.5/src/rbac/routes/menus/index.tsx",
    )).toBe(true);
    expect(
      isRemotePluginModuleSpecifier("jsr:@dreamer/plugins/rbac/routes/menus"),
    )
      .toBe(true);
    expect(isRemotePluginModuleSpecifier("/tmp/pages/menus.tsx")).toBe(false);
    expect(isRemotePluginModuleSpecifier("file:///tmp/pages/menus.tsx")).toBe(
      false,
    );
  });

  it("collectPluginPageRoutes accepts https://jsr.io page modules", () => {
    const remote =
      "https://jsr.io/@dreamer/plugins/1.2.5/src/rbac/routes/menus/index.tsx";
    const pages = collectPluginPageRoutes([
      {
        path: "/developer/menus",
        method: "GET",
        meta: {
          type: "page",
          fullPath: remote,
          component: "developer/menus",
        },
      },
    ]);
    expect(pages).toHaveLength(1);
    expect(pages[0]?.path).toBe("/developer/menus");
    expect(pages[0]?.fullPath).toBe(remote);
    expect(pages[0]?.component).toBe("developer/menus");
  });

  it("clientRouteImportSpecifier emits package subpaths, never jsr URLs", () => {
    const remote =
      "https://jsr.io/@dreamer/plugins/1.2.5/src/rbac/routes/menus/index.tsx";
    const pkg = "@dreamer/plugins/src/rbac/routes/menus/index.tsx";
    expect(
      clientRouteImportSpecifier(
        routesDir,
        {
          componentPath: "developer/menus",
          fullPath: remote,
          importName: "Route_developer_menus",
        },
        "developer/menus",
      ),
    ).toBe(pkg);
    expect(
      clientRouteImportSpecifier(
        routesDir,
        {
          componentPath: "developer/menus",
          fullPath:
            "jsr:@dreamer/plugins@1.2.5/src/rbac/routes/menus/index.tsx",
          importName: "Route_developer_menus",
        },
        "developer/menus",
      ),
    ).toBe(pkg);

    const code = generateClientDepContent(
      "view",
      [{
        componentPath: "developer/menus",
        fullPath: remote,
        importName: "Route_developer_menus",
      }],
      routesDir,
      true,
      [],
      "csr",
    );
    expect(code).toContain(JSON.stringify(pkg));
    expect(code).toContain('"developer/menus"');
    expect(code).not.toContain("./routes/developer/menus.tsx");
    expect(code).not.toContain("https://jsr.io/");
    expect(code).not.toMatch(/import\((['"])jsr:/);
  });

  it("clientRouteImportSpecifier throws when a remote URL cannot be mapped", () => {
    expect(() =>
      clientRouteImportSpecifier(
        routesDir,
        {
          componentPath: "other/page",
          fullPath: "https://example.test/plugin/page.tsx",
          importName: "Route_other_page",
        },
        "other/page",
      )
    ).toThrow("Cannot resolve plugin page module to a package specifier");
  });

  it("getRouteClientManifest omits onRoute plugin pages until initializeRouter runs", async () => {
    const remote =
      "https://jsr.io/@dreamer/plugins/1.2.5/src/rbac/routes/assign/index.tsx";
    const container = initializeServiceContainer();
    initializePlugin(container);
    await registerPlugin(container, {
      name: "test-pages",
      version: "1.0.0",
      onRoute(routes) {
        return [
          ...routes,
          {
            path: "/rbac/assign",
            method: "GET",
            handler: () => new Response(null),
            meta: {
              type: "page",
              fullPath: remote,
              component: "rbac/assign",
            },
          },
        ];
      },
    });
    const before = await getRouteClientManifest(container, routesDir, "view");
    expect(before.components.find((c) => c.componentPath === "rbac/assign"))
      .toBeUndefined();

    await ensureRouterForClientBuild(container, { router: { routesDir } });
    // Already initialized: second call must not rescan or throw.
    await ensureRouterForClientBuild(container, { router: { routesDir } });

    const after = await getRouteClientManifest(container, routesDir, "view");
    expect(
      after.components.find((c) => c.componentPath === "rbac/assign")
        ?.fullPath,
    ).toBe(remote);
  });

  it("ensureRouterForClientBuild includes every rbac-style web page in the manifest and ROUTE_LOADERS", async () => {
    const pages = [
      ["roles", "/rbac/roles", "rbac/roles"],
      ["permissions", "/rbac/permissions", "rbac/permissions"],
      ["assign", "/rbac/assign", "rbac/assign"],
      ["routes", "/rbac/routes", "rbac/routes"],
      ["menus", "/developer/menus", "developer/menus"],
    ] as const;
    const jsr = (slug: string) =>
      `https://jsr.io/@dreamer/plugins/1.2.5/src/rbac/routes/${slug}/index.tsx`;
    const container = initializeServiceContainer();
    initializePlugin(container);
    await registerPlugin(container, {
      name: "rbac-style-pages",
      version: "1.0.0",
      onRoute(routes) {
        return [
          ...routes,
          ...pages.map(([slug, path, component]) => ({
            path,
            method: "GET" as const,
            handler: () => new Response(null),
            meta: { type: "page", component, fullPath: jsr(slug) },
          })),
        ];
      },
    });

    const before = await getRouteClientManifest(container, routesDir, "view");
    for (const [, , component] of pages) {
      expect(before.components.find((c) => c.componentPath === component))
        .toBeUndefined();
    }

    await ensureRouterForClientBuild(container, { router: { routesDir } });

    const after = await getRouteClientManifest(container, routesDir, "view");
    for (const [slug, path, component] of pages) {
      const hit = after.components.find((c) => c.componentPath === component);
      expect(hit?.fullPath).toBe(jsr(slug));
      expect(after.routeLayoutKeys[path]).toContain("_layout");
    }
    const code = generateClientDepContent(
      "view",
      after.components,
      routesDir,
      true,
      [],
      "hybrid",
    );
    for (const [slug, , component] of pages) {
      expect(code).toContain(`"${component}"`);
      expect(code).toContain(JSON.stringify(
        `@dreamer/plugins/src/rbac/routes/${slug}/index.tsx`,
      ));
    }
    expect(code).not.toContain("https://jsr.io/");
    expect(code).not.toMatch(/import\((['"])jsr:/);
  });

  it("getRouteClientManifest includes https plugin pages without exists()", async () => {
    const remote =
      "https://jsr.io/@dreamer/plugins/1.2.5/src/rbac/routes/roles/index.tsx";
    const container = initializeServiceContainer();
    initializePlugin(container);
    await registerPlugin(container, {
      name: "test-pages",
      version: "1.0.0",
      onRoute(routes) {
        return [
          ...routes,
          {
            path: "/rbac/roles",
            method: "GET",
            handler: () => new Response(null),
            meta: {
              type: "page",
              fullPath: remote,
              component: "rbac/roles",
            },
          },
        ];
      },
    });
    await initializeRouter(container, { router: { routesDir } });
    const manifest = await getRouteClientManifest(container, routesDir, "view");
    const roles = manifest.components.find((c) =>
      c.componentPath === "rbac/roles"
    );
    expect(roles?.fullPath).toBe(remote);
    expect(manifest.routeLayoutKeys["/rbac/roles"]).toContain("_layout");
  });
});
