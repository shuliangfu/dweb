/**
 * Unit tests for routes/_loading (root + directory nearest-wins).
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
  buildCsrLoadingOverlayHtml,
  collectRouteLoadingKeys,
  DEFAULT_LOADING_OVERLAY_INNER,
  loadingFileToImportKey,
  loadingHtmlToOverlayInner,
  loadingSearchDirs,
  resolveLoadingSpecialFile,
} from "../../src/feature/loading-special.ts";
import {
  getRoutesSpecialIndex,
  rebuildRoutesSpecialIndex,
} from "../../src/feature/routes-special-cache.ts";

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

describe("loading-special (_loading)", () => {
  it("loadingSearchDirs: route file walks nearest-first to routes root", () => {
    const dirs = loadingSearchDirs("/app/routes", "user/settings/index.tsx");
    expect(dirs[0]?.replace(/\\/g, "/")).toContain(
      "/app/routes/user/settings",
    );
    expect(dirs[1]?.replace(/\\/g, "/")).toContain("/app/routes/user");
    expect(dirs[dirs.length - 1]?.replace(/\\/g, "/")).toMatch(
      /\/app\/routes$/,
    );
  });

  it("resolveLoadingSpecialFile: directory _loading overrides root", async () => {
    const tmp = await makeTempDir({ prefix: "dweb-loading-" });
    try {
      await makeRoutesTree(tmp, {
        "_loading.tsx": "export default function RootLoading(){return null}",
        "user/_loading.tsx":
          "export default function UserLoading(){return null}",
        "user/profile.tsx": "export default function Page(){return null}",
        "about.tsx": "export default function About(){return null}",
      });

      const forUser = await resolveLoadingSpecialFile(tmp, "user/profile.tsx");
      expect(forUser?.replace(/\\/g, "/").endsWith("user/_loading.tsx"))
        .toBe(true);

      const forAbout = await resolveLoadingSpecialFile(tmp, "about.tsx");
      expect(
        forAbout?.replace(/\\/g, "/").endsWith("/_loading.tsx") ||
          forAbout?.replace(/\\/g, "/").endsWith("\\_loading.tsx"),
      ).toBe(
        true,
      );
      expect(forAbout?.replace(/\\/g, "/").includes("/user/")).toBe(false);

      const noneTmp = await makeTempDir({ prefix: "dweb-loading-none-" });
      try {
        await makeRoutesTree(noneTmp, {
          "index.tsx": "export default function Home(){return null}",
        });
        const missing = await resolveLoadingSpecialFile(noneTmp, "index.tsx");
        expect(missing).toBeUndefined();
      } finally {
        await remove(noneTmp, { recursive: true });
      }
    } finally {
      await remove(tmp, { recursive: true });
    }
  });

  it("collectRouteLoadingKeys: nested key overrides root key per route", async () => {
    const tmp = await makeTempDir({ prefix: "dweb-loading-keys-" });
    try {
      await makeRoutesTree(tmp, {
        "_loading.tsx": "export default function R(){return null}",
        "admin/_loading.tsx": "export default function A(){return null}",
        "admin/index.tsx": "export default function Admin(){return null}",
        "index.tsx": "export default function Home(){return null}",
      });
      const keys = await collectRouteLoadingKeys(tmp, [
        { path: "/", file: "index.tsx" },
        { path: "/admin", file: "admin/index.tsx" },
      ]);
      expect(keys["/"]).toBe("_loading");
      expect(keys["/admin"]).toBe("admin/_loading");
      expect(
        loadingFileToImportKey(tmp, join(tmp, "admin/_loading.tsx")),
      ).toBe("admin/_loading");
    } finally {
      await remove(tmp, { recursive: true });
    }
  });

  it("buildCsrLoadingOverlayHtml uses custom inner or default spinner", () => {
    const def = buildCsrLoadingOverlayHtml();
    expect(def).toContain('id="dweb-loading-overlay"');
    expect(def).toContain(DEFAULT_LOADING_OVERLAY_INNER);
    const custom = buildCsrLoadingOverlayHtml(
      '<div data-testid="custom-loading">Loading</div>',
    );
    expect(custom).toContain('data-testid="custom-loading"');
    expect(custom).not.toContain("dweb-spinner");
  });

  it("dynamic directory _loading: [id] nearest wins over root and parent", async () => {
    const tmp = await makeTempDir({ prefix: "dweb-loading-dyn-id-" });
    try {
      await makeRoutesTree(tmp, {
        "_loading.tsx": "export default function Root(){return null}",
        "user/_loading.tsx": "export default function User(){return null}",
        "user/[id]/_loading.tsx":
          "export default function UserId(){return null}",
        "user/[id]/index.tsx": "export default function Page(){return null}",
      });
      const hit = await resolveLoadingSpecialFile(
        tmp,
        "user/[id]/index.tsx",
      );
      expect(hit?.replace(/\\/g, "/").endsWith("user/[id]/_loading.tsx")).toBe(
        true,
      );
      const dirs = loadingSearchDirs(tmp, "user/[id]/index.tsx");
      expect(dirs[0]?.replace(/\\/g, "/")).toContain("user/[id]");
      const keys = await collectRouteLoadingKeys(tmp, [
        { path: "/user/:id", file: "user/[id]/index.tsx" },
      ]);
      expect(keys["/user/:id"]).toBe("user/[id]/_loading");
    } finally {
      await remove(tmp, { recursive: true });
    }
  });

  it("dynamic directory _loading: [...slug] and [[id]] nearest wins", async () => {
    const tmp = await makeTempDir({ prefix: "dweb-loading-dyn-misc-" });
    try {
      await makeRoutesTree(tmp, {
        "_loading.tsx": "export default function Root(){return null}",
        "docs/[...slug]/_loading.tsx":
          "export default function DocsSlug(){return null}",
        "docs/[...slug]/index.tsx":
          "export default function DocsPage(){return null}",
        "opt/[[id]]/_loading.tsx":
          "export default function OptId(){return null}",
        "opt/[[id]]/index.tsx":
          "export default function OptPage(){return null}",
      });
      const docs = await resolveLoadingSpecialFile(
        tmp,
        "docs/[...slug]/index.tsx",
      );
      expect(
        docs?.replace(/\\/g, "/").endsWith("docs/[...slug]/_loading.tsx"),
      ).toBe(true);
      const opt = await resolveLoadingSpecialFile(
        tmp,
        "opt/[[id]]/index.tsx",
      );
      expect(opt?.replace(/\\/g, "/").endsWith("opt/[[id]]/_loading.tsx")).toBe(
        true,
      );
      const keys = await collectRouteLoadingKeys(tmp, [
        { path: "/docs/*", file: "docs/[...slug]/index.tsx" },
        { path: "/opt/:id?", file: "opt/[[id]]/index.tsx" },
      ]);
      expect(keys["/docs/*"]).toBe("docs/[...slug]/_loading");
      expect(keys["/opt/:id?"]).toBe("opt/[[id]]/_loading");
    } finally {
      await remove(tmp, { recursive: true });
    }
  });

  it("dynamic directory _loading: static child under [id] uses nearest", async () => {
    const tmp = await makeTempDir({ prefix: "dweb-loading-dyn-child-" });
    try {
      await makeRoutesTree(tmp, {
        "_loading.tsx": "export default function Root(){return null}",
        "user/[id]/_loading.tsx":
          "export default function UserId(){return null}",
        "user/[id]/settings/_loading.tsx":
          "export default function Settings(){return null}",
        "user/[id]/settings/index.tsx":
          "export default function Page(){return null}",
        "user/[id]/profile.tsx":
          "export default function Profile(){return null}",
      });
      const settings = await resolveLoadingSpecialFile(
        tmp,
        "user/[id]/settings/index.tsx",
      );
      expect(
        settings?.replace(/\\/g, "/").endsWith(
          "user/[id]/settings/_loading.tsx",
        ),
      ).toBe(true);
      const profile = await resolveLoadingSpecialFile(
        tmp,
        "user/[id]/profile.tsx",
      );
      expect(
        profile?.replace(/\\/g, "/").endsWith("user/[id]/_loading.tsx"),
      ).toBe(true);
      // parent without own file still walks up through [id]
      const dirs = loadingSearchDirs(tmp, "user/[id]/settings/index.tsx");
      const norm = dirs.map((d) => d.replace(/\\/g, "/"));
      expect(norm[0]).toContain("user/[id]/settings");
      expect(norm[1]).toContain("user/[id]");
      expect(norm.some((d) => d.endsWith("/user") || d.includes("/user"))).toBe(
        true,
      );
    } finally {
      await remove(tmp, { recursive: true });
    }
  });

  it("memory cache: warm indexes loadings; rebuild picks up new files", async () => {
    const tmp = await makeTempDir({ prefix: "dweb-loading-cache-" });
    try {
      await makeRoutesTree(tmp, {
        "user/[id]/index.tsx": "export default function Page(){return null}",
      });
      rebuildRoutesSpecialIndex(tmp);
      expect(getRoutesSpecialIndex(tmp).loadings.has("user/[id]")).toBe(false);
      expect(await resolveLoadingSpecialFile(tmp, "user/[id]/index.tsx"))
        .toBeUndefined();

      await makeRoutesTree(tmp, {
        "user/[id]/_loading.tsx":
          "export default function UserId(){return null}",
      });
      // without rebuild, memory still old
      expect(await resolveLoadingSpecialFile(tmp, "user/[id]/index.tsx"))
        .toBeUndefined();

      rebuildRoutesSpecialIndex(tmp);
      const hit = await resolveLoadingSpecialFile(
        tmp,
        "user/[id]/index.tsx",
      );
      expect(hit?.replace(/\\/g, "/").endsWith("user/[id]/_loading.tsx")).toBe(
        true,
      );
      expect(getRoutesSpecialIndex(tmp).loadings.has("user/[id]")).toBe(true);
    } finally {
      await remove(tmp, { recursive: true });
    }
  });

  it("loadingHtmlToOverlayInner keeps fragments", () => {
    expect(loadingHtmlToOverlayInner("<div>x</div>")).toBe("<div>x</div>");
    expect(loadingHtmlToOverlayInner("")).toBe(DEFAULT_LOADING_OVERLAY_INNER);
  });
});
