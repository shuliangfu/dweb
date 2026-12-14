/**
 * Unit tests: nested _layout / _middleware via route-file walk + memory cache.
 */
import "../setup.ts";
import { describe, expect, it } from "@dreamer/test";
import {
  join,
  makeTempDir,
  mkdir,
  remove,
  writeTextFile,
} from "../../src/core/runtime-adapter.ts";
import {
  collectLayoutKeysForRoute,
  collectLayoutPathsForRoute,
  collectMiddlewarePathsForPathname,
  collectMiddlewarePathsForRoute,
  collectSpecialChainByStaticPathname,
  warmNestedSpecialCache,
} from "../../src/feature/nested-special.ts";
import {
  getRoutesSpecialIndex,
  rebuildRoutesSpecialIndex,
} from "../../src/feature/routes-special-cache.ts";
import { createRouter } from "@dreamer/router";

async function makeRoutesTree(
  root: string,
  files: Record<string, string>,
): Promise<void> {
  for (const [rel, body] of Object.entries(files)) {
    const abs = join(root, rel);
    const norm = abs.replace(/\\/g, "/");
    const dir = norm.replace(/\/[^/]+$/, "");
    await mkdir(dir, { recursive: true });
    await writeTextFile(abs, body);
  }
}

const layoutBody = "export default ({ children }: any) => children;";
const mwBody = "export default async (_c: any, n: any) => { await n(); };";
const pageBody = "export default () => null;";

describe("nested-special (_layout / _middleware)", () => {
  it("[id]: route file walk hits user/[id] for URL and pattern", async () => {
    const tmp = await makeTempDir({ prefix: "dweb-nested-id-" });
    try {
      await makeRoutesTree(tmp, {
        "_app.tsx": layoutBody,
        "_layout.tsx": layoutBody,
        "_middleware.ts": mwBody,
        "user/[id]/_layout.tsx": layoutBody,
        "user/[id]/_middleware.ts": mwBody,
        "user/[id]/index.tsx": pageBody,
        "index.tsx": pageBody,
      });
      warmNestedSpecialCache(tmp);
      const route = {
        path: "/user/:id",
        file: "user/[id]/index.tsx",
        fullPath: join(tmp, "user/[id]/index.tsx"),
      };
      expect(collectLayoutKeysForRoute(tmp, route)).toEqual([
        "_layout",
        "user/[id]/_layout",
      ]);
      const paths = collectLayoutPathsForRoute(tmp, route);
      expect(paths.length).toBe(2);
      expect(paths[1]!.replace(/\\/g, "/")).toContain("user/[id]/_layout");
      const router = createRouter({ routesDir: tmp });
      await router.scan();
      // published router 1.2.4 also resolves dynamic layout by route file
      expect(router.getLayoutKeysForPath("/user/1")).toEqual([
        "_layout",
        "user/[id]/_layout",
      ]);
      expect(router.getLayoutKeysForPath("/user/:id")).toEqual([
        "_layout",
        "user/[id]/_layout",
      ]);
      const mw = await collectMiddlewarePathsForPathname(
        router,
        tmp,
        "/user/1",
      );
      expect(mw.length).toBe(2);
      expect(mw[1]!.replace(/\\/g, "/")).toContain("user/[id]/_middleware");
      expect(
        collectMiddlewarePathsForRoute(tmp, route).map((p) =>
          p.replace(/\\/g, "/")
        ).some((p) => p.endsWith("user/[id]/_middleware.ts")),
      ).toBe(true);
    } finally {
      await remove(tmp, { recursive: true });
    }
  });

  it("[...slug] and [[id]]: dynamic dirs hit; static sibling does not", async () => {
    const tmp = await makeTempDir({ prefix: "dweb-nested-misc-" });
    try {
      await makeRoutesTree(tmp, {
        "_app.tsx": layoutBody,
        "_layout.tsx": layoutBody,
        "_middleware.ts": mwBody,
        "docs/[...slug]/_layout.tsx": layoutBody,
        "docs/[...slug]/_middleware.ts": mwBody,
        "docs/[...slug]/index.tsx": pageBody,
        "opt/[[id]]/_layout.tsx": layoutBody,
        "opt/[[id]]/index.tsx": pageBody,
        "user/[id]/_layout.tsx": layoutBody,
        "user/[id]/_middleware.ts": mwBody,
        "user/[id]/index.tsx": pageBody,
        "user/settings.tsx": pageBody,
        "index.tsx": pageBody,
      });
      warmNestedSpecialCache(tmp);
      expect(
        collectLayoutKeysForRoute(tmp, {
          path: "/docs/*",
          file: "docs/[...slug]/index.tsx",
        }),
      ).toEqual(["_layout", "docs/[...slug]/_layout"]);
      expect(
        collectLayoutKeysForRoute(tmp, {
          path: "/opt/:id?",
          file: "opt/[[id]]/index.tsx",
        }),
      ).toEqual(["_layout", "opt/[[id]]/_layout"]);
      expect(
        collectLayoutKeysForRoute(tmp, {
          path: "/user/settings",
          file: "user/settings.tsx",
        }),
      ).toEqual(["_layout"]);
      expect(
        collectLayoutKeysForRoute(tmp, {
          path: "/user/:id",
          file: "user/[id]/index.tsx",
        }),
      ).toEqual(["_layout", "user/[id]/_layout"]);
      const router = createRouter({ routesDir: tmp });
      await router.scan();
      expect(router.getLayoutKeysForPath("/user/settings")).toEqual([
        "_layout",
      ]);
      expect(router.getMiddlewareKeysForPath("/user/settings")).toEqual([
        "_middleware",
      ]);
      expect(router.getLayoutKeysForPath("/user/1")).toEqual([
        "_layout",
        "user/[id]/_layout",
      ]);
      const mwSettings = await collectMiddlewarePathsForPathname(
        router,
        tmp,
        "/user/settings",
      );
      // settings page: only root middleware if present
      expect(mwSettings.length).toBe(1);
      expect(mwSettings[0]!.replace(/\\/g, "/")).toContain("_middleware.ts");
      expect(mwSettings[0]!.replace(/\\/g, "/")).not.toContain("user/[id]");
    } finally {
      await remove(tmp, { recursive: true });
    }
  });

  it("dynamic dir + static child and nested dynamic dirs", async () => {
    const tmp = await makeTempDir({ prefix: "dweb-nested-child-" });
    try {
      await makeRoutesTree(tmp, {
        "_app.tsx": layoutBody,
        "_layout.tsx": layoutBody,
        "user/_layout.tsx": layoutBody,
        "user/[id]/_layout.tsx": layoutBody,
        "user/[id]/settings/_layout.tsx": layoutBody,
        "user/[id]/settings/index.tsx": pageBody,
        "user/[id]/posts/[postId]/_layout.tsx": layoutBody,
        "user/[id]/posts/[postId]/index.tsx": pageBody,
        "a/b/c/_layout.tsx": layoutBody,
        "a/b/_layout.tsx": layoutBody,
        "a/_layout.tsx": layoutBody,
        "a/b/c/index.tsx": pageBody,
        "index.tsx": pageBody,
      });
      warmNestedSpecialCache(tmp);
      expect(
        collectLayoutKeysForRoute(tmp, {
          path: "/user/:id/settings",
          file: "user/[id]/settings/index.tsx",
        }),
      ).toEqual([
        "_layout",
        "user/_layout",
        "user/[id]/_layout",
        "user/[id]/settings/_layout",
      ]);
      expect(
        collectLayoutKeysForRoute(tmp, {
          path: "/user/:id/posts/:postId",
          file: "user/[id]/posts/[postId]/index.tsx",
        }),
      ).toEqual([
        "_layout",
        "user/_layout",
        "user/[id]/_layout",
        "user/[id]/posts/[postId]/_layout",
      ]);
      expect(
        collectLayoutKeysForRoute(tmp, {
          path: "/a/b/c",
          file: "a/b/c/index.tsx",
        }),
      ).toEqual([
        "_layout",
        "a/_layout",
        "a/b/_layout",
        "a/b/c/_layout",
      ]);
    } finally {
      await remove(tmp, { recursive: true });
    }
  });

  it("no matched route: static prefix only, no dynamic invention", async () => {
    const tmp = await makeTempDir({ prefix: "dweb-nested-static-" });
    try {
      await makeRoutesTree(tmp, {
        "_layout.tsx": layoutBody,
        "user/[id]/_layout.tsx": layoutBody,
        "user/_layout.tsx": layoutBody,
      });
      warmNestedSpecialCache(tmp);
      expect(
        collectSpecialChainByStaticPathname(tmp, "/user/1", "layout").keys,
      ).toEqual(["_layout", "user/_layout"]);
    } finally {
      await remove(tmp, { recursive: true });
    }
  });

  it("memory cache: warm indexes layouts; rebuild picks up new files", async () => {
    const tmp = await makeTempDir({ prefix: "dweb-nested-cache-" });
    try {
      await makeRoutesTree(tmp, {
        "_app.tsx": layoutBody,
        "_layout.tsx": layoutBody,
        "user/[id]/index.tsx": pageBody,
        "index.tsx": pageBody,
      });
      warmNestedSpecialCache(tmp);
      const index1 = getRoutesSpecialIndex(tmp);
      expect(index1.layouts.has("_layout")).toBe(true);
      expect(index1.layouts.has("user/[id]/_layout")).toBe(false);
      expect(
        collectLayoutKeysForRoute(tmp, {
          path: "/user/:id",
          file: "user/[id]/index.tsx",
        }),
      ).toEqual(["_layout"]);

      await makeRoutesTree(tmp, {
        "user/[id]/_layout.tsx": layoutBody,
        "user/[id]/_middleware.ts": mwBody,
      });
      // without rebuild, memory still old
      expect(
        collectLayoutKeysForRoute(tmp, {
          path: "/user/:id",
          file: "user/[id]/index.tsx",
        }),
      ).toEqual(["_layout"]);

      rebuildRoutesSpecialIndex(tmp);
      warmNestedSpecialCache(tmp);
      expect(
        collectLayoutKeysForRoute(tmp, {
          path: "/user/:id",
          file: "user/[id]/index.tsx",
        }),
      ).toEqual(["_layout", "user/[id]/_layout"]);
      expect(
        getRoutesSpecialIndex(tmp).middlewares.has("user/[id]/_middleware"),
      ).toBe(true);
    } finally {
      await remove(tmp, { recursive: true });
    }
  });
});
