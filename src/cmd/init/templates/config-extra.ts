/**
 * init 配置模板补全：列出各模板尚未写出的可用 AppConfig 字段。
 * 全部以注释形式保留（不启用），不改变 init 生成项目的默认行为。
 */

import { $tr } from "../helpers.ts";

type ExtraLine = [desc: string | null, code: string | null];

export type ExtraProfile =
  | "web"
  | "common"
  | "api"
  | "console"
  | "multiWeb"
  | "multiApi"
  | "multiConsole"
  | "commonSingle";

function renderExtraLines(
  lines: ExtraLine[],
  indent: string,
  commented: boolean,
): string {
  const inCommented = indent.trimEnd().endsWith("//");
  const p = commented ? "// " : "";
  const out: string[] = [];
  for (let li = 0; li < lines.length; li++) {
    const [desc, code] = lines[li];
    if (desc) {
      // 说明注释若本身以 "//" 开头（块内已注释的字段说明），不再重复加前缀
      const d = "/** " + $tr("init.comments." + desc) + " */";
      // 说明注释与其代码行（或下一条代码行）对齐：
      // 代码行已注释时，说明注释也写成 // 注释，且 /** 与代码内容同列
      let ref = code;
      for (let j = li + 1; ref === null && j < lines.length; j++) {
        ref = lines[j][1];
      }
      const m = ref === null ? null : /^(\s*)\/\/(\s*)/.exec(ref);
      if (m) {
        // 代码内容所在列（相对代码行自身）
        const contentCol = m[1].length + 2 + Math.max(m[2].length, 1);
        if (commented) {
          out.push(
            indent + " ".repeat(m[1].length) + "//" +
              " ".repeat(contentCol - m[1].length - 2) + d,
          );
        } else if (inCommented) {
          // indent 本身以 "//" 结尾
          const base = indent.trimEnd();
          out.push(
            base + " ".repeat(Math.max(contentCol - 2, 1)) + d,
          );
        } else {
          // 代码行自带嵌套缩进（"//   x"）说明位于已注释的块内，说明注释同样写成 // 注释；
          // 否则字段在已启用的块内，说明注释与相邻 /** 注释同列
          if (m[2].length > 1) {
            out.push(
              indent + " ".repeat(m[1].length) + "//" +
                " ".repeat(contentCol - m[1].length - 2) + d,
            );
          } else {
            out.push(indent + " ".repeat(m[1].length) + d);
          }
        }
      } else if (ref !== null) {
        const before = ref.length - ref.trimStart().length;
        out.push(indent + " ".repeat(before) + d);
      } else {
        out.push(indent + d);
      }
    }
    if (code !== null) {
      // 代码行自带 "//" 时不再重复加注释前缀
      const dup = commented && code.startsWith("//");
      let c = code;
      let ind = indent;
      if (inCommented && c.trimStart().startsWith("//")) {
        // indent 已以 "//" 结尾，去掉代码行自带的 "//"（保留其前空格以维持缩进）
        const lead = c.length - c.trimStart().length;
        c = c.slice(0, lead) + c.trimStart().slice(2);
        if (!ind.endsWith(" ") && !c.startsWith(" ")) ind += " ";
      }
      out.push(ind + (dup ? "" : p) + c);
    }
  }
  return out.join("\n");
}

/** server 其余可选字段（放在已启用的 server 块内，字段本身注释） */
const EXTRA_SERVER: ExtraLine[] = [
  ["serverModeDesc", 'mode: "dev",'],
  [
    "serverOnListenDesc",
    "onListen: ({ host, port }) => { console.log(BT); },",
  ],
  [
    "serverOnErrorDesc",
    'onError: (error) => { console.error(error); return new Response("Error", { status: 500 }); },',
  ],
  ["serverDebugDesc", "debug: false,"],
  ["serverShutdownTimeoutDesc", "shutdownTimeout: 10000,"],
  ["serverLangDesc", 'lang: "en-US",'],
];

function serverLines(withInlineComments: boolean): ExtraLine[] {
  const out: ExtraLine[] = [];
  for (const [d, c] of EXTRA_SERVER) {
    let code = c!;
    if (code.includes("BT")) {
      code = "onListen: ({ host, port }) => { console.log(" + BT + "); },";
    }
    out.push([d, withInlineComments ? "// " + code : code]);
  }
  return out;
}

const BT = String.fromCharCode(96) + "http://" + "$" + "{host}:" + "$" +
  "{port}" + String.fromCharCode(96);

/** router 其余可选字段（router 块已启用，字段注释） */
const EXTRA_ROUTER: ExtraLine[] = [
  ["redirectsDesc", "// redirects: [],"],
  ["skipAppValidationDesc", "// skipAppValidation: false,"],
  ["routerMiddlewaresDesc", "// middlewares: [],"],
  ["routerApiOnlyDesc", "// apiOnly: false,"],
  ["routerDebugDesc", "// debug: false,"],
  ["routerLangDesc", '// lang: "en-US",'],
];

/** logger 其余可选字段（logger 块已启用，字段注释） */
function loggerLines(full: boolean): ExtraLine[] {
  const out: ExtraLine[] = [];
  if (full) {
    out.push(
      ["loggerColorDesc", "// color: true,"],
      ["loggerShowTimeDesc", "// showTime: true,"],
      ["loggerShowLevelDesc", "// showLevel: true,"],
      ["loggerTagsDesc", '// tags: ["app"],'],
    );
  }
  out.push(["loggerContextDesc", '// context: { app: "my-app" },']);
  if (full) {
    out.push(
      ["loggerFilterDesc", "// filter: {"],
      [null, '//   includeTags: ["app", "http"],'],
      [null, '//   excludeTags: ["debug"],'],
      [null, "// },"],
    );
  }
  out.push(["loggerSamplingDesc", "// sampling: { rate: 1 },"]);
  if (full) {
    out.push(["loggerMaxMessageLengthDesc", "// maxMessageLength: 32 * 1024,"]);
  }
  return out;
}

/** 多应用 web 覆盖的 render 块里缺少的字段 */
const EXTRA_RENDER_MULTI_WEB: ExtraLine[] = [
  ["loadCacheDesc", "// loadCache: false,"],
  ["ssrStreamDesc", "// ssr: { stream: false },"],
  ["ssgPreloadHtmlDesc", "// ssg: { preloadHtml: true },"],
  ["renderTransitionDesc", '// transition: "push",'],
  [null, '// transition: { type: "fade-shift", durationMs: 320 },'],
  ["renderLoadingDesc", "// loading: true,"],
  ["renderPreloadDesc", "// preload: true,"],
  [
    null,
    '// preload: { depth: 1, routes: ["/*"], exclude: ["/admin"], concurrency: 6 },',
  ],
  [
    "hydrationMismatchDesc",
    '// hydration: { mismatchMode: "continue", when: "idle" },',
  ],
];

export type ExtraSlot =
  | "server"
  | "serverAll"
  | "serverLang"
  | "router"
  | "routerNoRedirects"
  | "logger"
  | "loggerFull"
  | "pluginManager"
  | "renderMultiWeb"
  | "buildDevCache"
  | "socketPolling"
  | "socketPollingAndAllow"
  | "session";

/** 插入到已有配置块内部的注释字段 */
export function extraConfigFields(slot: ExtraSlot, indent: string): string {
  switch (slot) {
    case "server":
      return renderExtraLines(serverLines(true), indent, false);
    case "serverLang":
      return renderExtraLines(
        [["serverLangDesc", '// lang: "en-US",']],
        indent,
        false,
      );
    case "serverAll":
      return renderExtraLines(
        [
          ["serverHostDesc", '// host: "127.0.0.1",'],
          ["serverPortDesc", "// port: 8000,"],
          ...serverLines(true),
        ],
        indent,
        false,
      );
    case "router":
      return renderExtraLines(EXTRA_ROUTER, indent, false);
    case "routerNoRedirects":
      return renderExtraLines(EXTRA_ROUTER.slice(2), indent, false);
    case "logger":
      return renderExtraLines(loggerLines(true), indent, false);
    case "loggerFull":
      return renderExtraLines(loggerLines(false), indent, false);
    case "pluginManager":
      return renderExtraLines(
        [
          ["pluginResourceLimitsDesc", "//   resourceLimits: {},"],
        ],
        indent,
        false,
      );
    case "renderMultiWeb":
      return renderExtraLines(EXTRA_RENDER_MULTI_WEB, indent, false);
    case "buildDevCache":
      return [
        indent + "//   /** " + $tr("init.comments.buildDevCacheDesc") + " */",
        indent + "//   devCache: {",
        indent + "//     /** " +
        $tr("init.comments.buildDevCacheMaxCssRouteCacheSizeDesc") + " */",
        indent + "//     maxCssRouteCacheSize: 500,",
        indent + "//     /** " +
        $tr("init.comments.buildDevCacheMaxVersionMapSizeDesc") + " */",
        indent + "//     maxVersionMapSize: 2000,",
        indent + "//     /** " +
        $tr("init.comments.buildDevCacheEvictionBatchIntervalDesc") + " */",
        indent + "//     evictionBatchInterval: 50,",
        indent + "//   },",
      ].join("\n");
    case "socketPolling":
      return renderExtraLines(
        [
          ["socketPollingTimeoutDesc", "//     pollingTimeout: 60000,"],
        ],
        indent,
        false,
      );
    case "socketPollingAndAllow":
      return renderExtraLines(
        [
          ["socketAllowPollingDesc", "//     allowPolling: true,"],
          ["socketPollingTimeoutDesc", "//     pollingTimeout: 60000,"],
        ],
        indent,
        false,
      );
    case "session":
      return renderExtraLines(
        [
          ["sessionGenIdDesc", "//   genId: () => crypto.randomUUID(),"],
          ["sessionSecretDesc", '//   secret: "...",'],
        ],
        indent,
        false,
      );
  }
}

/** 其余顶层可用配置（全部注释） */
function extraTopLevelLines(profile: ExtraProfile): ExtraLine[] {
  const lines: ExtraLine[] = [];
  const add = (...ls: ExtraLine[]) => lines.push(...ls);
  const webLike = profile === "web" || profile === "common";
  const httpLike = webLike || profile === "api";
  const multi = profile === "multiWeb" || profile === "multiApi" ||
    profile === "multiConsole";

  if (multi && profile !== "multiWeb") {
    add(["upgradePromptDesc", "// upgradePrompt: true,"]);
  }
  if (multi) {
    add(["frameworkLanguage", '// language: "zh-CN",']);
  }
  if (profile === "commonSingle" || profile === "common") {
    add(["kindDesc", '// kind: "web",']);
  }
  if (profile === "common") {
    add(["upgradePromptDesc", "// upgradePrompt: true,"]);
  }

  if (profile === "api" || profile === "console") {
    add(["upgradePromptDesc", "// upgradePrompt: true,"]);
  }
  if (!webLike) add(["envPrefixDesc", '// envPrefix: "APP_",']);
  if (!httpLike) add(["hotReloadDesc", "// hotReload: true,"]);
  if (!webLike) {
    add(
      ["pluginManagerOptionsDesc", "// pluginManagerOptions: {"],
      ["pluginAutoActivateDesc", "//   autoActivate: false,"],
      ["pluginContinueOnErrorDesc", "//   continueOnError: true,"],
      ["pluginEnableHotReloadDesc", "//   enableHotReload: false,"],
      ["pluginHotReloadIntervalDesc", "//   hotReloadInterval: 1000,"],
      ["pluginResourceLimitsDesc", "//   resourceLimits: {},"],
      [null, "// },"],
    );
  } else {
    // resourceLimits 已插入 pluginManagerOptions 块
  }
  if (
    profile === "console" || multi || profile === "commonSingle"
  ) {
    add(["serverDesc", "// server: {"]);
    add(
      ["serverHostDesc", '//   host: "127.0.0.1",'],
      ["serverPortDesc", "//   port: 8000,"],
      ["serverDevHmrDesc", "//   dev: {"],
      [null, "//     hmr: {"],
      ["serverDevHmrEnabledDesc", "//       enabled: true,"],
      ["serverDevHmrPathDesc", '//       path: "/__hmr",'],
      [null, "//     },"],
      ["serverDevWatchDesc", "//     watch: {"],
      ["serverDevWatchPathsDesc", '//       paths: ["./src"],'],
      [
        "serverDevWatchIgnoreDesc",
        '//       ignore: ["node_modules", ".git", "dist"],',
      ],
      [null, "//     },"],
      [null, "//   },"],
    );
    for (const [d, c] of serverLines(false)) add([d, "//   " + c]);
    add([null, "// },"]);
  }
  if (profile === "commonSingle") {
    add(["loggerDesc", "// logger: {"]);
    add(
      ["loggerLevelDesc", '//   level: "info",'],
      ["loggerFormatDesc", '//   format: "text",'],
      ["loggerColorDesc", "//   color: true,"],
      ["loggerShowTimeDesc", "//   showTime: true,"],
      ["loggerShowLevelDesc", "//   showLevel: true,"],
      ["loggerTagsDesc", '//   tags: ["app"],'],
      ["loggerContextDesc", '//   context: { app: "my-app" },'],
      ["loggerSamplingDesc", "//   sampling: { rate: 1 },"],
      ["loggerMaxMessageLengthDesc", "//   maxMessageLength: 32 * 1024,"],
      [null, "// },"],
    );
  }
  if (profile === "commonSingle") {
    add(["routerDesc", "// router: {"]);
    add(
      ["routesDirDesc", '//   routesDir: "./src/routes",'],
      ["apiModeDesc", '//   apiMode: "action",'],
      ["redirectsDesc", "//   redirects: [],"],
      ["skipAppValidationDesc", "//   skipAppValidation: false,"],
      ["routerMiddlewaresDesc", "//   middlewares: [],"],
      ["routerApiOnlyDesc", "//   apiOnly: false,"],
      ["routerDebugDesc", "//   debug: false,"],
      ["routerLangDesc", '//   lang: "en-US",'],
      [null, "// },"],
    );
  }
  if (
    profile === "api" || profile === "console" || profile === "multiApi" ||
    profile === "multiConsole" || profile === "commonSingle"
  ) {
    add(["renderDesc", "// render: {"]);
    add(
      ["renderEngineDesc", '//   engine: "view",'],
      ["renderModeDesc", '//   mode: "hybrid",'],
      ["renderDebugDesc", "//   debug: false,"],
      ["loadCacheDesc", "//   loadCache: false,"],
      [null, "//   ssr: { hydrate: true, stream: false },"],
      [
        null,
        '//   ssg: { outputDir: "dist/static", routes: ["/"], hydrate: true, preloadHtml: true },',
      ],
      [
        "dynamicRoutesSupport",
        '//   ssg: { dynamicRoutes: { "/user/[id]": ["1", "2", "3"] } },',
      ],
      ["renderTransitionDesc", '//   transition: "push",'],
      [null, '//   transition: { type: "fade-shift", durationMs: 320 },'],
      ["renderLoadingDesc", "//   loading: true,"],
      ["renderPreloadDesc", "//   preload: true,"],
      [
        null,
        '//   preload: { depth: 1, routes: ["/*"], exclude: ["/admin"], concurrency: 6 },',
      ],
      [
        "hydrationMismatchDesc",
        '//   hydration: { mismatchMode: "continue", when: "idle" },',
      ],
      [null, "// },"],
    );
  }
  if (
    profile === "console" || profile === "multiConsole" ||
    profile === "commonSingle"
  ) {
    add(["buildDesc", "// build: {"]);
    add([null, "//   server: { useNativeCompile: false },"]);
    add(
      ["buildDevCacheDesc", "//   devCache: {"],
      [null, "//     maxCssRouteCacheSize: 500,"],
      [null, "//     maxVersionMapSize: 2000,"],
      [null, "//     evictionBatchInterval: 50,"],
      [null, "//   },"],
      [null, "// },"],
    );
  }
  if (!webLike) {
    add(
      ["securityHeadersDesc", "// securityHeaders: false,"],
      [
        null,
        '// securityHeaders: { enabled: true, contentSecurityPolicy: "default-src \'self\'", frameOptions: "SAMEORIGIN", referrerPolicy: "strict-origin-when-cross-origin", permissionsPolicy: "camera=(), microphone=()", headers: {} },',
      ],
    );
  } else {
    add([
      "securityHeadersFieldsDesc",
      '// securityHeaders: { enabled: true, frameOptions: "SAMEORIGIN", referrerPolicy: "strict-origin-when-cross-origin", permissionsPolicy: "camera=(), microphone=()", headers: {} },',
    ]);
  }
  if (!httpLike) {
    add([
      "corsDesc",
      '// cors: { origin: ["https://app.example.com"], credentials: true },',
    ]);
  }
  add([
    "corsFieldsDesc",
    '// cors: { methods: ["GET", "POST"], allowedHeaders: ["Content-Type"], exposedHeaders: [], maxAge: 86400 },',
  ]);
  if (!webLike) {
    add(
      ["compressionDesc", "// compression: false,"],
      [
        "compressionThresholdDesc",
        "// compression: { threshold: 1024, enableBrotli: true },",
      ],
    );
  }
  add(["compressionFieldsDesc", "// compression: { level: 6 },"]);
  if (!httpLike) add(["rateLimitDesc", "// rateLimit: false,"]);
  add([
    "rateLimitFieldsDesc",
    "// rateLimit: { windowMs: 60_000, max: 120, skipSuccessfulRequests: false, skipFailedRequests: false, trustProxy: false },",
  ]);
  if (!httpLike) add(["csrfDesc", "// csrf: false,"]);
  add([
    "csrfFieldsDesc",
    '// csrf: { cookieName: "csrf_token", headerName: "x-csrf-token", fieldName: "_csrf" },',
  ]);
  add(
    ["trustProxyDesc", "// trustProxy: false,"],
    ["allowBrotliRequestEncodingDesc", "// allowBrotliRequestEncoding: false,"],
  );
  if (!webLike) add(["metricsDesc", "// metrics: true,"]);
  add([
    "metricsFieldsDesc",
    '// metrics: { endpoint: "/metrics", includePercentiles: true, maxSamples: 1000 },',
  ]);
  if (!webLike) {
    add(
      [
        "onRequestEndDesc",
        "// onRequestEnd: ({ path, method, status, durationMs }) => {},",
      ],
      [
        "onSSREndDesc",
        "// onSSREnd: ({ path, mode, engine, durationMs, ok }) => {},",
      ],
    );
  }
  if (!httpLike) add(["uploadDesc", "// upload: true,"]);
  add([
    "uploadFieldsDesc",
    '// upload: { basePath: "/ui-view-upload", localDir: "./uploads", publicFileBasePath: "/ui-view-upload/file", requireAuth: true, maxFileSize: 100 * 1024 * 1024, maxPartSize: 8 * 1024 * 1024, allowedMimeTypes: ["image/png"], pathPrefix: "", verifyContentAfterComplete: false, sessionTtlMs: 3600_000, virusScan: false },',
  ]);
  if (!webLike) {
    add(
      ["databaseDesc", "// database: {"],
      [
        null,
        '//   default: { adapter: "sqlite", connection: { filename: "./data.db" } },',
      ],
      ["databaseConnectionsDesc", "//   connections: {},"],
      ["databaseManagerOptionsDesc", "//   managerOptions: {},"],
      [null, "// },"],
    );
  }
  if (profile !== "console") {
    add(["consoleOptionsDesc", "// console: { slim: true },"]);
  }
  if (!webLike) {
    add(
      ["socketDesc", "// socket: {"],
      ["socketAdapterDesc", '//   adapter: "socketio",'],
      ["socketConfigDesc", "//   config: {"],
      ["socketPathDesc", '//     path: "/socket.io/",'],
      ["socketAllowCorsDesc", "//     allowCORS: true,"],
      ["socketPingTimeoutDesc", "//     pingTimeout: 20000,"],
      ["socketPingIntervalDesc", "//     pingInterval: 25000,"],
      ["socketPollingTimeoutDesc", "//     pollingTimeout: 60000,"],
      ["socketAllowPollingDesc", "//     allowPolling: true,"],
      [null, "//   },"],
      [null, "// },"],
      [
        null,
        '// socket: { adapter: "websocket", config: { path: "/ws", pingTimeout: 60000, pingInterval: 30000 } },',
      ],
    );
  }
  add([
    "cookieSecretDesc",
    '// cookie: { secret: "replace-with-a-random-string-of-at-least-32-chars" },',
  ]);
  if (!webLike) {
    add(
      ["sessionDesc", "// session: {"],
      [
        "sessionStoreDesc",
        '//   store: createFileStore(await getDreamerDwebCacheDir(), "sessions"),',
      ],
      ["sessionNameDesc", '//   name: "sid",'],
      ["sessionMaxAgeDesc", "//   maxAge: 86400,"],
      ["sessionAutoSaveDesc", "//   autoSave: true,"],
      ["sessionGenIdDesc", "//   genId: () => crypto.randomUUID(),"],
      ["sessionSecretDesc", '//   secret: "...",'],
      [null, "// },"],
    );
  }
  if (!(webLike || profile === "console" || profile === "multiConsole")) {
    add(["pluginsDesc", "// plugins: [],"]);
  }
  if (!(webLike || profile === "console" || profile === "multiConsole")) {
    add(["middlewaresDesc", "// middlewares: [],"]);
  }
  return lines;
}

/** 追加到配置对象末尾的「其余可用配置」注释块 */
export function extraAvailableConfigBlock(
  profile: ExtraProfile,
  indent = "  ",
): string {
  return indent + "// ========== " +
    $tr("init.comments.sectionOtherAvailable") + " ==========\n" +
    renderExtraLines(extraTopLevelLines(profile), indent, true);
}
