/**
 * CSR 客户端脚本服务中间件测试
 *
 * 测试 src/feature/csr-client-middleware.ts 的功能：
 * - createClientScriptMiddleware 返回中间件函数
 * - 中间件对 /_client.js 以外路径调用 next
 * - 生产模式下从静态目录读取
 * - 生产态内存缓存（哈希 immutable / 未哈希 mtime）
 */

import "../setup.ts";
import {
  chdir,
  cwd,
  ensureDir,
  join,
  makeTempDir,
  remove,
  writeTextFile,
} from "@dreamer/runtime-adapter";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "@dreamer/test";
import { initializeServiceContainer } from "../../src/core/service.ts";
import {
  clearProdClientFileCache,
  createClientScriptMiddleware,
} from "../../src/feature/csr-client-middleware.ts";
import type { AppConfig } from "../../src/types/app.ts";
import {
  HASHED_ASSET_CACHE_CONTROL,
  UNHASHED_CLIENT_ENTRY_CACHE_CONTROL,
} from "../../src/utils/constants.ts";
import { initializeLogger } from "../../src/utils/logger.ts";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** 模拟 HttpContext */
function mockContext(pathname: string) {
  const nextCalled: boolean[] = [];
  return {
    url: new URL(`http://localhost${pathname}`),
    path: pathname,
    response: undefined as Response | undefined,
    next: () => {
      nextCalled.push(true);
      return Promise.resolve();
    },
    nextCalled: () => nextCalled.length > 0,
  };
}

describe("CSR 客户端脚本中间件 (csr-client-middleware.ts)", () => {
  let testDir: string;
  let originalCwd: string;

  beforeAll(async () => {
    testDir = await makeTempDir({ prefix: "dweb-csr-middleware-" });
    originalCwd = cwd();
    chdir(testDir);
  });

  afterAll(async () => {
    chdir(originalCwd);
    await remove(testDir, { recursive: true });
  });

  beforeEach(() => {
    clearProdClientFileCache();
  });

  it("createClientScriptMiddleware 应返回函数", () => {
    const container = initializeServiceContainer();
    const config: AppConfig = {
      name: "test",
      build: { client: { output: "dist/client", engine: "preact" } },
      server: { mode: "prod" },
    };
    initializeLogger(container, config);

    const middleware = createClientScriptMiddleware(container, config);
    expect(typeof middleware).toBe("function");
  });

  it("非 /_client 路径应调用 next", async () => {
    const container = initializeServiceContainer();
    const config: AppConfig = {
      name: "test",
      build: { client: { output: "dist/client", engine: "preact" } },
      server: { mode: "prod" },
    };
    initializeLogger(container, config);

    const middleware = createClientScriptMiddleware(container, config);
    const ctx = mockContext("/api/users");

    await middleware(ctx as never, ctx.next);

    expect(ctx.nextCalled()).toBe(true);
  });

  it("生产模式且存在 _client.js 时应返回文件内容", async () => {
    const clientDir = join(testDir, "dist", "client");
    await ensureDir(clientDir);
    await writeTextFile(
      join(clientDir, "_client.js"),
      "console.log('client');",
    );

    const container = initializeServiceContainer();
    const config: AppConfig = {
      name: "test",
      build: { client: { output: "dist/client", engine: "preact" } },
      server: { mode: "prod" },
    };
    initializeLogger(container, config);

    const middleware = createClientScriptMiddleware(container, config);
    const ctx = mockContext("/_client.js");

    await middleware(ctx as never, ctx.next);

    expect(ctx.response).toBeDefined();
    expect(ctx.response?.status).toBe(200);
    const body = await ctx.response?.text();
    expect(body).toContain("client");
  });

  it("生产模式且 _client.js 不存在时应返回 500", async () => {
    const emptyClientDir = join(testDir, "dist-empty", "client");
    await ensureDir(emptyClientDir);
    // 不创建 _client.js，使用独立 output 避免与其它用例冲突

    const container = initializeServiceContainer();
    const config: AppConfig = {
      name: "test",
      build: { client: { output: "dist-empty/client", engine: "preact" } },
      server: { mode: "prod" },
    };
    initializeLogger(container, config);

    const middleware = createClientScriptMiddleware(container, config);
    const ctx = mockContext("/_client.js");

    await middleware(ctx as never, ctx.next);

    expect(ctx.response).toBeDefined();
    expect(ctx.response?.status).toBe(500);
    const body = await ctx.response?.text();
    // 响应体为 JS：console.error(${JSON.stringify($tr("client.clientScriptNotFound"))});
    // 支持 zh-CN / en-US / 或 key 回退
    expect(body).toMatch(
      /预构建的客户端脚本不存在|clientScriptNotFound|Client script not found/,
    );
  });

  it("生产模式且存在 chunk 文件时应返回 chunk 内容", async () => {
    const clientDir = join(testDir, "dist", "client");
    await ensureDir(clientDir);
    await writeTextFile(
      join(clientDir, "chunk-abc123.js"),
      "// chunk content",
    );

    const container = initializeServiceContainer();
    const config: AppConfig = {
      name: "test",
      build: { client: { output: "dist/client", engine: "preact" } },
      server: { mode: "prod" },
    };
    initializeLogger(container, config);

    const middleware = createClientScriptMiddleware(container, config);
    const ctx = mockContext("/_client/chunk-abc123.js");

    await middleware(ctx as never, ctx.next);

    expect(ctx.response).toBeDefined();
    expect(ctx.response?.status).toBe(200);
    expect(ctx.response?.headers.get("Cache-Control")).toBe(
      HASHED_ASSET_CACHE_CONTROL,
    );
    const body = await ctx.response?.text();
    expect(body).toContain("// chunk content");
  });

  it("生产模式哈希 chunk 删除后仍应命中内存缓存", async () => {
    const clientDir = join(testDir, "dist", "client-hashed-cache");
    await ensureDir(clientDir);
    const chunkPath = join(clientDir, "chunk-deadbeef.js");
    await writeTextFile(chunkPath, "// hashed immutable");

    const container = initializeServiceContainer();
    const config: AppConfig = {
      name: "test",
      build: {
        client: { output: "dist/client-hashed-cache", engine: "preact" },
      },
      server: { mode: "prod" },
    };
    initializeLogger(container, config);

    const middleware = createClientScriptMiddleware(container, config);
    const first = mockContext("/_client/chunk-deadbeef.js");
    await middleware(first as never, first.next);
    expect(first.response?.status).toBe(200);
    expect(await first.response?.text()).toContain("hashed immutable");

    await remove(chunkPath);
    const second = mockContext("/_client/chunk-deadbeef.js");
    await middleware(second as never, second.next);
    expect(second.response?.status).toBe(200);
    expect(second.response?.headers.get("Cache-Control")).toBe(
      HASHED_ASSET_CACHE_CONTROL,
    );
    expect(await second.response?.text()).toContain("hashed immutable");
  });

  it("生产模式未哈希 _client.js 在 mtime 变更后应返回新内容", async () => {
    const clientDir = join(testDir, "dist", "client-mtime");
    await ensureDir(clientDir);
    const mainPath = join(clientDir, "_client.js");
    await writeTextFile(mainPath, "console.log('v1');");

    const container = initializeServiceContainer();
    const config: AppConfig = {
      name: "test",
      build: { client: { output: "dist/client-mtime", engine: "preact" } },
      server: { mode: "prod" },
    };
    initializeLogger(container, config);

    const middleware = createClientScriptMiddleware(container, config);
    const first = mockContext("/_client.js");
    await middleware(first as never, first.next);
    expect(first.response?.status).toBe(200);
    expect(first.response?.headers.get("Cache-Control")).toBe(
      UNHASHED_CLIENT_ENTRY_CACHE_CONTROL,
    );
    expect(await first.response?.text()).toContain("v1");

    await sleep(20);
    await writeTextFile(mainPath, "console.log('v2');");
    const second = mockContext("/_client.js");
    await middleware(second as never, second.next);
    expect(second.response?.status).toBe(200);
    expect(await second.response?.text()).toContain("v2");
  });
});

describe("客户端脚本中间件须先于插件 onRequest", () => {
  let testDir: string;
  let originalCwd: string;

  beforeAll(async () => {
    originalCwd = cwd();
    testDir = await makeTempDir({ prefix: "dweb-client-before-onrequest-" });
    chdir(testDir);
  });

  afterAll(async () => {
    chdir(originalCwd);
    await remove(testDir, { recursive: true });
  });

  function denyToLoginHtml() {
    return async (
      ctx: { path?: string; url?: URL; response?: Response },
      _next: () => Promise<void>,
    ) => {
      const path = ctx.url?.pathname || ctx.path || "/";
      ctx.response = Response.redirect(
        `http://localhost/auth/login?redirect=${encodeURIComponent(path)}`,
        302,
      );
    };
  }

  async function runChain(
    // deno-lint-ignore no-explicit-any
    middlewares: Array<(ctx: any, next: () => Promise<void>) => Promise<void>>,
    ctx: ReturnType<typeof mockContext>,
  ) {
    const dispatch = async (index: number): Promise<void> => {
      if (index >= middlewares.length) return;
      await middlewares[index](ctx, () => dispatch(index + 1));
    };
    await dispatch(0);
  }

  it("先跑 onRequest 再跑脚本中间件时，/_client.js 会被 302 成登录 HTML", async () => {
    const clientDir = join(testDir, "dist", "client-order-wrong");
    await ensureDir(clientDir);
    await writeTextFile(join(clientDir, "_client.js"), "console.log('ok');");

    const container = initializeServiceContainer();
    const config: AppConfig = {
      name: "test",
      build: {
        client: { output: "dist/client-order-wrong", engine: "preact" },
      },
      server: { mode: "prod" },
    };
    initializeLogger(container, config);
    const client = createClientScriptMiddleware(container, config);
    const ctx = mockContext("/_client.js");
    await runChain([denyToLoginHtml(), client], ctx);

    expect(ctx.response?.status).toBe(302);
    expect(ctx.response?.headers.get("content-type") ?? "").not.toContain(
      "javascript",
    );
    const location = ctx.response?.headers.get("location") ?? "";
    expect(location).toContain("/auth/login");
  });

  it("先挂脚本中间件再跑 onRequest 时，/_client.js 保持 JavaScript MIME", async () => {
    const clientDir = join(testDir, "dist", "client-order-right");
    await ensureDir(clientDir);
    await writeTextFile(join(clientDir, "_client.js"), "console.log('ok');");

    const container = initializeServiceContainer();
    const config: AppConfig = {
      name: "test",
      build: {
        client: { output: "dist/client-order-right", engine: "preact" },
      },
      server: { mode: "prod" },
    };
    initializeLogger(container, config);
    const client = createClientScriptMiddleware(container, config);
    const ctx = mockContext("/_client.js");
    await runChain([client, denyToLoginHtml()], ctx);

    expect(ctx.response?.status).toBe(200);
    expect(ctx.response?.headers.get("Content-Type")).toContain(
      "application/javascript",
    );
    expect(await ctx.response?.text()).toContain("console.log('ok')");
    expect(ctx.nextCalled()).toBe(false);
  });
});
