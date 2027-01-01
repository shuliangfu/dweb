# AppConfig Full Configuration Example

> 📖 English | [中文文档](../zh-CN/APP_CONFIG.md)

This document provides a complete configuration example based on the `AppConfig`
type definition and README of `@dreamer/dweb`, covering all commonly used
options.

## 1. AppConfig Structure Overview

`AppConfig` is the application configuration interface for the dweb framework,
with the following main sections:

| Option                       | Type                          | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ---------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `name`                       | string                        | Application name                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `kind`                       | `"web" \| "api" \| "console"` | App kind (top-level, same level as `name`). Default **`web`**. `api`: pure HTTP API — skips client build / HTML shell; handlers live directly under `routes/`. `console`: CLI — no HTTP listen; run with `dweb-cli run <route>/<action>`. A web or API handler in the same project can call the same routes with `ctx.app.console.run` and does not start the CLI.                                                                                                                                     |
| `version`                    | string                        | Application version (the sole source for `upgradePrompt` comparisons)                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `language`                   | AppLanguage                   | Framework language (zh-CN, en-US, ja-JP, ko-KR, es-ES, pt-BR, id-ID, de-DE, fr-FR; affects CLI, logs, error messages; <br/>default: auto-detect LANGUAGE/LC_ALL/LANG, else en-US)                                                                                                                                                                                                                                                                                                                      |
| `envPrefix`                  | string                        | Environment variable prefix                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `hotReload`                  | boolean                       | Enable hot reload                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `pluginManagerOptions`       | PluginManagerOptions          | Plugin manager options (autoActivate, continueOnError, enableHotReload, etc.)                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `server`                     | ServerOptions                 | Server configuration                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `router`                     | RouterOptions                 | Router configuration                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `render`                     | object                        | Render config (`engine`, `mode`, `debug`, `loadCache`, `ssr`, `ssg`, `hydration`, `transition`, `loading`; `loading` controls the CSR fullscreen loading overlay `#dweb-loading-overlay`, default off. See render-related sections below and [View View Template Engine](#view-view-template-engine))                                                                                                                                                                                                  |
| `build`                      | BuildAppConfig                | Build configuration                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `logger`                     | LoggerConfig                  | Logger configuration                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `securityHeaders`            | boolean \| object             | Security headers; **on by default outside `dev`** (`false` to escape); CSP still explicit — see [PRODUCTION_CHECKLIST](./PRODUCTION_CHECKLIST.md)                                                                                                                                                                                                                                                                                                                                                      |
| `cors`                       | boolean \| CorsOptions        | **Optional** CORS; off by default. `true` ⇒ `origin: "*"` (warns outside dev); prefer an allowlist in prod. Bridged to Socket.IO when `socket.cors` is unset                                                                                                                                                                                                                                                                                                                                           |
| `onRequestEnd`               | `(info) => void`              | **Optional** end-of-request hook (path/method/status/durationMs); plugins may implement the same name                                                                                                                                                                                                                                                                                                                                                                                                  |
| `compression`                | boolean \| object             | **Optional** response compression; **on by default outside `dev`** (`false` to disable); off in `dev`                                                                                                                                                                                                                                                                                                                                                                                                  |
| `csrf`                       | boolean \| object             | Auto-on when `session` is enabled (`@dreamer/middlewares` double-submit cookie); `csrf: false` opts out; stays off without session; `true`/object enables or passes options                                                                                                                                                                                                                                                                                                                            |
| `upload`                     | boolean \| object             | **Opt-in** `@dreamer/upload@^2`; default `requireAuth: true` (must supply `authenticate` or set `false`); see below                                                                                                                                                                                                                                                                                                                                                                                    |
| `onSSREnd`                   | function                      | SSR / Hybrid / SSG render-end hook (timing / observability)                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `rateLimit`                  | boolean \| object             | Simple in-memory rate limit; **on by default outside `dev`** (library 60s/100); `false` to escape. Static assets and `/health` are not counted; HTML, `/__data`, and `/api` still are                                                                                                                                                                                                                                                                                                                  |
| `trustProxy`                 | boolean                       | Trust forwarded headers; **default false**. Enable only behind a proxy that strips spoofed headers                                                                                                                                                                                                                                                                                                                                                                                                     |
| `allowBrotliRequestEncoding` | boolean                       | Allow inbound `Content-Encoding: br`; **default false** (415). Independent of response `enableBrotli`                                                                                                                                                                                                                                                                                                                                                                                                  |
| `metrics`                    | boolean \| object             | **Optional** Prometheus-style `/metrics` (`@dreamer/middlewares`); off by default; complements `onRequestEnd`                                                                                                                                                                                                                                                                                                                                                                                          |
| `upgradePrompt`              | boolean                       | **Optional** upgrade prompt, **off by default**. Production only; ignored in development even when this flag is true. When `true`, uses the `version` field in this table, pushes it over SSE `GET /__version/stream` to open tabs, and asks the user to confirm a hard refresh when the live version is greater than the value stored in the `dweb:app-version` localStorage key. Ignored for `kind: "api"` / `"console"`. If `version` is missing, the prompt stays off even when this flag is true. |
| `database`                   | DatabaseAppConfig             | Database configuration                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `console`                    | `{ slim?: boolean }`          | Console-only options (`kind: "console"`). `slim: true` skips banner / HTTP middleware manager for faster `dweb-cli run` cold start (keeps plugins/logger/DB); override with `DWEB_CONSOLE_SLIM=1`. Use top-level `plugins` / `middlewares` (same fields as HTTP) to configure console plugins and middlewares.                                                                                                                                                                                         |
| `socket`                     | SocketConfig                  | Real-time config (type: socketio or websocket)                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `cookie`                     | `{ secret?: string }`         | Cookie signing secret. Required in production when `session` is enabled (≥32 characters); optional in dev                                                                                                                                                                                                                                                                                                                                                                                              |
| `session`                    | SessionOptions                | Session config (@dreamer/session): store required; optional name, maxAge, cookie, autoSave, genId; production requires `cookie.secret` and auto-enables CSRF; cookie options applied when setting the session cookie; ctx.session available in load(), API, middleware when enabled                                                                                                                                                                                                                    |
| `plugins`                    | Array                         | Plugin list. For `kind: "console"`, plugins in `console/config` (and `console/main.ts` via `new App({ plugins })` or `app.registerPlugin`) run during `dweb-cli run`. A plugin may set `console.routesDir` (default `"routes"`, overridable; resolve relative paths with `console.baseDir`) or `console.command` to provide CLI commands. Optional `console.basePath` namespaces them. Host routes win on conflicts. Not HTTP `onRoute`.                                                               |
| `middlewares`                | Array                         | Middleware list. For `kind: "console"`, these are console middlewares (not HTTP) and take effect on `dweb-cli run`, together with `app.use()` in `console/main.ts`, global `console/middlewares/`, and directory-level `routes/…/_middleware.ts`.                                                                                                                                                                                                                                                      |

`upgradePrompt` uses the `version` field above. When the flag is off, the app is
in development, or `version` is missing or blank, `/__version` is not registered
and no watcher script is injected. Bump `version` when you release to
production. The client stores the confirmed version directly in the
`dweb:app-version` localStorage key. A first visit with no stored value silently
seeds the current version and does not compare or prompt; later visits compare
versions once a value is cached. To retest, set the key to an older version such
as `0.0.0`. The `config/main.ts` written by `init` already includes
`// upgradePrompt: true,`; uncomment it when you need the prompt. File routes
can also `return sse()` to push custom events; see
[README — SSE file routes](../../README.md#sse-file-routes).

---

## 1.1 Cron / scheduled jobs (optional)

Cron-based jobs are **not** a top-level `AppConfig` field. Add
**`scheduledPlugin`** from **`@dreamer/plugins`** to **`plugins`**. See
[plugins README — Scheduled tasks](../../../plugins/README.md#scheduled-tasks-cron-plugin).

---

## 2. Full Configuration Example

### Single-app mode (config/main.ts)

```typescript
import type { AppConfig } from "jsr:@dreamer/dweb";

/**
 * Single-app full config example
 * For src/main.ts single-entry scenario
 */
const config: AppConfig = {
  // ========== Basic info ==========
  name: "my-app",
  /** App kind: web (default) | api (pure HTTP API) | console (CLI); omit → web */
  kind: "web",
  version: "1.0.0",
  /** Upgrade prompt, off by default. Uncomment the next line when needed; bump version on each release */
  // upgradePrompt: true,
  /** Framework language (zh-CN, en-US, ja-JP, etc.); affects CLI, logs, errors; auto-detect if unset */
  language: "zh-CN",

  // ========== Config directory ==========
  /** Env var prefix; e.g. APP_ reads APP_PORT, APP_HOST, etc. */
  envPrefix: "APP_",
  /** Enable hot reload (default true in dev) */
  hotReload: true,

  /** Plugin manager options (optional) */
  pluginManagerOptions: {
    autoActivate: false,
    continueOnError: true,
    enableHotReload: false,
    hotReloadInterval: 1000,
  },

  // ========== Server config ==========
  server: {
    /** Port */
    port: 3000,
    /** Host; 0.0.0.0 listens on all interfaces */
    host: "0.0.0.0",
    /** Server mode: dev | prod */
    mode: "dev",
    /** Listen success callback */
    onListen: ({ host, port }) => {
      console.log(`Server listening on http://${host}:${port}`);
    },
    /** Error handler */
    onError: (error) => {
      console.error(error);
      return new Response("Internal Server Error", { status: 500 });
    },
    /** Enable debug logs */
    debug: false,
    /** Graceful shutdown timeout (ms) */
    shutdownTimeout: 10000,
    /** Dev tools (dev mode only) */
    dev: {
      hmr: { enabled: true, path: "/__hmr" },
      watch: { paths: ["./src"], ignore: ["node_modules"] },
    },
  },

  // ========== Router config ==========
  router: {
    /** Routes directory */
    routesDir: "./src/routes",
    /** API mode: restful | action */
    apiMode: "restful",
    /** Redirects */
    redirects: [
      { source: "/old", destination: "/new", permanent: true },
      {
        source: "/user/:id/old",
        destination: "/user/:id/new",
        statusCode: 302,
      },
    ],
    /** Skip _app validation */
    skipAppValidation: false,
  },

  // ========== Render config ==========
  render: {
    /** Enable render debug logs (default: true in dev) */
    debug: false,
    /** Template engine: preact | react | view */
    engine: "preact",
    /** Render mode: ssr | csr | ssg | hybrid */
    mode: "hybrid",
    /** SSR config (when mode is ssr). hydrate: enable client hydration (default true). */
    ssr: {
      hydrate: true,
      /** Streaming SSR; default false; only engine: "view". */
      // stream: false,
    },
    /** SSG config (when mode is ssg) */
    ssg: {
      outputDir: "dist/static",
      routes: ["/", "/about"],
      dynamicRoutes: { "/user/[id]": ["1", "2", "3"] },
      /** Enable client hydration for pre-rendered HTML (default true). */
      hydrate: true,
      /** Preload HTML into memory at startup. true uses defaults; or { maxPages, maxSizeMb } (about 200 pages / 10 MB). */
      // preloadHtml: true,
    },
    /**
     * View-only whole-page hydration mismatch strategy (Hybrid/SSR).
     * Unset = wipe+mount (today's default). React/Preact: unsupported / ignored.
     * continue | assert → view hydrate; remount → wipe+mount.
     */
    /** Shared client route transition; pages may export const transition to override. */
    // transition: "push",
    // transition: { type: "circular-reveal", durationMs: 420, origin: "50% 50%" },
    // hydration: { mismatchMode: "continue", when: "idle" },
    /** Short-lived in-memory cache for page load() results; default off; true or { ttlMs } (default 1s). Anonymous read-only pages only. */
    // loadCache: false,
    /** CSR fullscreen loading overlay #dweb-loading-overlay; default off. Only true shows it, and only then does _loading.tsx take effect. See "CSR loading". */
    // loading: true,
    /** CSR route-module preload; default off. true preloads every other page. When written as an object, routes is required; omitted depth, exclude, and concurrency do not limit. See "CSR page preload". */
    // preload: true,
    // preload: { depth: 1, routes: ["/*"], exclude: ["/admin"], concurrency: 6 },
  },

  // ========== Build config ==========
  build: {
    /** Server build (entry/output optional; framework can infer) */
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
    /** Client build */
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
    /** Asset handling */
    assets: {
      css: { extract: true, minify: true, autoprefix: true },
      images: { compress: true, format: "webp" },
      publicDir: "public",
      assetsDir: "assets",
    },
    /** Build options */
    build: {
      mode: "prod",
      clean: true,
      cache: true,
      incremental: true,
      silent: false,
      logLevel: "info",
    },
    /** Dev cache tuning; framework defaults when unset. */
    // devCache: {
    //   maxCssRouteCacheSize: 500, // max CSS route module cache entries (default 500)
    //   maxVersionMapSize: 2000, // max module version map entries (default 2000)
    //   evictionBatchInterval: 50, // module version map eviction interval (default 50)
    // },
  },

  // ========== Logger config ==========
  logger: {
    level: "info",
    format: "text",
    color: true,
    showTime: true,
    showLevel: true,
    tags: ["app"],
    /** output.console: true | false | "auto" (auto = by TTY: console in foreground, file in background) */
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

  // ========== Database config (dweb bundles @dreamer/database; configure to use) ==========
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
      // MongoDB replica set example (optional)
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

  // ========== Real-time config (dweb built-in; enabled when adapter is socketio or websocket) ==========
  // Socket.IO example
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
  // WebSocket example (either/or)
  // socket: {
  //   adapter: "websocket",
  //   config: {
  //     path: "/ws",
  //     pingTimeout: 60000,
  //     pingInterval: 30000,
  //     debug: false,
  //   },
  // },

  // ========== Session config (optional; @dreamer/session; when set, ctx.session available in load(), API, middleware) ==========
  // Production requires cookie.secret (≥32 chars); unset cookie flags default to secure + sameSite: "strict"; CSRF auto-on
  // cookie: { secret: "replace-with-a-random-string-of-at-least-32-chars" },
  // session: {
  //   store: createFileStore(await getDreamerDwebCacheDir(), "sessions"), // store required
  //   name: "sid",
  //   maxAge: 86400,
  //   cookie: { path: "/", httpOnly: true, secure: true, sameSite: "strict" },
  //   autoSave: true,
  // },
  // csrf: false, // opt out for a pure API or cookieless clients

  // ========== Security and observability (optional; defaults in "1. AppConfig Structure Overview" and "Nested Config Fields" below) ==========
  // securityHeaders: false, // low-impact security headers on by default outside dev; false disables
  // securityHeaders: { contentSecurityPolicy: "default-src 'self'" },
  // cors: { origin: ["https://app.example.com"], credentials: true }, // off by default; use an allowlist in production
  // compression: false, // on by default outside dev
  // rateLimit: { windowMs: 60_000, max: 120 }, // on by default outside dev
  // trustProxy: false, // default false; enable only behind a proxy that strips spoofed forwarded headers
  // allowBrotliRequestEncoding: false, // default false; inbound Content-Encoding: br gets 415
  // metrics: true, // off by default; Prometheus-style /metrics
  // upload: { localDir: "./uploads", requireAuth: true }, // not mounted by default
  // onRequestEnd: ({ path, method, status, durationMs }) => {},
  // onSSREnd: ({ path, mode, engine, durationMs, ok }) => {},
  // console: { slim: true }, // kind: "console" only; cold-start slim

  // ========== Plugins ==========
  // Plugins need name, version; optionally implement hooks (onInit, onRequest, onResponse, etc.)
  // Framework manages install/activate via PluginManager; plugins don't implement those
  plugins: [
    // Path string (load from file; export default or export const plugin)
    "./plugins/auth-plugin.ts",
    // Plugin object (implements Plugin interface)
    {
      name: "custom-plugin",
      version: "1.0.0",
      dependencies: [],
      config: { enabled: true },
      async onInit(container) {
        // Called when app init completes
      },
      async onRequest(ctx, container) {
        // Called before request; can return Response to short-circuit
      },
    },
  ],

  // ========== Middlewares ==========
  middlewares: [
    // Function form (must provide name for merge)
    {
      middleware: async (_req, _res, next) => {
        console.log("Request received");
        await next();
      },
      name: "request-logger",
    },
    // Path form
    "./middlewares/cors.ts",
    // With condition
    {
      middleware: "./middlewares/auth.ts",
      condition: (req) => req.url.startsWith("/admin"),
      name: "admin-auth",
    },
  ],
};

export default config;
```

**`logger`**: The root **`logger`** is a **`LoggerConfig`** for the whole
application (HTTP stack, framework logs, etc.).

---

### Render engine options

`config.render.engine` supports three values:

- **`"view"`** (recommended): Dweb’s native view template engine
  (`@dreamer/view`). Lightweight, no virtual DOM, fine-grained updates with
  signals; first-class support for SSR, SSG, CSR, and hybrid. See
  https://github.com/shuliangfu/view for details. See
  [View View Template Engine](#view-view-template-engine) below.
- **`"preact"`**: Lightweight React-compatible library; default in examples.
- **`"react"`**: Full React; set `engine: "react"` and ensure React is in
  dependencies.

All three support `mode: "ssr" | "csr" | "ssg" | "hybrid"`.

---

### SSR/SSG client hydration

When `render.mode` is `ssr` or `ssg`, you can control whether the framework
enables **client hydration** (injecting `globalThis.__DATA__` and the client
script so the current page becomes interactive after load, e.g. counters and
click handlers, without enabling client-side routing).

- **`render.loadCache`** (default **off**): short-lived in-memory cache for SSR
  page `load()` results.\
  Only `true` or `{ ttlMs }` enables it. The key contains only URL+params and
  **no session**, so do not enable it for personalized pages.
- **`render.ssr.hydrate`** (default `true`): When `mode` is `ssr`, if `true` the
  server injects hydration data and `_client.js` into the HTML; the client
  hydrates the current page only. Link clicks perform full page navigation (no
  SPA routing). Set to `false` to serve plain server-rendered HTML with no
  client script.
- **`render.ssr.stream`** (default `false`): Streaming SSR. Honored only for
  `engine: "view"`. In **dev**, responses use a `ReadableStream`; production
  falls back to the buffered string path when asset-manifest rewrite is
  required. Not Suspense selective streaming.
- **`render.ssg.hydrate`** (default `true`): When `mode` is `ssg`, if `true`
  each pre-rendered HTML file is injected with hydration data and `_client.js`
  after build so the page can hydrate in the browser. Set to `false` to output
  static HTML only.
- **`render.hydration.mismatchMode`** (`"continue" | "assert" | "remount"`,
  **View only**): Whole-page Hybrid/SSR mismatch strategy. Injects
  `globalThis.__DWEB_MISMATCH_MODE__`.
  - **Unset**: dweb client still **wipe+mount** (historical default). If you
    call `@dreamer/render` `hydrate()` without the field, render 1.4 defaults to
    explicit `continue` (2.x tolerance).
  - **view 3.0 engine** (when `mismatchMode` omitted): **dev → `assert` / prod →
    `remount`**. To keep 2.x “continue on mismatch”, set AppConfig explicitly:
    `hydration: { mismatchMode: "continue" }`.
  - `continue`/`assert`: view `hydrate` reuse SSR DOM; `remount`: wipe+mount.
  - **React/Preact: unsupported** (ignored).
- **`render.hydration.when`** (`"load" | "idle" | "visible" | "interaction"`,
  **View only**): when to call view `hydrate` for the whole page root, including
  layouts. Injected as `globalThis.__DWEB_HYDRATE_WHEN__` for SSR, hybrid, and
  SSG. Omitted or illegal values are not injected, so hydration stays immediate.
  The value is passed only when `mismatchMode` is `continue` or `assert` (reuse
  the server DOM). `load` is also immediate. **React/Preact ignore it.**

Both options require `@dreamer/router@^1.0.10` on the client (used by the
generated client bundle) so that when `hydrate` is enabled, link clicks use full
page navigation instead of client-side routing.

---

### CSR loading (`render.loading`, `_loading`)

The fullscreen loading overlay `#dweb-loading-overlay` is controlled by
`render.loading`, which is **off by default** (unset means off).

- `render.loading` unset or `false`: the CSR first-paint HTML does not emit
  `#dweb-loading-overlay` or its loading styles, client navigations do not
  create the overlay, and neither `routes/_loading.tsx` nor a `_loading.tsx` in
  any directory under `routes` has any effect.
- `render.loading: true`: the CSR first paint and client navigations show
  `#dweb-loading-overlay`, with a centered spinner by default. During a page
  transition the loading is still suppressed as before.

```ts
render: {
  mode: "csr",
  loading: true,
},
```

The page slot inside `#app` no longer renders a `.dweb-loading` placeholder.

When enabled, `_loading` replaces the overlay content:

- `routes/_loading.tsx`: root custom loading
- Directory `_loading.tsx`: any directory under `routes`, at any depth, may
  contain a `_loading.tsx`, for example `routes/a/b/c/_loading.tsx`. Lookup
  starts at the current route's directory and walks up to `routes/`; the nearest
  file wins, with no depth limit.

`.jsx`, `.ts`, and `.js` are also supported. Without `_loading`, the built-in
spinner is used.

### CSR page preload (`render.preload`)

Client route-module preload is controlled by `render.preload`, which is **off by
default** (unset means off).

- `render.preload` unset or `false`: same as today — no preload requests.
- `render.preload: true`: after the **current first screen** is ready, the
  client concurrently preloads every other client-loadable route page module
  (`ROUTE_LOADERS` / route chunks). It does not request `/__data`, and it does
  not prerender or replace the current page DOM. Dynamic routes still preload
  their route module when concrete params are unknown. The current page and API
  routes are skipped; preload failures do not affect the current page. Full
  preload includes `_404` / `_500` when present.
- `render.preload: { ... }`: when written as an object, `routes` is required. An
  object without `routes` does not enable preload. Omitted `depth`, `exclude`,
  and `concurrency` do not limit. Fields:
  - `depth`: optional; omitted means no depth limit. Max path-segment depth from
    the route-table path. `/` is 0, `/about` is 1, `/docs/a` is 2, `/a/b/c`
    is 3. `depth: 1` keeps routes with depth ≤ 1 (including the homepage).
  - `routes`: required for the object form. Include list. Entries may be exact
    paths, segment wildcards, or RegExp. Matching uses **route-table paths**
    (e.g. `/user/[id]`), not a concrete request URL.
  - `exclude`: optional; omitted means nothing is excluded. Exclude list with
    the same pattern rules as `routes` (applied last).
  - `concurrency`: max parallel module loads. Unset means no limit.

Wildcard `*` matches **one** path segment:

- `/` is only the homepage; `/*` means **all** routes (unlike `/`).
- `/docs/*` matches `/docs/a`, not `/docs`, and not `/docs/a/b`.
- `/docs/*/index` matches `/docs/a/index`; `/docs/*/*` matches `/docs/a/b`.

When both `depth` and `routes` are set, the intersection is kept. With path
filters (`depth` / `routes` / `exclude`), `_404` / `_500` are **not** added
unless `routes` explicitly matches them (e.g. `"/_404"` or `"_404"`).

The first screen is the page opened for this visit (not necessarily `/`); the
current page is always skipped.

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

### Client page transitions (`transition`)

For **client-side route changes** (CSR, Hybrid, and SSR/SSG **after hydrate when
client routing is used**), set a shared effect with `render.transition`. **Full
document reloads are not animated.**

- **Shared default**: `render.transition`
  - string: effect name, e.g. `"push"`
  - object: `{ type, durationMs?, easing?, origin? }` (`name` aliases `type`;
    `origin` for wipe / circular-reveal)
- **Per-page override**: on the page module, use an effect name, the object
  form, or a function:

```ts
export const transition = "fade-shift";

export const transition = async function (ctx: LoadContext) {
  return "push";
};
```

The function may be sync or async and may return an effect name, an options
object, or nothing. No return value means the page does not override the shared
setting. `ctx` is `LoadContext`. On a client navigation it includes the current
`url`, `pathname`, `path`, `search`, `params`, `query`, `cookies`, and `req`.
`app`, `container`, `session`, and `res` are server fields and are not present
for this browser call.

- **Demo**: `examples/view-csr/basic` → `/transitions` lists every effect for
  manual testing

**Built-in names** (`none` disables animation):

| Name                       | Description                                                                                                                                                                                                                     |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `none`                     | No animation                                                                                                                                                                                                                    |
| `push`                     | Enter from right / leave left (forward)                                                                                                                                                                                         |
| `pop`                      | Enter from left / leave right (back)                                                                                                                                                                                            |
| `slide-up`                 | Enter from bottom                                                                                                                                                                                                               |
| `slide-down` / `slide-top` | Enter from top (same family)                                                                                                                                                                                                    |
| `fade`                     | Cross-fade                                                                                                                                                                                                                      |
| `fade-shift`               | Fade with a slight vertical shift                                                                                                                                                                                               |
| `zoom-in`                  | Scale up from center                                                                                                                                                                                                            |
| `zoom-out` / `scale-down`  | Scale down / fade out (same family)                                                                                                                                                                                             |
| `parallax`                 | Layers move at different speeds                                                                                                                                                                                                 |
| `flip`                     | 3D flip                                                                                                                                                                                                                         |
| `page-curl`                | Book-curl **approximation** (not real paper physics)                                                                                                                                                                            |
| `fold`                     | Vertical fold open/close                                                                                                                                                                                                        |
| `circular-reveal`          | Circular clip reveal (`origin` optional)                                                                                                                                                                                        |
| `wipe`                     | Directional wipe (`origin` optional)                                                                                                                                                                                            |
| `spring`                   | Spring-like scale easing                                                                                                                                                                                                        |
| `shared-element` / `hero`  | Shared element: elements with the same `data-dweb-shared="id"` get matching `view-transition-name` values and animate via the View Transitions API when available; otherwise falls back to a full-page fade. `hero` is an alias |
| `container-transform`      | Container expand **approximation** (scale + radius); not a full Material container transform                                                                                                                                    |

Gesture-driven (scrubbed) transitions are **not implemented** yet.

---

### View View Template Engine

**View** is the framework’s own view layer, built on `@dreamer/view` and
integrated with `@dreamer/render`. It is the **recommended** template engine for
new Dweb projects.

**Why choose View?**

- **Lightweight and fast**: No virtual DOM; updates are fine-grained
  (signal-based reactivity and targeted DOM patches). Smaller runtime and less
  client-side work than virtual-DOM engines.
- **Familiar DX**: Declarative template syntax and built-in directives. See
  https://github.com/shuliangfu/view for details.
- **Native to the stack**: Designed for the Deno/JSR ecosystem. Same maintainer
  as Dweb; SSR, SSG, CSR, and hybrid modes are supported out of the box with no
  extra glue.
- **Unified with Dweb**: Same routing, `load()`, layouts, and build pipeline as
  Preact/React. Use `render.engine: "view"` and optional examples under
  `examples/view-*` (e.g. view-hybrid-flat, view-csr, view-ssg).

**Configuration**: Set `render.engine: "view"` in `AppConfig`. Client build will
use `@dreamer/render/client/view` for hydration and CSR. No separate “View init”
step; the framework wires the adapter automatically. Optional
`render.hydration.mismatchMode` and optional `render.hydration.when` (View-only;
see SSR/SSG client hydration above) control Hybrid/SSR/SSG first-paint
wipe+mount vs `hydrate`, and when that hydrate runs.

**Session**: For stateful apps, combine View with `config.session`
(`@dreamer/session`). Once `session` is set, `ctx.session` is available in
`load()`, API handlers, and middleware. See [Session Config](#session-config).

---

### Nested Config Fields

The nested fields of the config types referenced by `AppConfig` are listed below
so every available option can be looked up. Defaults and behavior follow the
corresponding library.

**`render`**

| Field                           | Type                                                             | Description                                                                                                                                                            |
| ------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `render.debug`                  | boolean                                                          | Render debug logs; default true in dev                                                                                                                                 |
| `render.engine`                 | `"react" \| "preact" \| "view"`                                  | Template engine                                                                                                                                                        |
| `render.mode`                   | `"ssr" \| "csr" \| "ssg" \| "hybrid"`                            | Render mode                                                                                                                                                            |
| `render.loadCache`              | boolean \| `{ ttlMs?: number }`                                  | Short-lived in-memory cache for page `load()` results; default off                                                                                                     |
| `render.ssr.hydrate`            | boolean                                                          | SSR client hydration; default true                                                                                                                                     |
| `render.ssr.stream`             | boolean                                                          | Streaming SSR; default false; only `engine: "view"`                                                                                                                    |
| `render.ssg.outputDir`          | string                                                           | Output directory for pre-rendered HTML                                                                                                                                 |
| `render.ssg.routes`             | string[]                                                         | Paths to pre-render                                                                                                                                                    |
| `render.ssg.dynamicRoutes`      | Record<string, string[]>                                         | Expand dynamic routes by params                                                                                                                                        |
| `render.ssg.hydrate`            | boolean                                                          | SSG client hydration; default true                                                                                                                                     |
| `render.ssg.preloadHtml`        | boolean \| `{ maxPages?: number; maxSizeMb?: number }`           | Preload HTML into memory at startup                                                                                                                                    |
| `render.hydration.mismatchMode` | `"continue" \| "assert" \| "remount"`                            | Whole-page hydration mismatch strategy, View only. Unset still wipe+mount                                                                                              |
| `render.hydration.when`         | `"load" \| "idle" \| "visible" \| "interaction"`                 | When to hydrate the whole page root, including layouts. Only with `continue` or `assert`. Omit to hydrate immediately. React/Preact ignore it                          |
| `render.transition`             | effect name \| `{ type?, name?, durationMs?, easing?, origin? }` | Shared client route transition                                                                                                                                         |
| `render.loading`                | boolean                                                          | CSR fullscreen loading overlay `#dweb-loading-overlay`, **default off**; only `true` shows it, and `_loading` has no effect while off                                  |
| `render.preload`                | boolean \| `{ routes, depth?, exclude?, concurrency? }`          | CSR route-module preload, **default off**; `true` preloads every other page; object form requires `routes`; omitted `depth`, `exclude`, and `concurrency` do not limit |

**`server` (`ServerOptions`)**: `mode`, `port`, `host`, `onListen`, `onError`,
`logger`, `debug`, `shutdownTimeout`, `lang`, `dev` (`hmr`: `enabled`, `path`,
`clientScript`; `watch`: `paths`, `ignore`, `options.recursive`; `lang`;
`builder`).

**`router` (`RouterOptions`)**: `routesDir`, `apiMode`, `redirects`,
`middlewares`, `skipAppValidation`, `apiOnly`, `debug`, `lang`.

**`pluginManagerOptions` (`PluginManagerOptions`)**: `autoActivate`,
`continueOnError`, `enableHotReload`, `hotReloadInterval`, `resourceLimits`.

**`build` (`BuildAppConfig`)**

- `build.server`: `entry`, `output`, `target`, `compile` (`minify`,
  `legalComments`, `sourcemap`, `platform`, `standalone`), `external`,
  `externalNpm`, `useNativeCompile`, `excludePaths`, `debug`, `logger`, `lang`.
- `build.client`: `entry`, `entries`, `output`, `engine`,
  `serverSideRouteBundle`, `bundle` (`minify`, `legalComments`, `sourcemap`,
  `splitting`, `format`, `external`, `alias`, `chunkNames`, etc.), `html`
  (`template`, `title`), `plugins`, `sourcemap`, `cssImport`, `debug`, `logger`,
  `lang`.
- `build.assets`: `css` (`extract`, `minify`, `autoprefix`), `images`
  (`compress`, `format`, `hash`, `quality`), `publicDir`, `assetsDir`,
  `exclude`.
- `build.build`: `mode`, `clean` (default `true`: wipe the output directory
  before build, including old hashed JS/CSS; set `false` to keep previous
  output), `cache`, `incremental`, `watch`, `onProgress`, `silent`,
  `slowBuildThreshold`, `validateConfig`, `logLevel`, `reportHTML`,
  `skipOutputLog`.
- `build.devCache`: `maxCssRouteCacheSize` (default 500), `maxVersionMapSize`
  (default 2000), `evictionBatchInterval` (default 50).
- `build.validateConfig`, `build.lang`.

**`logger` (`LoggerConfig`)**: `level`, `format`, `output` (`console`, `file`),
`color`, `showTime`, `showLevel`, `tags`, `context`, `filter`, `sampling`,
`maxMessageLength`.

**`securityHeaders` (object form `SecurityHeadersConfig`)**: `enabled`,
`contentSecurityPolicy`, `frameOptions` (`"DENY" \| "SAMEORIGIN" \| false`),
`referrerPolicy`, `permissionsPolicy`, `headers` (extra response headers;
override default security headers with the same name).

**`cors` (object form `CorsOptions`)**: `origin`, `methods`, `allowedHeaders`,
`exposedHeaders`, `credentials`, `maxAge`.

**`csrf` (object form `CsrfOptions`)**: `cookieName`, `headerName`, `fieldName`,
`cookieOptions`, `tokenGenerator`, `shouldSkip`, `shouldVerify`, `errorMessage`.

**`compression` (object form `CompressionOptions`)**: `level`, `threshold`,
`filter`, `enableBrotli`. Hashed JS and CSS keep the compressed bytes after the
first response. HTML and `/__data` are compressed per request and are not
stored.

**`rateLimit` (object form)**: `windowMs`, `max`, `skipSuccessfulRequests`,
`skipFailedRequests`, `trustProxy`, `keyGenerator`, `skip`, `message`,
`statusCode`. Static assets are always outside the limit: `/_client.js`,
`/_client/*`, hashed chunks, `/assets`, other static-plugin prefixes, and common
asset extensions (images, fonts, css, js, wasm, and so on). `/health` is not
counted. HTML documents, `/__data`, `/__version`, and `/api` still count. `skip`
can exempt more paths; it cannot put static assets back into the limit. A static
prefix of `/` or `/*` does not exempt pages.

**`metrics` (object form `MetricsOptions`)**: `enabled`, `endpoint`,
`includePercentiles`, `maxSamples`, `extractLabels`.

**`cookie` (`CookieAppConfig`)**: `secret` (HMAC signing secret for the session
cookie).

**`session` (`SessionOptions`)**: `store` (required), `name`, `maxAge`,
`cookie`, `autoSave`, `genId`, `secret`.

**`console` (`ConsoleAppConfig`)**: `slim`.

**`database` (`DatabaseAppConfig`)**: `default`, `connections`,
`managerOptions`.

**`socket` (`SocketConfig`)**

- `adapter: "socketio"` (aliases `"socket-io"`, `"socket.io"`): `config` or flat
  fields `path`, `allowCORS`, `cors` (`origin`, `methods`, `credentials`),
  `pingTimeout`, `pingInterval`, `transports`, `allowPolling`, `pollingTimeout`,
  `debug`, `logger`.
- `adapter: "websocket"`: `config` or flat fields `path`, `pingTimeout`,
  `pingInterval`, `debug`, `logger`.

**`upload` (object form `UploadAppConfig`)**

| Field                        | Description                                                                        |
| ---------------------------- | ---------------------------------------------------------------------------------- |
| `basePath`                   | Route prefix; default `/ui-view-upload`                                            |
| `localDir`                   | Local disk root; default `./uploads` (ignored when `storage` is set)               |
| `publicFileBasePath`         | Public download path prefix; default `${basePath}/file`                            |
| `storage`                    | Custom cloud storage adapter                                                       |
| `requireAuth`                | Require authentication; default true                                               |
| `authenticate`               | Authentication hook                                                                |
| `authorizeUpload`            | Authorization hook                                                                 |
| `maxFileSize`                | Max file size                                                                      |
| `maxPartSize`                | Max part size                                                                      |
| `allowedMimeTypes`           | Allowed MIME types                                                                 |
| `pathPrefix`                 | Storage path prefix                                                                |
| `verifyContentAfterComplete` | Verify content after completion                                                    |
| `sessionTtlMs`               | Upload session TTL (ms)                                                            |
| `onEvent`                    | Upload event callback                                                              |
| `virusScan`                  | `false` or `{ enable?, required?, host?, port?, timeout?, scanner? }`; default off |

---

### Socket.IO and WebSocket Config

Real-time supports two types via `socket.adapter`:

- **`adapter: "socketio"`** (aliases: `"socket-io"`, `"socket.io"`): Uses
  Socket.IO with fallback polling; good for compatibility. Default path
  `/socket.io/`.
- **`adapter: "websocket"`**: Uses native WebSocket; lighter. Default path
  `/ws`.

Supports nested `config` (recommended) or flat structure. Both mount on the main
HTTP server and share `server.port` and `server.host`.

**Plugin events**: With Socket configured, the framework calls `onSocket` and
`onSocketClose` on connect/disconnect for auth, logging, etc. Plugins only need
to implement these hooks.

---

### Session Config

When `config.session` is set (using `@dreamer/session`’s `SessionOptions`), the
framework mounts the session middleware and exposes `ctx.session` in `load()`,
API handlers, and middleware.

- **`store`** (required): Session store instance (e.g. from `createFileStore()`
  in `@dreamer/session`). Default directory for file store can be
  `~/.dreamer/dweb/sessions` (via `getDreamerDwebCacheDir()`).
- **`name`**: Cookie name (default from library).
- **`maxAge`**: Session max age in seconds.
- **`cookie`**: Cookie options applied when setting the session cookie: `path`,
  `domain`, `secure`, `httpOnly`, `sameSite`, `maxAge`, `expires`.
- **`autoSave`**, **`genId`**: Optional behavior from `@dreamer/session`.

Top-level `config.cookie.secret` is only for signing the session cookie.
`secure` / `sameSite` and other cookie options stay under
`config.session.cookie`. In production, unset fields default to `secure: true`
and `sameSite: "strict"` and are not overwritten when already set.

---

### MongoDB Replica Set Config

For MongoDB replica sets, configure in `mongoOptions`:

- **`replicaSet`**: Replica set name, e.g. `"rs0"`. Required when MongoDB uses
  replica set.
- **`directConnection`**: `true` = connect only to specified host:port (single
  node or Docker); `false` = auto-discover all nodes (distributed production).
- **`authSource`**: Auth source database, usually `"admin"`.

---

### Plugin Notes

`@dreamer/plugin` `Plugin` interface:

- **Required**: `name`, `version`
- **Optional**: `dependencies`, `config`, `validateConfig`, `onConfigUpdate`
- **Hooks** (optional): `onInit`, `onStart`, `onStop`, `onShutdown`,
  `onRequest`, `onResponse`, `onError`, `onRoute`, `onBuild`, `onBuildComplete`,
  `onSocket`, `onSocketClose`, `onHealthCheck`, `onHotReload`

**Note**: `install`, `activate`, `deactivate`, `uninstall` are **PluginManager**
methods, not plugin hooks. The framework handles register→install→activate;
plugins only implement the hooks they need.

---

## 3. Multi-app Mode Example

### Shared config (common/config/main.ts)

```typescript
import type { AppConfig } from "jsr:@dreamer/dweb";
import { getEnv } from "jsr:@dreamer/runtime-adapter";

/** Shared config for backend, frontend, etc. */
export const commonConfig = {
  appName: "my-project",
  version: "1.0.0",
  apiBasePath: "/api",
  backendPort: 3001,
  frontendPort: 3000,
};

/** Shared AppConfig fragment (getEnv for Deno/Bun compatibility) */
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

### Backend config (backend/config/main.ts)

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

### Frontend config (frontend/config/main.ts)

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

## 4. Environment-specific Config

The framework loads `main.{env}.ts` by environment:

- `main.ts`: Default config
- `main.dev.ts`: Dev (`RUNTIME_ENV=dev`)
- `main.prod.ts`: Production (merged before `main.build.ts` / `main.start.ts`
  when `RUNTIME_ENV` is `build` or `start`)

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

## 5. Minimal Config Example

Required and common options only:

```typescript
import type { AppConfig } from "jsr:@dreamer/dweb";

const config: AppConfig = {
  name: "my-app",
  version: "1.0.0",
  /** Upgrade prompt, off by default. Uncomment the next line when needed */
  // upgradePrompt: true,
  server: { port: 3000, host: "0.0.0.0" },
  router: { routesDir: "./src/routes" },
  render: { engine: "preact", mode: "hybrid" },
};

export default config;
```

---

## 6. Config Load Order

1. `config/main.ts`: Base config
2. `config/main.{env}.ts`: Env override (e.g. `main.dev.ts`)
3. Config passed to `new App(config)`: Highest priority

Merge is deep merge; later config overrides earlier for the same keys.

**Framework language (language)**: Affects CLI, logs, error messages. Set in
`config/main.ts`. Priority: `config/main.ts` `language` > env vars
`LANGUAGE`/`LC_ALL`/`LANG` > default `en-US`. Supports 9 locales (zh-CN, en-US,
ja-JP, ko-KR, es-ES, pt-BR, id-ID, de-DE, fr-FR); falls back to `en-US` if
unsupported.

### 6.1 Config Directory Inference

The framework infers the config directory from the entry path (config not yet
loaded when main.ts runs):

| Scenario      | Entry path example       | Inferred config dir                      |
| ------------- | ------------------------ | ---------------------------------------- |
| Single+src    | `src/main.ts`            | `src/config`                             |
| Single no src | `main.ts`                | `config`                                 |
| Multi+src     | `src/backend/main.ts`    | `src/backend/config`                     |
| Multi no src  | `backend/main.ts`        | `backend/config`                         |
| Prod single   | `dist/server.js`         | `src/config` or `config`                 |
| Prod multi    | `dist/backend/server.js` | `src/backend/config` or `backend/config` |

Fallback: `./config`, `./src/config`.

### 6.2 Config Validation

After merge, the framework calls `validateConfig()` to check:

- **Basic**: Types of `name`, `version`, `envPrefix`, `hotReload`
- **render**: `engine` is `"react"` or `"preact"`; `mode` is `"ssr"`, `"csr"`,
  `"ssg"`, or `"hybrid"`
- **middlewares**: Must have `name` (path form can infer; object form must have
  explicit `name`)
- **plugins**: Must have `name`
- **server / router / build / logger**: If present, must be objects

Validation failure throws `DwebErrorCode` (e.g. `CONFIG_NAME_INVALID`,
`CONFIG_MIDDLEWARE_MUST_HAVE_NAME`).

---

## 7. Config and Params Access

### 7.1 Framework config (config/main.ts series)

After app start, use `getConfig`, `getConfigValue`, `getConfigManager`:

```typescript
import { getConfig, getConfigManager, getConfigValue } from "jsr:@dreamer/dweb";

// Need app.container (in main.ts, plugins, middleware, API routes, etc.)
const container = app.container;

// Full AppConfig
const config = getConfig(container);

// Get by dot path
const port = getConfigValue<number>(container, "server.port", 3000);

// ConfigManager (envPrefix, hot reload)
const cm = getConfigManager(container);
const v = cm.get("key", "default");
```

### 7.2 Business config (config/params.ts)

Business config lives in `config/params.ts`; use `getParams`, `getParamValue`:

```typescript
// config/params.ts example
export default {
  features: { enablePay: true },
  api: { externalUrl: "https://api.example.com", timeout: 30000 },
  pagination: { defaultPageSize: 20 },
};

// Access
import { getParams, getParamValue } from "jsr:@dreamer/dweb";
const params = getParams(container);
const timeout = getParamValue<number>(container, "api.timeout", 30000);
```

### 7.3 Environment variables

**Method 1: Via Config (recommended)**

With `envPrefix: "APP_"`, env vars merge into config. Use `getConfigValue` or
`getConfigManager().get()`; **no** `runtime-adapter` needed:

```typescript
// With envPrefix: "APP_", APP_SERVER_PORT -> server.port
const port = getConfigValue(container, "server.port", "3000");
const dbHost = getConfigValue(container, "database.host", "localhost");
```

**Method 2: Direct read (requires runtime-adapter)**

When defining config in `config/main.ts`, or for unprefixed vars:

```typescript
import { getEnv } from "jsr:@dreamer/runtime-adapter";
const host = getEnv("DB_HOST") ?? "localhost";
const port = parseInt(getEnv("PORT") ?? "3000");
```
