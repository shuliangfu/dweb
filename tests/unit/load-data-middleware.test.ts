/**
 * Load 数据接口中间件测试。
 *
 * 覆盖 `/__data` 在客户端导航时的关键契约：只处理 GET、路由匹配、
 * layout/page load 数据、metadata 序列化与错误响应。
 */

import "../setup.ts";
import {
  chdir,
  cwd,
  ensureDir,
  join,
  makeTempDir,
  remove,
  resolve,
  writeTextFile,
} from "@dreamer/runtime-adapter";
import type { Router } from "@dreamer/router";
import type { HttpContext } from "@dreamer/server";
import { afterAll, beforeAll, describe, expect, it } from "@dreamer/test";
import { initializeServiceContainer } from "../../src/core/service.ts";
import {
  createLoadDataMiddleware,
  DWEB_DATA_PATH,
  resolveAbsoluteRouteModulePath,
} from "../../src/feature/load-data-middleware.ts";
import { DWEB_DATA_PATH_HEADER } from "../../src/utils/constants.ts";
import type { AppConfig } from "../../src/types/app.ts";
import { initializeLogger } from "../../src/utils/logger.ts";

/**
 * 注册测试用最小 App 实例，满足渲染与 load-data 中间件对 `container.get("app")` 的依赖。
 *
 * @param container 服务容器。
 */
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

/** 创建测试用 HttpContext，并记录 next 是否被调用。 */
function mockContext(
  pathname: string,
  method = "GET",
  headers?: Record<string, string>,
) {
  let nextCalled = false;
  const url = new URL(`http://localhost${pathname}`);
  const request = new Request(url, { method, headers });
  const ctx = {
    path: url.pathname,
    method,
    request,
    url,
    headers: request.headers,
    response: undefined as Response | undefined,
  };
  return {
    ctx,
    next: () => {
      nextCalled = true;
      return Promise.resolve();
    },
    nextCalled: () => nextCalled,
  };
}

/** 从 JSON 响应中读取对象。 */
async function readJson(response: Response | undefined) {
  expect(response).toBeDefined();
  return await response!.json() as Record<string, unknown>;
}

describe("Load 数据接口中间件 (load-data-middleware.ts)", () => {
  let testDir: string;
  let originalCwd: string;
  let routesDir: string;
  let pagePath: string;
  let layoutPath: string;
  let errorPagePath: string;
  let queryPagePath: string;
  let appPath: string;

  beforeAll(async () => {
    testDir = await makeTempDir({ prefix: "dweb-load-data-" });
    originalCwd = cwd();
    chdir(testDir);
    /**
     * 使用**相对** `cwd()` 的 routes 路径，避免 Windows 上 `makeTempDir` 返回的绝对路径
     * 与 `chdir` 后 `process.cwd` / `realPath` 的 8.3/长名表示不一致，导致
     * `isPathWithinProject` 误判、`loadRouteModule` 返回 null、本套件断言失败。
     */
    routesDir = join("src", "routes");
    const routesDirAbs = join(cwd(), routesDir);
    await ensureDir(routesDirAbs);
    pagePath = join("src", "routes", "index.tsx");
    layoutPath = join("src", "routes", "_layout.tsx");
    errorPagePath = join("src", "routes", "error.tsx");
    queryPagePath = join("src", "routes", "query.tsx");
    appPath = join("src", "routes", "_app.tsx");
    await writeTextFile(
      join(cwd(), pagePath),
      `
export const metadata = { title: "Home </script>", description: "Desc <safe>" };
export function load(ctx) {
  return { greeting: "hello", user: ctx.session?.user ?? null };
}
`,
    );
    await writeTextFile(
      join(cwd(), layoutPath),
      `
export function load() {
  return { shell: "layout" };
}
`,
    );
    await writeTextFile(
      join(cwd(), errorPagePath),
      `
export function load() {
  throw new Error("boom <script>");
}
`,
    );
    await writeTextFile(
      join(cwd(), queryPagePath),
      `
export function load(ctx) {
  return { a: ctx.query.a, b: ctx.query.b };
}
`,
    );
    await writeTextFile(
      join(cwd(), appPath),
      `
export function load(ctx) {
  return { mark: ctx.query.a ?? null, empty: ctx.query.b ?? null };
}
`,
    );
  });

  afterAll(async () => {
    chdir(originalCwd);
    await remove(testDir, { recursive: true });
  });

  function createMiddleware(router: Router) {
    const container = initializeServiceContainer();
    registerMockApp(container);
    const config: AppConfig = {
      router: { routesDir },
      render: { engine: "view" },
    };
    initializeLogger(container, config);
    return createLoadDataMiddleware(container, router, config);
  }

  it("非 /__data 或非 GET 请求应交给 next", async () => {
    const router = { match: () => null } as unknown as Router;
    const middleware = createMiddleware(router);
    const other = mockContext("/about");
    await middleware(other.ctx as HttpContext, other.next);
    expect(other.nextCalled()).toBe(true);

    const post = mockContext(DWEB_DATA_PATH, "POST");
    await middleware(post.ctx as HttpContext, post.next);
    expect(post.nextCalled()).toBe(true);
  });

  it("路由未匹配时应返回 404 JSON", async () => {
    const router = {
      match: () => null,
    } as unknown as Router;
    const middleware = createMiddleware(router);
    const req = mockContext(DWEB_DATA_PATH, "GET", {
      [DWEB_DATA_PATH_HEADER]: "/missing",
    });

    await middleware(req.ctx as HttpContext, req.next);

    expect(req.ctx.response?.status).toBe(404);
    expect(req.ctx.response?.headers.get("Cache-Control")).toBe("no-store");
    const body = await readJson(req.ctx.response);
    expect(body.error).toBe("not_found");
  });

  it("应返回 page load、layoutData 与 metadata HTML", async () => {
    const router = {
      match: () => ({
        isApi: false,
        params: { id: "1" },
        query: {},
        route: { path: "/", fullPath: pagePath },
      }),
      getLayoutPathsForPath: () => [layoutPath],
    } as unknown as Router;
    const middleware = createMiddleware(router);
    const req = mockContext(`${DWEB_DATA_PATH}?filter=on`, "GET", {
      [DWEB_DATA_PATH_HEADER]: "/",
    });
    (req.ctx as { session?: unknown }).session = { user: "alice" };

    await middleware(req.ctx as HttpContext, req.next);

    expect(req.ctx.response?.status).toBe(200);
    expect(req.ctx.response?.headers.get("Cache-Control")).toBe("no-store");
    expect(req.ctx.response?.headers.get("Content-Type")).toContain(
      "application/json",
    );
    const body = await readJson(req.ctx.response);
    expect(body.params).toEqual({ id: "1" });
    expect(body.query).toEqual({ filter: "on" });
    expect(body.cookies).toEqual({});
    expect(body.path).toBe("/");
    expect(body.pathname).toBe("/");
    expect(body.search).toBe("?filter=on");
    expect(body.url).toBe("/?filter=on");
    expect(body.method).toBe("GET");
    expect(typeof body.requestId).toBe("string");
    expect(body.data).toEqual({ greeting: "hello", user: "alice" });
    const layoutItem = (body.layoutData as Array<Record<string, unknown>>)[0];
    expect(layoutItem.params).toEqual({ id: "1" });
    expect(layoutItem.query).toEqual({ filter: "on" });
    expect(layoutItem.cookies).toEqual({});
    expect(layoutItem.path).toBe("/");
    expect(layoutItem.pathname).toBe("/");
    expect(layoutItem.search).toBe("?filter=on");
    expect(layoutItem.url).toBe("/?filter=on");
    expect(layoutItem.method).toBe("GET");
    expect(typeof layoutItem.requestId).toBe("string");
    expect(layoutItem.data).toEqual({ shell: "layout" });
    expect(String(body.metadataTitleHtml)).toContain("<title");
    expect(String(body.metadataTagsHtml)).toContain("description");
  });

  it("page load 抛错时应返回收敛后的 500 JSON", async () => {
    const router = {
      match: () => ({
        isApi: false,
        params: {},
        query: {},
        route: { path: "/error", fullPath: errorPagePath },
      }),
      getLayoutPathsForPath: () => [],
    } as unknown as Router;
    const middleware = createMiddleware(router);
    const req = mockContext(DWEB_DATA_PATH, "GET", {
      [DWEB_DATA_PATH_HEADER]: "/error",
    });

    await middleware(req.ctx as HttpContext, req.next);

    expect(req.ctx.response?.status).toBe(500);
    const body = await readJson(req.ctx.response);
    expect(body.error).toBe("load_failed");
    expect(typeof body.message).toBe("string");
  });
  it("应从 x-dweb-pathname 头读取目标路由，URL 不必带 path", async () => {
    const router = {
      match: (_pathname: string) => {
        expect(_pathname).toBe("/");
        return {
          isApi: false,
          params: { id: "1" },
          query: {},
          route: { path: "/", fullPath: pagePath },
        };
      },
      getLayoutPathsForPath: () => [layoutPath],
    } as unknown as Router;
    const middleware = createMiddleware(router);
    const req = mockContext(`${DWEB_DATA_PATH}?filter=on`, "GET", {
      [DWEB_DATA_PATH_HEADER]: "/",
    });
    (req.ctx as { session?: unknown }).session = { user: "alice" };

    await middleware(req.ctx as HttpContext, req.next);

    expect(req.ctx.response?.status).toBe(200);
    const body = await readJson(req.ctx.response);
    expect(body.query).toEqual({ filter: "on" });
    expect(body.data).toEqual({ greeting: "hello", user: "alice" });
  });

  it("保留空字符串 query，并把 _app.load 放进 appData", async () => {
    const router = {
      match: () => ({
        isApi: false,
        params: { id: "9" },
        query: {},
        route: { path: "/query", fullPath: queryPagePath },
      }),
      getLayoutPathsForPath: () => [],
      getSpecialFile: (name: string) => (name === "_app" ? appPath : undefined),
    } as unknown as Router;
    const middleware = createMiddleware(router);
    const req = mockContext(`${DWEB_DATA_PATH}?a=1&b=`, "GET", {
      [DWEB_DATA_PATH_HEADER]: "/query",
      Cookie: "secret=s3cret",
    });

    await middleware(req.ctx as HttpContext, req.next);

    expect(req.ctx.response?.status).toBe(200);
    const body = await readJson(req.ctx.response);
    expect(body.params).toEqual({ id: "9" });
    expect(body.query).toEqual({ a: "1", b: "" });
    expect(body.cookies).toEqual({ secret: "s3cret" });
    expect(body.pathname).toBe("/query");
    expect(body.path).toBe("/query");
    expect(body.search).toBe("?a=1&b=");
    expect(body.url).toBe("/query?a=1&b=");
    expect(body.method).toBe("GET");
    expect(typeof body.requestId).toBe("string");
    expect(body.data).toEqual({ a: "1", b: "" });
    expect(body.appData).toEqual({ mark: "1", empty: "" });
  });

  it("getSpecialFile 按方法调用，能读到 this 上的 _app", async () => {
    class AppRouter {
      files = new Map<string, string>([["_app", appPath]]);
      match() {
        return {
          isApi: false,
          params: {},
          query: {},
          route: { path: "/query", fullPath: queryPagePath },
        };
      }
      getLayoutPathsForPath() {
        return [];
      }
      getSpecialFile(name: string) {
        return this.files.get(name);
      }
    }
    const middleware = createMiddleware(new AppRouter() as unknown as Router);
    const req = mockContext(`${DWEB_DATA_PATH}?a=7`, "GET", {
      [DWEB_DATA_PATH_HEADER]: "/query",
    });

    await middleware(req.ctx as HttpContext, req.next);

    expect(req.ctx.response?.status).toBe(200);
    const body = await readJson(req.ctx.response);
    expect(body.appData).toEqual({ mark: "7", empty: null });
  });

  it("_app.load 返回 Response 时短路", async () => {
    const redirectApp = join("src", "routes", "_app-redirect.tsx");
    await writeTextFile(
      join(cwd(), redirectApp),
      `
export function load() {
  return new Response(null, { status: 302, headers: { Location: "/login" } });
}
`,
    );
    const router = {
      match: () => ({
        isApi: false,
        params: {},
        query: {},
        route: { path: "/query", fullPath: queryPagePath },
      }),
      getLayoutPathsForPath: () => [],
      getSpecialFile: (name: string) =>
        name === "_app" ? redirectApp : undefined,
    } as unknown as Router;
    const middleware = createMiddleware(router);
    const req = mockContext(DWEB_DATA_PATH, "GET", {
      [DWEB_DATA_PATH_HEADER]: "/query",
    });

    await middleware(req.ctx as HttpContext, req.next);

    expect(req.ctx.response?.status).toBe(302);
    expect(req.ctx.response?.headers.get("Location")).toBe("/login");
  });

  it("没有 x-dweb-pathname 时应返回 404", async () => {
    const router = {
      match: () => {
        throw new Error("should not match without a pathname header");
      },
    } as unknown as Router;
    const middleware = createMiddleware(router);
    const req = mockContext(DWEB_DATA_PATH);

    await middleware(req.ctx as HttpContext, req.next);

    expect(req.ctx.response?.status).toBe(404);
    const body = await readJson(req.ctx.response);
    expect(body.error).toBe("not_found");
  });

  it("URL 上的 path 是页面查询参数，不是目标路由", async () => {
    const seen: string[] = [];
    const router = {
      match: (pathname: string) => {
        seen.push(pathname);
        return {
          isApi: false,
          params: {},
          query: {},
          route: { path: "/", fullPath: pagePath },
        };
      },
      getLayoutPathsForPath: () => [],
    } as unknown as Router;
    const middleware = createMiddleware(router);
    const req = mockContext(`${DWEB_DATA_PATH}?path=/developer/menus`, "GET", {
      [DWEB_DATA_PATH_HEADER]: "/",
    });

    await middleware(req.ctx as HttpContext, req.next);

    expect(seen).toEqual(["/"]);
    expect(req.ctx.response?.status).toBe(200);
    const body = await readJson(req.ctx.response);
    expect(body.query).toEqual({ path: "/developer/menus" });
  });

  it("远程 jsr.io 插件页路径不应拼到应用根目录", () => {
    const remote =
      "https://jsr.io/@dreamer/plugins/1.2.5/src/rbac/routes/permissions/index.tsx";
    expect(resolveAbsoluteRouteModulePath(remote, "/tmp/app")).toBe(remote);
    expect(
      resolveAbsoluteRouteModulePath(
        "jsr:@dreamer/plugins/rbac/routes/menus",
        "/tmp/app",
      ),
    ).toBe("jsr:@dreamer/plugins/rbac/routes/menus");
    expect(resolveAbsoluteRouteModulePath("src/routes/index.tsx", "/tmp/app"))
      .toBe(resolve("/tmp/app", "src/routes/index.tsx"));
  });
});
