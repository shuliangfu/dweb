/**
 * 路由上下文模块测试
 *
 * 测试 src/types/context.ts：
 * - parseCookies 解析 Cookie 头
 * - createLoadContext 构建 LoadContext
 * - createMetaContext 构建 MetaContext
 * - createServerResponse 及 redirect/json/html/text/binary/body/status
 */

import "../setup.ts";
import { createServiceContainer } from "@dreamer/service";
import { buildApiRouteContext, type HttpContext } from "@dreamer/server";
import { describe, expect, it } from "@dreamer/test";
import {
  createLoadContext,
  createMetaContext,
  createServerResponse,
  parseCookies,
  pathnameFromLoadUrl,
  queryRecordFromSearch,
} from "../../src/types/context.ts";
import type { IApp } from "../../src/types/app.ts";

/**
 * 创建测试用 dweb 上下文对象。
 *
 * @returns 最小可用的 app 与 container。
 */
function createTestDwebContext() {
  const container = createServiceContainer();
  const app = {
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
  } as unknown as IApp;
  container.registerSingleton("app", () => app);
  return { app, container };
}

describe("context.ts", () => {
  describe("parseCookies()", () => {
    it("无 Cookie 头时返回空对象", () => {
      const req = new Request("https://example.com/", {
        headers: {},
      });
      expect(parseCookies(req)).toEqual({});
    });

    it("Cookie 头为空字符串时返回空对象", () => {
      const req = new Request("https://example.com/", {
        headers: { Cookie: "" },
      });
      expect(parseCookies(req)).toEqual({});
    });

    it("解析单个 cookie", () => {
      const req = new Request("https://example.com/", {
        headers: { Cookie: "foo=bar" },
      });
      expect(parseCookies(req)).toEqual({ foo: "bar" });
    });

    it("解析多个 cookie（分号分隔）", () => {
      const req = new Request("https://example.com/", {
        headers: { Cookie: "a=1; b=2; c=three" },
      });
      expect(parseCookies(req)).toEqual({ a: "1", b: "2", c: "three" });
    });

    it("重复键时保留最后一个值", () => {
      const req = new Request("https://example.com/", {
        headers: { Cookie: "x=1; x=2" },
      });
      expect(parseCookies(req)).toEqual({ x: "2" });
    });

    it("去除 name 与 value 首尾空格", () => {
      const req = new Request("https://example.com/", {
        headers: { Cookie: "  name = value  " },
      });
      expect(parseCookies(req)).toEqual({ name: "value" });
    });

    it("无等号或等号在首位时跳过该段", () => {
      const req = new Request("https://example.com/", {
        headers: { Cookie: "a=1; invalid; b=2" },
      });
      expect(parseCookies(req)).toEqual({ a: "1", b: "2" });
    });
  });

  describe("createMetaContext()", () => {
    it("返回包含 url、params、query 的对象", () => {
      const ctx = createMetaContext({
        url: "/about",
        params: { id: "123" },
        query: { q: "hello" },
      });
      expect(ctx).toEqual({
        url: "/about",
        params: { id: "123" },
        query: { q: "hello" },
      });
    });
  });

  describe("pathnameFromLoadUrl()", () => {
    it("解析绝对 URL 并去掉尾 /", () => {
      expect(pathnameFromLoadUrl("https://a.com/foo/")).toBe("/foo");
      expect(pathnameFromLoadUrl("https://a.com/")).toBe("/");
    });

    it("相对路径与 query 不影响 pathname", () => {
      expect(pathnameFromLoadUrl("/bar?x=1")).toBe("/bar");
    });
  });

  describe("createLoadContext()", () => {
    const testDwebContext = createTestDwebContext();

    it("从 req 填充 method、headers、cookies 并包含 url/params/query/pathname/search/requestId", () => {
      const req = new Request("https://example.com/path?k=v", {
        method: "GET",
        headers: { Cookie: "sid=abc" },
      });
      const ctx = createLoadContext({
        ...testDwebContext,
        req,
        url: "/path?k=v",
        params: {},
        query: { k: "v" },
      });
      expect(ctx.url).toBe("/path?k=v");
      expect(ctx.pathname).toBe("/path");
      expect(ctx.search).toBe("?k=v");
      expect(ctx.requestId).toBeDefined();
      expect(ctx.clientIp).toBeUndefined();
      expect(ctx.params).toEqual({});
      expect(ctx.query).toEqual({ k: "v" });
      expect(ctx.req).toBe(req);
      expect(ctx.request).toBe(req);
      expect(ctx.path).toBe("/path");
      expect(ctx.method).toBe("GET");
      expect(ctx.cookies).toEqual({ sid: "abc" });
      expect(ctx.headers).toBe(req.headers);
      expect(ctx.session).toBeUndefined();
      expect(ctx.res).toBeUndefined();
      expect(ctx.app).toBe(testDwebContext.app);
      expect(ctx.container).toBe(testDwebContext.container);
    });

    it("可注入可选的 session 与 res", () => {
      const req = new Request("https://example.com/");
      const resp = createServerResponse();
      const session = { userId: "u1" } as { userId: string };
      const ctx = createLoadContext({
        ...testDwebContext,
        req,
        url: "/",
        params: { id: "x" },
        query: {},
        session,
        res: resp,
      });
      expect(ctx.session).toBe(session);
      expect(ctx.res).toBe(resp);
      expect(ctx.params).toEqual({ id: "x" });
    });

    it("默认不信任 x-forwarded-for，仍继承 x-request-id 并接纳 matchedRoute", () => {
      const req = new Request("https://example.com/page?x=1", {
        headers: {
          "x-request-id": "rid-test",
          "x-forwarded-for": "203.0.113.9, 10.0.0.1",
        },
      });
      const ctx = createLoadContext({
        ...testDwebContext,
        req,
        url: "https://example.com/page?x=1",
        params: {},
        query: { x: "1" },
        matchedRoute: {
          path: "/page",
          file: "page.tsx",
          fullPath: "/proj/routes/page.tsx",
          isApi: false,
        },
      });
      expect(ctx.requestId).toBe("rid-test");
      expect(ctx.clientIp).toBeUndefined();
      expect(ctx.search).toBe("?x=1");
      expect(ctx.matchedRoute).toEqual({
        path: "/page",
        file: "page.tsx",
        fullPath: "/proj/routes/page.tsx",
        isApi: false,
      });
    });

    it("trustProxy 时按 X-Forwarded-For 第一跳填充 clientIp", () => {
      const { app, container } = createTestDwebContext();
      container.registerSingleton("config", () => ({ trustProxy: true }));
      const req = new Request("https://example.com/page?x=1", {
        headers: {
          "x-forwarded-for": "203.0.113.9, 10.0.0.1",
        },
      });
      const ctx = createLoadContext({
        app,
        container,
        req,
        url: "https://example.com/page?x=1",
        params: {},
        query: { x: "1" },
      });
      expect(ctx.clientIp).toBe("203.0.113.9");
    });

    it("未传 req 时按 url 合成 Request，不抛错", () => {
      const ctx = createLoadContext({
        ...testDwebContext,
        url: "/foo?a=1",
        params: {},
        query: { a: "1" },
      });
      expect(ctx.method).toBe("GET");
      expect(ctx.req.url).toContain("/foo");
      expect(ctx.pathname).toBe("/foo");
      expect(ctx.search).toBe("?a=1");
      expect(ctx.cookies).toEqual({});
    });

    it("传入的 query 为空时，从 url 的 search 读取 GET 参数（保留空字符串）", () => {
      const req = new Request("http://127.0.0.1/foo?a=1&b=&a=2", {
        method: "POST",
        headers: {
          Cookie: "sid=abc",
          "x-request-id": "rid-q",
          Authorization: "Bearer secret",
        },
      });
      const res = createServerResponse();
      const session = { userId: "u1" };
      const matchedRoute = {
        path: "/foo",
        file: "foo.tsx",
        fullPath: "/proj/routes/foo.tsx",
        isApi: false,
      };
      const ctx = createLoadContext({
        ...testDwebContext,
        req,
        url: "http://127.0.0.1/foo?a=1&b=&a=2",
        params: { id: "9" },
        query: {},
        session,
        res,
        matchedRoute,
      });
      expect(ctx.app).toBe(testDwebContext.app);
      expect(ctx.container).toBe(testDwebContext.container);
      expect(ctx.request).toBe(req);
      expect(ctx.req).toBe(req);
      expect(ctx.path).toBe("/foo");
      expect(ctx.method).toBe("POST");
      expect((ctx.headers as Headers).get("Authorization")).toBe(
        "Bearer secret",
      );
      expect(ctx.params).toEqual({ id: "9" });
      expect(ctx.query).toEqual({ a: "2", b: "" });
      expect(ctx.body).toBeUndefined();
      expect(ctx.error).toBeUndefined();
      expect(ctx.url).toBe("http://127.0.0.1/foo?a=1&b=&a=2");
      expect(ctx.cookies).toEqual({ sid: "abc" });
      expect(ctx.pathname).toBe("/foo");
      expect(ctx.search).toBe("?a=1&b=&a=2");
      expect(ctx.requestId).toBe("rid-q");
      expect(ctx.clientIp).toBeUndefined();
      expect(ctx.matchedRoute).toEqual(matchedRoute);
      expect(ctx.res).toBe(res);
      expect(ctx.session).toBe(session);
      expect("response" in ctx).toBe(false);
      expect("remoteAddr" in ctx).toBe(false);
    });

    it("传入的 query 非空时保持原表，不跟 url search 合并", () => {
      const params = { id: "1" };
      const query = { a: "kept" };
      const ctx = createLoadContext({
        ...testDwebContext,
        url: "/foo?a=1&b=",
        params,
        query,
      });
      expect(ctx.params).toBe(params);
      expect(ctx.query).toBe(query);
      expect(ctx.search).toBe("?a=1&b=");
    });

    it("pathname 去掉尾部斜杠，无 search 时 search 为空字符串", () => {
      const root = createLoadContext({
        ...testDwebContext,
        url: "http://127.0.0.1/",
        params: {},
        query: {},
      });
      expect(root.pathname).toBe("/");
      expect(root.path).toBe("/");
      expect(root.search).toBe("");
      expect(root.query).toEqual({});

      const slash = createLoadContext({
        ...testDwebContext,
        url: "http://127.0.0.1/foo/?a=",
        params: {},
        query: {},
      });
      expect(slash.pathname).toBe("/foo");
      expect(slash.path).toBe("/foo");
      expect(slash.search).toBe("?a=");
      expect(slash.query).toEqual({ a: "" });
      expect(slash.url).toBe("http://127.0.0.1/foo/?a=");
      expect(typeof slash.url).toBe("string");
    });

    it("不解析请求体，body 与 error 保持 undefined", async () => {
      const req = new Request("http://127.0.0.1/foo", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ n: 1 }),
      });
      const ctx = createLoadContext({
        ...testDwebContext,
        req,
        url: "http://127.0.0.1/foo",
        params: {},
        query: {},
      });
      expect(ctx.method).toBe("POST");
      expect(ctx.body).toBeUndefined();
      expect(ctx.error).toBeUndefined();
      expect(ctx.headers).toBe(req.headers);
      expect(await req.json()).toEqual({ n: 1 });
    });

    it("cookies 是解析后的记录，不是 Cookie 操作对象", () => {
      const req = new Request("http://127.0.0.1/", {
        headers: { Cookie: "sid=abc; theme=; token=a%3Db" },
      });
      const ctx = createLoadContext({
        ...testDwebContext,
        req,
        url: "http://127.0.0.1/",
        params: {},
        query: {},
      });
      expect(ctx.cookies).toEqual({
        sid: "abc",
        theme: "",
        token: "a%3Db",
      });
      expect("get" in ctx.cookies).toBe(false);
    });

    it("requestId 优先 x-request-id，其次 x-correlation-id，否则生成 UUID", () => {
      const fromRequest = createLoadContext({
        ...testDwebContext,
        req: new Request("http://127.0.0.1/", {
          headers: {
            "x-request-id": "  rid-trim  ",
            "x-correlation-id": "corr",
          },
        }),
        url: "http://127.0.0.1/",
        params: {},
        query: {},
      });
      expect(fromRequest.requestId).toBe("rid-trim");

      const fromCorrelation = createLoadContext({
        ...testDwebContext,
        req: new Request("http://127.0.0.1/", {
          headers: {
            "x-request-id": "   ",
            "x-correlation-id": "corr-1",
          },
        }),
        url: "http://127.0.0.1/",
        params: {},
        query: {},
      });
      expect(fromCorrelation.requestId).toBe("corr-1");

      const generated = createLoadContext({
        ...testDwebContext,
        url: "http://127.0.0.1/",
        params: {},
        query: {},
      });
      expect(generated.requestId).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
      );
    });

    it("未传 matchedRoute、res、session 时这三个字段为空", () => {
      const ctx = createLoadContext({
        ...testDwebContext,
        url: "http://127.0.0.1/x",
        params: {},
        query: {},
        matchedRoute: null,
      });
      expect(ctx.matchedRoute).toBeUndefined();
      expect(ctx.res).toBeUndefined();
      expect(ctx.session).toBeUndefined();
      expect("response" in ctx).toBe(false);
      expect("remoteAddr" in ctx).toBe(false);
    });

    it("trustProxy 时 clientIp 按转发头顺序取值，rateLimit.trustProxy 同样生效", () => {
      const { app, container } = createTestDwebContext();
      container.registerSingleton("config", () => ({
        rateLimit: { trustProxy: true },
      }));
      const xff = createLoadContext({
        app,
        container,
        req: new Request("http://127.0.0.1/", {
          headers: {
            "x-forwarded-for": "203.0.113.9, 10.0.0.1",
            "x-real-ip": "198.51.100.2",
            "cf-connecting-ip": "198.51.100.3",
            "true-client-ip": "198.51.100.4",
          },
        }),
        url: "http://127.0.0.1/",
        params: {},
        query: {},
      });
      expect(xff.clientIp).toBe("203.0.113.9");

      const realIp = createLoadContext({
        app,
        container,
        req: new Request("http://127.0.0.1/", {
          headers: {
            "x-real-ip": "198.51.100.2",
            "cf-connecting-ip": "198.51.100.3",
            "true-client-ip": "198.51.100.4",
          },
        }),
        url: "http://127.0.0.1/",
        params: {},
        query: {},
      });
      expect(realIp.clientIp).toBe("198.51.100.2");

      const cf = createLoadContext({
        app,
        container,
        req: new Request("http://127.0.0.1/", {
          headers: {
            "cf-connecting-ip": "198.51.100.3",
            "true-client-ip": "198.51.100.4",
          },
        }),
        url: "http://127.0.0.1/",
        params: {},
        query: {},
      });
      expect(cf.clientIp).toBe("198.51.100.3");

      const trueClient = createLoadContext({
        app,
        container,
        req: new Request("http://127.0.0.1/", {
          headers: { "true-client-ip": "198.51.100.4" },
        }),
        url: "http://127.0.0.1/",
        params: {},
        query: {},
      });
      expect(trueClient.clientIp).toBe("198.51.100.4");
    });

    it("res 的 redirect、json、html、text、binary、body、status 都能生成 Response", async () => {
      const res = createServerResponse();
      const ctx = createLoadContext({
        ...testDwebContext,
        url: "http://127.0.0.1/",
        params: {},
        query: {},
        res,
      });
      expect(ctx.res).toBe(res);
      const redirected = ctx.res!.redirect("/go", 301);
      expect(redirected.status).toBe(301);
      expect(redirected.headers.get("Location")).toBe("/go");
      expect(await ctx.res!.json({ ok: true }).json()).toEqual({ ok: true });
      expect(await ctx.res!.html("<p>h</p>").text()).toBe("<p>h</p>");
      expect(await ctx.res!.text("t").text()).toBe("t");
      const bin = await ctx.res!.binary(new Uint8Array([7])).arrayBuffer();
      expect(new Uint8Array(bin)).toEqual(new Uint8Array([7]));
      expect(await ctx.res!.body("raw", { status: 201 }).text()).toBe("raw");
      expect(ctx.res!.status(204).status).toBe(204);
    });
  });

  describe("queryRecordFromSearch()", () => {
    it("接受带问号或不带问号的 search，空值保留，重复键取最后一个", () => {
      expect(queryRecordFromSearch("?a=1&b=")).toEqual({ a: "1", b: "" });
      expect(queryRecordFromSearch("a=1&b=")).toEqual({ a: "1", b: "" });
      expect(queryRecordFromSearch("?a=1&a=2")).toEqual({ a: "2" });
      expect(queryRecordFromSearch("")).toEqual({});
      expect(queryRecordFromSearch(null)).toEqual({});
    });
  });

  describe("createServerResponse()", () => {
    const res = createServerResponse();

    describe("redirect()", () => {
      it("默认返回 302 且 Location 为给定 url", () => {
        const r = res.redirect("/login");
        expect(r.status).toBe(302);
        expect(r.headers.get("Location")).toBe("/login");
      });

      it("可指定 status（如 301）", () => {
        const r = res.redirect("/moved", 301);
        expect(r.status).toBe(301);
        expect(r.headers.get("Location")).toBe("/moved");
      });

      it("拒绝 Location 中的 CR/LF", () => {
        expect(() => res.redirect("/ok\r\nSet-Cookie: x=1")).toThrow();
      });
    });

    describe("json()", () => {
      it("返回 application/json 且 body 为传入对象", async () => {
        const r = res.json({ a: 1 });
        expect(r.headers.get("Content-Type")).toContain("application/json");
        expect(await r.json()).toEqual({ a: 1 });
      });

      it("支持 return res.json({ success: true }) 原样输出", async () => {
        const r = res.json({ success: true });
        expect(await r.json()).toEqual({ success: true });
      });

      it("init.status 只改状态码，不另包一层", async () => {
        const r = res.json({ error: "bad" }, { status: 400 });
        expect(r.status).toBe(400);
        expect(await r.json()).toEqual({ error: "bad" });
      });
    });

    describe("html()", () => {
      it("返回 text/html 且 body 为给定字符串", async () => {
        const r = res.html("<p>hi</p>");
        expect(r.headers.get("Content-Type")).toContain("text/html");
        expect(await r.text()).toBe("<p>hi</p>");
      });
    });

    describe("text()", () => {
      it("返回 text/plain 且 body 为给定字符串", async () => {
        const r = res.text("plain");
        expect(r.headers.get("Content-Type")).toContain("text/plain");
        expect(await r.text()).toBe("plain");
      });
    });

    describe("binary()", () => {
      it("返回 application/octet-stream 且 body 为 Uint8Array", async () => {
        const data = new Uint8Array([1, 2, 3]);
        const r = res.binary(data);
        expect(r.headers.get("Content-Type")).toBe(
          "application/octet-stream",
        );
        const buf = await r.arrayBuffer();
        expect(new Uint8Array(buf)).toEqual(data);
      });

      it("接受 ArrayBuffer", async () => {
        const data = new ArrayBuffer(2);
        new Uint8Array(data).set([4, 5]);
        const r = res.binary(data);
        const buf = await r.arrayBuffer();
        expect(new Uint8Array(buf)).toEqual(new Uint8Array([4, 5]));
      });
    });

    describe("body()", () => {
      it("返回任意 body 与 init 的 Response", async () => {
        const r = res.body("custom", { status: 201 });
        expect(r.status).toBe(201);
        expect(await r.text()).toBe("custom");
      });
    });

    describe("status()", () => {
      it("仅设置状态码，无 body", () => {
        const r = res.status(204);
        expect(r.status).toBe(204);
        expect(r.body).toBeNull();
      });

      it("可指定 statusText", () => {
        const r = res.status(404, "Not Found");
        expect(r.status).toBe(404);
        expect(r.statusText).toBe("Not Found");
      });
    });
  });
});

/** 最小 HttpContext，只填 buildApiRouteContext 必读字段。 */
function apiHttp(
  request: Request,
  extra: Record<string, unknown> = {},
): HttpContext {
  return {
    request,
    path: new URL(request.url).pathname,
    method: request.method,
    url: new URL(request.url),
    headers: request.headers,
    cookies: {
      get: () => undefined,
      set: () => {},
      remove: () => {},
      getAll: () => ({}),
    },
    ...extra,
  } as HttpContext;
}

/**
 * 发布的 ApiRouteContext 与索引签名相交后，部分字段会从类型里消失。
 * 运行时这些字段仍在。测试按实际对象断言。
 */
type CheckedApi = {
  request: Request;
  req: Request;
  path: string;
  method: string;
  headers: Headers;
  params: Record<string, string>;
  query: Record<string, string>;
  body?: unknown;
  error?: unknown;
  url: string;
  cookies: Record<string, string>;
  pathname: string;
  search: string;
  requestId: string;
  clientIp?: string;
  matchedRoute?: {
    path: string;
    file: string;
    fullPath: string;
    isApi: boolean;
  };
  res: {
    redirect(url: string, status?: number): Response;
    json(data: unknown, init?: ResponseInit): Response;
    html(body: string, init?: ResponseInit): Response;
    text(body: string, init?: ResponseInit): Response;
    binary(data: Uint8Array | ArrayBuffer, init?: ResponseInit): Response;
    body(
      body: string | ReadableStream<Uint8Array> | Blob | ArrayBuffer | null,
      init?: ResponseInit,
    ): Response;
    status(code: number, statusText?: string): Response;
    takeLastResponse?: () => Response | null;
  };
  session?: unknown;
  app?: IApp;
  container?: ReturnType<typeof createTestDwebContext>["container"];
};

const buildApi = buildApiRouteContext;

/** 把 API 上下文收成测试可点的字段。 */
function apiCtx(
  ...args: Parameters<typeof buildApi>
): CheckedApi {
  return buildApi(...args) as CheckedApi;
}

describe("ApiContext via buildApiRouteContext", () => {
  it("填满 API 上下文字段，query 保留空字符串，clientIp 来自 remoteAddr", () => {
    const { app, container } = createTestDwebContext();
    const request = new Request("http://127.0.0.1/api/items/9?a=1&b=", {
      method: "POST",
      headers: {
        Cookie: "sid=abc",
        "x-request-id": "rid-api",
        "content-type": "application/json",
        Authorization: "Bearer secret",
      },
    });
    const httpCtx = {
      request,
      path: "/api/items/9",
      method: "POST",
      url: new URL(request.url),
      headers: request.headers,
      query: { a: "1", b: "" },
      params: { id: "9" },
      body: { name: "n" },
      error: undefined,
      remoteAddr: "10.1.1.1",
      cookies: {
        get: () => undefined,
        set: () => {},
        remove: () => {},
        getAll: () => ({}),
      },
      session: { userId: "u1" },
    } as HttpContext;
    const route = {
      path: "/api/items/:id",
      file: "items/[id].ts",
      fullPath: "/proj/routes/api/items/[id].ts",
      isApi: true,
    };
    const base = apiCtx(
      httpCtx,
      { id: "9" },
      { a: "1", b: "" },
      route,
    );
    const ctx = { ...base, app, container } as CheckedApi;
    expect(ctx.request).toBe(request);
    expect(ctx.req).toBe(request);
    expect(ctx.path).toBe("/api/items/9");
    expect(ctx.method).toBe("POST");
    expect(ctx.headers.get("Authorization")).toBe("Bearer secret");
    expect(ctx.params).toEqual({ id: "9" });
    expect(ctx.query).toEqual({ a: "1", b: "" });
    expect(ctx.body).toEqual({ name: "n" });
    expect(ctx.error).toBeUndefined();
    expect(ctx.url).toBe(request.url);
    expect(ctx.cookies).toEqual({ sid: "abc" });
    expect(ctx.pathname).toBe("/api/items/9");
    expect(ctx.search).toBe("?a=1&b=");
    expect(ctx.requestId).toBe("rid-api");
    expect(ctx.clientIp).toBe("10.1.1.1");
    expect(ctx.matchedRoute).toEqual(route);
    expect(ctx.res.redirect("/login").status).toBe(302);
    expect(ctx.res.redirect("/login").headers.get("Location")).toBe("/login");
    expect(ctx.session).toEqual({ userId: "u1" });
    expect(ctx.app).toBe(app);
    expect(ctx.container?.get("app")).toBe(app);
    expect(ctx.container).toBe(container);
    expect(ctx.headers).toBe(request.headers);
    expect(typeof ctx.url).toBe("string");
    expect("get" in ctx.cookies).toBe(false);
    expect("remoteAddr" in ctx).toBe(false);
    expect("response" in ctx).toBe(false);
  });

  it("params 与 query 用调用参数，不读 HttpContext 上的同名字段", () => {
    const request = new Request("http://127.0.0.1/api/items/9?a=from-url&b=");
    const httpCtx = {
      request,
      path: "/wrong",
      method: "PATCH",
      url: new URL(request.url),
      headers: new Headers({ "x-test": "ignored" }),
      query: { a: "from-ctx" },
      params: { id: "from-ctx" },
      body: { kept: true },
      remoteAddr: "10.1.1.1",
      cookies: {
        get: () => "no",
        set: () => {},
        remove: () => {},
        getAll: () => ({ other: "no" }),
      },
    } as HttpContext;
    const ctx = apiCtx(
      httpCtx,
      { id: "from-arg" },
      { a: "from-arg", b: "" },
    );
    expect(ctx.params).toEqual({ id: "from-arg" });
    expect(ctx.query).toEqual({ a: "from-arg", b: "" });
    expect(ctx.path).toBe("/api/items/9");
    expect(ctx.pathname).toBe("/api/items/9");
    expect(ctx.method).toBe("PATCH");
    expect(ctx.headers).toBe(request.headers);
    expect((ctx.headers as Headers).get("x-test")).toBeNull();
    expect(ctx.body).toEqual({ kept: true });
    expect(ctx.search).toBe("?a=from-url&b=");
  });

  it("cookies 从 Cookie 头解析并解码，忽略 cookies.getAll", () => {
    const request = new Request("http://127.0.0.1/api", {
      headers: { Cookie: "sid=abc; theme=; token=a%3Db" },
    });
    const ctx = apiCtx(
      {
        request,
        path: "/api",
        method: "GET",
        url: new URL(request.url),
        headers: request.headers,
        cookies: {
          get: () => "no",
          set: () => {},
          remove: () => {},
          getAll: () => ({ other: "no" }),
        },
      } as HttpContext,
      {},
      {},
    );
    expect(ctx.cookies).toEqual({ sid: "abc", theme: "", token: "a=b" });
    expect(ctx.search).toBe("");
    expect(ctx.query).toEqual({});
    expect(ctx.body).toBeUndefined();
  });

  it("不复制 error、remoteAddr、response；无 session 时不挂 session", () => {
    const request = new Request("http://127.0.0.1/api/items/");
    const ctx = apiCtx(
      {
        request,
        path: "/nope",
        method: "GET",
        url: new URL(request.url),
        headers: request.headers,
        error: { status: 500, message: "boom" },
        remoteAddr: "10.9.9.9",
        cookies: {
          get: () => undefined,
          set: () => {},
          remove: () => {},
          getAll: () => ({}),
        },
      } as HttpContext,
      {},
      {},
      null,
    );
    expect(ctx.error).toBeUndefined();
    expect(ctx.pathname).toBe("/api/items");
    expect(ctx.matchedRoute).toBeUndefined();
    expect(ctx.clientIp).toBe("10.9.9.9");
    expect("session" in ctx).toBe(false);
    expect("remoteAddr" in ctx).toBe(false);
    expect("response" in ctx).toBe(false);
  });

  it("没有 remoteAddr 时 clientIp 为空，且不采信 X-Forwarded-For", () => {
    const request = new Request("http://127.0.0.1/api", {
      headers: { "x-forwarded-for": "203.0.113.9" },
    });
    const ctx = apiCtx(
      {
        request,
        path: "/api",
        method: "GET",
        url: new URL(request.url),
        headers: request.headers,
        cookies: {
          get: () => undefined,
          set: () => {},
          remove: () => {},
          getAll: () => ({}),
        },
      } as HttpContext,
      {},
      {},
    );
    expect(ctx.clientIp).toBeUndefined();

    const withBoth = new Request("http://127.0.0.1/api", {
      headers: { "x-forwarded-for": "203.0.113.9" },
    });
    const trustedSocket = apiCtx(
      {
        request: withBoth,
        path: "/api",
        method: "GET",
        url: new URL(withBoth.url),
        headers: withBoth.headers,
        remoteAddr: "10.1.1.1",
        cookies: {
          get: () => undefined,
          set: () => {},
          remove: () => {},
          getAll: () => ({}),
        },
      } as HttpContext,
      {},
      {},
    );
    expect(trustedSocket.clientIp).toBe("10.1.1.1");
  });

  it("requestId 使用 x-request-id、x-correlation-id，或生成 UUID", () => {
    const trimmed = new Request("http://127.0.0.1/api", {
      headers: {
        "x-request-id": "  rid-api  ",
        "x-correlation-id": "corr",
      },
    });
    const fromRequest = apiCtx(apiHttp(trimmed), {}, {});
    expect(fromRequest.requestId).toBe("rid-api");

    const correlation = new Request("http://127.0.0.1/api", {
      headers: { "x-request-id": "   ", "x-correlation-id": "corr-api" },
    });
    expect(apiCtx(apiHttp(correlation), {}, {}).requestId).toBe(
      "corr-api",
    );

    const generated = new Request("http://127.0.0.1/api");
    expect(apiCtx(apiHttp(generated), {}, {}).requestId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
  });

  it("res 的每个方法都能生成 Response，并记下最后一次响应", async () => {
    const request = new Request("http://127.0.0.1/api");
    const ctx = apiCtx(apiHttp(request), {}, {});
    const redirected = ctx.res.redirect("/login", 307);
    expect(redirected.status).toBe(307);
    expect(redirected.headers.get("Location")).toBe("/login");
    expect(ctx.res.takeLastResponse?.()).toBe(redirected);
    expect(await ctx.res.json({ ok: true }).json()).toEqual({ ok: true });
    expect(await ctx.res.html("<p>h</p>").text()).toBe("<p>h</p>");
    expect(await ctx.res.text("t").text()).toBe("t");
    const bin = await ctx.res.binary(new Uint8Array([7])).arrayBuffer();
    expect(new Uint8Array(bin)).toEqual(new Uint8Array([7]));
    const raw = ctx.res.body("raw", { status: 201 });
    expect(raw.status).toBe(201);
    expect(await raw.text()).toBe("raw");
    expect(ctx.res.status(204).status).toBe(204);
  });
});
