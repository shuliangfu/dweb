# AppConfig 完整配置示例

> 📖 [English](../en-US/APP_CONFIG.md) | 中文

本文档基于 `@dreamer/dweb` 的 `AppConfig` 类型定义与 README
文档，提供一份完整的配置示例，涵盖所有常用配置项。

## 一、AppConfig 结构概览

`AppConfig` 是 dweb 框架的应用配置接口，包含以下主要模块：

| 配置项                       | 类型                          | 说明                                                                                                                                                                                                                                                                                                                                                                                      |
| ---------------------------- | ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`                       | string                        | 应用名称                                                                                                                                                                                                                                                                                                                                                                                  |
| `kind`                       | `"web" \| "api" \| "console"` | 应用种类（顶层字段，与 `name` 同级）。缺省 **`web`**。`api`：纯 HTTP API，跳过客户端构建与 HTML 壳，handler 直接放在 `routes/`；`console`：CLI，不 listen HTTP，用 `dweb-cli run <route>/<action>` 执行。同一项目里的 Web 或 API 处理函数可以用 `ctx.app.console.run` 执行这些路由，不必启动 CLI                                                                                          |
| `version`                    | string                        | 应用版本（开启 `upgradePrompt` 时作为升级比较的唯一依据）                                                                                                                                                                                                                                                                                                                                 |
| `language`                   | AppLanguage                   | 框架语言（zh-CN、en-US、ja-JP、ko-KR、es-ES、pt-BR、id-ID、de-DE、fr-FR；影响 CLI、日志、错误消息等；<br/>默认自动检测环境变量 LANGUAGE/LC_ALL/LANG，否则 en-US）                                                                                                                                                                                                                         |
| `envPrefix`                  | string                        | 环境变量前缀                                                                                                                                                                                                                                                                                                                                                                              |
| `hotReload`                  | boolean                       | 是否启用热重载                                                                                                                                                                                                                                                                                                                                                                            |
| `pluginManagerOptions`       | PluginManagerOptions          | 插件管理器选项（autoActivate、continueOnError、enableHotReload 等）                                                                                                                                                                                                                                                                                                                       |
| `server`                     | ServerOptions                 | 服务器配置                                                                                                                                                                                                                                                                                                                                                                                |
| `router`                     | RouterOptions                 | 路由配置                                                                                                                                                                                                                                                                                                                                                                                  |
| `render`                     | object                        | 渲染配置（`engine`、`mode`、`debug`、`loadCache`、`ssr`、`ssg`、`hydration`、`transition`、`loading`；`loading` 控制 CSR 全屏加载遮罩 `#dweb-loading-overlay`，默认关闭。详见下文渲染相关小节与 [View 视图模板引擎](#view-视图模板引擎)）                                                                                                                                                 |
| `build`                      | BuildAppConfig                | 构建配置                                                                                                                                                                                                                                                                                                                                                                                  |
| `logger`                     | LoggerConfig                  | 日志配置                                                                                                                                                                                                                                                                                                                                                                                  |
| `securityHeaders`            | boolean \| object             | 安全响应头；**非 dev 默认开**；`false` 逃生；`true`/对象启用；CSP 仍须显式（见 [PRODUCTION_CHECKLIST](./PRODUCTION_CHECKLIST.md)）                                                                                                                                                                                                                                                        |
| `cors`                       | boolean \| CorsOptions        | **可选** CORS；默认关闭。`true` ⇒ `origin: "*"`（非 dev 警告）；生产请用白名单。会桥接到未配置 `socket.cors` 的 Socket.IO                                                                                                                                                                                                                                                                 |
| `onRequestEnd`               | `(info) => void`              | **可选** 请求结束钩子（path/method/status/durationMs）；插件亦可实现同名钩子                                                                                                                                                                                                                                                                                                              |
| `compression`                | boolean \| object             | **可选** 响应压缩 gzip/br；**非 dev 默认开启**（`false` 可关）；dev 默认关                                                                                                                                                                                                                                                                                                                |
| `csrf`                       | boolean \| object             | 启用 `session` 时自动开 CSRF（`@dreamer/middlewares` double-submit cookie）；`csrf: false` 可关；未启用 session 时默认关；`true`/对象显式开或透传                                                                                                                                                                                                                                         |
| `upload`                     | boolean \| object             | **opt-in** `@dreamer/upload@^2`；默认 `requireAuth: true`（须 authenticate 或显式 false）；见下文                                                                                                                                                                                                                                                                                         |
| `onSSREnd`                   | function                      | SSR／Hybrid／SSG 渲染结束钩子（耗时观测）                                                                                                                                                                                                                                                                                                                                                 |
| `rateLimit`                  | boolean \| object             | 简易限流；**非 dev 默认开**（库默认 60s/100）；`false` 逃生。静态资源与 `/health` 不计数；HTML、`/__data`、`/api` 仍计数                                                                                                                                                                                                                                                                  |
| `trustProxy`                 | boolean                       | 是否信任转发头；**默认 false**。仅在会剥离伪造头的反向代理后开启                                                                                                                                                                                                                                                                                                                          |
| `allowBrotliRequestEncoding` | boolean                       | 是否允许入站 `Content-Encoding: br`；**默认 false**（415）。与响应压缩 `enableBrotli` 无关                                                                                                                                                                                                                                                                                                |
| `metrics`                    | boolean \| object             | **可选** Prometheus 风格 `/metrics`（`@dreamer/middlewares`）；默认关闭；与 `onRequestEnd` 互补                                                                                                                                                                                                                                                                                           |
| `upgradePrompt`              | boolean                       | **可选** 升级提示，**默认关闭**。仅生产环境生效，开发环境即使开启也不启用。`true` 时使用本表的 `version` 字段，经 SSE `GET /__version/stream` 通知已打开的页面；线上版本大于 localStorage 键 `dweb:app-version` 中的记录时，提示用户确认后强制刷新。`kind: "api"` / `"console"` 不生效。未填写 `version` 时即使开启也不启用。                                                             |
| `database`                   | DatabaseAppConfig             | 数据库配置                                                                                                                                                                                                                                                                                                                                                                                |
| `console`                    | `{ slim?: boolean }`          | Console 专有（`kind: "console"`）。`slim: true` 跳过 banner / HTTP 中间件管理器以加速 `dweb-cli run` 冷启动（仍加载 plugins/logger/DB）；可用 `DWEB_CONSOLE_SLIM=1` 覆盖。中间件和插件使用与 HTTP 应用相同的顶层 `middlewares` / `plugins` 字段。                                                                                                                                         |
| `socket`                     | SocketConfig                  | 实时通信配置（type: socketio 或 websocket）                                                                                                                                                                                                                                                                                                                                               |
| `cookie`                     | `{ secret?: string }`         | Cookie 签名密钥。生产启用 `session` 时 `secret` 必填且不少于 32 个字符；开发可不设                                                                                                                                                                                                                                                                                                        |
| `session`                    | SessionOptions                | 会话配置（@dreamer/session）：store 必填；可选 name、maxAge、cookie、autoSave、genId；生产须配 `cookie.secret`，并默认开 CSRF；cookie 选项在设置 session Cookie 时由中间件应用；启用后可用 ctx.session                                                                                                                                                                                    |
| `plugins`                    | Array                         | 插件列表。`kind: "console"` 时，`console/config`（以及 `console/main.ts` 里 `new App({ plugins })` 或 `app.registerPlugin`）声明的插件会在 `dweb-cli run` 时生效。插件可通过 `console.routesDir`（默认 `"routes"`，可改；相对路径用 `console.baseDir` 解析）或 `console.command` 提供命令行。可选 `console.basePath` 作为命令路径前缀。与宿主路由重名时宿主优先。不走 HTTP 的 `onRoute`。 |
| `middlewares`                | Array                         | 中间件列表。`kind: "console"` 时按 Console 中间件执行（不是 HTTP 链），与 `console/main.ts` 的 `app.use()`、全局 `console/middlewares/`、以及目录级 `routes/…/_middleware.ts` 一起对 `dweb-cli run` 生效。                                                                                                                                                                                |

`upgradePrompt` 使用上面的 `version` 字段。未开启、处于开发环境，或 `version`
未填写／为空时，不注册 `/__version` 接口，也不向页面注入监视脚本。生产发版时把
`version` 加一档即可。客户端把已确认的版本直接记在 localStorage 键
`dweb:app-version`。首次访问没有该键时只静默写入当前版本，不比较、不弹层；之后有缓存了再比较版本。要复测
可把该键改成更旧的版本（例如 `0.0.0`）。`init` 生成的 `config/main.ts` 里已写上
`// upgradePrompt: true,`，需要时取消注释即可。除升级提示外，文件路由也可
`return sse()` 向客户端推送自定义事件，见
[README — 文件路由 SSE](./README.md#文件路由-sse)。

---

## 1.1 计划任务（Cron，可选）

计划任务**不是** `AppConfig` 顶层字段。在 **`plugins`** 中加入
`@dreamer/plugins` 的 **`scheduledPlugin`** 即可。详见
[plugins 文档](../../../plugins/docs/zh-CN/README.md)（计划任务相关章节）。

---

## 二、完整配置示例

### 单应用模式（config/main.ts）

```typescript
import type { AppConfig } from "jsr:@dreamer/dweb";

/**
 * 单应用完整配置示例
 * 适用于 src/main.ts 单入口场景
 */
const config: AppConfig = {
  // ========== 基础信息 ==========
  name: "my-app",
  /** 应用种类：web（默认）| api（纯 API）| console（CLI）；缺省 web */
  kind: "web",
  version: "1.0.0",
  /** 升级提示，默认关闭。需要时取消下一行注释；发版时把 version 加一档 */
  // upgradePrompt: true,
  /** 框架语言（zh-CN、en-US、ja-JP 等），影响 CLI、日志、错误消息等；不设置则自动检测环境变量 */
  language: "zh-CN",

  // ========== 配置目录 ==========
  /** 环境变量前缀，如 APP_ 则读取 APP_PORT、APP_HOST 等 */
  envPrefix: "APP_",
  /** 是否启用热重载（开发环境默认 true） */
  hotReload: true,

  /** 插件管理器选项（可选） */
  pluginManagerOptions: {
    autoActivate: false,
    continueOnError: true,
    enableHotReload: false,
    hotReloadInterval: 1000,
  },

  // ========== 服务器配置 ==========
  server: {
    /** 端口号 */
    port: 3000,
    /** 主机名，0.0.0.0 表示监听所有网卡 */
    host: "0.0.0.0",
    /** 服务器模式：dev | prod */
    mode: "dev",
    /** 监听成功回调 */
    onListen: ({ host, port }) => {
      console.log(`Server listening on http://${host}:${port}`);
    },
    /** 错误处理函数 */
    onError: (error) => {
      console.error(error);
      return new Response("Internal Server Error", { status: 500 });
    },
    /** 是否启用调试日志 */
    debug: false,
    /** 优雅关闭超时（毫秒） */
    shutdownTimeout: 10000,
    /** 开发工具配置（仅 dev 模式） */
    dev: {
      hmr: { enabled: true, path: "/__hmr" },
      watch: { paths: ["./src"], ignore: ["node_modules"] },
    },
  },

  // ========== 路由配置 ==========
  router: {
    /** 路由文件目录 */
    routesDir: "./src/routes",
    /** API 路由形式：restful | action */
    apiMode: "restful",
    /** 重定向配置 */
    redirects: [
      { source: "/old", destination: "/new", permanent: true },
      {
        source: "/user/:id/old",
        destination: "/user/:id/new",
        statusCode: 302,
      },
    ],
    /** 是否跳过 _app 验证 */
    skipAppValidation: false,
  },

  // ========== 渲染配置 ==========
  render: {
    /** 是否启用渲染调试日志（开发模式默认 true） */
    debug: false,
    /** 模板引擎：preact | react | view */
    engine: "preact",
    /** 渲染模式：ssr | csr | ssg | hybrid */
    mode: "hybrid",
    /** SSR 配置（mode 为 ssr 时生效）。hydrate：是否启用客户端激活，默认 true。 */
    ssr: {
      hydrate: true,
      /** 流式 SSR，默认 false；仅 engine: "view" 生效。 */
      // stream: false,
    },
    /** SSG 配置（mode 为 ssg 时生效） */
    ssg: {
      outputDir: "dist/static",
      routes: ["/", "/about"],
      dynamicRoutes: { "/user/[id]": ["1", "2", "3"] },
      /** 预渲染 HTML 是否启用客户端激活，默认 true。 */
      hydrate: true,
      /** 启动时预读 HTML 到内存。true 用默认阈值；或 { maxPages, maxSizeMb }（默认约 200 页、10 MB）。 */
      // preloadHtml: true,
    },
    /**
     * 仅 View：整页水合错位策略（Hybrid/SSR）。
     * 未设置 = 清空再 mount（与今日默认一致）。React/Preact 不支持 / 忽略。
     * continue | assert → view hydrate；remount → 清空再 mount。
     */
    /** 客户端路由切页共用效果；页面可 export const transition 覆盖。见「客户端页面切换效果」。 */
    // transition: "push",
    // transition: { type: "circular-reveal", durationMs: 420, origin: "50% 50%" },
    // hydration: { mismatchMode: "continue", when: "idle" },
    /** 页面 load() 结果短期内存缓存，默认关闭；true 或 { ttlMs }（默认 1s）。仅适合匿名只读页。 */
    // loadCache: false,
    /** CSR 全屏加载遮罩 #dweb-loading-overlay，默认关闭；true 才显示，开启后 _loading.tsx 才生效。见「CSR 加载状态」。 */
    // loading: true,
    /** CSR 路由页面模块预加载，默认关闭；true 开启并预加载其余全部页面。写成对象时 routes 必须写；没写的 depth、exclude、concurrency 都不限制。见「CSR 页面预加载」。 */
    // preload: true,
    // preload: { depth: 1, routes: ["/*"], exclude: ["/admin"], concurrency: 6 },
  },

  // ========== 构建配置 ==========
  build: {
    /** 服务端构建（entry/output 可选，框架可自动推断） */
    server: {
      entry: "src/main.ts",
      output: "dist",
      target: "deno",
      compile: {
        minify: true,
        sourcemap: true,
        platform: ["linux", "darwin", "windows"],
        standalone: false,
      },
      external: ["tailwindcss", "lightningcss"],
      externalNpm: true,
      useNativeCompile: false,
      excludePaths: ["node_modules", ".bun/install"],
      debug: false,
    },
    /** 客户端构建 */
    client: {
      entry: "src/routes/_client.dep.tsx",
      output: "dist/client",
      engine: "preact",
      bundle: {
        minify: true,
        sourcemap: true,
        splitting: true,
        format: "esm",
      },
      html: {
        template: "src/index.html",
        title: "My App",
      },
      sourcemap: true,
      debug: false,
    },
    /** 资源处理 */
    assets: {
      css: { extract: true, minify: true, autoprefix: true },
      images: { compress: true, format: "webp" },
      publicDir: "public",
      assetsDir: "assets",
    },
    /** 构建选项 */
    build: {
      mode: "prod",
      clean: true,
      cache: true,
      incremental: true,
      silent: false,
      logLevel: "info",
    },
    /** 开发态缓存调优，不设置则用框架默认值。 */
    // devCache: {
    //   maxCssRouteCacheSize: 500, // CSS 路由模块缓存最大条目数（默认 500）
    //   maxVersionMapSize: 2000, // 模块版本 map 最大条目数（默认 2000）
    //   evictionBatchInterval: 50, // 模块版本 map 淘汰触发间隔（默认 50）
    // },
  },

  // ========== 日志配置 ==========
  logger: {
    level: "info",
    format: "text",
    color: true,
    showTime: true,
    showLevel: true,
    tags: ["app"],
    /** output.console：true | false | "auto"（auto 表示按 TTY 自动选择：有 TTY 打控制台，无 TTY 写文件） */
    output: {
      console: "auto",
      file: {
        path: "./logs/app.log",
        rotate: true,
        strategy: "size",
        maxSize: 10 * 1024 * 1024,
        maxFiles: 5,
      },
    },
    filter: {
      includeTags: ["app", "http"],
      excludeTags: ["debug"],
    },
    maxMessageLength: 32 * 1024,
  },

  // ========== 数据库配置（dweb 已内置 @dreamer/database，配置后即可使用） ==========
  database: {
    default: {
      adapter: "postgresql",
      connection: {
        host: "localhost",
        port: 5432,
        database: "mydb",
        username: "user",
        password: "password",
      },
    },
    connections: {
      read: {
        adapter: "postgresql",
        connection: {
          host: "read-db.example.com",
          port: 5432,
          database: "mydb",
          username: "user",
          password: "password",
        },
      },
      // MongoDB 副本集示例（可选）
      mongodb: {
        adapter: "mongodb",
        connection: {
          host: "localhost",
          port: 27017,
          database: "mydb",
          username: "user",
          password: "password",
          authSource: "admin",
        },
        mongoOptions: {
          replicaSet: "rs0",
          directConnection: true,
          serverSelectionTimeoutMS: 30000,
          connectTimeoutMS: 5000,
          maxPoolSize: 10,
          minPoolSize: 2,
        },
      },
    },
    managerOptions: {},
  },

  // ========== 实时通信配置（dweb 已内置，adapter 为 socketio 或 websocket 时启用） ==========
  // Socket.IO 示例
  socket: {
    adapter: "socketio",
    config: {
      path: "/socket.io/",
      allowCORS: true,
      pingTimeout: 20000,
      pingInterval: 25000,
      transports: ["websocket", "polling"],
      allowPolling: true,
      pollingTimeout: 60000,
      debug: false,
    },
  },
  // WebSocket 示例（二选一）
  // socket: {
  //   adapter: "websocket",
  //   config: {
  //     path: "/ws",
  //     pingTimeout: 60000,
  //     pingInterval: 30000,
  //     debug: false,
  //   },
  // },

  // ========== 会话配置（可选；@dreamer/session；配置后 load()、API、中间件中可用 ctx.session） ==========
  // 生产必须配置 cookie.secret（≥32 字符）；未写的 cookie 标志默认 secure + sameSite: "strict"；CSRF 自动开启
  // cookie: { secret: "replace-with-a-random-string-of-at-least-32-chars" },
  // session: {
  //   store: createFileStore(await getDreamerDwebCacheDir(), "sessions"), // store 必填
  //   name: "sid",
  //   maxAge: 86400,
  //   cookie: { path: "/", httpOnly: true, secure: true, sameSite: "strict" },
  //   autoSave: true,
  // },
  // csrf: false, // 纯 API 或不需要 Cookie 时关闭

  // ========== 安全与观测（可选；默认值见「一、AppConfig 结构概览」与下文「嵌套配置字段一览」） ==========
  // securityHeaders: false, // 非 dev 默认开低破坏安全头；false 显式关闭
  // securityHeaders: { contentSecurityPolicy: "default-src 'self'" },
  // cors: { origin: ["https://app.example.com"], credentials: true }, // 默认关；生产用白名单
  // compression: false, // 非 dev 默认开
  // rateLimit: { windowMs: 60_000, max: 120 }, // 非 dev 默认开
  // trustProxy: false, // 默认 false；仅在会剥离伪造转发头的反向代理后开启
  // allowBrotliRequestEncoding: false, // 默认 false，入站 Content-Encoding: br 返回 415
  // metrics: true, // 默认关；Prometheus 风格 /metrics
  // upload: { localDir: "./uploads", requireAuth: true }, // 默认不挂载
  // onRequestEnd: ({ path, method, status, durationMs }) => {},
  // onSSREnd: ({ path, mode, engine, durationMs, ok }) => {},
  // console: { slim: true }, // 仅 kind: "console"；冷启动精简

  // ========== 插件列表 ==========
  // 插件只需实现 name、version，可选实现事件钩子（onInit、onRequest、onResponse 等）
  // 框架通过 PluginManager 管理 install/activate 生命周期，插件无需实现这些方法
  plugins: [
    // 字符串路径形式（从文件加载，需 export default 或 export const plugin）
    "./plugins/auth-plugin.ts",
    // 插件对象形式（实现 Plugin 接口）
    {
      name: "custom-plugin",
      version: "1.0.0",
      dependencies: [],
      config: { enabled: true },
      async onInit(container) {
        // 应用初始化完成时调用
      },
      async onRequest(ctx, container) {
        // 请求处理前调用，可返回 Response 短路后续处理
      },
    },
  ],

  // ========== 中间件列表 ==========
  middlewares: [
    // 函数形式（需提供 name 以便合并时识别）
    {
      middleware: async (_req, _res, next) => {
        console.log("Request received");
        await next();
      },
      name: "request-logger",
    },
    // 路径形式
    "./middlewares/cors.ts",
    // 带条件
    {
      middleware: "./middlewares/auth.ts",
      condition: (req) => req.url.startsWith("/admin"),
      name: "admin-auth",
    },
  ],
};

export default config;
```

**`logger`**：上文根配置 **`logger`** 为 **`LoggerConfig`**，作用于整应用（HTTP
栈、框架日志等）。

---

### 渲染引擎选项

`config.render.engine` 支持三种取值：

- **`"view"`**（推荐）：Dweb 自有的 **View
  视图模板引擎**（`@dreamer/view`）。轻量、无虚拟 DOM、基于 signal
  的细粒度更新，完整支持 SSR、SSG、CSR、hybrid。详情查看
  https://github.com/shuliangfu/view 。详见下文
  [View 视图模板引擎](#view-视图模板引擎)。
- **`"preact"`**：轻量级 React 兼容库；示例中常用默认。
- **`"react"`**：完整 React；设置 `engine: "react"` 并确保依赖中已加入 React。

三种引擎均支持 `mode: "ssr" | "csr" | "ssg" | "hybrid"`。

---

### SSR/SSG 客户端激活

当 `render.mode` 为 `ssr` 或 `ssg`
时，可通过以下配置控制是否启用**客户端激活**（向页面注入 `globalThis.__DATA__`
与客户端脚本，使当前页在加载后变为可交互，如计数器、点击事件，且不启用客户端路由）。

- **`render.loadCache`**（默认 **关闭**）：SSR 页面 `load()` 结果短期内存缓存。\
  `true` 或 `{ ttlMs }` 才开启。Key 仅含 URL+params、**不含
  session**，勿对个性化页面开启。
- **`render.ssr.hydrate`**（默认 `true`）：当 `mode` 为 `ssr` 时，为 `true`
  则服务端在 HTML 中注入 hydration 数据与 `_client.js`，客户端仅对当前页做
  hydrate，链接点击走整页跳转（不做 SPA 路由）。设为 `false` 则仅输出服务端
  HTML，不注入客户端脚本。
- **`render.ssr.stream`**（默认 `false`）：流式 SSR。仅 `engine: "view"` 生效；
  当前实现在 **dev** 下走 `ReadableStream`；生产若需 asset-manifest 路径重写会
  回退为缓冲字符串路径。非 Suspense 选择性流式。
- **`render.ssg.hydrate`**（默认 `true`）：当 `mode` 为 `ssg` 时，为 `true`
  则构建后为每份预渲染 HTML 注入 hydration 数据与 `_client.js`，页面在浏览器中可
  hydrate。设为 `false` 则仅输出静态 HTML。
- **`render.hydration.mismatchMode`**（`"continue" | "assert" | "remount"`，**仅
  View**）：整页 Hybrid/SSR 水合错位策略。会注入
  `globalThis.__DWEB_MISMATCH_MODE__`。
  - **未设置**：dweb 客户端仍 **清空再 mount**（与历史默认一致）；若走
    `@dreamer/render` 的 `hydrate()` 且未透传该字段，render 1.4 库默认显式
    `continue`（2.x 容忍）。
  - **view 3.0 引擎本身**（省略 mismatchMode 时）：**dev → `assert`／生产 →
    `remount`**。要恢复 2.x「错位继续」须在 AppConfig **显式**
    `hydration: { mismatchMode: "continue" }`。
  - `continue`／`assert`：走 view `hydrate` 复用 SSR DOM；`remount`：清空再
    mount。
  - **React／Preact 不支持**（忽略）。
- **`render.hydration.when`**（`"load" | "idle" | "visible" | "interaction"`，
  **仅 View**）：整页根（含布局）调用 view `hydrate` 的时机。SSR、hybrid、SSG
  都会注入 `globalThis.__DWEB_HYDRATE_WHEN__`。省略或非法值不注入，仍立刻水合。
  只有 `mismatchMode` 为 `continue` 或 `assert`（复用服务端 DOM）时才会把 `when`
  传给 `hydrate`。`load` 也是立刻水合。**React／Preact 忽略该字段。**

两选项均依赖客户端使用 `@dreamer/router@^1.0.10`（由生成代码引入），以便在启用
hydrate 时链接使用整页跳转而非客户端路由。

---

### CSR 加载状态（`render.loading`、`_loading`）

全屏加载遮罩 `#dweb-loading-overlay` 由 `render.loading`
控制，**默认关闭**（未设置即为关闭）。

- `render.loading` 未设置或为 `false`：CSR 首屏 HTML 不输出
  `#dweb-loading-overlay` 和对应的 loading 样式，客户端切页也不创建这个遮罩；
  `routes/_loading.tsx` 和各级目录下的 `_loading.tsx` 都不生效。
- `render.loading: true`：CSR 首屏和客户端切页显示
  `#dweb-loading-overlay`，默认居中显示转圈。页面切换动画期间仍按现有逻辑不显示
  loading。

```ts
render: {
  mode: "csr",
  loading: true,
},
```

`#app` 里不再放 `.dweb-loading` 占位。

开启后，可以用 `_loading` 覆盖这个遮罩的内容：

- `routes/_loading.tsx`：根级自定义加载
- 目录级 `_loading.tsx`：`routes` 下任意多层目录都可以放 `_loading.tsx`，例如
  `routes/a/b/c/_loading.tsx`。查找时从当前路由所在目录开始逐级向上直到
  `routes/`，就近的文件生效，层数不设上限。

也支持 `.jsx`、`.ts`、`.js`。没有 `_loading` 时使用框架默认转圈。

### CSR 页面预加载（`render.preload`）

客户端路由页面模块预加载由 `render.preload`
控制，**默认关闭**（未设置即为关闭）。

- `render.preload` 未设置或为 `false`：与现在完全一样，不发预加载请求。
- `render.preload: true`：等**当前首屏页面打开完成**之后，再并发预加载其他所有可客户端加载的路由页面模块（`ROUTE_LOADERS`
  / 路由 chunk）。不会请求 `/__data`，也不会预渲染或替换当前页
  DOM。动态路由在没有具体参数时仍预加载其路由模块。跳过当前页与
  API；预加载失败不影响当前页面。全量行为包含 `_404` / `_500`（若存在）。
- `render.preload: { ... }`：写成对象时，`routes` 必须写。没有 `routes`
  的对象不开启预加载。没写的 `depth`、`exclude`、`concurrency`
  都不限制。可用字段：
  - `depth`：可选。不写则不限制层级。按路由表路径的段数限制层级。`/` 为
    0，`/about` 为 1，`/docs/a` 为 2，`/a/b/c` 为 3。`depth: 1` 只保留段数 ≤ 1
    的路由（含首页）。
  - `routes`：对象形式必填。要预加载的路径列表。元素可以是精确路径、段通配符或正则。匹配针对**路由表里的
    path**（如 `/user/[id]`），不是某次请求的具体参数。
  - `exclude`：可选。不写则不排除。排除列表，写法与 `routes` 相同（路径 / 通配符
    / 正则），最后从结果中去掉。
  - `concurrency`：同时预加载的模块数上限。不写则不限制。

通配符 `*` 只匹配**一个**路径段：

- `/` 只表示首页；`/*` 表示**全部**路由（与 `/` 不同）。
- `/docs/*` 匹配 `/docs/a`，不匹配 `/docs`，也不匹配 `/docs/a/b`。
- `/docs/*/index` 匹配 `/docs/a/index`；`/docs/*/*` 匹配 `/docs/a/b`。

`depth` 与 `routes` 同时写时取交集；不写 `depth` 时只按 `routes`（以及写了的
`exclude`）筛选。使用了 `depth` / `routes` / `exclude` 这类路径筛选时，`_404` /
`_500` **不会**自动加入，除非 `routes` 明确包含它们（如 `"/_404"` 或
`"_404"`）。

首屏以应用打开后的当前页为准（不一定是 `/`）；当前页始终跳过。

```ts
render: {
  mode: "csr",
  // preload: true,
  preload: {
    depth: 1,
    routes: ["/", "/about", "/docs/*", /^\/help/],
    exclude: ["/admin", "/admin/*"],
    concurrency: 6,
  },
},
```

### 客户端页面切换效果（transition）

客户端路由切页（CSR、Hybrid，以及 SSR/SSG **水合后若走客户端路由**）可用
`render.transition` 配置共用切换效果；**整页刷新不播放动画**。

- **共用设置**：`render.transition`
  - 字符串：效果名，如 `"push"`
  - 对象：`{ type, durationMs?, easing?, origin? }`（`name` 为 `type`
    别名；`origin` 用于 wipe / circular-reveal）
- **页面覆盖**：在页面模块覆盖共用设置。可以直接写效果名或对象，也可以导出方法：

```ts
export const transition = "fade-shift";

export const transition = async function (ctx: LoadContext) {
  return "push";
};
```

方法可以是同步或异步，返回效果名、配置对象，或不返回。不返回时按没有页面覆盖处理。`ctx`
类型是 `LoadContext`。客户端切页时能用到当前页的
`url`、`pathname`、`path`、`search`、`params`、`query`、`cookies`、`req`。`app`、`container`、`session`、`res`
属于服务端，浏览器里的这次调用没有这些字段。

- **示例**：`examples/view-csr/basic` 的 `/transitions` 目录可逐个试效果

**内置效果名**（`none` 表示关闭动画）：

| 效果名                     | 说明                                                                                                                                                                                    |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `none`                     | 无动画                                                                                                                                                                                  |
| `push`                     | 右进左出（下级页）                                                                                                                                                                      |
| `pop`                      | 左进右出（返回）                                                                                                                                                                        |
| `slide-up`                 | 自底部滑入                                                                                                                                                                              |
| `slide-down` / `slide-top` | 自顶部滑入（二者同类）                                                                                                                                                                  |
| `fade`                     | 淡入淡出                                                                                                                                                                                |
| `fade-shift`               | 淡入淡出 + 轻微位移                                                                                                                                                                     |
| `zoom-in`                  | 中心放大进入                                                                                                                                                                            |
| `zoom-out` / `scale-down`  | 缩小淡出（二者同类）                                                                                                                                                                    |
| `parallax`                 | 前后层不同速度滑动                                                                                                                                                                      |
| `flip`                     | 3D 翻转                                                                                                                                                                                 |
| `page-curl`                | 书本翻页**近似**（非真实纸张物理）                                                                                                                                                      |
| `fold`                     | 纵向折叠展开                                                                                                                                                                            |
| `circular-reveal`          | 圆形遮罩扩散（可用 `origin`）                                                                                                                                                           |
| `wipe`                     | 方向擦除（可用 `origin`）                                                                                                                                                               |
| `spring`                   | 弹簧曲线缩放                                                                                                                                                                            |
| `shared-element` / `hero`  | 共享元素：为带 `data-dweb-shared="id"` 的节点设置同名 `view-transition-name`，在支持 View Transitions API 的浏览器中做元素级过渡；无匹配元素或不支持时退化为整页淡入淡出。`hero` 为别名 |
| `container-transform`      | 容器扩张**近似**（缩放 + 圆角）；非完整 Material 容器变换                                                                                                                               |

手势跟手驱动切页**尚未实现**（需触摸进度与 history 联动）。

---

### View 视图模板引擎

**View** 是框架自有的视图层，基于 `@dreamer/view` 并与 `@dreamer/render`
集成，是新项目**推荐**使用的模板引擎。

**选择 View 的理由**

- **轻量、高性能**：无虚拟 DOM，更新为细粒度（基于 signal 的响应式与定向 DOM
  修补）。运行时更小、客户端开销低于虚拟 DOM 方案。
- **易上手**：声明式模板语法与内置指令，适合模板优先或组件优先开发。详情查看
  https://github.com/shuliangfu/view
- **与生态一体**：为 Deno/JSR 生态设计，与 Dweb 同源维护；SSR、SSG、CSR、hybrid
  开箱即用，无需额外胶水代码。
- **与 Dweb 统一**：与 Preact/React
  共用同一套路由、`load()`、布局与构建流水线。配置 `render.engine: "view"`
  即可，可参考 `examples/view-*`（如 view-hybrid-flat、view-csr、view-ssg）。

**配置方式**：在 `AppConfig` 中设置 `render.engine: "view"`。客户端构建将使用
`@dreamer/render/client/view` 进行水合与 CSR，无需单独「View
初始化」步骤，框架会自动接入适配器。可选 `render.hydration.mismatchMode` 与
`render.hydration.when`（仅 View；见上文「SSR/SSG 客户端激活」）控制
Hybrid/SSR/SSG 首屏清空再 mount 或走 `hydrate`，以及何时水合。

**会话**：需要状态化应用时，可将 View 与
`config.session`（`@dreamer/session`）搭配使用。配置 `session` 后，在
`load()`、API 处理器和中间件中均可使用 `ctx.session`。详见
[会话（Session）配置说明](#会话session配置说明)。

---

### 嵌套配置字段一览

以下列出 `AppConfig`
引用的配置类型中的嵌套字段，便于查阅全部可用配置。默认值与行为以对应库为准。

**`render`**

| 字段                            | 类型                                                        | 说明                                                                                                                                                 |
| ------------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `render.debug`                  | boolean                                                     | 渲染调试日志，开发模式默认 true                                                                                                                      |
| `render.engine`                 | `"react" \| "preact" \| "view"`                             | 模板引擎                                                                                                                                             |
| `render.mode`                   | `"ssr" \| "csr" \| "ssg" \| "hybrid"`                       | 渲染模式                                                                                                                                             |
| `render.loadCache`              | boolean \| `{ ttlMs?: number }`                             | 页面 `load()` 结果短期内存缓存，默认关闭                                                                                                             |
| `render.ssr.hydrate`            | boolean                                                     | SSR 客户端激活，默认 true                                                                                                                            |
| `render.ssr.stream`             | boolean                                                     | 流式 SSR，默认 false，仅 `engine: "view"`                                                                                                            |
| `render.ssg.outputDir`          | string                                                      | 预渲染 HTML 输出目录                                                                                                                                 |
| `render.ssg.routes`             | string[]                                                    | 要预渲染的路径                                                                                                                                       |
| `render.ssg.dynamicRoutes`      | Record<string, string[]>                                    | 动态路由按参数展开                                                                                                                                   |
| `render.ssg.hydrate`            | boolean                                                     | SSG 客户端激活，默认 true                                                                                                                            |
| `render.ssg.preloadHtml`        | boolean \| `{ maxPages?: number; maxSizeMb?: number }`      | 启动时预读 HTML 到内存                                                                                                                               |
| `render.hydration.mismatchMode` | `"continue" \| "assert" \| "remount"`                       | 仅 View 的整页水合错位策略。未设置仍清空再 mount                                                                                                     |
| `render.hydration.when`         | `"load" \| "idle" \| "visible" \| "interaction"`            | 整页根（含布局）的水合时机。只在 `continue` 或 `assert` 时生效。省略则立刻水合。React／Preact 忽略                                                   |
| `render.transition`             | 效果名 \| `{ type?, name?, durationMs?, easing?, origin? }` | 客户端切页共用效果                                                                                                                                   |
| `render.loading`                | boolean                                                     | CSR 全屏加载遮罩 `#dweb-loading-overlay`，**默认关闭**；只有 `true` 才显示，关闭时 `_loading` 不生效                                                 |
| `render.preload`                | boolean \| `{ routes, depth?, exclude?, concurrency? }`     | CSR 路由页面模块预加载，**默认关闭**；`true` 开启并预加载其余全部页面；写成对象时 `routes` 必须写，没写的 `depth`、`exclude`、`concurrency` 都不限制 |

**`server`（`ServerOptions`）**：`mode`、`port`、`host`、`onListen`、`onError`、`logger`、`debug`、`shutdownTimeout`、`lang`、`dev`（`hmr`：`enabled`、`path`、`clientScript`；`watch`：`paths`、`ignore`、`options.recursive`；`lang`；`builder`）。

**`router`（`RouterOptions`）**：`routesDir`、`apiMode`、`redirects`、`middlewares`、`skipAppValidation`、`apiOnly`、`debug`、`lang`。

**`pluginManagerOptions`（`PluginManagerOptions`）**：`autoActivate`、`continueOnError`、`enableHotReload`、`hotReloadInterval`、`resourceLimits`。

**`build`（`BuildAppConfig`）**

- `build.server`：`entry`、`output`、`target`、`compile`（`minify`、`legalComments`、`sourcemap`、`platform`、`standalone`）、`external`、`externalNpm`、`useNativeCompile`、`excludePaths`、`debug`、`logger`、`lang`。
- `build.client`：`entry`、`entries`、`output`、`engine`、`serverSideRouteBundle`、`bundle`（`minify`、`legalComments`、`sourcemap`、`splitting`、`format`、`external`、`alias`、`chunkNames`
  等）、`html`（`template`、`title`）、`plugins`、`sourcemap`、`cssImport`、`debug`、`logger`、`lang`。
- `build.assets`：`css`（`extract`、`minify`、`autoprefix`）、`images`（`compress`、`format`、`hash`、`quality`）、`publicDir`、`assetsDir`、`exclude`。
- `build.build`：`mode`、`clean`（默认 `true`，构建前清空输出目录，含旧 hashed
  JS/CSS；`false`
  才保留旧产物）、`cache`、`incremental`、`watch`、`onProgress`、`silent`、`slowBuildThreshold`、`validateConfig`、`logLevel`、`reportHTML`、`skipOutputLog`。
- `build.devCache`：`maxCssRouteCacheSize`（默认
  500）、`maxVersionMapSize`（默认 2000）、`evictionBatchInterval`（默认 50）。
- `build.validateConfig`、`build.lang`。

**`logger`（`LoggerConfig`）**：`level`、`format`、`output`（`console`、`file`）、`color`、`showTime`、`showLevel`、`tags`、`context`、`filter`、`sampling`、`maxMessageLength`。

**`securityHeaders`（对象形式
`SecurityHeadersConfig`）**：`enabled`、`contentSecurityPolicy`、`frameOptions`（`"DENY" \| "SAMEORIGIN" \| false`）、`referrerPolicy`、`permissionsPolicy`、`headers`（额外响应头，可覆盖默认同名安全头）。

**`cors`（对象形式
`CorsOptions`）**：`origin`、`methods`、`allowedHeaders`、`exposedHeaders`、`credentials`、`maxAge`。

**`csrf`（对象形式
`CsrfOptions`）**：`cookieName`、`headerName`、`fieldName`、`cookieOptions`、`tokenGenerator`、`shouldSkip`、`shouldVerify`、`errorMessage`。

**`compression`（对象形式
`CompressionOptions`）**：`level`、`threshold`、`filter`、`enableBrotli`。带内容哈希的
JS/CSS 第一次压缩后复用字节。HTML 和 `/__data` 每次重新压缩，不缓存。

**`rateLimit`（对象形式）**：`windowMs`、`max`、`skipSuccessfulRequests`、`skipFailedRequests`、`trustProxy`、`keyGenerator`、`skip`、`message`、`statusCode`。静态资源一律不计数：`/_client.js`、`/_client/*`、带哈希的
chunk、`/assets`、静态插件的其它前缀，以及常见静态扩展名（图片、字体、css、js、wasm
等）。`/health` 不计数。HTML 文档、`/__data`、`/__version` 和 `/api`
仍计数。`skip` 可以再跳过其它路径，不能把静态资源算回去。前缀写成 `/` 或 `/*`
时不会把页面一并跳过。

**`metrics`（对象形式
`MetricsOptions`）**：`enabled`、`endpoint`、`includePercentiles`、`maxSamples`、`extractLabels`。

**`cookie`（`CookieAppConfig`）**：`secret`（session Cookie 的 HMAC 签名密钥）。

**`session`（`SessionOptions`）**：`store`（必填）、`name`、`maxAge`、`cookie`、`autoSave`、`genId`、`secret`。

**`console`（`ConsoleAppConfig`）**：`slim`。

**`database`（`DatabaseAppConfig`）**：`default`、`connections`、`managerOptions`。

**`socket`（`SocketConfig`）**

- `adapter: "socketio"`（别名 `"socket-io"`、`"socket.io"`）：`config`
  或扁平字段
  `path`、`allowCORS`、`cors`（`origin`、`methods`、`credentials`）、`pingTimeout`、`pingInterval`、`transports`、`allowPolling`、`pollingTimeout`、`debug`、`logger`。
- `adapter: "websocket"`：`config` 或扁平字段
  `path`、`pingTimeout`、`pingInterval`、`debug`、`logger`。

**`upload`（对象形式 `UploadAppConfig`）**

| 字段                         | 说明                                                                          |
| ---------------------------- | ----------------------------------------------------------------------------- |
| `basePath`                   | 路由前缀，默认 `/ui-view-upload`                                              |
| `localDir`                   | 本地磁盘根目录，默认 `./uploads`（传入 `storage` 时忽略）                     |
| `publicFileBasePath`         | 公开下载路径前缀，默认 `${basePath}/file`                                     |
| `storage`                    | 自定义云存储适配器                                                            |
| `requireAuth`                | 是否要求鉴权，默认 true                                                       |
| `authenticate`               | 鉴权钩子                                                                      |
| `authorizeUpload`            | 授权钩子                                                                      |
| `maxFileSize`                | 单文件大小上限                                                                |
| `maxPartSize`                | 单个分片大小上限                                                              |
| `allowedMimeTypes`           | 允许的 MIME 类型                                                              |
| `pathPrefix`                 | 存储路径前缀                                                                  |
| `verifyContentAfterComplete` | 完成后校验内容                                                                |
| `sessionTtlMs`               | 上传会话有效期（毫秒）                                                        |
| `onEvent`                    | 上传事件回调                                                                  |
| `virusScan`                  | `false` 或 `{ enable?, required?, host?, port?, timeout?, scanner? }`；默认关 |

---

### Socket.IO 与 WebSocket 配置说明

实时通信支持两种类型，通过 `socket.adapter` 区分：

- **`adapter: "socketio"`**（别名：`"socket-io"`、`"socket.io"`）：使用
  Socket.IO，支持降级轮询，适合需要兼容性的场景。路径默认 `/socket.io/`。
- **`adapter: "websocket"`**：使用原生 WebSocket，更轻量。路径默认 `/ws`。

支持 `config` 嵌套（推荐）或扁平结构，两者均挂载到主站 HTTP 服务器，与主站共用
`server.port` 和 `server.host`。

**插件事件**：配置 Socket 后，框架会在连接建立/关闭时触发插件的
`onSocket`、`onSocketClose`
钩子，可用于认证、连接记录等。插件只需实现对应钩子即可，无需额外配置。

---

### 会话（Session）配置说明

当设置 `config.session`（使用 `@dreamer/session` 的
`SessionOptions`）时，框架会挂载会话中间件，并在 `load()`、API
处理器和中间件中提供 `ctx.session`。

- **`store`**（必填）：会话存储实例（如使用 `@dreamer/session` 的
  `createFileStore()`）。文件存储默认目录可为 `~/.dreamer/dweb/sessions`（通过
  `getDreamerDwebCacheDir()` 获取）。
- **`name`**：会话 Cookie 名称（默认由库提供）。
- **`maxAge`**：会话最大存活时间（秒）。
- **`cookie`**：设置会话 Cookie
  时的选项：`path`、`domain`、`secure`、`httpOnly`、`sameSite`、`maxAge`、`expires`。
- **`autoSave`**、**`genId`**：可选，由 `@dreamer/session` 提供。

顶层 `config.cookie.secret` 仅用于 session Cookie 签名。`secure`／`sameSite`
等选项仍在 `config.session.cookie` 下。生产未显式配置时默认
`secure: true`、`sameSite: "strict"`，不覆盖已写的值。

---

### MongoDB 副本集配置说明

当使用 MongoDB 副本集时，需在 `mongoOptions` 中配置：

- **`replicaSet`**：副本集名称，如 `"rs0"`。若 MongoDB 开启副本集则必须设置。
- **`directConnection`**：`true` 表示仅连接指定 host:port（适用于单节点或 Docker
  环境）；`false` 表示自动发现副本集所有节点（适用于分布式生产环境）。
- **`authSource`**：认证源数据库，通常为 `"admin"`。

---

### 插件（Plugin）说明

`@dreamer/plugin` 的 `Plugin` 接口设计如下：

- **必填**：`name`、`version`
- **可选**：`dependencies`、`config`、`validateConfig`、`onConfigUpdate`
- **事件钩子**（可选）：`onInit`、`onStart`、`onStop`、`onShutdown`、`onRequest`、`onResponse`、`onError`、`onRoute`、`onBuild`、`onBuildComplete`、`onSocket`、`onSocketClose`、`onHealthCheck`、`onHotReload`

**注意**：`install`、`activate`、`deactivate`、`uninstall` 是 **PluginManager**
的方法，不是插件需要实现的钩子。框架会自动完成注册→安装→激活流程，插件只需实现需要响应的事件钩子即可。

---

## 三、多应用模式示例

### 公共配置（common/config/main.ts）

```typescript
import type { AppConfig } from "jsr:@dreamer/dweb";
import { getEnv } from "jsr:@dreamer/runtime-adapter";

/** 公共配置，供 backend、frontend 等应用复用 */
export const commonConfig = {
  appName: "my-project",
  version: "1.0.0",
  apiBasePath: "/api",
  backendPort: 3001,
  frontendPort: 3000,
};

/** 公共 AppConfig 片段（使用 getEnv 兼容 Deno/Bun） */
export const commonAppConfig: Partial<AppConfig> = {
  version: commonConfig.version,
  database: {
    default: {
      adapter: "postgresql",
      connection: {
        host: getEnv("DB_HOST") || "localhost",
        port: parseInt(getEnv("DB_PORT") || "5432"),
        database: getEnv("DB_NAME") || "mydb",
        username: getEnv("DB_USER") || "user",
        password: getEnv("DB_PASSWORD") || "password",
      },
    },
  },
  logger: {
    level: "info",
    format: "json",
  },
};
```

### 后端配置（backend/config/main.ts）

```typescript
import type { AppConfig } from "jsr:@dreamer/dweb";
import { commonAppConfig, commonConfig } from "../../common/config/main.ts";

const config: AppConfig = {
  ...commonAppConfig,
  name: "backend",
  version: commonConfig.version,

  server: {
    port: commonConfig.backendPort,
    host: "0.0.0.0",
  },

  router: {
    routesDir: "./src/backend/routes",
    apiMode: "restful",
  },

  render: {
    engine: "preact",
    mode: "ssr",
  },
};

export default config;
```

### 前端配置（frontend/config/main.ts）

```typescript
import type { AppConfig } from "jsr:@dreamer/dweb";
import { commonAppConfig, commonConfig } from "../../common/config/main.ts";

const config: AppConfig = {
  ...commonAppConfig,
  name: "frontend",
  version: commonConfig.version,

  server: {
    port: commonConfig.frontendPort,
    host: "0.0.0.0",
  },

  router: {
    routesDir: "./src/frontend/routes",
  },

  render: {
    engine: "preact",
    mode: "hybrid",
  },

  logger: {
    level: "info",
    format: "text",
  },
};

export default config;
```

---

## 四、环境区分配置

框架会按环境加载 `main.{env}.ts`，例如：

- `main.ts`：默认配置
- `main.dev.ts`：开发环境（`RUNTIME_ENV=dev`）
- `main.prod.ts`：生产环境（`RUNTIME_ENV=build` 或 `start` 时，先于
  `main.build.ts` / `main.start.ts` 合并）

```typescript
// config/main.dev.ts
import mainConfig from "./main.ts";

const config: AppConfig = {
  ...mainConfig,
  server: {
    ...mainConfig.server,
    port: 3000,
  },
  logger: {
    ...mainConfig.logger,
    level: "debug",
    format: "text",
  },
  hotReload: true,
};

export default config;
```

```typescript
// config/main.prod.ts
import { getEnv } from "jsr:@dreamer/runtime-adapter";
import mainConfig from "./main.ts";

const config: AppConfig = {
  ...mainConfig,
  server: {
    ...mainConfig.server,
    port: parseInt(getEnv("PORT") || "3000"),
  },
  logger: {
    ...mainConfig.logger,
    level: "info",
    format: "json",
    output: {
      console: "auto",
      file: { path: "./logs/app.log", rotate: true },
    },
  },
  hotReload: false,
};

export default config;
```

---

## 五、最简配置示例

仅保留必填与常用项：

```typescript
import type { AppConfig } from "jsr:@dreamer/dweb";

const config: AppConfig = {
  name: "my-app",
  version: "1.0.0",
  /** 升级提示，默认关闭。需要时取消下一行注释 */
  // upgradePrompt: true,
  server: { port: 3000, host: "0.0.0.0" },
  router: { routesDir: "./src/routes" },
  render: { engine: "preact", mode: "hybrid" },
};

export default config;
```

---

## 六、配置加载顺序

1. `config/main.ts`：基础配置
2. `config/main.{env}.ts`：按环境覆盖（如 `main.dev.ts`）
3. `new App(config)` 传入的配置：最高优先级

合并策略为深度合并（deep merge），后加载的配置会覆盖先加载的同名字段。

**框架语言（language）**：影响 CLI、日志、错误消息等框架文案。在
`config/main.ts` 中设置即可生效。解析优先级：`config/main.ts` 的 `language` >
环境变量 `LANGUAGE`/`LC_ALL`/`LANG` > 默认 `en-US`。支持 9 种语言（zh-CN、
en-US、ja-JP、ko-KR、es-ES、pt-BR、id-ID、de-DE、fr-FR），不支持时回退至
`en-US`。

### 6.1 配置目录推断

框架根据入口路径自动推断配置目录（无法从 main.ts 得知，因配置尚未加载）：

| 场景        | 入口路径示例             | 推断的 config 目录                       |
| ----------- | ------------------------ | ---------------------------------------- |
| 单应用+src  | `src/main.ts`            | `src/config`                             |
| 单应用无src | `main.ts`                | `config`                                 |
| 多应用+src  | `src/backend/main.ts`    | `src/backend/config`                     |
| 多应用无src | `backend/main.ts`        | `backend/config`                         |
| 生产单应用  | `dist/server.js`         | `src/config` 或 `config`                 |
| 生产多应用  | `dist/backend/server.js` | `src/backend/config` 或 `backend/config` |

无法推断时使用默认 `./config`、`./src/config`。

### 6.2 配置验证

框架在合并配置后会调用 `validateConfig()` 进行校验，主要检查：

- **基础项**：`name`、`version`、`envPrefix`、`hotReload` 的类型
- **render**：`engine` 为 `"react"` 或 `"preact"`，`mode` 为
  `"ssr"`、`"csr"`、`"ssg"` 或 `"hybrid"`
- **middlewares**：配置中的中间件必须提供
  `name`（路径形式可从路径提取，对象形式必须显式 `name`）
- **plugins**：配置中的插件必须提供 `name`
- **server / router / build / logger**：若存在则必须为对象类型

校验失败会抛出对应的 `DwebErrorCode`（如
`CONFIG_NAME_INVALID`、`CONFIG_MIDDLEWARE_MUST_HAVE_NAME` 等）。

---

## 七、配置与参数获取

### 7.1 框架配置（config/main.ts 系列）

在应用启动后，通过 `getConfig`、`getConfigValue`、`getConfigManager`
获取框架配置：

```typescript
import { getConfig, getConfigManager, getConfigValue } from "jsr:@dreamer/dweb";

// 需要 app.container（在 main.ts、插件、中间件、API 路由等场景）
const container = app.container;

// 完整 AppConfig
const config = getConfig(container);

// 按点号路径取值
const port = getConfigValue<number>(container, "server.port", 3000);

// ConfigManager（支持 envPrefix、热重载）
const cm = getConfigManager(container);
const v = cm.get("key", "default");
```

### 7.2 业务配置（config/params.ts）

业务配置单独存放在 `config/params.ts`，通过 `getParams`、`getParamValue` 获取：

```typescript
// config/params.ts 示例
export default {
  features: { enablePay: true },
  api: { externalUrl: "https://api.example.com", timeout: 30000 },
  pagination: { defaultPageSize: 20 },
};

// 获取方式
import { getParams, getParamValue } from "jsr:@dreamer/dweb";
const params = getParams(container);
const timeout = getParamValue<number>(container, "api.timeout", 30000);
```

### 7.3 环境变量

**方式一：通过 Config 获取（推荐）**

配置 `envPrefix: "APP_"` 后，环境变量会自动合并到配置，可通过 `getConfigValue`
或 `getConfigManager().get()` 获取，**无需** `runtime-adapter`：

```typescript
// envPrefix: "APP_" 时，APP_SERVER_PORT -> server.port
const port = getConfigValue(container, "server.port", "3000");
const dbHost = getConfigValue(container, "database.host", "localhost");
```

**方式二：直接读取（需 runtime-adapter）**

在 `config/main.ts` 中定义配置时，或读取未带前缀的变量时使用：

```typescript
import { getEnv } from "jsr:@dreamer/runtime-adapter";
const host = getEnv("DB_HOST") ?? "localhost";
const port = parseInt(getEnv("PORT") ?? "3000");
```
