/**
 * Web 应用四模式渲染装配（从 app.ts 拆出，行为不变）
 *
 * csr / hybrid：HTML 渲染器 + /__data + /_client.js + 按需客户端构建
 * ssg：预渲染 HTML + /_client.js（无 load-data / 无 init 期 ensure build）
 * ssr（默认）：HTML 渲染器 + /_client.js + 按需客户端构建
 *
 * @module
 */

import type { HttpContext } from "@dreamer/server";
import type { ServiceContainer } from "@dreamer/service";
import { cwd, exists, getEnv, join } from "./runtime-adapter.ts";
import { importLater } from "../utils/import-later.ts";

/** 运行时拼接 specifier，避免把 esbuild/CSR 图预装进 HTTP 启动路径。 */
function importCsrClientBuilder(): Promise<
  typeof import("../feature/csr-client-builder.ts")
> {
  return importLater(
    ["..", "feature", "csr-client-builder.ts"].join("/"),
    import.meta.url,
  );
}
import { createClientScriptMiddleware } from "../feature/csr-client-middleware.ts";
import { createLoadDataMiddleware } from "../feature/load-data-middleware.ts";
import { createNotFoundMiddleware } from "../feature/not-found-middleware.ts";
import { createRendererCSR } from "../feature/render-csr.ts";
import { createRendererHybrid } from "../feature/render-hybrid.ts";
import { createRendererSSG } from "../feature/render-ssg.ts";
import { createRendererSSR } from "../feature/render-ssr.ts";
import type { AppConfig } from "../types/app.ts";
import { emitOnSSREnd } from "./plugin-events.ts";
import { getClientOutputDir } from "../utils/build-dirs.ts";
import {
  CLIENT_OUTPUT_MAIN_FILENAME,
  DWEB_DATA_PATH,
} from "../utils/constants.ts";
import { $tr } from "../utils/i18n.ts";
import { getLogger } from "../utils/logger.ts";
import { perfMark } from "../utils/perf-trace.ts";

/** 最小 server 面：setSSRRender + use（渲染器签名与 @dreamer/server 对齐，含 match 形参） */
export interface RenderPipelineServer {
  // deno-lint-ignore no-explicit-any
  setSSRRender: (render: (...args: any[]) => any) => void;
  use: (
    middleware: (
      ctx: HttpContext,
      next: () => Promise<void>,
    ) => Promise<void>,
    // 与 @dreamer/server Server.use 对齐（勿用 unknown，否则 Server 赋值会因参数逆变失败）
    condition?:
      | string
      | ((
        ctx: HttpContext,
        next: () => Promise<void>,
      ) => Promise<void>),
    name?: string,
  ) => void;
}

export interface RegisterAppRenderPipelineDeps {
  container: ServiceContainer;
  /** 已 initializeRouter 后的 router（与 createRenderer* 入参一致） */
  // deno-lint-ignore no-explicit-any
  router: any;
  config: AppConfig;
  isBuildMode: () => boolean;
  /** 只挂客户端脚本中间件，听口后再跑 ensureClientBuildForRender。 */
  deferEnsureClientBuild?: boolean;
  /**
   * 客户端脚本中间件已在插件 onRequest 之前挂过时跳过再挂，
   * 避免 /_client.js 被 RBAC 302 成登录 HTML。
   */
  skipClientScriptMiddleware?: boolean;
}

/**
 * 在需要客户端脚本的渲染模式下，按需生成 _client.tsx 并执行客户端构建。
 *
 * - RUNTIME_ENV=dev：始终保证入口并按需客户端构建（非 `--build` 进程内构建）
 * - RUNTIME_ENV=build | start：无预构建产物且当前不是「仅 CLI build」时再构建客户端
 */
export async function ensureClientBuildForRender(
  container: ServiceContainer,
  config: AppConfig,
  hasPrebuiltClient: boolean,
  isBuildMode: () => boolean,
): Promise<void> {
  const rt = getEnv("RUNTIME_ENV");

  const csr = await importCsrClientBuilder();
  if (rt === "dev") {
    perfMark("render_client_entry");
    await csr.ensureClientEntryFile(container, config);
    if (!isBuildMode()) {
      perfMark("render_client_build");
      await csr.buildClientScript(container, config);
      perfMark("render_client_build_done");
    }
  } else if (rt === "build" || rt === "start") {
    if (!hasPrebuiltClient && !isBuildMode()) {
      perfMark("render_client_build");
      await csr.buildClientScript(container, config);
      perfMark("render_client_build_done");
    }
  } else {
    if (!hasPrebuiltClient && !isBuildMode()) {
      perfMark("render_client_build");
      await csr.buildClientScript(container, config);
      perfMark("render_client_build_done");
    }
  }
}

/** 听口后再补跑 register 阶段推迟的客户端构建。 */
export async function finishDeferredClientBuild(
  deps: RegisterAppRenderPipelineDeps,
): Promise<void> {
  const { container, config, isBuildMode } = deps;
  const clientOutputDir = getClientOutputDir(config);
  const prebuiltClientPath = join(
    cwd(),
    clientOutputDir,
    CLIENT_OUTPUT_MAIN_FILENAME,
  );
  const hasPrebuiltClient = await exists(prebuiltClientPath);
  await ensureClientBuildForRender(
    container,
    config,
    hasPrebuiltClient,
    isBuildMode,
  );
}

/**
 * 在插件 onRequest（如 RBAC）之前挂上 /_client.js 与分割 chunk 的服务。
 * 这些是框架注入到页面（含未登录的登录页）的模块脚本；若先被 onRequest
 * 拦下并 302 到登录 HTML，浏览器会因 MIME（text/html）拒绝加载。
 */
export async function registerClientScriptMiddleware(
  server: RenderPipelineServer,
  deps: RegisterAppRenderPipelineDeps,
): Promise<void> {
  const plan = planRenderPipeline(
    (deps.config.render as { mode?: string } | undefined)?.mode,
  );
  if (!plan.clientScript) return;
  await registerClientScriptAndMaybeBuild(server, deps);
}

async function registerClientScriptAndMaybeBuild(
  server: RenderPipelineServer,
  deps: RegisterAppRenderPipelineDeps,
): Promise<void> {
  const { container, config, isBuildMode } = deps;
  server.use(createClientScriptMiddleware(container, config));

  if (deps.deferEnsureClientBuild) {
    return;
  }

  const clientOutputDir = getClientOutputDir(config);
  const prebuiltClientPath = join(
    cwd(),
    clientOutputDir,
    CLIENT_OUTPUT_MAIN_FILENAME,
  );
  const hasPrebuiltClient = await exists(prebuiltClientPath);
  await ensureClientBuildForRender(
    container,
    config,
    hasPrebuiltClient,
    isBuildMode,
  );
}

/** 四模式装配计划（便于单测，不碰 App/render 服务） */
export interface RenderPipelinePlan {
  mode: "csr" | "hybrid" | "ssg" | "ssr";
  loadData: boolean;
  clientScript: boolean;
  ensureClientBuild: boolean;
}

export function planRenderPipeline(
  mode: string | undefined,
): RenderPipelinePlan {
  const m =
    mode === "csr" || mode === "hybrid" || mode === "ssg" || mode === "ssr"
      ? mode
      : "ssr";
  if (m === "csr" || m === "hybrid") {
    return {
      mode: m,
      loadData: true,
      clientScript: true,
      ensureClientBuild: true,
    };
  }
  if (m === "ssg") {
    return {
      mode: "ssg",
      loadData: false,
      clientScript: true,
      ensureClientBuild: false,
    };
  }
  return {
    mode: "ssr",
    loadData: false,
    clientScript: true,
    ensureClientBuild: true,
  };
}

/**
 * 为 SSR／Hybrid／SSG 渲染器包一层耗时观测（加法；失败不打断响应）。
 * CSR 无整页服务端渲染，不包。
 */
function withSSRTiming(
  container: ServiceContainer,
  mode: "ssr" | "hybrid" | "ssg",
  engine: string | undefined,
  render: (
    ctx: HttpContext,
    // deno-lint-ignore no-explicit-any
    match: any,
  ) => Promise<Response | null>,
): (
  ctx: HttpContext,
  // deno-lint-ignore no-explicit-any
  match: any,
) => Promise<Response | null> {
  return async (ctx, match) => {
    const started = performance.now();
    let ok = true;
    try {
      return await render(ctx, match);
    } catch (err) {
      ok = false;
      throw err;
    } finally {
      await emitOnSSREnd(container, {
        path: ctx.path,
        mode,
        engine,
        durationMs: Math.round(performance.now() - started),
        ok,
      });
    }
  };
}

/**
 * 注册 Web 应用渲染管线（非 api / console HTTP 路径）。
 */
export async function registerAppRenderPipeline(
  server: RenderPipelineServer,
  deps: RegisterAppRenderPipelineDeps,
): Promise<void> {
  const { container, router, config, isBuildMode } = deps;
  const plan = planRenderPipeline(
    (config.render as { mode?: string } | undefined)?.mode,
  );
  const renderLogger = getLogger(container);

  const engine = (config.render as { engine?: string } | undefined)?.engine ??
    "preact";

  // Keep a single renderer reference for setSSRRender + unmatched `_404` middleware.
  let pageRender: (
    ctx: HttpContext,
    // deno-lint-ignore no-explicit-any
    match: any,
  ) => Promise<Response | null>;
  if (plan.mode === "csr") {
    pageRender = createRendererCSR(container, router, config);
  } else if (plan.mode === "hybrid") {
    pageRender = withSSRTiming(
      container,
      "hybrid",
      engine,
      createRendererHybrid(container, router, config),
    );
  } else if (plan.mode === "ssg") {
    pageRender = withSSRTiming(
      container,
      "ssg",
      engine,
      createRendererSSG(container, router, config),
    );
  } else {
    pageRender = withSSRTiming(
      container,
      "ssr",
      engine,
      createRendererSSR(container, router, config),
    );
  }
  server.setSSRRender(pageRender);
  // After useRouter: no match → project `_404` (docs); skip /api /_ /assets.
  server.use(
    createNotFoundMiddleware(router, pageRender),
    undefined,
    "not-found",
  );

  if (plan.loadData) {
    server.use(
      createLoadDataMiddleware(container, router, config),
      DWEB_DATA_PATH,
      "load-data",
    );
  }

  if (!deps.skipClientScriptMiddleware) {
    if (plan.ensureClientBuild) {
      await registerClientScriptAndMaybeBuild(server, deps);
    } else if (plan.clientScript) {
      server.use(createClientScriptMiddleware(container, config));
    }
  }

  if (!isBuildMode()) {
    const msg = plan.mode === "csr"
      ? $tr("log.renderModeCsr")
      : plan.mode === "hybrid"
      ? $tr("log.renderModeHybrid")
      : plan.mode === "ssg"
      ? $tr("log.renderModeSsg")
      : $tr("log.renderModeSsr");
    renderLogger.debug(msg);
  }
}
