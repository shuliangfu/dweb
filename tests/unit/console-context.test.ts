/**
 * Console 命令上下文测试
 *
 * 测试 src/feature/console-context.ts 的 createConsoleContext。
 */

import "../setup.ts";
import { describe, expect, it } from "@dreamer/test";
import type { App } from "../../src/core/app.ts";
import { initializeServiceContainer } from "../../src/core/service.ts";
import { createConsoleContext } from "../../src/feature/console-context.ts";
import type { AppConfig } from "../../src/types/app.ts";
import { initializeLogger } from "../../src/utils/logger.ts";

function makeApp() {
  const container = initializeServiceContainer();
  const config: AppConfig = { name: "console-ctx" };
  container.registerSingleton("config", () => config);
  const log = initializeLogger(container, config);
  const app = { container } as App;
  return { app, container, config, log };
}

describe("createConsoleContext (console-context.ts)", () => {
  it("应填入 app、config、logger，并用默认 args／options／cwd／signal", () => {
    const { app, container, config, log } = makeApp();
    const ctx = createConsoleContext({ app, routeName: "hello/world" });
    expect(ctx.app).toBe(app);
    expect(ctx.container).toBe(container);
    expect(ctx.config).toBe(config);
    expect(ctx.log).toBe(log);
    expect(ctx.name).toBe("hello/world");
    expect(ctx.args).toEqual([]);
    expect(ctx.options).toEqual({});
    expect(typeof ctx.cwd).toBe("string");
    expect(ctx.cwd.length).toBeGreaterThan(0);
    expect(ctx.signal).toBeInstanceOf(AbortSignal);
    expect(ctx.signal.aborted).toBe(false);
  });

  it("应使用传入的 args、options、cwd 与 signal", () => {
    const { app } = makeApp();
    const ac = new AbortController();
    ac.abort();
    const ctx = createConsoleContext({
      app,
      routeName: "db/migrate",
      args: ["users"],
      options: { force: true },
      cwd: "/tmp/console-ctx",
      signal: ac.signal,
    });
    expect(ctx.args).toEqual(["users"]);
    expect(ctx.options).toEqual({ force: true });
    expect(ctx.cwd).toBe("/tmp/console-ctx");
    expect(ctx.signal.aborted).toBe(true);
    expect(ctx.name).toBe("db/migrate");
  });

  it("arg、option、flag 读取已有参数，旗标只认 true", () => {
    const { app } = makeApp();
    const ctx = createConsoleContext({
      app,
      routeName: "user/add",
      args: ["Ada", ""],
      options: { name: "Bea", force: true, dry: false, count: 3 },
    });
    expect(ctx.arg(0)).toBe("Ada");
    expect(ctx.arg(1)).toBe("");
    expect(ctx.arg(2)).toBeUndefined();
    expect(ctx.option("name")).toBe("Bea");
    expect(ctx.flag("force")).toBe(true);
    expect(ctx.flag("dry")).toBe(false);
    expect(ctx.flag("name")).toBe(false);
    expect(ctx.flag("missing")).toBe(false);
  });

  it("已有参数时 inputArg、inputOption、confirmFlag 不再读终端", async () => {
    const { app } = makeApp();
    const ctx = createConsoleContext({
      app,
      routeName: "user/add",
      args: [" Ada "],
      options: { email: "a@b.co", yes: true, no: false, n: 8 },
    });
    expect(await ctx.inputArg(0, "name")).toBe("Ada");
    expect(await ctx.inputOption("email", "email")).toBe("a@b.co");
    expect(await ctx.inputOption("n", "n")).toBe("8");
    expect(await ctx.confirmFlag("yes", "go?")).toBe(true);
    expect(await ctx.confirmFlag("no", "go?")).toBe(false);
    let failed = false;
    try {
      await ctx.inputArg(0, "name", () => "bad name");
    } catch (err) {
      failed = true;
      expect(err).toBeInstanceOf(Error);
      expect((err as Error).message).toBe("bad name");
    }
    expect(failed).toBe(true);
  });

  it("signal 已取消时，缺省的交互方法在读取前抛出", async () => {
    const { app } = makeApp();
    const ac = new AbortController();
    ac.abort();
    const ctx = createConsoleContext({
      app,
      routeName: "user/add",
      signal: ac.signal,
    });
    for (
      const run of [
        () => ctx.prompt("name"),
        () => ctx.input("name"),
        () => ctx.inputPassword("pw"),
        () => ctx.inputEmail("email"),
        () => ctx.inputUsername("user"),
        () => ctx.inputNumber("n"),
        () => ctx.inputArg(0, "name"),
        () => ctx.inputOption("name", "name"),
        () => ctx.confirmFlag("yes", "go?"),
        () => ctx.confirm("go?"),
        () => ctx.select("pick", ["a"]),
        () => ctx.multiSelect("pick", ["a"]),
        () => ctx.pause("go"),
        () => ctx.interactiveMenu("pick", ["a"]),
        () => ctx.interactiveMultiMenu("pick", ["a"]),
        () => ctx.interactiveMenuSearch("pick", ["a"]),
      ]
    ) {
      let failed = false;
      try {
        await run();
      } catch (err) {
        failed = true;
        expect(err).toBeInstanceOf(Error);
        expect((err as Error).name).toBe("AbortError");
      }
      expect(failed).toBe(true);
    }
  });

  it("挂上 @dreamer/console 里命令可用的方法", () => {
    const { app } = makeApp();
    const ctx = createConsoleContext({ app, routeName: "hello/world" });
    const fns = [
      "prompt",
      "confirm",
      "input",
      "inputPassword",
      "inputEmail",
      "inputUsername",
      "inputNumber",
      "select",
      "multiSelect",
      "pause",
      "interactiveMenu",
      "interactiveMultiMenu",
      "interactiveMenuSearch",
      "success",
      "error",
      "warning",
      "info",
      "separator",
      "title",
      "keyValue",
      "keyValuePairs",
      "list",
      "numberedList",
      "table",
      "keyValueTable",
      "progressBar",
      "progressBarLive",
      "progressBarLiveFinish",
      "startSpinner",
      "stopSpinner",
      "succeedSpinner",
      "failSpinner",
      "colorize",
      "stripAnsiCodes",
      "shouldUseColor",
      "clearScreen",
      "hideCursor",
      "showCursor",
      "moveCursor",
      "clearLine",
      "keepAlive",
    ] as const;
    for (const name of fns) {
      expect(typeof ctx[name]).toBe("function");
    }
    expect(ctx.colors.reset).toBe("\x1b[0m");
    expect(ctx.stripAnsiCodes("\x1b[32mHi\x1b[0m")).toBe("Hi");
  });

  it("keepAlive 在 signal 取消前不结束，取消后结束", async () => {
    const { app } = makeApp();
    const ac = new AbortController();
    const ctx = createConsoleContext({
      app,
      routeName: "serve",
      signal: ac.signal,
    });
    let settled = false;
    const pending = ctx.keepAlive().then(() => {
      settled = true;
    });
    await Promise.resolve();
    expect(settled).toBe(false);
    ac.abort();
    await pending;
    expect(settled).toBe(true);
  });

  it("signal 已取消时 keepAlive 立即结束", async () => {
    const { app } = makeApp();
    const ac = new AbortController();
    ac.abort();
    const ctx = createConsoleContext({
      app,
      routeName: "serve",
      signal: ac.signal,
    });
    await ctx.keepAlive();
  });
});
