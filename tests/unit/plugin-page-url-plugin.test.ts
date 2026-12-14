/**
 * Client-bundle plugin for http(s) plugin pages.
 */

import "../setup.ts";
import {
  IS_DENO,
  join,
  makeTempDir,
  remove,
  writeTextFile,
} from "@dreamer/runtime-adapter";
import { afterAll, beforeAll, describe, expect, it } from "@dreamer/test";
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import { esbuild } from "@dreamer/esbuild";
import { createPluginPageUrlPlugin } from "../../src/feature/plugin-page-url-plugin.ts";

type ResolveArgs = {
  path: string;
  importer?: string;
  namespace?: string;
};
type LoadArgs = { path: string };
type ResolveFn = (args: ResolveArgs) => unknown | Promise<unknown>;
type LoadFn = (args: LoadArgs) => unknown | Promise<unknown>;

async function serveHttp(
  handler: (req: Request) => Response | Promise<Response>,
): Promise<{ origin: string; close: () => Promise<void> }> {
  const server = createServer((req, res) => {
    const addr = server.address();
    const port = typeof addr === "object" && addr ? addr.port : 0;
    const url = new URL(req.url ?? "/", `http://127.0.0.1:${port}`);
    Promise.resolve(handler(new Request(url, { method: req.method }))).then(
      async (response) => {
        res.statusCode = response.status;
        response.headers.forEach((value, key) => {
          res.setHeader(key, value);
        });
        res.end(new Uint8Array(await response.arrayBuffer()));
      },
    ).catch((err) => {
      res.statusCode = 500;
      res.end(String(err));
    });
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const addr = server.address();
  if (!addr || typeof addr === "string") {
    throw new Error("listen failed");
  }
  return {
    origin: `http://127.0.0.1:${addr.port}`,
    close: () =>
      new Promise((resolve, reject) => {
        server.close((err) => err ? reject(err) : resolve());
      }),
  };
}

function attachPlugin(extraFiles: string[]) {
  const resolvers: Array<
    { filter: RegExp; namespace?: string; fn: ResolveFn }
  > = [];
  const loaders: Array<{ filter: RegExp; namespace?: string; fn: LoadFn }> = [];
  const plugin = createPluginPageUrlPlugin(extraFiles);
  plugin.setup({
    onResolve(
      opts: { filter: RegExp; namespace?: string },
      fn: ResolveFn,
    ) {
      resolvers.push({ ...opts, fn });
    },
    onLoad(
      opts: { filter: RegExp; namespace?: string },
      fn: LoadFn,
    ) {
      loaders.push({ ...opts, fn });
    },
  } as never);
  async function resolve(args: ResolveArgs) {
    for (const r of resolvers) {
      if (r.namespace && r.namespace !== (args.namespace ?? "")) continue;
      if (!r.filter.test(args.path)) continue;
      const result = await r.fn(args);
      if (result !== undefined) return result;
    }
    return undefined;
  }
  async function load(args: LoadArgs) {
    for (const r of loaders) {
      if (r.namespace && r.namespace !== "dweb-plugin-page-url") {
        /* namespace is set on hooks */
      }
      if (!r.filter.test(args.path)) continue;
      const result = await r.fn(args);
      if (result !== undefined) return result;
    }
    return undefined;
  }
  return { plugin, resolve, load };
}

describe("plugin-page-url-plugin", () => {
  it("createPluginPageUrlPlugin returns a named setup plugin", () => {
    const plugin = createPluginPageUrlPlugin([
      "https://jsr.io/@dreamer/plugins/1.2.5/src/rbac/routes/menus/index.tsx",
    ]);
    expect(plugin.name).toBe("dweb-plugin-page-url");
    expect(typeof plugin.setup).toBe("function");
  });

  const remote = "https://example.test/@dreamer/plugins/page.tsx";
  const { resolve } = attachPlugin([remote]);

  it("应忽略 css 的 http 解析", async () => {
    expect(await resolve({ path: "https://example.test/a.css" }))
      .toBeUndefined();
  });

  it("未登记的 http 模块应跳过", async () => {
    expect(await resolve({ path: "https://example.test/other.tsx" }))
      .toBeUndefined();
  });

  it("已登记的 http 模块在 Deno 下应进入插件命名空间", async () => {
    expect(await resolve({ path: remote })).toEqual({
      path: remote,
      namespace: "dweb-plugin-page-url",
    });
  });

  it("命名空间内相对路径应按 importer 解析", async () => {
    const result = await resolve({
      path: "./child.tsx",
      importer: remote,
      namespace: "dweb-plugin-page-url",
    });
    expect(result).toEqual({
      path: "https://example.test/@dreamer/plugins/child.tsx",
      namespace: "dweb-plugin-page-url",
    });
  });

  it("命名空间内再遇到 http 路径应保持命名空间", async () => {
    const href = "https://example.test/other/page.tsx";
    expect(
      await resolve({
        path: href,
        importer: remote,
        namespace: "dweb-plugin-page-url",
      }),
    ).toEqual({ path: href, namespace: "dweb-plugin-page-url" });
  });

  it("命名空间内的裸包名应交给运行时解析", async () => {
    expect(
      await resolve({
        path: "preact",
        importer: remote,
        namespace: "dweb-plugin-page-url",
      }),
    ).toBeUndefined();
  });

  it("已登记的 jsr 插件页应按包名+子路径解析，且不把 jsr 说明符留给入口", async () => {
    const jsrUrl =
      "https://jsr.io/@dreamer/plugins/1.2.5/src/rbac/routes/menus/index.tsx";
    const pkg = "@dreamer/plugins/src/rbac/routes/menus/index.tsx";
    const { resolve: resolveBare } = attachPlugin([jsrUrl]);
    const result = await resolveBare({ path: pkg }) as {
      path?: string;
      namespace?: string;
      errors?: Array<{ text: string }>;
    };
    expect(result).toBeDefined();
    expect(result.errors).toBeUndefined();
    expect(result.namespace).toBe("dweb-plugin-page-url");
    const resolved = (result.path ?? "").replace(/\\/g, "/");
    expect(resolved.includes("jsr:")).toBe(false);
    const fromNpm = resolved.startsWith("file:") &&
      (resolved.includes("node_modules/@dreamer/plugins/") ||
        resolved.includes("node_modules/@jsr/dreamer__plugins/")) &&
      resolved.endsWith("src/rbac/routes/menus/index.tsx");
    const fromJsrCache = resolved === jsrUrl;
    expect(fromNpm || fromJsrCache).toBe(true);
  });

  it("未登记的裸包名应跳过，留给运行时解析", async () => {
    expect(
      await resolve({ path: "@dreamer/view/jsx-runtime" }),
    ).toBeUndefined();
  });

  describe("onLoad", () => {
    let tmp: string;
    let fileHref: string;

    beforeAll(async () => {
      tmp = await makeTempDir({ prefix: "dweb-plugin-page-" });
      const file = join(tmp, "page.tsx");
      await writeTextFile(
        file,
        "export function load() { return {}; }\nexport default function Page() { return null; }\n",
      );
      fileHref = pathToFileURL(file).href;
    });

    afterAll(async () => {
      await remove(tmp, { recursive: true });
    });

    it("应从 file: URL 读取源码并按扩展名选择 loader", async () => {
      const { load: loadFile } = attachPlugin([fileHref]);
      const result = await loadFile({ path: fileHref }) as {
        contents: string;
        loader: string;
      };
      expect(result.loader).toBe("tsx");
      expect(result.contents).toContain("function Page");
    });

    it.skipIf(
      !IS_DENO,
      "http 拉取失败时应返回 esbuild errors",
      async () => {
        const server = await serveHttp(() =>
          new Response("nope", { status: 503 })
        );
        try {
          const url = `${server.origin}/missing.tsx`;
          const { resolve: res, load: loadHttp } = attachPlugin([url]);
          expect(await res({ path: url })).toEqual({
            path: url,
            namespace: "dweb-plugin-page-url",
          });
          const result = await loadHttp({ path: url }) as {
            errors: Array<{ text: string }>;
          };
          expect(result.errors[0]?.text).toContain("Failed to fetch");
          expect(result.errors[0]?.text).toContain("503");
        } finally {
          await server.close();
        }
      },
    );

    it.skipIf(
      !IS_DENO,
      "http 拉取成功时应返回改写后的源码",
      async () => {
        const body =
          "export function load() { return { ok: 1 }; }\nexport default function Page() { return null; }\n";
        const server = await serveHttp(() =>
          new Response(body, {
            status: 200,
            headers: { "content-type": "text/tsx" },
          })
        );
        try {
          const url = `${server.origin}/page.tsx`;
          const { load: loadHttp } = attachPlugin([url]);
          const result = await loadHttp({ path: url }) as {
            contents: string;
            loader: string;
          };
          expect(result.loader).toBe("tsx");
          expect(typeof result.contents).toBe("string");
          expect(result.contents.length).toBeGreaterThan(0);
        } finally {
          await server.close();
        }
      },
    );
  });

  describe("json imports", () => {
    let tmp: string;

    beforeAll(async () => {
      tmp = await makeTempDir({ prefix: "dweb-plugin-page-json-" });
      await writeTextFile(
        join(tmp, "en-US.json"),
        '{\n  "plugins": {\n    "hello": "Hello"\n  }\n}\n',
      );
    });

    afterAll(async () => {
      await remove(tmp, { recursive: true });
    });

    it("应从 file: URL 读取 JSON 并使用 json loader", async () => {
      const href = pathToFileURL(join(tmp, "en-US.json")).href;
      const { load: loadFile } = attachPlugin([]);
      const result = await loadFile({ path: href }) as {
        contents: string;
        loader: string;
      };
      expect(result.loader).toBe("json");
      expect(JSON.parse(result.contents).plugins.hello).toBe("Hello");
    });

    it.skipIf(
      !IS_DENO,
      "插件页相对导入的 JSON 应能打进客户端 bundle",
      async () => {
        const page =
          'import enUS from "./en-US.json" with { type: "json" };\nexport default function Page() { return enUS.plugins.hello; }\n';
        const json = '{\n  "plugins": {\n    "hello": "Hello"\n  }\n}\n';
        const server = await serveHttp((req) => {
          const path = new URL(req.url).pathname;
          if (path.endsWith("/page.ts")) {
            return new Response(page, { status: 200 });
          }
          if (path.endsWith("/en-US.json")) {
            return new Response(json, { status: 200 });
          }
          return new Response("nope", { status: 404 });
        });
        try {
          const url = server.origin + "/plugin/page.ts";
          const result = await esbuild.build({
            stdin: {
              contents: 'import Page from "' + url +
                '";\nconsole.log(Page());\n',
              resolveDir: tmp,
              loader: "ts",
            },
            bundle: true,
            write: false,
            format: "esm",
            logLevel: "silent",
            plugins: [createPluginPageUrlPlugin([url])] as never,
          });
          expect(result.errors.length).toBe(0);
          expect(result.outputFiles?.[0]?.text).toContain("Hello");
        } finally {
          await server.close();
        }
      },
    );
  });
});
