/**
 * 限流跳过静态资源：页面、/__data、API 仍计数。
 */

import "../setup.ts";
import { describe, expect, it } from "@dreamer/test";
import type { HttpContext } from "@dreamer/server";
import { registerFrameworkHttpMiddlewares } from "../../src/core/app-http-middlewares.ts";
import { initializeServiceContainer } from "../../src/core/service.ts";
import {
  isHealthCheckPath,
  isRateLimitStaticPath,
} from "../../src/core/static-request.ts";
import { initializeLogger } from "../../src/utils/logger.ts";

const PREFIXES = ["/assets"];

describe("isRateLimitStaticPath", () => {
  it("客户端包、哈希文件、/assets 和常见静态扩展名不计数", () => {
    const skipped = [
      "/_client.js",
      "/_client.js.map",
      "/_client/chunk-abcdef.js",
      "/about-abcdef.js",
      "/routes/index-abcdef.css",
      "/assets/logo.png",
      "/assets/readme.html",
      "/assets/",
      "/favicon.ico",
      "/fonts/a.woff2",
      "/manifest.webmanifest",
    ];
    for (const path of skipped) {
      expect(isRateLimitStaticPath(path, PREFIXES)).toBe(true);
    }
  });

  it("HTML、/__data、/__version 和 /api 仍然计数", () => {
    const counted = [
      "/",
      "/about",
      "/about.html",
      "/__data",
      "/__data/extra",
      "/__version",
      "/__version/stream",
      "/api",
      "/api/users",
      "/api/export.js",
      "/api/file.png",
    ];
    for (const path of counted) {
      expect(isRateLimitStaticPath(path, PREFIXES)).toBe(false);
    }
  });

  it("整站前缀 / 与 /* 不把页面跳过，自定义前缀下的文件跳过", () => {
    expect(isRateLimitStaticPath("/about", ["/", "/*"])).toBe(false);
    expect(isRateLimitStaticPath("/media/a.png", ["/media"])).toBe(true);
    expect(isRateLimitStaticPath("/mediafile", ["/media"])).toBe(false);
  });

  it("/health 是探针，/healthcheck 不是", () => {
    expect(isHealthCheckPath("/health")).toBe(true);
    expect(isHealthCheckPath("/health/")).toBe(true);
    expect(isHealthCheckPath("/healthcheck")).toBe(false);
  });
});

describe("rate-limit 跳过静态资源", () => {
  it("静态资源不消耗额度，页面、/__data 和 API 仍会 429", async () => {
    const container = initializeServiceContainer();
    initializeLogger(container, {});
    container.registerSingleton("staticConfig", () => ({
      statics: [{ prefix: "/media" }],
    }));
    let limiter:
      | ((
        ctx: HttpContext,
        next: () => Promise<void>,
      ) => Promise<void>)
        & { cleanup?: () => void }
      | undefined;
    registerFrameworkHttpMiddlewares(
      {
        use: (mw, _cond, name) => {
          if (name === "rate-limit") {
            limiter = mw as typeof limiter;
          }
        },
      },
      { rateLimit: { max: 1, windowMs: 60_000 } },
      container,
      { isRuntimeDev: false, useDetailedRequestLog: false },
    );

    if (!limiter) throw new Error("rate-limit middleware was not registered");
    const limit = limiter;

    const hit = async (path: string) => {
      const request = new Request(`http://127.0.0.1${path}`);
      const ctx = {
        request,
        path,
        method: "GET",
        url: new URL(request.url),
        headers: request.headers,
        response: undefined as Response | undefined,
      };
      await limit(ctx as never, async () => {
        ctx.response = new Response("ok");
      });
      return ctx.response?.status;
    };

    try {
      expect(await hit("/assets/app-abcdef.js")).toBe(200);
      expect(await hit("/_client.js")).toBe(200);
      expect(await hit("/media/logo.png")).toBe(200);
      expect(await hit("/favicon.ico")).toBe(200);
      expect(await hit("/health")).toBe(200);
      expect(await hit("/")).toBe(200);
      expect(await hit("/assets/b.css")).toBe(200);
      expect(await hit("/")).toBe(429);
      expect(await hit("/_client/chunk-abcdef.js")).toBe(200);

      expect(await hit("/__data")).toBe(429);
      expect(await hit("/api/users")).toBe(429);
      expect(await hit("/api/export.js")).toBe(429);
      expect(await hit("/about.html")).toBe(429);
    } finally {
      limit.cleanup?.();
    }
  }, { sanitizeOps: false, sanitizeResources: false });
});
