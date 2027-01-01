/**
 * ctx.app.console.run。
 * 在临时多应用目录里执行 console 文件路由，确认不退出进程。
 */

import "../setup.ts";
import { createServiceContainer } from "@dreamer/service";
import {
  chdir,
  cwd,
  join,
  makeTempDir,
  mkdir,
  remove,
  writeTextFile,
} from "@dreamer/runtime-adapter";
import { describe, expect, it } from "@dreamer/test";
import { ConsoleKeepAliveError } from "../../src/feature/context-console.ts";
import { ConsoleRouteNotFoundError } from "../../src/feature/console-router.ts";
import type { IApp } from "../../src/types/app.ts";
import {
  createContextConsole,
  createLoadContext,
} from "../../src/types/context.ts";

function createApp(): IApp {
  const container = createServiceContainer();
  const app = {
    name: "web",
    version: "0.0.0",
    container,
    stage: "running",
    use() {},
    registerPlugin() {},
    on() {},
    start: async () => {},
    stop: async () => {},
    shutdown: async () => {},
  } as unknown as IApp;
  Object.assign(app, { console: createContextConsole(app) });
  container.registerSingleton("app", () => app);
  container.registerSingleton("config", () => ({ kind: "web", name: "web" }));
  container.registerSingleton("logger", () => ({
    debug() {},
    info() {},
    warn() {},
    error() {},
    fatal() {},
    trace() {},
  }));
  return app;
}

describe("ctx.app.console", () => {
  it("LoadContext 与框架 services 在当前进程执行 console 路由", async () => {
    const projectRoot = await makeTempDir({ prefix: "dweb-ctx-console-" });
    const previous = cwd();
    try {
      await writeTextFile(
        join(projectRoot, "deno.json"),
        JSON.stringify({
          tasks: {
            "dev:backend": "echo backend",
            "dev:console": "echo console",
          },
        }),
      );
      const routesDir = join(projectRoot, "src", "console", "routes");
      await mkdir(routesDir, { recursive: true });
      await writeTextFile(
        join(routesDir, "hello.ts"),
        [
          "export function world(ctx: {",
          "  arg(index: number): string | undefined;",
          "  option(name: string): unknown;",
          "  name: string;",
          "}): number {",
          '  if (ctx.name !== "hello/world") return 5;',
          '  if (ctx.arg(0) !== "Ada") return 3;',
          '  if (ctx.option("force") !== true) return 4;',
          "  return 0;",
          "}",
          "export function code(): number {",
          "  return 7;",
          "}",
          "export async function stay(ctx: {",
          "  keepAlive(): Promise<void>;",
          "}): Promise<number> {",
          "  await ctx.keepAlive();",
          "  return 0;",
          "}",
          "",
        ].join("\n"),
      );

      const app = createApp();
      const loadCtx = createLoadContext({
        app,
        container: app.container,
        url: "/admin",
        params: {},
        query: {},
      });

      expect(loadCtx.app).toBe(app);
      expect(typeof loadCtx.app.console.run).toBe("function");

      expect(
        await loadCtx.app.console.run("hello/world", {
          projectRoot,
          args: ["Ada"],
          options: { force: true },
        }),
      ).toBe(0);

      expect(
        await app.console.run("hello:world", { projectRoot }),
      ).toBe(3);

      expect(
        await app.console.run("hello/code", { projectRoot }),
      ).toBe(7);

      chdir(projectRoot);
      expect(
        await loadCtx.app.console.run("hello/world", ["Ada", "--force"]),
      ).toBe(0);

      let kept: unknown;
      try {
        await app.console.run("hello/stay", { projectRoot });
      } catch (err) {
        kept = err;
      }
      expect(kept).toBeInstanceOf(ConsoleKeepAliveError);

      let missing: unknown;
      try {
        await app.console.run("missing/nope", { projectRoot });
      } catch (err) {
        missing = err;
      }
      expect(missing).toBeInstanceOf(ConsoleRouteNotFoundError);
    } finally {
      chdir(previous);
      await remove(projectRoot, { recursive: true });
    }
  });
});
