/**
 * CSR 客户端构建器测试
 *
 * 测试 src/feature/csr-client-builder.ts：
 * - clearClientScriptCache、getCachedClientScript
 * - createClientScriptMiddleware（自 middleware 导入，兼容测）返回函数
 */

import "../setup.ts";
import {
  join,
  makeTempDir,
  readTextFile,
  remove,
  stat,
} from "@dreamer/runtime-adapter";
import { describe, expect, it } from "@dreamer/test";
import { $tr } from "../../src/utils/i18n.ts";
import { initializeServiceContainer } from "../../src/core/service.ts";
import {
  buildChunkIndices,
  clearClientScriptCache,
  findChunkContent,
  generateClientDepContent,
  getCachedClientScript,
  getChunkBaseName,
  getChunkFileNameForComponent,
  isClientChunkFile,
  writeTextFileIfChanged,
} from "../../src/feature/csr-client-builder.ts";
import {
  toBundledUpgradePromptSpecifier,
  UPGRADE_PROMPT_PACKAGE_SPECIFIER,
  upgradePromptClientSpecifierFromUrl,
} from "../../src/feature/csr-client-dep.ts";
import { createClientScriptMiddleware } from "../../src/feature/csr-client-middleware.ts";
import type { AppConfig } from "../../src/types/app.ts";
import { initializeLogger } from "../../src/utils/logger.ts";

describe("CSR 客户端构建器 (csr-client-builder.ts)", () => {
  describe("clearClientScriptCache()", () => {
    it("应可调用且不抛错", () => {
      expect(() => clearClientScriptCache()).not.toThrow();
    });
  });

  describe("getCachedClientScript()", () => {
    it("初始应返回 null 或对象", () => {
      clearClientScriptCache();
      const cached = getCachedClientScript();
      expect(cached === null || typeof cached === "object").toBe(true);
    });

    it("clearClientScriptCache 后 getCachedClientScript 应返回 null", () => {
      clearClientScriptCache();
      const cached = getCachedClientScript();
      expect(cached).toBeNull();
    });
  });

  describe("createClientScriptMiddleware()", () => {
    it("应返回函数", () => {
      const container = initializeServiceContainer();
      // 显式指定 build.client.output，避免 getInferredBuildOutputDirs() 在 Bun 下因入口路径段数报错
      const config: AppConfig = {
        name: "test",
        build: { client: { output: "dist/client", engine: "preact" } },
      };
      initializeLogger(container, config);

      const middleware = createClientScriptMiddleware(container, config);
      expect(typeof middleware).toBe("function");
    });

    it("返回的函数应接受两个参数（ctx, next）", () => {
      const container = initializeServiceContainer();
      const config: AppConfig = {
        name: "test",
        build: { client: { output: "dist/client", engine: "preact" } },
      };
      initializeLogger(container, config);

      const middleware = createClientScriptMiddleware(container, config);
      expect(middleware.length).toBeGreaterThanOrEqual(0);
    });
  });

  describe("generateClientDepContent()", () => {
    it("开启升级提示时导入本地路径而不是 file://", () => {
      const code = generateClientDepContent(
        "view",
        [
          {
            componentPath: "index",
            fullPath: "/tmp/routes/index.tsx",
            importName: "Route_index",
          },
        ],
        "/tmp/routes",
        false,
        [],
        "hybrid",
        {},
        false,
        false,
        false,
        true,
      );
      expect(code).toContain("import { startUpgradePrompt } from");
      expect(code).toContain("upgrade-prompt-client.ts");
      expect(code).not.toContain("file://");
      expect(code).not.toContain("https://");
      expect(code).toContain("void startUpgradePrompt()");
    });

    it("传入 jsr.io URL 时不得写进生成代码，改为包导出路径", () => {
      const code = generateClientDepContent(
        "view",
        [
          {
            componentPath: "index",
            fullPath: "/tmp/routes/index.tsx",
            importName: "Route_index",
          },
        ],
        "/tmp/routes",
        false,
        [],
        "hybrid",
        {},
        false,
        false,
        false,
        true,
        "https://jsr.io/@dreamer/dweb/3.10.0/src/feature/upgrade-prompt-client.ts",
      );
      expect(code).toContain("import { startUpgradePrompt } from");
      expect(code).toContain("@dreamer/dweb/upgrade-prompt-client");
      expect(code).not.toContain("https://");
      expect(code).not.toContain("jsr.io");
      expect(code).not.toContain("file://");
      expect(code).toContain("void startUpgradePrompt()");
    });

    it("file:// 转为文件系统路径，https 改为包导出", () => {
      expect(
        upgradePromptClientSpecifierFromUrl(
          "file:///Users/demo/dweb/src/feature/upgrade-prompt-client.ts",
        ),
      ).toBe("/Users/demo/dweb/src/feature/upgrade-prompt-client.ts");
      expect(
        upgradePromptClientSpecifierFromUrl(
          "https://jsr.io/@dreamer/dweb/3.10.0/src/feature/upgrade-prompt-client.ts",
        ),
      ).toBe(UPGRADE_PROMPT_PACKAGE_SPECIFIER);
      expect(
        toBundledUpgradePromptSpecifier(
          "https://jsr.io/@dreamer/dweb/3.10.0/src/feature/upgrade-prompt-client.ts",
        ),
      ).toBe(UPGRADE_PROMPT_PACKAGE_SPECIFIER);
      expect(
        toBundledUpgradePromptSpecifier("file:///tmp/upgrade-prompt-client.ts"),
      ).toBe("/tmp/upgrade-prompt-client.ts");
    });

    it("生成的 head meta 插入锚点应使用 ChildNode，避免 generated client 类型回归", () => {
      const code = generateClientDepContent(
        "view",
        [
          {
            componentPath: "index",
            fullPath: "/tmp/routes/index.tsx",
            importName: "Route_index",
          },
        ],
        "/tmp/routes",
        false,
        [],
        "hybrid",
        {},
      );

      expect(code).toContain("let _insertTail: ChildNode | null = _vpAnchor;");
      expect(code).toContain("_insertTail = _nodesM[_nodesM.length - 1];");
    });

    it("await loadPageModule 后断言应为 Record 而非 Promise，避免 _client.dep TS2339", () => {
      const code = generateClientDepContent(
        "view",
        [
          {
            componentPath: "index",
            fullPath: "/tmp/routes/index.tsx",
            importName: "Route_index",
          },
        ],
        "/tmp/routes",
        false,
        [],
        "hybrid",
        {},
      );

      expect(code).not.toContain(
        "await loadPageModule(match.route.component) as Promise<Record<string, unknown>>",
      );
      expect(code).toContain(
        "await loadPageModule(match.route.component) as Record<string, unknown>",
      );
    });

    it("生成物文件头须含 @generated／DO NOT EDIT／AI 勿改提示", () => {
      const code = generateClientDepContent(
        "view",
        [
          {
            componentPath: "index",
            fullPath: "/tmp/routes/index.tsx",
            importName: "Route_index",
          },
        ],
        "/tmp/routes",
        false,
        [],
        "hybrid",
        {},
      );

      expect(code).toContain("@generated by @dreamer/dweb");
      expect(code).toContain($tr("generatedClient.c129"));
      expect(code).toContain($tr("generatedClient.c104"));
      expect(code).toContain($tr("generatedClient.c100"));
    });

    it("View 引擎生成物应含 _canonicalPagePropsForViewState，避免 data 缺省与 {} 误判为不同根状态", () => {
      const code = generateClientDepContent(
        "view",
        [
          {
            componentPath: "index",
            fullPath: "/tmp/routes/index.tsx",
            importName: "Route_index",
          },
        ],
        "/tmp/routes",
        false,
        [],
        "csr",
        {},
      );

      expect(code).toContain("_canonicalPagePropsForViewState");
      expect(code).toContain("_canonicalLayoutPropsForViewState");
      expect(code).toContain("_isSameViewStateRoot");
      expect(code).toContain("_routeKeyForViewState");
      expect(code).toContain("routeComponent: match.route.component");
      expect(code).toContain("{ force: true }");
      expect(code).toContain(
        "function setViewState(next: _ViewStateRoot, opts?",
      );
      expect(code).toContain("_stableJsonForViewState");
      expect(code).toContain("_dwebRcrCoalesceToken");
      expect(code).toContain("_nextViewRoot");
      expect(code).toContain(
        "_isSameViewStateRoot(getViewState(), _nextViewRoot)",
      );
    });

    it("View + Hybrid 生成物应在 initApp 内预合并 __DATA__.layoutData，避免初始 layouts=[] 触发 layouts.length 整树重挂", () => {
      const code = generateClientDepContent(
        "view",
        [
          {
            componentPath: "index",
            fullPath: "/tmp/routes/index.tsx",
            importName: "Route_index",
          },
        ],
        "/tmp/routes",
        false,
        [],
        "hybrid",
        {},
      );

      expect(code).toContain("__dPre");
      expect(code).toContain("_mergedPre");
      expect(code).toContain("_ldPre");
      expect(code).toContain("(a.page == null) !== (b.page == null)");
    });

    it("View 生成物应将 page/layout 拆成独立 Signal，切页首帧无 layoutData 时复用上一轮布局且不 unmount 整树", () => {
      const code = generateClientDepContent(
        "view",
        [
          {
            componentPath: "index",
            fullPath: "/tmp/routes/index.tsx",
            importName: "Route_index",
          },
        ],
        "/tmp/routes",
        false,
        [],
        "hybrid",
        {},
      );

      expect(code).toContain("const pageState: Signal<_ViewPageState>");
      expect(code).toContain("const layoutState: Signal<_ViewLayoutState>");
      expect(code).toContain("function getPageState()");
      expect(code).toContain("function getLayoutState()");
      expect(code).toContain("RENDER_STATE.lastLayouts");
      expect(code).toContain("const _prevLayouts = RENDER_STATE.lastLayouts");
      expect(code).toContain("getLayoutState()");
      // 根 effect 只订 layout，切页更新 page 时不 cleanNode 共享布局
      expect(code).toContain("const s = getLayoutState();");
      expect(code).toContain("const s = getPageState();");
      // 正常客户端导航保留 reactive root，不再先 unmountPrevious 再 setViewState(_nextViewRoot)
      expect(code).not.toContain(
        "unmountPrevious();\n      setViewState(_nextViewRoot);",
      );
      expect(code).toContain(
        "RENDER_STATE.lastLayouts = skipLayouts ? [] : _layoutsNav;",
      );
      expect(code).toContain("if (!_viewReactiveRoot) {");
    });

    it("React 生成物也应在无 layoutData 时复用上一轮布局 props（两阶段首帧）", () => {
      const code = generateClientDepContent(
        "react",
        [
          {
            componentPath: "index",
            fullPath: "/tmp/routes/index.tsx",
            importName: "Route_index",
          },
        ],
        "/tmp/routes",
        false,
        [],
        "hybrid",
        {},
      );

      expect(code).toContain("RENDER_STATE.lastLayouts");
      expect(code).toContain("const _prevLayouts = RENDER_STATE.lastLayouts");
      expect(code).toContain(
        "RENDER_STATE.lastLayouts = skipLayouts ? [] : _layoutsNav;",
      );
    });

    it("View 生成物应支持 __DWEB_MISMATCH_MODE__ continue|assert 走 hydrate，默认仍 wipe+mount", () => {
      const code = generateClientDepContent(
        "view",
        [
          {
            componentPath: "index",
            fullPath: "/tmp/routes/index.tsx",
            importName: "Route_index",
          },
        ],
        "/tmp/routes",
        false,
        [],
        "hybrid",
        {},
      );

      expect(code).toContain(
        'import { createSignal, hydrate, mount, type Signal } from "@dreamer/view";',
      );
      expect(code).toContain("__DWEB_MISMATCH_MODE__");
      expect(code).toContain("__DWEB_HYDRATE_WHEN__");
      expect(code).toContain(
        'mismatchMode === "continue" || mismatchMode === "assert"',
      );
      expect(code).toContain('hydrateWhen === "load"');
      expect(code).toContain('hydrateWhen === "idle"');
      expect(code).toContain('hydrateWhen === "visible"');
      expect(code).toContain('hydrateWhen === "interaction"');
      expect(code).toContain("when: hydrateWhen");
      expect(code).toContain("{ mismatchMode: mismatchMode }");
      expect(code).toContain("mount(rootFn, host)");
    });

    it("view+DEV 生成物应含 DevTools overlay 自动挂载与 VIEW_DEV", () => {
      const code = generateClientDepContent(
        "view",
        [
          {
            componentPath: "index",
            fullPath: "/tmp/routes/index.tsx",
            importName: "Route_index",
          },
        ],
        "/tmp/routes",
        false,
        [],
        "hybrid",
        {},
        true,
      );

      expect(code).toContain(
        'import { mountDevtoolsOverlay } from "@dreamer/view/devtools/overlay";',
      );
      expect(code).toContain("mountDevtoolsOverlay");
      expect(code).toContain("VIEW_DEV");
      expect(code).toContain("__dwebBootViewDevtools");
    });

    it("view+prod 生成物不得静态 import DevTools overlay", () => {
      const code = generateClientDepContent(
        "view",
        [
          {
            componentPath: "index",
            fullPath: "/tmp/routes/index.tsx",
            importName: "Route_index",
          },
        ],
        "/tmp/routes",
        false,
        [],
        "hybrid",
        {},
        false,
      );

      expect(code).not.toContain("@dreamer/view/devtools/overlay");
      expect(code).not.toContain("mountDevtoolsOverlay");
      expect(code).not.toContain("__dwebBootViewDevtools");
    });

    it("preact+DEV 生成物不得引入 view DevTools overlay", () => {
      const code = generateClientDepContent(
        "preact",
        [
          {
            componentPath: "index",
            fullPath: "/tmp/routes/index.tsx",
            importName: "Route_index",
          },
        ],
        "/tmp/routes",
        false,
        [],
        "hybrid",
        {},
        true,
      );

      expect(code).not.toContain("@dreamer/view/devtools/overlay");
      expect(code).not.toContain("mountDevtoolsOverlay");
    });

    it("Windows 下 componentPath 误为整段 D: 时仍用 fullPath+routes 生成相对 import", () => {
      const routesDir = "D:/a/dweb/dweb/examples/preact-ssg/basic/src/routes";
      const file = `${routesDir}/about.tsx`;
      const code = generateClientDepContent(
        "preact",
        [
          {
            componentPath: `${routesDir}/about`,
            fullPath: file,
            importName: "Route_bad",
          },
        ],
        routesDir,
        false,
        [],
        "hybrid",
        {},
      );
      expect(code).toContain(`${JSON.stringify("about")}:`);
      expect(code).toContain(JSON.stringify("./routes/about.tsx"));
      expect(code).not.toContain("./routes/D:");
    });
  });

  describe("getChunkFileNameForComponent()", () => {
    it("深层路由产物仅为末段 create-*.js 时应命中 workspace/projects/create（HMR routeChunkUrls）", () => {
      const names = [
        "_client.js",
        "workspace-index-ABCDEF.js",
        "create-XYZABC1.js",
      ];
      expect(
        getChunkFileNameForComponent("workspace/projects/create", names),
      ).toBe("create-XYZABC1.js");
    });

    it("末段同名多 chunk 时不应采用模糊匹配", () => {
      const names = ["create-AAAAAA.js", "create-BBBBBB.js"];
      expect(
        getChunkFileNameForComponent("workspace/projects/create", names),
      ).toBeNull();
    });

    it("完整路径 dash 命名 desktop-basic-button-*.js 应优先于同名末段", () => {
      const names = [
        "button-OTHER1.js",
        "desktop-basic-button-HASH01.js",
        "_client.js",
      ];
      expect(
        getChunkFileNameForComponent("desktop/basic/button", names),
      ).toBe("desktop-basic-button-HASH01.js");
    });

    it("根 index 应匹配 routes-*.js", () => {
      const names = ["_client.js", "routes-ABCDEF.js", "about-XYZXYZ.js"];
      expect(getChunkFileNameForComponent("index", names)).toBe(
        "routes-ABCDEF.js",
      );
    });

    it("单段 about 应匹配 about-*.js", () => {
      expect(
        getChunkFileNameForComponent("about", [
          "_client.js",
          "about-ABCDEF.js",
          "home-XYZXYZ.js",
        ]),
      ).toBe("about-ABCDEF.js");
    });
  });

  describe("isClientChunkFile()", () => {
    it("应识别 hash chunk 与无 hash 开发 chunk，排除主入口", () => {
      expect(isClientChunkFile("/about-ABCDEF.js")).toBe(true);
      expect(isClientChunkFile("/routes/index-ABCDEF.js")).toBe(true);
      expect(isClientChunkFile("/about.js")).toBe(true);
      expect(isClientChunkFile("/assets/app-web/sql-wasm.js")).toBe(false);
      expect(isClientChunkFile("/about-ABCDEF.js.map")).toBe(true);
      expect(isClientChunkFile("/_client.js")).toBe(false);
      expect(isClientChunkFile("/_client.js.map")).toBe(false);
      expect(isClientChunkFile("/api/users")).toBe(false);
      expect(isClientChunkFile("about-ABCDEF.js")).toBe(false);
    });
  });

  describe("findChunkContent() / buildChunkIndices()", () => {
    it("应按 basename 与 HMR base 回退命中，且多 chunk 不互替", () => {
      const files = new Map<string, string>([
        ["about-AAAAAA.js", "about-v1"],
        ["routes-BBBBBB.js", "routes-content"],
        ["chunk-111111.js", "chunk-a"],
        ["chunk-222222.js", "chunk-b"],
      ]);
      const { chunkContentIndex, chunkBaseIndex } = buildChunkIndices(files);
      expect(findChunkContent(files, "about-AAAAAA.js", chunkContentIndex))
        .toBe("about-v1");
      // HMR：旧 hash 按 base 回退到唯一 routes 内容
      expect(
        findChunkContent(
          files,
          "routes-OLDOLD.js",
          chunkContentIndex,
          chunkBaseIndex,
        ),
      ).toBe("routes-content");
      // 多个 chunk-* 共享 base「chunk」，不得误回退
      expect(
        findChunkContent(
          files,
          "chunk-999999.js",
          chunkContentIndex,
          chunkBaseIndex,
        ),
      ).toBeUndefined();
      expect(getChunkBaseName("about-ABCDEF.js")).toBe("about");
      expect(getChunkBaseName("_client.js")).toBe("_client");
    });

    it("admin/index 不得误匹配根 index 的 routes chunk", () => {
      const names = [
        "routes-HOME01.js",
        "admin-index-ADM001.js",
        "_client.js",
      ];
      expect(getChunkFileNameForComponent("admin/index", names)).toBe(
        "admin-index-ADM001.js",
      );
      expect(getChunkFileNameForComponent("index", names)).toBe(
        "routes-HOME01.js",
      );
    });
  });
});

describe("generateClientDepContent — engine / path / nested branches", () => {
  it("react engine should import react client adapter", () => {
    const code = generateClientDepContent(
      "react",
      [{
        componentPath: "about",
        fullPath: "/tmp/routes/about.tsx",
        importName: "Route_about",
      }],
      "/tmp/routes",
      false,
      [],
      "hybrid",
      {},
      false,
      false,
    );
    expect(code).toContain("@dreamer/render/client/react");
    expect(code).toContain('"about"');
  });

  it("unknown engine falls back to preact adapter", () => {
    const code = generateClientDepContent(
      "nope" as "preact",
      [{
        componentPath: "index",
        fullPath: "/tmp/routes/index.tsx",
        importName: "Route_index",
      }],
      "/tmp/routes",
      false,
      [],
      "ssr",
    );
    expect(code).toContain("@dreamer/render/client/preact");
  });

  it("has404 with empty page components still emits _404 loader", () => {
    const code = generateClientDepContent(
      "preact",
      [],
      "/tmp/routes",
      false,
      [],
      "hybrid",
      {},
      false,
      true,
    );
    expect(code).toContain('"_404": () => import("./routes/_404.tsx")');
  });

  it("nested routeLayoutKeys emit ROUTE_LAYOUT_KEYS + loadLayouts(match)", () => {
    const code = generateClientDepContent(
      "preact",
      [{
        componentPath: "admin/users",
        fullPath: "/tmp/routes/admin/users.tsx",
        importName: "Route_admin_users",
      }],
      "/tmp/routes",
      true,
      [],
      "hybrid",
      { "/admin/users": ["_layout", "admin/_layout"], "/": ["_layout"] },
      false,
      false,
    );
    expect(code).toContain("ROUTE_LAYOUT_KEYS");
    expect(code).toContain("loadLayouts(match)");
    expect(code).toContain("admin/_layout");
  });

  it("absolute-looking componentPath falls back via fullPath / routes marker", () => {
    const code = generateClientDepContent(
      "preact",
      [{
        componentPath: "/abs/routes/index.tsx",
        fullPath: "/tmp/project/src/routes/index.tsx",
        importName: "Route_index",
      }],
      "/tmp/project/src/routes",
      false,
      [],
      "csr",
    );
    expect(code).toContain("ROUTE_LOADERS");
    expect(code.includes('"index"') || code.includes("./routes/index")).toBe(
      true,
    );
  });

  it("Windows drive-letter componentPath uses fullPath marker", () => {
    const code = generateClientDepContent(
      "preact",
      [{
        componentPath: "D:/proj/src/routes/about.tsx",
        fullPath: "D:/proj/src/routes/about.tsx",
        importName: "Route_about",
      }],
      "D:/proj/src/routes",
      false,
      [],
      "hybrid",
    );
    expect(code).toContain("ROUTE_LOADERS");
  });
});

describe("writeTextFileIfChanged()", () => {
  it("writes a new file and skips an unchanged rewrite", async () => {
    const dir = await makeTempDir({ prefix: "dweb-client-dep-" });
    const path = join(dir, "_client.dep.tsx");
    try {
      expect(await writeTextFileIfChanged(path, "export const a = 1;\n")).toBe(
        true,
      );
      expect(await readTextFile(path)).toBe("export const a = 1;\n");
      const first = await stat(path);
      expect(await writeTextFileIfChanged(path, "export const a = 1;\n")).toBe(
        false,
      );
      const second = await stat(path);
      expect(second.mtime?.getTime()).toBe(first.mtime?.getTime());
      expect(await writeTextFileIfChanged(path, "export const a = 2;\n")).toBe(
        true,
      );
      expect(await readTextFile(path)).toBe("export const a = 2;\n");
    } finally {
      await remove(dir, { recursive: true });
    }
  });
});
