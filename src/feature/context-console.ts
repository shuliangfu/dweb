/**
 * 在当前 Web / API 进程里执行 console 文件路由。
 *
 * `ctx.app.console.run` 使用调用方的 App 与 container，不启动第二个 App，
 * 命令结束后也不 stop / shutdown。路由查找与 `dweb-cli run` 相同：
 * 宿主 `console/routes`，然后是当前 App 已激活插件上的命令。
 */

import {
  cwd,
  exists,
  join,
  readTextFile,
  resolve,
} from "@dreamer/runtime-adapter";
import type { ParsedOptions } from "@dreamer/console";
import type { ServiceContainer } from "@dreamer/service";
import type { App } from "../core/app.ts";
import type { ConsoleRunInput, IApp } from "../types/app.ts";
import { findProjectRoot } from "../utils/project.ts";
import { resolveConsoleRoot } from "../utils/console-root.ts";
import { parseTrailingCommandArgs } from "../utils/run-passthrough.ts";
import { createConsoleContext } from "./console-context.ts";
import {
  type ConsoleMiddleware,
  loadConsoleMiddlewares,
  loadDirectoryConsoleMiddlewares,
} from "./console-middleware.ts";
import {
  collectPluginConsoleRouteRoots,
  collectPluginInlineCommands,
  listActiveAppPlugins,
  resolveConsoleRouteFromSources,
} from "./console-plugin-routes.ts";
import {
  ConsoleRouteNotFoundError,
  invokeConsoleAction,
} from "./console-router.ts";

/** `ctx.app.console.run` 默认拒绝 keepAlive，避免请求挂住。 */
export class ConsoleKeepAliveError extends Error {
  constructor() {
    super(
      "ctx.app.console.run does not keep the process alive. Return from the command, or pass { keepAlive: true, signal }.",
    );
    this.name = "ConsoleKeepAliveError";
  }
}

interface NormalizedRun {
  args: string[];
  options: ParsedOptions;
  signal?: AbortSignal;
  cwd?: string;
  projectRoot?: string;
  keepAlive: boolean;
}

function normalizeRun(
  input?: ConsoleRunInput | readonly string[],
): NormalizedRun {
  if (Array.isArray(input)) {
    const parsed = parseTrailingCommandArgs([...input]);
    return {
      args: parsed.args,
      options: parsed.options,
      keepAlive: false,
    };
  }
  const src = (input ?? {}) as ConsoleRunInput;
  return {
    args: [...(src.args ?? [])],
    options: { ...(src.options ?? {}) },
    signal: src.signal,
    cwd: src.cwd,
    projectRoot: src.projectRoot,
    keepAlive: src.keepAlive === true,
  };
}

async function resolveRoutesDir(
  projectRoot: string,
  consoleRoot: string,
): Promise<string> {
  const configPath = join(consoleRoot, "config", "main.ts");
  if (await exists(configPath)) {
    try {
      const text = await readTextFile(configPath);
      const match = text.match(/routesDir:\s*["']([^"']+)["']/);
      if (match?.[1]) return resolve(projectRoot, match[1]);
    } catch {
      // 配置读不到时用默认 routes 目录
    }
  }
  return join(consoleRoot, "routes");
}

function appConsoleMiddlewares(app: IApp): ConsoleMiddleware[] {
  const host = app as IApp & {
    getConfigConsoleMiddlewares?: () => ConsoleMiddleware[];
    getEntryConsoleMiddlewares?: () => ConsoleMiddleware[];
  };
  return [
    ...(host.getConfigConsoleMiddlewares?.() ?? []),
    ...(host.getEntryConsoleMiddlewares?.() ?? []),
  ];
}

async function pluginCommandSources(container: ServiceContainer) {
  if (!container.has("pluginManager")) {
    return { roots: [], inline: [] };
  }
  const plugins = listActiveAppPlugins(container);
  return {
    roots: await collectPluginConsoleRouteRoots(plugins),
    inline: collectPluginInlineCommands(plugins),
  };
}

/**
 * 执行一条 console 路由并返回退出码。
 * 找不到路由、动作，或命令抛错时，错误原样抛出，不退出进程。
 */
export async function runContextConsole(
  app: IApp,
  route: string,
  input?: ConsoleRunInput | readonly string[],
): Promise<number> {
  const run = normalizeRun(input);
  const routePath = route.trim();
  if (!routePath) {
    throw new ConsoleRouteNotFoundError(route, []);
  }

  const projectRoot = run.projectRoot
    ? resolve(cwd(), run.projectRoot)
    : await findProjectRoot();
  const consoleRoot = await resolveConsoleRoot(projectRoot);
  const routesDir = await resolveRoutesDir(projectRoot, consoleRoot);
  const plugins = await pluginCommandSources(app.container);
  const resolved = await resolveConsoleRouteFromSources(
    routesDir,
    routePath,
    plugins.roots,
    plugins.inline,
  );
  const directoryRoot = resolved.middlewareRoot ?? routesDir;
  const directoryMiddlewares = resolved.filePath
    ? await loadDirectoryConsoleMiddlewares(directoryRoot, resolved.filePath)
    : [];
  const middlewares = [
    ...await loadConsoleMiddlewares(join(consoleRoot, "middlewares")),
    ...appConsoleMiddlewares(app),
    ...directoryMiddlewares,
  ];

  const ctx = createConsoleContext({
    app: app as unknown as App,
    routeName: resolved.routeName,
    args: run.args,
    options: run.options,
    cwd: run.cwd ?? projectRoot,
    signal: run.signal,
  });
  if (!run.keepAlive) {
    ctx.keepAlive = () => Promise.reject(new ConsoleKeepAliveError());
  }

  return await invokeConsoleAction(resolved, ctx, { middlewares });
}
