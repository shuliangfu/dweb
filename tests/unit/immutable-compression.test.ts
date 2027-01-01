/**
 * 哈希 JS/CSS 的压缩结果复用。HTML 每次仍走压缩。
 */

import "../setup.ts";
import { describe, expect, it } from "@dreamer/test";
import type { HttpContext } from "@dreamer/server";
import { createImmutableAssetCompression } from "../../src/core/immutable-compression.ts";
import { HASHED_ASSET_CACHE_CONTROL } from "../../src/utils/constants.ts";

function ctxFor(path: string, accept = "gzip"): HttpContext {
  const request = new Request(`http://127.0.0.1${path}`, {
    headers: { "accept-encoding": accept },
  });
  return {
    request,
    path,
    method: "GET",
    url: new URL(request.url),
    headers: request.headers,
  } as HttpContext;
}

async function gunzip(response: Response): Promise<string> {
  const stream = response.body!.pipeThrough(new DecompressionStream("gzip"));
  return await new Response(stream).text();
}

describe("createImmutableAssetCompression", () => {
  it("哈希脚本第二次不再压缩，字节与第一次相同", async () => {
    const middleware = createImmutableAssetCompression({});
    const body = `/* hashed */${"a".repeat(2000)}`;
    let calls = 0;
    const first = ctxFor("/app-abcdef.js");
    await middleware(first, async () => {
      calls++;
      first.response = new Response(body, {
        headers: {
          "content-type": "application/javascript; charset=utf-8",
          "cache-control": HASHED_ASSET_CACHE_CONTROL,
        },
      });
    });
    const second = ctxFor("/app-abcdef.js");
    await middleware(second, async () => {
      calls++;
      second.response = new Response("changed", {
        headers: { "content-type": "application/javascript" },
      });
    });

    expect(calls).toBe(1);
    expect(first.response?.headers.get("content-encoding")).toBe("gzip");
    expect(second.response?.headers.get("content-encoding")).toBe("gzip");
    expect(await gunzip(first.response!)).toBe(body);
    expect(await gunzip(second.response!)).toBe(body);
  });

  it("HTML 每次都进入后续中间件", async () => {
    const middleware = createImmutableAssetCompression({});
    const page = `<!-- page -->${"y".repeat(2000)}`;
    let calls = 0;
    const first = ctxFor("/");
    await middleware(first, async () => {
      calls++;
      first.response = new Response(`${page}1`, {
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    });
    const second = ctxFor("/");
    await middleware(second, async () => {
      calls++;
      second.response = new Response(`${page}2`, {
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    });
    expect(calls).toBe(2);
    expect(await gunzip(first.response!)).toContain("1");
    expect(await gunzip(second.response!)).toContain("2");
  });

  it("小于阈值的哈希文件不缓存，第二次仍读取", async () => {
    const middleware = createImmutableAssetCompression({});
    let calls = 0;
    const run = async (text: string) => {
      const ctx = ctxFor("/tiny-abcdef.js");
      await middleware(ctx, async () => {
        calls++;
        ctx.response = new Response(text, {
          headers: { "content-type": "application/javascript" },
        });
      });
      return ctx.response;
    };
    const first = await run("tiny");
    const second = await run("other");
    expect(calls).toBe(2);
    expect(first?.headers.get("content-encoding")).toBeNull();
    expect(await second?.text()).toBe("other");
  });
});
