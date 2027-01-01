/**
 * 中间件系统集成测试
 *
 * 测试 src/core/middleware.ts 的功能：
 * - initializeMiddleware 初始化中间件系统
 * - getMiddlewareChain 获取中间件链
 * - registerMiddleware 注册中间件
 * - pluginEventsMiddleware 插件事件中间件
 */

import "../setup.ts";
import { describe, expect, it } from "@dreamer/test";
import {
  createDevNoCacheMiddleware,
  createHealthCheckMiddleware,
  createSecurityHeadersMiddleware,
  getMiddlewareChain,
  initializeMiddleware,
  registerMiddleware,
} from "../../src/core/middleware.ts";
import { initializeServiceContainer } from "../../src/core/service.ts";
import type { AppConfig } from "../../src/types/app.ts";
import { DEV_NO_CACHE_CONTROL } from "../../src/utils/constants.ts";

describe("中间件系统 (middleware.ts)", () => {
  describe("initializeMiddleware()", () => {
    it("应该创建中间件链实例", () => {
      const container = initializeServiceContainer();
      const config: AppConfig = {};

      const middlewareChain = initializeMiddleware(container, config);

      expect(middlewareChain).toBeDefined();
      expect(typeof middlewareChain.use).toBe("function");
      expect(typeof middlewareChain.execute).toBe("function");
    });

    it("应该将中间件链注册到服务容器", () => {
      const container = initializeServiceContainer();
      const config: AppConfig = {};

      const middlewareChain = initializeMiddleware(container, config);
      const retrievedChain = container.get("middlewareChain");

      expect(retrievedChain).toBe(middlewareChain);
    });

    it("多次调用会抛出错误（服务已注册）", () => {
      const container = initializeServiceContainer();
      const config: AppConfig = {};

      initializeMiddleware(container, config);

      expect(() => initializeMiddleware(container, config)).toThrow(
        /已注册|already registered/i,
      );
    });
  });

  describe("getMiddlewareChain()", () => {
    it("应该从容器中获取中间件链", () => {
      const container = initializeServiceContainer();
      const config: AppConfig = {};

      const created = initializeMiddleware(container, config);
      const retrieved = getMiddlewareChain(container);

      expect(retrieved).toBe(created);
    });

    it("应该在未初始化时抛出错误", () => {
      const container = initializeServiceContainer();

      expect(() => getMiddlewareChain(container)).toThrow();
    });
  });

  describe("registerMiddleware()", () => {
    it("应该注册中间件到链中", async () => {
      const container = initializeServiceContainer();
      const config: AppConfig = {};
      initializeMiddleware(container, config);

      let middlewareCalled = false;
      const middleware = async (
        _ctx: unknown,
        next: () => Promise<void>,
      ) => {
        middlewareCalled = true;
        await next();
      };

      registerMiddleware(container, middleware);

      // 执行中间件链
      const chain = getMiddlewareChain(container);
      await chain.execute({});

      expect(middlewareCalled).toBe(true);
    });

    it("应该支持多个中间件按顺序执行", async () => {
      const container = initializeServiceContainer();
      const config: AppConfig = {};
      initializeMiddleware(container, config);

      const order: number[] = [];

      registerMiddleware(container, async (_ctx, next) => {
        order.push(1);
        await next();
        order.push(4);
      });

      registerMiddleware(container, async (_ctx, next) => {
        order.push(2);
        await next();
        order.push(3);
      });

      const chain = getMiddlewareChain(container);
      await chain.execute({});

      // 洋葱模型执行顺序
      expect(order).toEqual([1, 2, 3, 4]);
    });

    it("应该支持带名称的中间件注册", async () => {
      const container = initializeServiceContainer();
      const config: AppConfig = {};
      initializeMiddleware(container, config);

      let called = false;
      const middleware = async (_ctx: unknown, next: () => Promise<void>) => {
        called = true;
        await next();
      };

      registerMiddleware(container, middleware, undefined, "test-middleware");

      const chain = getMiddlewareChain(container);
      await chain.execute({});

      expect(called).toBe(true);
    });

    it("中间件应该能访问上下文对象", async () => {
      const container = initializeServiceContainer();
      const config: AppConfig = {};
      initializeMiddleware(container, config);

      let receivedCtx: unknown = null;
      const middleware = async (ctx: unknown, next: () => Promise<void>) => {
        receivedCtx = ctx;
        await next();
      };

      registerMiddleware(container, middleware);

      const testCtx = { path: "/test", method: "GET" };
      const chain = getMiddlewareChain(container);
      await chain.execute(testCtx);

      expect(receivedCtx).toBe(testCtx);
    });

    it("中间件应该能修改上下文对象", async () => {
      const container = initializeServiceContainer();
      const config: AppConfig = {};
      initializeMiddleware(container, config);

      registerMiddleware(
        container,
        async (ctx: Record<string, unknown>, next) => {
          ctx.data = "modified";
          await next();
        },
      );

      const testCtx: Record<string, unknown> = {};
      const chain = getMiddlewareChain(container);
      await chain.execute(testCtx);

      expect(testCtx.data).toBe("modified");
    });
  });

  describe("中间件错误处理", () => {
    it("中间件抛出的错误应该传播", async () => {
      const container = initializeServiceContainer();
      const config: AppConfig = {};
      initializeMiddleware(container, config);

      const errorMiddleware = () => {
        throw new Error("测试错误");
      };

      registerMiddleware(container, errorMiddleware);

      const chain = getMiddlewareChain(container);

      let errorCaught = false;
      try {
        await chain.execute({});
      } catch (error) {
        errorCaught = true;
        expect((error as Error).message).toBe("测试错误");
      }

      expect(errorCaught).toBe(true);
    });

    it("后续中间件不应在前一个错误后执行", async () => {
      const container = initializeServiceContainer();
      const config: AppConfig = {};
      initializeMiddleware(container, config);

      let secondCalled = false;

      registerMiddleware(container, () => {
        throw new Error("第一个中间件错误");
      });

      registerMiddleware(container, async (_ctx, next) => {
        secondCalled = true;
        await next();
      });

      const chain = getMiddlewareChain(container);

      try {
        await chain.execute({});
      } catch {
        // 忽略错误
      }

      expect(secondCalled).toBe(false);
    });
  });

  describe("createSecurityHeadersMiddleware()", () => {
    it("dev 未配置时不应修改响应头", async () => {
      const middleware = createSecurityHeadersMiddleware({}, true);
      const ctx = {
        response: undefined as Response | undefined,
      };
      await middleware(ctx as never, async () => {
        ctx.response = new Response("ok");
      });

      expect(ctx.response?.headers.has("X-Content-Type-Options")).toBe(false);
    });

    it("非 dev 未配置时应默认追加安全响应头", async () => {
      const middleware = createSecurityHeadersMiddleware({}, false);
      const ctx = {
        response: undefined as Response | undefined,
      };
      await middleware(ctx as never, async () => {
        ctx.response = new Response("ok");
      });

      expect(ctx.response?.headers.get("X-Content-Type-Options")).toBe(
        "nosniff",
      );
    });

    it("显式 securityHeaders:false 在非 dev 也应关闭", async () => {
      const middleware = createSecurityHeadersMiddleware(
        { securityHeaders: false },
        false,
      );
      const ctx = {
        response: undefined as Response | undefined,
      };
      await middleware(ctx as never, async () => {
        ctx.response = new Response("ok");
      });

      expect(ctx.response?.headers.has("X-Content-Type-Options")).toBe(false);
    });

    it("启用后应追加默认安全响应头且不覆盖已有头", async () => {
      const middleware = createSecurityHeadersMiddleware({
        securityHeaders: true,
      });
      const ctx = {
        response: undefined as Response | undefined,
      };
      await middleware(ctx as never, async () => {
        ctx.response = new Response("ok", {
          headers: { "X-Frame-Options": "DENY" },
        });
      });

      expect(ctx.response?.headers.get("X-Content-Type-Options")).toBe(
        "nosniff",
      );
      expect(ctx.response?.headers.get("X-Frame-Options")).toBe("DENY");
      expect(ctx.response?.headers.get("Referrer-Policy")).toBe(
        "strict-origin-when-cross-origin",
      );
    });

    it("安全头已经齐时不克隆响应", async () => {
      const middleware = createSecurityHeadersMiddleware({}, false);
      const original = new Response("ok", {
        headers: {
          "X-Content-Type-Options": "nosniff",
          "Referrer-Policy": "strict-origin-when-cross-origin",
          "Permissions-Policy":
            "camera=(), microphone=(), geolocation=(), payment=()",
          "X-Frame-Options": "SAMEORIGIN",
        },
      });
      const ctx = {
        response: undefined as Response | undefined,
        url: new URL("http://127.0.0.1/"),
        headers: new Headers(),
      };
      await middleware(ctx as never, async () => {
        ctx.response = original;
      });
      expect(ctx.response).toBe(original);
    });

    it("HTTPS 且缺少 HSTS 时仍写入，头已包含 HSTS 时不克隆", async () => {
      const middleware = createSecurityHeadersMiddleware({}, false);
      const missing = new Response("ok", {
        headers: {
          "X-Content-Type-Options": "nosniff",
          "Referrer-Policy": "strict-origin-when-cross-origin",
          "Permissions-Policy":
            "camera=(), microphone=(), geolocation=(), payment=()",
          "X-Frame-Options": "SAMEORIGIN",
        },
      });
      const ctx = {
        response: undefined as Response | undefined,
        url: new URL("https://example.com/"),
        headers: new Headers(),
      };
      await middleware(ctx as never, async () => {
        ctx.response = missing;
      });
      expect(ctx.response).not.toBe(missing);
      expect(ctx.response?.headers.get("Strict-Transport-Security")).toBe(
        "max-age=15552000; includeSubDomains",
      );

      const present = new Response("ok", {
        headers: {
          "X-Content-Type-Options": "nosniff",
          "Referrer-Policy": "strict-origin-when-cross-origin",
          "Permissions-Policy":
            "camera=(), microphone=(), geolocation=(), payment=()",
          "X-Frame-Options": "SAMEORIGIN",
          "Strict-Transport-Security": "max-age=15552000; includeSubDomains",
        },
      });
      const again = {
        response: undefined as Response | undefined,
        url: new URL("https://example.com/"),
        headers: new Headers(),
      };
      await middleware(again as never, async () => {
        again.response = present;
      });
      expect(again.response).toBe(present);
    });

    it("可配置 CSP 时应写入 Content-Security-Policy", async () => {
      const middleware = createSecurityHeadersMiddleware({
        securityHeaders: {
          enabled: true,
          contentSecurityPolicy: "default-src 'self'",
        },
      });
      const ctx = {
        response: undefined as Response | undefined,
      };
      await middleware(ctx as never, async () => {
        ctx.response = new Response("ok");
      });
      expect(ctx.response?.headers.get("Content-Security-Policy")).toBe(
        "default-src 'self'",
      );
    });
  });

  describe("createDevNoCacheMiddleware()", () => {
    it("非 dev 时不应改响应头", async () => {
      const middleware = createDevNoCacheMiddleware(false);
      const ctx = { response: undefined as Response | undefined };
      await middleware(ctx as never, async () => {
        ctx.response = new Response("ok");
      });
      expect(ctx.response?.headers.has("Cache-Control")).toBe(false);
    });

    it("dev 时应写入禁用缓存头", async () => {
      const middleware = createDevNoCacheMiddleware(true);
      const ctx = { response: undefined as Response | undefined };
      await middleware(ctx as never, async () => {
        ctx.response = new Response("ok");
      });
      expect(ctx.response?.headers.get("Cache-Control")).toBe(
        DEV_NO_CACHE_CONTROL,
      );
      expect(ctx.response?.headers.get("Pragma")).toBe("no-cache");
    });
  });

  describe("createHealthCheckMiddleware()", () => {
    it("GET /health 在已注册 pluginManager 时应返回 JSON 状态", async () => {
      const container = initializeServiceContainer();
      container.registerSingleton("pluginManager", () => ({
        getRegisteredPlugins: () => [] as string[],
        getPlugin: () => null,
        getState: () => "inactive",
      }));
      const middleware = createHealthCheckMiddleware(container);
      const ctx = {
        path: "/health",
        request: { method: "GET" },
        response: undefined as Response | undefined,
      };
      let nextCalled = false;
      await middleware(ctx as never, async () => {
        nextCalled = true;
      });
      expect(nextCalled).toBe(false);
      expect(ctx.response).toBeDefined();
      expect([200, 503]).toContain(ctx.response!.status);
      const body = await ctx.response!.json() as { status?: string };
      expect(typeof body.status).toBe("string");
    });

    it("非 /health 应调用 next", async () => {
      const container = initializeServiceContainer();
      const middleware = createHealthCheckMiddleware(container);
      const ctx = {
        path: "/",
        request: { method: "GET" },
        response: undefined as Response | undefined,
      };
      let nextCalled = false;
      await middleware(ctx as never, async () => {
        nextCalled = true;
      });
      expect(nextCalled).toBe(true);
    });
  });
});
