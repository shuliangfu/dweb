/**
 * 页面 / 布局 / _app 的 props 与 load() 调用。
 */
import "../setup.ts";
import { describe, expect, it } from "@dreamer/test";
import type { LoadContext } from "../../src/types/context.ts";
import {
  callModuleLoad,
  resolvePageQuery,
  type RoutePropsInput,
  routeViewProps,
} from "../../src/feature/route-props.ts";

describe("route-props.ts", () => {
  describe("resolvePageQuery()", () => {
    it("非空 match.query 优先", () => {
      expect(resolvePageQuery({
        matchQuery: { q: "match" },
        ctxQuery: { q: "ctx" },
        href: "http://127.0.0.1/home?q=href&b=",
      })).toEqual({ q: "match" });
    });

    it("match.query 为空时用 ctx.query", () => {
      expect(resolvePageQuery({
        matchQuery: {},
        ctxQuery: { q: "ctx", b: "" },
        href: "http://127.0.0.1/home?q=href",
      })).toEqual({ q: "ctx", b: "" });
    });

    it("两边都空时从 href 解析，保留空字符串", () => {
      expect(resolvePageQuery({
        matchQuery: {},
        ctxQuery: {},
        href: "http://127.0.0.1/home?q=from-get&empty=",
      })).toEqual({ q: "from-get", empty: "" });
    });
  });

  describe("routeViewProps() / RoutePropsInput", () => {
    /** 危险键和含 NUL 的键。Object.create(null) 才能真的挂上 __proto__。 */
    function dirtyRecord(
      safe: Record<string, string>,
    ): Record<string, string> {
      const record: Record<string, string> = Object.create(null);
      for (const [key, value] of Object.entries(safe)) record[key] = value;
      record["constructor"] = "no";
      record["prototype"] = "no";
      record["__proto__"] = "no";
      record["a\0b"] = "z";
      return record;
    }

    it("params：保留安全键和空字符串，丢掉危险键；null 变成空对象", () => {
      const filled = routeViewProps({
        params: dirtyRecord({ id: "9", empty: "" }),
      });
      expect(filled.params).toEqual({ id: "9", empty: "" });
      expect(routeViewProps({ params: null }).params).toEqual({});
      expect(routeViewProps({}).params).toEqual({});
    });

    it("query：保留空字符串，丢掉危险键；null 变成空对象", () => {
      const filled = routeViewProps({
        query: dirtyRecord({ q: "1", b: "" }),
      });
      expect(filled.query).toEqual({ q: "1", b: "" });
      expect(routeViewProps({ query: null }).query).toEqual({});
      expect(routeViewProps({}).query).toEqual({});
    });

    it("cookies：保留空字符串，丢掉危险键；null 变成空对象", () => {
      const filled = routeViewProps({
        cookies: dirtyRecord({ sid: "abc", theme: "" }),
      });
      expect(filled.cookies).toEqual({ sid: "abc", theme: "" });
      expect(routeViewProps({ cookies: null }).cookies).toEqual({});
      expect(routeViewProps({}).cookies).toEqual({});
    });

    it("path：有值就用；空字符串回退 pathname，再回退 /", () => {
      expect(routeViewProps({ path: "/home/", pathname: "/home" }).path).toBe(
        "/home/",
      );
      expect(routeViewProps({ path: "", pathname: "/from-name" }).path).toBe(
        "/from-name",
      );
      expect(routeViewProps({ path: null, pathname: "/from-name" }).path).toBe(
        "/from-name",
      );
      expect(routeViewProps({}).path).toBe("/");
    });

    it("pathname：有值就用；空字符串回退 path，再回退 /", () => {
      expect(routeViewProps({ pathname: "/home", path: "/other" }).pathname)
        .toBe(
          "/home",
        );
      expect(routeViewProps({ pathname: "", path: "/from-path" }).pathname)
        .toBe(
          "/from-path",
        );
      expect(routeViewProps({ pathname: null, path: "/from-path" }).pathname)
        .toBe("/from-path");
      expect(routeViewProps({}).pathname).toBe("/");
    });

    it("search：原样保留问号和空字符串；null 写成空字符串", () => {
      expect(routeViewProps({ search: "?a=1&b=" }).search).toBe("?a=1&b=");
      expect(routeViewProps({ search: "" }).search).toBe("");
      expect(routeViewProps({ search: null }).search).toBe("");
      expect(routeViewProps({}).search).toBe("");
    });

    it("url：原样保留；空字符串留下；null 写成空字符串", () => {
      expect(routeViewProps({ url: "http://127.0.0.1/home?a=" }).url).toBe(
        "http://127.0.0.1/home?a=",
      );
      expect(routeViewProps({ url: "" }).url).toBe("");
      expect(routeViewProps({ url: null }).url).toBe("");
      expect(routeViewProps({}).url).toBe("");
    });

    it("method：转成大写；空字符串和 null 用 GET", () => {
      expect(routeViewProps({ method: "get" }).method).toBe("GET");
      expect(routeViewProps({ method: "POST" }).method).toBe("POST");
      expect(routeViewProps({ method: "" }).method).toBe("GET");
      expect(routeViewProps({ method: null }).method).toBe("GET");
      expect(routeViewProps({}).method).toBe("GET");
    });

    it("requestId：有值就用；空字符串留下；null 写成空字符串", () => {
      expect(routeViewProps({ requestId: "rid-1" }).requestId).toBe("rid-1");
      expect(routeViewProps({ requestId: "" }).requestId).toBe("");
      expect(routeViewProps({ requestId: null }).requestId).toBe("");
      expect(routeViewProps({}).requestId).toBe("");
    });

    it("data：省略时没有这个键；传入值（含空对象、null、0）时写上", () => {
      expect("data" in routeViewProps({})).toBe(false);
      expect("data" in routeViewProps({}, undefined)).toBe(false);
      expect(routeViewProps({}, {}).data).toEqual({});
      expect(routeViewProps({}, null).data).toBeNull();
      expect(routeViewProps({}, 0).data).toBe(0);
      expect(routeViewProps({}, false).data).toBe(false);
      expect(routeViewProps({}, { mark: "A" }).data).toEqual({ mark: "A" });
    });

    it("全部字段一起写入，且不复制 headers、session、req、clientIp", () => {
      const input = {
        params: { id: "1" },
        query: { q: "1", b: "" },
        cookies: { sid: "abc" },
        path: "/user/1",
        pathname: "/user/1",
        search: "?q=1&b=",
        url: "http://127.0.0.1/user/1?q=1&b=",
        method: "get",
        requestId: "rid-all",
        headers: { authorization: "Bearer secret" },
        session: { token: "s" },
        req: { secret: true },
        clientIp: "10.1.1.1",
        body: { password: "p" },
        matchedRoute: { fullPath: "/disk/secret" },
      } as RoutePropsInput;
      const props = routeViewProps(input, { ok: true });
      expect(props).toEqual({
        params: { id: "1" },
        query: { q: "1", b: "" },
        cookies: { sid: "abc" },
        path: "/user/1",
        pathname: "/user/1",
        search: "?q=1&b=",
        url: "http://127.0.0.1/user/1?q=1&b=",
        method: "GET",
        requestId: "rid-all",
        data: { ok: true },
      });
      expect("headers" in props).toBe(false);
      expect("session" in props).toBe(false);
      expect("req" in props).toBe(false);
      expect("clientIp" in props).toBe(false);
      expect("body" in props).toBe(false);
      expect("matchedRoute" in props).toBe(false);
    });
  });

  describe("callModuleLoad()", () => {
    const ctx = { query: { q: "1" } } as unknown as LoadContext;

    it("没有 load 时返回 undefined", async () => {
      expect(await callModuleLoad({ default() {} }, ctx)).toBeUndefined();
      expect(await callModuleLoad(null, ctx)).toBeUndefined();
    });

    it("普通返回值放进 data；null 记成空对象", async () => {
      const loaded = await callModuleLoad({
        load: (c: LoadContext) => ({ q: c.query.q }),
      }, ctx);
      expect(loaded).toEqual({ data: { q: "1" } });
      const empty = await callModuleLoad({
        load: () => null,
      }, ctx);
      expect(empty).toEqual({ data: {} });
    });

    it("Response 原样返回", async () => {
      const raw = new Response(null, {
        status: 302,
        headers: { Location: "/go" },
      });
      const loaded = await callModuleLoad({
        load: () => raw,
      }, ctx);
      expect(loaded).toBe(raw);
    });
  });
});
