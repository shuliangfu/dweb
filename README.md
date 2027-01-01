# @dreamer/dweb

> 📖 English | [中文文档](./docs/zh-CN/README.md)

> A full-stack Web framework compatible with Deno, Bun and Node.js, integrating
> @dreamer/* libraries for an out-of-the-box development experience.

[![JSR](https://jsr.io/badges/@dreamer/dweb)](https://jsr.io/@dreamer/dweb)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](./LICENSE)
[![Tests](https://img.shields.io/badge/tests-1546%20passed-brightgreen)](./docs/en-US/TEST_REPORT.md)

---

## 🎯 Overview

A full-stack Web framework similar to Next.js, Remix, and SvelteKit, providing
complete server and client support.

**Three template engines**: The framework supports **View** (recommended),
Preact, and React. **View** is Dweb’s native view layer (`@dreamer/view`):
lightweight, no virtual DOM, fine-grained updates with signals, and first-class
SSR/SSG/CSR/hybrid. See https://github.com/shuliangfu/view for details. Preact
is lightweight and React-compatible; React is fully supported via
`render.engine`.

---

## 📦 Installation

### Install dweb-cli globally

To use `dweb-cli` commands (e.g. `dweb-cli init`, `dweb-cli dev`) from any
directory, run the setup script:

```bash
deno run -A jsr:@dreamer/dweb/setup
```

After installation, run `dweb-cli upgrade` to get the latest version.

After installation, you can run:

```bash
dweb-cli init [appName]   # Initialize new project
dweb-cli dev              # Start dev server
dweb-cli build            # Build for production
dweb-cli start            # Start production server
dweb-cli generate (g)     # Generate code
dweb-cli db migrate (m)   # Database migration
dweb-cli --help           # Full help
```

**Framework options**:

- **View (recommended)**: Dweb’s native view engine—lightweight, no virtual DOM,
  signals + declarative directives; set `render.engine: "view"`
- **Preact**: Lightweight, React-compatible; default in many examples
- **React**: Set `render.engine: "react"` in config
- **Session**: Optional `config.session` (`@dreamer/session`); then
  `ctx.session` in `load()`, API, middleware. In production, set `cookie.secret`
  (≥32 characters); unset cookie flags default to `secure` +
  `sameSite: "strict"`. CSRF is auto-enabled (`csrf: false` to opt out).
- **Render modes**: `render.mode` supports `ssr`, `csr`, `ssg`, `hybrid`

Install standalone libraries as needed (dweb already includes these):

```bash
# Core (dweb depends on these)
deno add jsr:@dreamer/service
deno add jsr:@dreamer/middleware
deno add jsr:@dreamer/plugin
deno add jsr:@dreamer/server
deno add jsr:@dreamer/router
deno add jsr:@dreamer/render
deno add jsr:@dreamer/esbuild
deno add jsr:@dreamer/socket-io

# Data layer (optional)
deno add jsr:@dreamer/database
deno add jsr:@dreamer/cache
deno add jsr:@dreamer/storage

# Tooling (dweb depends on some)
deno add jsr:@dreamer/logger
deno add jsr:@dreamer/config
deno add jsr:@dreamer/utils
deno add jsr:@dreamer/runtime-adapter
```

---

## 🌍 Compatibility

- **Runtimes**: Deno 2.6+, Bun ≥1.4.4, or Node.js ≥22.23.4 (Node 24 / 26:
  ≥24.22.1 / ≥26.12.1). `dweb doctor` checks these HTTP2Shell floors
- **Inbound Brotli**: request `Content-Encoding: br` is rejected with 415 unless
  `allowBrotliRequestEncoding: true`. Response `enableBrotli` stays off by
  default
- **Server**: ✅ Full support (Deno, Bun and Node.js)
- **Client**: ✅ Browser (SSR, CSR, SSG, Hybrid)
- **Cross-platform**: ✅ Fully compatible with macOS, Linux, and Windows—works
  out of the box with no extra configuration
- **Bun build argv**: use `bun run <entry> -- --build` (the `--` ensures
  `--build` reaches the app on Windows Bun; Deno／Node keep `--build` without
  `--`)
- **Windows Bun (known limits)**: on Windows+Bun, spawned `bun run … -- --build`
  / init-and-serve may exit 0 with empty stdout and no dist (upstream
  Bun)—related **integration** cases temporarily skipped via
  `SKIP_WINDOWS_BUN_CHILD_PROCESS`. **CI also disables** Windows Bun **e2e**
  (browser); Linux/macOS Bun e2e and other OS/runtimes stay on
- **Dependencies**: Integrates all @dreamer/* libraries

### Node.js Usage

dweb CLI commands work under Node.js 22.23.4+ via `tsx` (TypeScript loader):

```bash
# Install dweb-cli globally (from Deno/Bun, works on all runtimes)
deno run -A jsr:@dreamer/dweb/setup

# Or run directly with Node.js
npx tsx jsr:@dreamer/dweb/cli dev
```

For Node.js projects, use `npm` to install and `npx tsx` to run dweb commands.
The framework auto-detects the runtime and adapts subprocess spawning
(`deno run` → `node --import tsx`, filtering Deno-specific flags).

---

## ✨ Features

- ✅ **Full-stack support**: Server + client integrated development
- ✅ **File-based routing**: File-system based routing, similar to Next.js
- ✅ **SSE file routes**: Return `sse()` from a handler to push
  `text/event-stream` events
- ✅ **Multiple render modes**: SSR, CSR, SSG, Hybrid; **in CSR/Hybrid, use
  route `load` to supply data—no manual API requests**; the framework runs
  `load` on the server and passes data to the page via `/__data`
- ✅ **View (recommended)**: Native view engine—lightweight, no virtual DOM,
  signals + declarative directives; Preact and React also supported
- ✅ **Socket.IO built-in**: Real-time bidirectional communication, mounted on
  the same HTTP server; configure `socket: { adapter: "socketio", ... }` to
  enable; supports plugin `onSocket`, `onSocketClose` hooks
- ✅ **Session**: Optional `config.session` (`@dreamer/session`); `ctx.session`
  available in `load()`, API handlers, and middleware. Production requires
  `cookie.secret` (≥32 characters) and defaults to `secure` +
  `sameSite: "strict"`; CSRF is auto-enabled (`csrf: false` to opt out)
- ✅ **Security defaults**: Outside `dev`, `securityHeaders` and `rateLimit` are
  on; static and upload paths use realpath bounds. Inbound
  `Content-Encoding: br` is rejected with 415 unless
  `allowBrotliRequestEncoding: true`. See [SECURITY](./docs/en-US/SECURITY.md)
- ✅ **Middleware system**: General-purpose middleware for HTTP, WebSocket,
  message queues, and more
- ✅ **Plugin system**: Plugin lifecycle, dependencies, event system, hot reload
- ✅ **Event system**: App extends EventEmitter, supports lifecycle and custom
  events (on/emit/once/off)
- ✅ **Service container**: Dependency injection and service management
- ✅ **Database support**: Multiple adapters (PostgreSQL, MySQL, SQLite,
  MongoDB); configure `database` to use
- ✅ **Cache**: Install @dreamer/cache for Redis, memory, file cache (dweb does
  not bundle; initialize separately)
- ✅ **Task queue**: Install @dreamer/queue for async tasks, scheduled tasks,
  persistent queues
- ✅ **Unified error handling**: DwebError class with error codes
  (DWEB_E01–E35), i18n, `throwDwebError` / `createDwebError` / `isDwebError` /
  `setDwebErrorTranslator`
- ✅ **Internationalization (i18n)**: Built-in 9 locales (zh-CN, en-US, ja-JP,
  ko-KR, es-ES, pt-BR, id-ID, de-DE, fr-FR); config via `language` or env vars
- ✅ **Type safety**: Full TypeScript support
- ✅ **Developer experience**: HMR (hot module replacement), CLI tools, code
  hints
- ✅ **Upgrade prompt**: Optional `upgradePrompt` compares `AppConfig.version`
  and asks open tabs to refresh over SSE when a new release is live

## Architecture

### Core framework layer (dweb direct dependencies)

1. **@dreamer/service** - Service container (dependency injection)
   - Role: Framework core, manages all services and dependencies
   - Importance: ⭐⭐⭐⭐⭐

2. **@dreamer/middleware** - General-purpose middleware system
   - Role: Middleware chain invocation, error handling, async support
   - Importance: ⭐⭐⭐⭐⭐

3. **@dreamer/plugin** - Plugin management system
   - Role: Plugin lifecycle, plugin dependencies, plugin events
   - Depends on: @dreamer/service
   - Importance: ⭐⭐⭐⭐⭐

4. **@dreamer/server** - HTTP server
   - Role: Handles HTTP requests and responses, integrates routing and rendering
   - Depends on: @dreamer/middleware
   - Importance: ⭐⭐⭐⭐⭐

5. **@dreamer/router** - File-based routing system
   - Role: File-system based route scanning and matching
   - Importance: ⭐⭐⭐⭐⭐

6. **@dreamer/render** - Rendering engine
   - Role: SSR / SSG / CSR / hybrid (View, Preact, React; View recommended)
   - Importance: ⭐⭐⭐⭐⭐

7. **@dreamer/esbuild** - Build tool
   - Role: Server and client code compilation
   - Importance: ⭐⭐⭐⭐⭐

8. **@dreamer/socket-io** - Real-time communication
   - Role: WebSocket real-time bidirectional communication (Socket.IO protocol)
   - Importance: ⭐⭐⭐⭐

9. **@dreamer/session** - Session management
   - Role: Server-side session store and cookie handling; with `config.session`
     set, `ctx.session` is available in `load()`, API handlers, and middleware.
     Production requires `cookie.secret` and auto-enables CSRF
   - Importance: ⭐⭐⭐⭐

### Tooling layer

10. **@dreamer/logger** - Logging

- Role: Application log recording
- Importance: ⭐⭐⭐⭐⭐

11. **@dreamer/config** - Config management

- Role: Application config loading and merging
- Importance: ⭐⭐⭐⭐

12. **@dreamer/utils** - Utility functions

- Role: General utilities
- Importance: ⭐⭐⭐⭐

13. **@dreamer/console** - Console / CLI

- Role: CLI output and interaction (command module)
- Importance: ⭐⭐⭐

14. **@dreamer/runtime-adapter** - Runtime adapter

- Role: Unified fs, path, env, cwd APIs for Deno/Bun
- Importance: ⭐⭐⭐⭐⭐

### dweb internal structure (source directory)

| Dir/File   | Description                                                                                                                                                                                                                                                                 |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `core/`    | Core: app, config, service, middleware, plugin, lifecycle, database, plugin-events, runtime-adapter                                                                                                                                                                         |
| `feature/` | Features: server, router, render, render-ssr, render-csr, render-ssg, render-hybrid, build, csr-client-builder, csr-client-middleware, load-data-middleware (load data and session injection), load-route-module, render-utils, module-cache, socket-io, websocket, command |
| `types/`   | Types: AppConfig, IApp, context (LoadContext, ServerResponse, createMetaContext, createLoadContext, parseCookies, etc.)                                                                                                                                                     |
| `utils/`   | Utilities: logger, version, errors (unified error handling with i18n), cache-dirs, config-loader, i18n, asset-manifest, path, runtime, etc.                                                                                                                                 |
| `cmd/`     | Subcommand implementations: init, dev, build, start, preview, generate, db, upgrade, test, fmt, lint, clean, update                                                                                                                                                         |
| `locales/` | Locale messages (zh-CN, en-US, ja-JP, etc.)                                                                                                                                                                                                                                 |
| `cli.ts`   | CLI entry (createCLI)                                                                                                                                                                                                                                                       |
| `mod.ts`   | Main entry, unified exports                                                                                                                                                                                                                                                 |

### Optional extensions (install as needed)

The following libraries are not bundled in dweb; install separately as needed:

- **@dreamer/database** - Database (PostgreSQL, MySQL, SQLite, MongoDB)
- **@dreamer/cache** - Cache (Redis, memory, file)
- **@dreamer/storage** - File storage
- **@dreamer/queue** - Task queue (requires separate install)
- **@dreamer/websocket** - Native WebSocket (Socket.IO is built into dweb)
- **@dreamer/store** - Client state
- **@dreamer/web3** - Blockchain

## Architecture diagram

The diagram below shows the relationship between dweb layers and core modules.

```mermaid
flowchart TB
    A[Server]
    B[Client]

    TITLE["@dreamer/dweb<br/>Core framework layer"]

    subgraph core
        direction LR
        C1["service<br/>Service container"] --- C2["middleware<br/>General middleware"] --- C3["plugin<br/>Plugin system"] --- C4["server<br/>HTTP server"] --- C5["router<br/>Routing"] --- C6["render<br/>Rendering (SSR/SSG)"] --- C7["esbuild<br/>Build tool"] --- C8["socket-io<br/>Real-time"]
    end

    subgraph data["Data layer"]
        D1[database]
        D2[cache]
        D3[storage]
    end

    subgraph tool["Tooling layer"]
        T1[logger]
        T2[config]
        T3[utils]
        T4["runtime-adapter"]
    end

    A --> TITLE
    B --> TITLE
    TITLE --> core
    core --> data
    core --> tool
```

**Note**: In the data layer, database is built into dweb (configure `database`
to use); cache and storage require separate install of `@dreamer/cache` and
`@dreamer/storage` and manual initialization. AppConfig has no cache config
option.

---

## Request lifecycle and data flow

The complete flow of an HTTP request in dweb is as follows:

```mermaid
sequenceDiagram
    participant Client
    participant Server
    participant Middleware
    participant Socket
    participant Router
    participant Render
    participant Plugin

    Client->>Server: HTTP Request
    Server->>Middleware: Global middleware chain

    alt Path matches /socket.io or /ws
        Middleware->>Socket: Delegate to Socket
        Socket->>Client: Socket.IO / WebSocket response
    else Regular HTTP
        Middleware->>Router: Route match
        Router->>Plugin: emitOnRequest
        alt Route matched
            Router->>Render: SSR/CSR/SSG/Hybrid render
            Render->>Plugin: emitOnResponse
            Render->>Client: HTML / JSON response
        else 404
            Router->>Client: _404.tsx or 404 response
        end
    end
```

### Middleware execution order

1. **Global middleware**: Middlewares registered via `app.use()`, executed in
   registration order
2. **Socket delegation**: If `socket.adapter` is configured, path prefix match
   delegates to Socket.IO or WebSocket
3. **Config middleware**: Middlewares in `config.middlewares`
4. **Route middleware**: Route-level middleware exported from
   `routes/_middleware.ts`
5. **Route matching**: `@dreamer/router` matches based on `routesDir` scan
   results
6. **Client scripts**: `/_client.js` and hashed split chunks at the site root
   are served before plugin `onRequest`, so unauthenticated pages (including
   login) receive JavaScript rather than a login-page HTML redirect
7. **Plugin events**: `pluginEventsMiddleware` triggers `onRequest`,
   `onResponse`
8. **Rendering**: Selects SSR/CSR/SSG/Hybrid renderer based on `render.mode`

### App initialization flow

```
new App(config)
  → Set RUNTIME_ENV (dev/build/start)
  → Initialize ServiceContainer
  → Async _initializeConfig:
      → Load config/main.ts, main.{env}.ts
      → Deep merge config, validate
      → Initialize Logger, Lifecycle, Middleware, Plugin
      → Register plugins, middlewares, route middlewares
      → Initialize Render, Router, Build, Server
      → If socket configured: initialize Socket.IO or WebSocket
      → emit("init")
  → start() waits for _initPromise
  → Lifecycle starting → started
  → Start HTTP server
  → emit("start")
```

---

## 🎯 Use cases

(Single-app, multi-app, full-stack, SSR/CSR/SSG/Hybrid, etc. See "Application
modes" and "Quick start" below.)

## Application modes

@dreamer/dweb supports **single-app / multi-app** project layouts and three
**app kinds** (`AppConfig.kind`).

### Three app kinds (`kind`)

Set top-level `kind` in `config/main.ts` (same level as `name`). Omit it to keep
the legacy default: `web`.

| `kind`          | Purpose       | Routes                                                                                                                    | Runtime                                                                        |
| --------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `web` (default) | Page app      | `_app` / `_layout` / pages; nested `routes/api/` allowed                                                                  | Client build + HTML shell (SSR/CSR/SSG/Hybrid)                                 |
| `api`           | Pure HTTP API | No `_app`; handlers live directly under `routes/` (e.g. `routes/hello.ts` → `/hello`); **not** forced under `routes/api/` | **Skips** client build and HTML render; `dev`/`start` serve JSON/Response only |
| `console`       | CLI app       | Export callable actions (e.g. `hello` / `crond`)                                                                          | No HTTP listen; driven by `dweb-cli run <route>/<action>`                      |

```ts
// Pure API config (config/main.ts)
export default {
  name: "api",
  kind: "api",
  version: "1.0.0",
  server: { port: 3001 },
  router: { routesDir: "./src/routes" },
};
```

```ts
// routes/hello.ts — GET/POST /hello
import type { ApiContext } from "@dreamer/dweb";
import { json } from "@dreamer/router";

export async function GET(_ctx: ApiContext) {
  return json({ message: "Hello API" });
}

export async function POST(ctx: ApiContext) {
  const body = (ctx.body as Record<string, unknown> | undefined) ??
    await ctx.req.json().catch(() => ({}));
  return json({ message: "created", data: body });
}
```

```bash
# Console app (kind=console) — no HTTP listen
dweb-cli run                  # TTY: arrow-key menu; pipe: exit 2
dweb-cli run hello/world
dweb-cli run hello:world      # same route as hello/world
dweb-cli run --list
dweb-cli run --help                 # every command, with parameters
dweb-cli run hello/world -h         # one command; does not run it
dweb-cli run user/add admin admin@qq.com 13800138000
dweb-cli run user/add --username admin --email admin@qq.com --phone 13800138000
dweb-cli run crond/start          # one console app; -a/--app is rejected
dweb-cli run slow/job --timeout 5000  # timeout control (exit code 124)
dweb-cli generate -t console -n user/seed
```

```typescript
// Single-action command: routes/hello/world.ts (invoked via `dweb-cli run hello/world`)
import type { ConsoleContext } from "@dreamer/dweb";

export const meta = {
  description: "User data seeding and setup",
  actions: {
    run: { description: "Run user seeding" },
  },
};

/** Default action handler (supports default, run, or main) */
export async function run(ctx: ConsoleContext): Promise<void> {
  const name = await ctx.inputOption("name", "Name: ");
  const email = await ctx.inputArg(0, "Email: ");
  if (!await ctx.confirmFlag("yes", "Continue?")) return;
  ctx.success(`${name} <${email}>`);
  ctx.table([{ name, email }]);
}
```

```typescript
// Multi-action aggregation command: routes/crond.ts (invoked via `dweb-cli run crond/start`)
import type { ConsoleContext } from "@dreamer/dweb";

export const meta = {
  description: "Cron daemon task manager",
  actions: {
    start: { description: "Start background cron daemon" },
    stop: { description: "Stop running cron daemon" },
  },
};

export async function start(ctx: ConsoleContext): Promise<void> {
  ctx.log.info("Starting crond...");
}

export async function stop(ctx: ConsoleContext): Promise<void> {
  ctx.log.info("Stopping crond...");
}
```

See also `examples/app-kinds/multi-web-api-console`. Its `ctx/args`, `ctx/ask`,
`ctx/print`, `ctx/table`, `ctx/spinner`, and `ctx/color` commands call the
prompt, output, table, progress, spinner, and color methods. `ctx/fields` prints
the context and CLI shapes. `ctx/hooks` shows `before`, `after`, and a numeric
exit code.

`dweb-cli run` loads `console/main.ts` when it exports an `App`. Configure
middleware and plugins there, and/or in `console/config` with the same top-level
`plugins` and `middlewares` fields used by HTTP apps. Do not call `app.start()`
in the entry — the CLI starts the app.

```ts
// console/main.ts
import { App } from "@dreamer/dweb";
import type { ConsoleMiddleware } from "@dreamer/dweb";

const app = new App({
  kind: "console",
  // plugins: [myPlugin],
  // middlewares: [myMiddleware],
});

const tag: ConsoleMiddleware = async (ctx, next) => {
  ctx.log.info(`running ${ctx.name}`);
  return await next();
};
app.use(tag);
// await app.registerPlugin(myPlugin);

export default app;
```

### Console context

`dweb-cli run` builds one `ConsoleContext` and passes it to the action.
Command-line values stay on `args` and `options`. Helpers read them first and
ask only when the value is missing. `@dreamer/console` prompt, output, table,
progress, spinner, and color helpers are methods on the same object, with the
same signatures. The console package's own command parser is not on `ctx`.

| Helper         | Behavior                                                                                           |
| -------------- | -------------------------------------------------------------------------------------------------- |
| `arg(index)`   | Positional argument, or `undefined`                                                                |
| `option(name)` | Parsed `--name` value (`true` for a bare flag, string when a value was given)                      |
| `flag(name)`   | `true` only when the option is boolean `true`. `--name Ada` is not a flag                          |
| `inputArg`     | Return a non-empty positional value, otherwise `input()`                                           |
| `inputOption`  | Return a non-empty string or finite number option, otherwise `input()`. A boolean flag is not text |
| `confirmFlag`  | Return an existing `true` or `false` option, otherwise `confirm()`                                 |
| `keepAlive()`  | Stay pending until `ctx.signal` aborts. An already aborted signal resolves at once                 |

A validator that returns a message throws `Error` with that message. If
`ctx.signal` is already aborted (`--timeout`), prompt methods throw `AbortError`
before reading the keyboard.

`dweb-cli run` exits when the action promise settles, then stops the app. Await
`ctx.keepAlive()` after a server is listening so the action stays pending.
`ctx.signal` aborts on `--timeout`. Ctrl+C is handled by the app signal handler,
which stops and shuts down the process. A command that should stay up omits
`--timeout`. On a file route this matches `@dreamer/console`
`Command.keepAlive()`.

```ts
export async function serve(ctx: ConsoleContext): Promise<void> {
  // start listening, then hold the process
  await ctx.keepAlive();
}
```

### Run from a web or API handler

`IApp` carries `console`. A page `load(ctx)` and a file-route API handler run
the same console routes in the current process. This does not shell out to
`dweb-cli run`.

```ts
import type { ApiContext, LoadContext } from "@dreamer/dweb";

export async function POST(ctx: ApiContext): Promise<Response> {
  const code = await ctx.app.console.run("hello/world");
  return ctx.res.json({ code });
}

export async function load(ctx: LoadContext) {
  await ctx.app.console.run("hello/world", {
    args: ["Ada"],
    options: { force: true },
  });
  await ctx.app.console.run("hello/world", ["Ada", "--force"]);
  return { ok: true };
}
```

`hello/world` and `hello:world` are the same route. The command uses this App's
container. It does not start another process, and it does not stop the web or
API app when the action finishes. The return value is the exit code (a finite
number from the action, otherwise `0`). Printed lines go to this process's
standard output.

Routes come from the project's console app (`src/console/routes`, or
`console/routes` when the project has no `src/` directory). Plugins already
active on this App contribute their console commands. Pass `projectRoot` when
the working directory is not the project root. `signal`, `cwd`, and `keepAlive`
are the other fields on the optional input object.

`keepAlive()` throws an error named `ConsoleKeepAliveError` unless the call
passes `{ keepAlive: true, signal }`. A missing route throws
`ConsoleRouteNotFoundError`.

**Ask**

| Method                  | Behavior                                                            |
| ----------------------- | ------------------------------------------------------------------- |
| `prompt`                | One line. Second argument hides input. Optional default and timeout |
| `input`                 | Text, with an optional validator and required flag                  |
| `inputPassword`         | Hidden password, minimum length, then confirm                       |
| `inputEmail`            | Email check                                                         |
| `inputUsername`         | Length and `[A-Za-z0-9_]`                                           |
| `inputNumber`           | Number, with optional min and max                                   |
| `confirm`               | Yes/no. Default is no                                               |
| `select`                | Numbered single choice. Returns a 0-based index                     |
| `multiSelect`           | Comma-separated numbers. Optional min and max counts                |
| `pause`                 | Wait for Enter                                                      |
| `interactiveMenu`       | Arrow keys. Falls back to numbers when raw mode is unavailable      |
| `interactiveMultiMenu`  | Space toggles, Enter confirms                                       |
| `interactiveMenuSearch` | Filter by typing, then arrows and Enter                             |

**Print**

| Method          | Behavior                |
| --------------- | ----------------------- |
| `success`       | Green check line        |
| `error`         | Red cross on stderr     |
| `warning`       | Yellow warning          |
| `info`          | Blue info line          |
| `title`         | Cyan heading            |
| `separator`     | Horizontal rule         |
| `keyValue`      | One key and value       |
| `keyValuePairs` | Several keys and values |
| `list`          | Bulleted lines          |
| `numberedList`  | Numbered lines          |

**Table and progress**

| Method                  | Behavior                                      |
| ----------------------- | --------------------------------------------- |
| `table`                 | Rows of objects. Optional columns and borders |
| `keyValueTable`         | Two-column key/value table                    |
| `progressBar`           | One progress line                             |
| `progressBarLive`       | Redraw the progress line in place             |
| `progressBarLiveFinish` | End the live progress line with a newline     |

**Spinner**

| Method           | Behavior                      |
| ---------------- | ----------------------------- |
| `startSpinner`   | Start the braille spinner     |
| `stopSpinner`    | Stop it without a result line |
| `succeedSpinner` | Stop and print a success line |
| `failSpinner`    | Stop and print a failure line |

**Color and cursor**

| Method           | Behavior                                      |
| ---------------- | --------------------------------------------- |
| `colors`         | ANSI color codes                              |
| `colorize`       | Color a string when the terminal allows color |
| `stripAnsiCodes` | Remove color codes                            |
| `shouldUseColor` | Whether color output is enabled               |
| `clearScreen`    | Clear the terminal                            |
| `hideCursor`     | Hide the cursor                               |
| `showCursor`     | Show the cursor                               |
| `moveCursor`     | Move to a 1-based row and column              |
| `clearLine`      | Clear the current line                        |

`ctx.log` remains the application logger. `ctx.success` and `ctx.error` are the
styled console lines above.

Directory-level `_middleware.ts` files under `routes/` apply to commands in that
folder and below (root to leaf), just like HTTP. A middleware can wrap `next()`
or return an exit code without calling `next()` to block the command.

Order (outer → inner):

1. Global `console/middlewares/*.ts` (filename sort)
2. `config.middlewares` (`main.ts` + `main.dev.ts` / `main.prod.ts` + entry
   config)
3. `app.use()` in `console/main.ts`
4. Directory `_middleware.ts` under `routes/` (root to the command directory)
5. Route module `before` → action → `after`

If a timing middleware uses `ctx.log.debug(...)` and `logger.level` is `info`,
the line will not appear. Use `ctx.log.info(...)` or set
`logger.level: "debug"`.

Configured console plugins can also provide commands. Set `console.routesDir`
(default `"routes"`, overridable; resolve a relative path with
`console.baseDir`, usually `new URL(".", import.meta.url)`). Command modules use
the same `run` / `default` / `main` shape as host routes. An optional
`console.basePath` namespaces them (for example `staff/hello`). A plugin may
instead set `console.command` to expose a single command from the plugin file
itself. Host routes win when the name already exists. This is a dweb console
feature; it does not use HTTP `onRoute`, and `@dreamer/plugin` does not need an
upgrade. See `examples/app-kinds/multi-web-api-console`.

`dweb-cli init` can scaffold Web / API / Console. In multi-app mode each app
picks its own `kind` and shares `common/`. **At most one** `api` and **at most
one** `console` per project. Their directories are fixed as `api` and `console`;
init does not ask for those names.

### SSE file routes

File-route `GET` / `POST` handlers can `return sse()` to push events
(`Content-Type: text/event-stream`). The browser connects with `EventSource`.
The helper writes the response headers (including `Cache-Control: no-store` and
`X-Accel-Buffering: no`) and runs your cleanup function when the client
disconnects. Production compression skips this content type, so the long-lived
stream is not buffered into memory.

```ts
// routes/ticks.ts — GET /ticks
import type { ApiContext } from "@dreamer/dweb";
import { sse } from "@dreamer/dweb";

export function GET(ctx: ApiContext) {
  return sse(ctx, (push) => {
    push.send({ time: Date.now() }, "tick");
    const timer = setInterval(() => {
      push.send({ time: Date.now() }, "tick");
    }, 1000);
    return () => clearInterval(timer);
  }, { retry: 3000, pingInterval: 15_000 });
}
```

```js
// Browser
const es = new EventSource("/ticks");
es.addEventListener("tick", (ev) => {
  console.log(JSON.parse(ev.data));
});
```

`push.send(data, event?, id?)` JSON-stringifies non-strings and splits multiline
values into `data:` lines. Also available: `push.comment()`, `push.ping()`, and
`push.close()`. Options: `retry` (ms, for browser reconnection), `pingInterval`
(automatic heartbeat), `signal`, `headers`, and `status`.

### Single-app mode (default)

Single App instance, suitable for most scenarios.

### Multi-app mode

Supports multiple apps (e.g. backend, frontend, mobile). Each app runs
independently and can share common code and config.

**Multi-app conventions**:

- **Web apps** (e.g. backend/admin): pages, `_app.tsx`, route views. You choose
  the directory name. `api` and `console` are reserved.
- **API apps**: directory name is fixed as `api` (one per project). Set
  `kind: "api"`; scaffold generates handlers under `routes/` with no `_app`.
- **Console apps**: directory name is fixed as `console`; only one per project.

See the Chinese design note
[2026-08-25-app-kinds-init-实现分析.md](./docs/zh-CN/2026-08-25-app-kinds-init-实现分析.md).

---

## 🚀 Quick start

### 1. Create project

Use dweb-cli to create a project (install dweb-cli globally first; see "Install
dweb-cli globally" above):

```bash
dweb-cli init my-app
cd my-app
```

### 2. Project structure

**Directory structure notes**:

- **Default use of `src/` directory** (recommended): The framework uses `src/`
  by default to organize code
- **Optional: no `src/` directory**: If you prefer not to use `src/`, you can
  create files directly in the project root
- All path configs are customizable; specify the correct paths in config
  according to your project structure

#### Single-app mode (default basic)

**Default structure (with src/)**:

```
my-app/
├── src/
│   ├── routes/          # File-based routes
│   │   ├── _app.tsx    # App root component (required; HTML structure goes here)
│   │   ├── _layout.tsx # Layout component
│   │   ├── _404.tsx    # 404 error page
│   │   ├── _error.tsx  # Error page
│   │   ├── _middleware.ts # Route middleware
│   │   ├── index.tsx   # / route
│   │   ├── about.tsx   # /about route
│   │   └── user/
│   │       └── [id].tsx # /user/:id route
│   ├── main.ts         # Server entry
│   └── config/         # Config files
│       ├── main.ts     # Default config
│       └── main.dev.ts # Dev config
└── deno.json
```

**Optional structure (without src/)**:

If you don't want to use `src/`, you can create files directly in the project
root:

```
my-app/
├── routes/             # File-based routes
│   ├── _app.tsx        # App root component (required)
│   ├── _layout.tsx     # Layout component
│   ├── index.tsx       # / route
│   └── about.tsx       # /about route
├── main.ts             # Server entry
├── config/             # Config files
│   ├── main.ts         # Default config
│   └── main.dev.ts     # Dev config
└── deno.json
```

**Note**: If you don't use `src/`, update paths in config to `"./routes"`,
`"./main.ts"`, etc.

#### Multi-app mode advanced

**Default structure (with src/)**:

```
my-app/
├── src/
│   ├── backend/         # Admin app (default with pages, _app.tsx, route views)
│   │   ├── main.ts     # Backend entry
│   │   ├── routes/     # Backend routes (pages + optional api)
│   │   │   ├── _app.tsx
│   │   │   ├── index.tsx
│   │   │   └── api/    # Optional API routes
│   │   └── config/     # Backend config
│   │       ├── main.ts
│   │       └── main.dev.ts
│   ├── frontend/       # Frontend app
│   │   ├── main.ts     # Frontend entry
│   │   ├── routes/     # Frontend routes (page routes)
│   │   │   ├── _app.tsx
│   │   │   ├── index.tsx
│   │   │   └── about.tsx
│   │   └── config/     # Frontend config
│   │       ├── main.ts
│   │       └── main.dev.ts
│   └── common/          # Shared code and config
│       ├── config/     # Shared config
│       │   ├── main.ts     # Shared default config
│       │   └── main.dev.ts # Shared dev config
│       ├── services/   # Shared services
│       ├── utils/      # Shared utilities
│       └── types/      # Shared types
└── deno.json
```

**Optional structure (without src/)**:

If you don't want to use `src/`, you can create files directly in the project
root:

```
my-app/
├── backend/            # Admin (with pages, _app.tsx)
│   ├── main.ts
│   ├── routes/
│   └── config/
├── frontend/           # Frontend app
│   ├── main.ts
│   ├── routes/
│   └── config/
├── api/                # Optional: pure API (kind: "api"; no _app; handlers in routes/)
│   ├── main.ts
│   ├── routes/         # e.g. hello.ts → /hello (not forced under routes/api/)
│   └── config/         # kind: "api"
├── mobile/             # Mobile app (optional)
│   ├── main.ts
│   ├── routes/
│   └── config/
├── common/             # Shared code and config
│   ├── config/
│   ├── services/
│   ├── utils/
│   └── types/
└── deno.json
```

**Note**: If you don't use `src/`, update paths in config to
`"./backend/routes"`, `"./frontend/routes"`, etc.

**Special file handling**:

All special files (`_app.tsx`, `_layout.tsx`, `_404.tsx`, `_error.tsx`,
`_middleware.ts`) are handled by **`@dreamer/router`**:

- **`@dreamer/router` is responsible for**:
  - Scanning and identifying special files (files starting with `_`)
  - Handling `_app.tsx`: as app root component, generates HTML structure
  - Handling `_layout.tsx`: as layout component, wraps all route pages
  - Handling `_404.tsx`: used when no route matches
  - Handling `_error.tsx`: used when an error occurs
  - Handling `_middleware.ts`: route-level middleware, runs before route
    matching
  - Auto-generating client entry code (based on `_app.tsx` and route files)
  - Handling SSR rendering and client hydration

- **Workflow**:
  1. `@dreamer/router` scans `routes/` directory
  2. Identifies special files and normal route files
  3. Generates HTML structure from `_app.tsx`
  4. Generates route config from route files
  5. Auto-generates client entry code (React/Preact/View init, routing,
     hydration)
  6. `@dreamer/esbuild` compiles using the auto-generated entry

**Client entry files `_client.tsx` and `_client.dep.tsx`** (both
auto-generated):

- **`_client.tsx`**: Generated only when it does not exist; **once present it is
  never overwritten**, so you can customize the entry if needed.
- **`_client.dep.tsx`**: **Regenerated every time you run `dweb dev`**, so it
  stays in sync with current routes and layouts; it is also generated on build
  when needed.

### 3. Create app

#### Single-app mode

```typescript
// src/main.ts
import { App } from "jsr:@dreamer/dweb";

// Create single App instance (default mode)
const app = new App({
  name: "my-app",
  version: "1.0.0",

  // Server config
  server: {
    port: 3000,
    host: "localhost",
  },

  // Render config (engine: preact | react; mode: ssr | csr | ssg | hybrid)
  render: {
    engine: "preact",
    mode: "ssr",
  },

  // Router config (file-system based)
  router: {
    routesDir: "./src/routes",
  },

  // Logger config
  logger: {
    level: "info",
  },

  // Build config
  build: {
    server: {
      entry: "src/main.ts",
      output: "dist",
    },
  },
});

// Global middleware
app.use(async (_req, _res, next) => {
  console.log(`${_req.method} ${_req.url}`);
  await next();
});

// Start app
await app.start();
```

**Single-app mode characteristics**:

- ✅ Single App instance
- ✅ All features in one app
- ✅ Suitable for most scenarios
- ✅ Simple and straightforward

**Single-app mode config**:

```typescript
// deno.json
{
  "tasks": {
    // Dev (default uses src/)
    "dev": "deno run --allow-all src/main.ts",
    // Without src/: "deno run --allow-all main.ts"

    // Build
    "build": "deno run -A src/main.ts --build",

    // Production (run built version)
    "start": "deno run --allow-all dist/server.js",

    // Other
    "test": "deno test",
    "fmt": "deno fmt",
    "lint": "deno lint"
  }
}
```

**Path config notes**:

- **Default with `src/`**: Framework defaults to `./src/main.ts`,
  `./src/routes`, etc.
- **Without `src/`**: Use `./main.ts`, `./routes`, etc.
- Specify correct paths in config according to your project structure

**How to run**:

- **Dev**: `deno task dev` - start dev server
- **Production**:
  1. Build: `deno task build` - build for production
  2. Start: `deno task start` - run built version

#### Multi-app mode

```typescript
// src/backend/main.ts (admin: with _app.tsx, page routes)
import { App } from "jsr:@dreamer/dweb";
import { loadCommonConfig } from "../common/config/main.ts";

const backendApp = new App({
  name: "backend",
  ...loadCommonConfig(),
  server: { port: 3000, host: "localhost" },
  router: { routesDir: "./src/backend/routes" },
  render: { engine: "preact", mode: "ssr" },
});

backendApp.use("/api", async (_req, _res, next) => await next());
await backendApp.start();
```

```typescript
// src/frontend/main.ts
import { App } from "jsr:@dreamer/dweb";
import { loadCommonConfig } from "../common/config/main.ts";

const frontendApp = new App({
  name: "frontend",
  ...loadCommonConfig(),
  server: { port: 3001, host: "localhost" },
  router: { routesDir: "./src/frontend/routes" },
  render: { engine: "preact", mode: "hybrid" },
});

await frontendApp.start();
```

```typescript
// src/mobile/main.ts
import { App } from "jsr:@dreamer/dweb";
import { loadCommonConfig } from "../common/config/main.ts";

const mobileApp = new App({
  name: "mobile",
  ...loadCommonConfig(),
  server: { port: 3002, host: "localhost" },
  router: { routesDir: "./src/mobile/routes" },
  render: { engine: "preact", mode: "csr" },
});

await mobileApp.start();
```

**Multi-app mode characteristics**:

- ✅ Multiple independent App instances
- ✅ Each app has its own main.ts and config
- ✅ Can share common code and config (common directory)
- ✅ Suitable for large projects, frontend/backend separation
- ✅ Backend (backend/admin) default has pages, _app.tsx; for pure API (no
  views) use `kind: "api"` (handlers directly under `routes/`, no `_app`)

#### Common config and code

```typescript
// src/common/config/main.ts (default uses src/)
// Shared config for all apps
// Use @dreamer/runtime-adapter getEnv for Deno/Bun compatibility
import { getEnv } from "jsr:@dreamer/runtime-adapter";

export function loadCommonConfig() {
  return {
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
    // Other shared config (for @dreamer/cache, install separately and init manually)
  };
}
```

```typescript
// src/common/config/main.dev.ts (default uses src/)
// Shared dev config
import { loadCommonConfig } from "./main.ts";

export function loadCommonDevConfig() {
  return {
    ...loadCommonConfig(),
    // Dev-specific
    debug: true,
    logLevel: "debug",
  };
}
```

**Multi-app mode config and startup**:

```typescript
// deno.json
{
  "tasks": {
    // Dev (default uses src/)
    "dev:backend": "deno run --allow-all src/backend/main.ts",
    "dev:frontend": "deno run --allow-all src/frontend/main.ts",
    "dev:mobile": "deno run --allow-all src/mobile/main.ts",
    // Without src/:
    // "dev:backend": "deno run --allow-all backend/main.ts",
    // "dev:frontend": "deno run --allow-all frontend/main.ts",
    // "dev:mobile": "deno run --allow-all mobile/main.ts",

    // Build
    "build:backend": "deno run -A src/backend/main.ts --build",
    "build:frontend": "deno run -A src/frontend/main.ts --build",
    "build:mobile": "deno run -A src/mobile/main.ts --build",

    // Production (run built version)
    "start:backend": "deno run --allow-all dist/backend/server.js",
    "start:frontend": "deno run --allow-all dist/frontend/server.js",
    "start:mobile": "deno run --allow-all dist/mobile/server.js"
  }
}
```

**Path config notes**:

- **Default with `src/`**: Framework defaults to `src/backend/main.ts`,
  `src/frontend/main.ts`, etc.
- **Without `src/`**: Use `backend/main.ts`, `frontend/main.ts`, etc.
- Specify correct paths in config according to your project structure

**How to run**:

**Dev**:

- Start separately: `deno task dev:backend`, `deno task dev:frontend`,
  `deno task dev:mobile`
- Each app runs on its own port
- Can start only the apps you need

**Production**:

1. Build: `deno task build:backend`, `deno task build:frontend`,
   `deno task build:mobile`
2. Start built version: `deno task start:backend`, `deno task start:frontend`,
   `deno task start:mobile`
3. Each app runs on its own port
4. Can start only the apps you need

### 4. Create routes and special files

#### App root component (required)

```typescript
// src/routes/_app.tsx (default uses src/)
// App root component; HTML structure goes here
// All client init logic can be handled here

import { useEffect } from "preact/hooks";
// Use @dreamer/store for state (recommended)
import { createStore } from "jsr:@dreamer/store";
// Or Signals: import { signal } from "jsr:@dreamer/store";
import { Analytics } from "./analytics"; // Third-party lib

// Create global state with @dreamer/store (recommended)
interface UserStore {
  user: { name: string; isAuthenticated: boolean } | null;
  setUser: (user: UserStore["user"]) => void;
}

const useUserStore = createStore<UserStore>((set) => ({
  user: null,
  setUser: (user) => set({ user }),
}));

export default function App(
  { children }: { children: preact.ComponentChildren },
) {
  // Client init (runs only on client)
  useEffect(() => {
    // 1. Global state init - @dreamer/store needs no Provider
    // 2. Third-party init
    Analytics.init({ apiKey: "your-api-key" });
    // 3. Global event listeners
    const handleResize = () => {};
    globalThis.addEventListener("resize", handleResize);
    // 4. Performance monitoring
    if (typeof globalThis !== "undefined") {
      console.log("Client app initialized");
    }
    return () => {
      globalThis.removeEventListener("resize", handleResize);
    };
  }, []);

  return (
    <html lang="en">
      <head>
        <meta charSet="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>My App</title>
      </head>
      <body>
        <div id="root">{children}</div>
      </body>
    </html>
  );
}
```

**Custom client init notes**:

All of the following can be handled in `_app.tsx` (the framework uses
auto-generated `_client.dep.tsx` as the client entry; no separate client entry
file to maintain):

1. **Global state**: Use `@dreamer/store` (Store or Signals); or other
   Preact-compatible libs
2. **Third-party init**: Analytics, monitoring, UI libs in `useEffect`
3. **Global config**: Theme, i18n, global styles
4. **Client-only logic**: localStorage, event listeners, performance monitoring
   in `useEffect`

**Note**: The framework auto-generates `_client.dep.tsx` (and related client
entry); `_app.tsx` is the root component for hydration and CSR. Put custom
client logic in `_app.tsx`; `useEffect` runs only on the client and does not
affect SSR.

**`_app` props**: `children`, `params`, `query`, `cookies`, `path`, `pathname`,
`search`, `url`, `method`, and `requestId`. Export `load(ctx)` and the return
value is `props.data`. These are the same request fields a page receives, plus
`children`. Meanings are in [Route view props](#route-view-props). A client
navigation does not render `_app` again, so this `load` runs for the document
shell and for `GET /__data`, not on later in-app route changes.

#### Layout component

```typescript
// src/routes/_layout.tsx (default uses src/)
// Global layout; all routes use this layout
export default function Layout(
  { children }: { children: preact.ComponentChildren },
) {
  return (
    <div>
      <header>
        <nav>
          <a href="/">Home</a>
          <a href="/about">About</a>
        </nav>
      </header>
      <main>{children}</main>
      <footer>© 2024 My App</footer>
    </div>
  );
}
```

**`_layout` props**: `children`, `params`, `query`, `cookies`, `path`,
`pathname`, `search`, `url`, `method`, and `requestId`. Export `load(ctx)` and
the return value is `props.data`. Each layout file in the chain has its own
`load`. These are the same request fields a page receives, plus `children`.
Meanings are in [Route view props](#route-view-props).

#### 404 page

```typescript
// src/routes/_404.tsx (default uses src/)
// Shown when no route matches
export default function NotFound() {
  return (
    <div>
      <h1>404 - Page Not Found</h1>
      <p>Sorry, the page you requested does not exist.</p>
      <a href="/">Back to Home</a>
    </div>
  );
}
```

#### Error page

```typescript
// src/routes/_error.tsx (default uses src/)
// Shown when an error occurs
export default function Error({ error }: { error?: Error }) {
  return (
    <div>
      <h1>Error</h1>
      <p>{error?.message || "An unknown error occurred"}</p>
      <a href="/">Back to Home</a>
    </div>
  );
}
```

#### Route middleware

```typescript
// src/routes/_middleware.ts (default uses src/)
// Route-level middleware; runs before route matching
export default function middleware(req: Request) {
  const token = req.headers.get("authorization");
  if (!token && req.url.includes("/admin")) {
    return new Response(null, {
      status: 302,
      headers: { Location: "/login" },
    });
  }
  return null; // Continue
}
```

#### Normal routes

```typescript
// src/routes/index.tsx (default uses src/)
export default function Home() {
  return (
    <div>
      <h1>Welcome to Dreamer Framework</h1>
    </div>
  );
}
```

```typescript
// src/routes/user/[id].tsx (default uses src/)
export default function User({ params }: { params: { id: string } }) {
  return (
    <div>
      <h1>User ID: {params.id}</h1>
    </div>
  );
}
```

`params` is one route view prop. The page also receives `query`, `cookies`,
`path`, `pathname`, `search`, `url`, `method`, `requestId`, and `data`. See
[Route view props](#route-view-props).

#### `load` data on the page, `_layout`, and `_app`

In **SSR**, **CSR**, **Hybrid**, and **SSG**, export **`load`** on a page,
`_layout`, or `_app`. The framework runs it on the server. You do not write
`fetch("/api/xxx")` in the component for that data. The return value is
**`props.data`**. It is not spread onto the other props.

- **First paint**: The server runs `_app` `load`, then each `_layout` `load`
  from the outside in, then the page `load`. CSR puts the result in
  `globalThis.__DATA__`.
- **Client-side navigation**: The framework requests `GET /__data` with the
  target path in the `x-dweb-pathname` header. The JSON includes the page and
  layout `load` results. `_app` is the document shell and is not rendered again.

```typescript
// src/routes/users/index.tsx
import type { LoadContext } from "jsr:@dreamer/dweb/types";

/** Framework runs load on the server. CSR/Hybrid client navigations read it from /__data. */
export async function load(ctx: LoadContext) {
  const list = await getUsersFromDb(ctx);
  return { list };
}

export default function Users(props: {
  data?: { list: { id: string; name: string }[] };
}) {
  const list = props.data?.list ?? [];
  return (
    <div>
      <h1>User list</h1>
      <ul>{list.map((u) => <li key={u.id}>{u.name}</li>)}</ul>
    </div>
  );
}
```

#### Route view props

A page, every `_layout`, and `_app` receive the same request fields. View,
Preact, and React use this same props object. `_layout` and `_app` also receive
`children`.

| Prop        | Page | `_layout` | `_app` | Meaning                                                                                                                                                         |
| ----------- | ---- | --------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `params`    | yes  | yes       | yes    | Route params, such as `{ id: "42" }` for `/user/:id`                                                                                                            |
| `query`     | yes  | yes       | yes    | GET query. An empty route-match query is read from the request URL. `?b=` stays `""`. Duplicate keys keep the last value                                        |
| `cookies`   | yes  | yes       | yes    | Cookie header as a record. The record is included in the HTML and in `GET /__data`                                                                              |
| `path`      | yes  | yes       | yes    | Normalized pathname. Same value as `pathname`                                                                                                                   |
| `pathname`  | yes  | yes       | yes    | Normalized pathname. A trailing slash is removed. The root stays `/`                                                                                            |
| `search`    | yes  | yes       | yes    | Query string including `?`, or `""` when there is no query                                                                                                      |
| `url`       | yes  | yes       | yes    | Request URL string. `GET /__data` uses the page path plus `search`, without an origin. SSG uses `http://127.0.0.1` plus the path and `search`                   |
| `method`    | yes  | yes       | yes    | HTTP method in uppercase. A missing or empty method is `GET`                                                                                                    |
| `requestId` | yes  | yes       | yes    | Request id string, or `""` when the request has none                                                                                                            |
| `data`      | yes  | yes       | yes    | Return value of this file's `load(ctx)`. Absent when that file does not export `load`. For `_layout` and `_app`, `null` or `undefined` from `load` becomes `{}` |
| `children`  | no   | yes       | yes    | Inner page or layout, passed by the renderer. Not part of `load`                                                                                                |

`headers`, `req`, `session`, `res`, `app`, `container`, `clientIp`, and
`matchedRoute` stay on `load(ctx)`. They are not copied onto props. Read them in
`load` and return only what the component should render as `data`.

`load` may return a `Response`. The framework sends that response and skips the
rest of the render. That is how a redirect from `_app`, a layout, or a page is
done. A page `load` sets `props.data` only when the return value is present,
such as an object. `null` or `undefined` leaves `data` off the page props.

### Special files reference

| File             | Description      | Required | Role                                                                                                                                                                                                                                                                                                                                                                            |
| ---------------- | ---------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `_app.tsx`       | App root         | ✅       | Defines HTML structure; all pages are wrapped in this                                                                                                                                                                                                                                                                                                                           |
| `_layout.tsx`    | Layout           | ❌       | Layout. The `routes` root and any nested directory may contain one, including dynamic directories `[id]`, `[...slug]`, and `[[id]]`. Layouts are collected from the matched route file's directory upward and wrap the page from the outside in, with no depth limit. A static sibling does not use a neighboring dynamic directory's layout                                    |
| `_404.tsx`       | 404 page         | ❌       | Shown when no route matches                                                                                                                                                                                                                                                                                                                                                     |
| `_error.tsx`     | Error page       | ❌       | Shown when an error occurs                                                                                                                                                                                                                                                                                                                                                      |
| `_middleware.ts` | Route middleware | ❌       | Route middleware; runs before route matching. The `routes` root and any nested directory may contain one, including dynamic directories `[id]`, `[...slug]`, and `[[id]]`. Middleware is collected from the matched route file's directory upward and runs from the outside in, with no depth limit. A static sibling does not run a neighboring dynamic directory's middleware |
| `_loading.tsx`   | CSR loading      | ❌       | Replaces the fullscreen `#dweb-loading-overlay`. Any directory under `routes`, at any depth, may contain a `_loading.tsx` (e.g. `routes/a/b/c/_loading.tsx`); lookup walks up from the current route directory, the nearest file wins, with no depth limit, falling back to root `routes/_loading.tsx`. Only takes effect with `render.loading: true` (off by default)          |

**File rules**:

- Files starting with `_` are special and do not generate routes
- `_app.tsx` is required for HTML structure
- Other special files are optional
- A page, `_layout`, and `_app` share the [route view props](#route-view-props).
  `_layout` and `_app` also receive `children`, and each may export `load`

**Route naming**:

| Pattern         | Example                     | Path                     |
| --------------- | --------------------------- | ------------------------ |
| `index.tsx`     | `routes/index.tsx`          | `/`                      |
| `about.tsx`     | `routes/about.tsx`          | `/about`                 |
| `[id].tsx`      | `routes/user/[id].tsx`      | `/user/:id`              |
| `[...slug].tsx` | `routes/docs/[...slug].tsx` | `/docs/*`                |
| `api/*.ts`      | `routes/api/users.ts`       | `/api/users` (API route) |

**Page routes** (hydratable UI) are registered only for **`.tsx`** and
**`.jsx`** under **`routes/`**. **`.ts`** and **`.js`** files in that tree
(outside **`api/`**) are not treated as pages and are not added to the client
lazy-load map — use them for shared helpers or constants. **API routes** (path
contains an **`api/`** segment) may still use **`.ts`**, **`.js`**, **`.tsx`**,
or **`.jsx`** as handlers. Route components can `import "*.css"`; the framework
strips and injects styles.

**Handling**:

All special files are handled by **`@dreamer/router`**:

1. **Scan**: Identifies files starting with `_`
2. **Special handling**: `_app.tsx` (root), `_layout.tsx` (layout), `_404.tsx`,
   `_error.tsx`, `_middleware.ts`
3. **Client code**: `@dreamer/router` auto-generates client entry from
   `_app.tsx` and routes. **`_client.tsx`** and **`_client.dep.tsx`** are both
   auto-generated: `_client.tsx` is created only when missing and never
   overwritten; `_client.dep.tsx` is regenerated on every `dweb dev` start
4. **Build**: `@dreamer/esbuild` uses the auto-generated entry

---

## 🎨 Examples

### Event system

App extends **EventEmitter**. You can listen or emit at lifecycle points or for
custom business events.

| Method                         | Description                   |
| ------------------------------ | ----------------------------- |
| `app.on(eventName, handler)`   | Listen; can register multiple |
| `app.once(eventName, handler)` | Fire once then remove         |
| `app.emit(eventName, ...args)` | Emit; can pass args           |
| `app.off(eventName, handler)`  | Remove listener               |

**Built-in events** (emitted by the framework):

| Event   | When                                                       |
| ------- | ---------------------------------------------------------- |
| `init`  | App init done (config, services, routes ready)             |
| `start` | App started (inside `await app.start()`, before lifecycle) |
| `stop`  | App stopped (inside `await app.stop()`)                    |
| `build` | Build done (after `await app.build()`)                     |
| `error` | Uncaught error (can also `app.emit("error", err)`)         |

**Custom events**: Any name; use `emit` freely.

```typescript
import { App } from "jsr:@dreamer/dweb";

const app = new App({ name: "my-app", version: "1.0.0" /* ... */ });

app.on("init", () => {
  console.log("App initialized; container, config, etc. are ready");
});

app.on("start", () => {
  console.log("App started; server listening");
});

app.on("build", () => {
  console.log("Build done; can run deploy scripts");
});

app.once("init", () => {
  console.log("Runs only on first init");
});

app.on("user:login", (userId: string) => {
  console.log("User logged in:", userId);
});
// Somewhere: app.emit("user:login", "123");
```

**Difference from plugin hooks**: Plugin `onInit`, `onStart`, `onStop` are from
the **plugin event system** (`@dreamer/dweb/core/plugin-events`) for plugin
logic. App `init`, `start`, `stop` are **EventEmitter events** for app-level
logging, monitoring, or decoupling.

### Middleware system

```typescript
import { App } from "jsr:@dreamer/dweb";

const app = new App({ ... });

// Global middleware
app.use(async (req, res, next) => {
  console.log(`${req.method} ${req.url}`);
  await next();
});

// Path-prefix middleware
app.use("/api", async (req, res, next) => {
  // Only for /api paths
  await next();
});

// Error-handling middleware
app.useError(async (req, res, error, next) => {
  console.error("Error:", error);
  res.status(500).json({ error: "Internal Server Error" });
});
```

### Plugin system

Plugins only need `name`, `version`, and event hooks (e.g. `onInit`); no
`install`/`activate`. Configure in `config.plugins`; the framework handles
register→install→activate.

**Plugin lifecycle hooks**:

| Hook              | When                                      |
| ----------------- | ----------------------------------------- |
| `onInit`          | App init done; config and container ready |
| `onStart`         | App starting; server about to listen      |
| `onStop`          | App stopped                               |
| `onShutdown`      | Before app shutdown                       |
| `onRequest`       | On each HTTP request                      |
| `onResponse`      | Before each HTTP response                 |
| `onSocket`        | Socket connected (Socket.IO / WebSocket)  |
| `onSocketClose`   | Socket disconnected                       |
| `onRoute`         | Route scan done; can inspect route list   |
| `onBuild`         | Build started                             |
| `onBuildComplete` | Build done                                |
| `onError`         | On error                                  |
| `onHealthCheck`   | On health check                           |
| `onHotReload`     | On HMR hot reload                         |

```typescript
// Method 1: via config.plugins (recommended)
const config = {
  plugins: [
    {
      name: "auth-plugin",
      version: "1.0.0",
      dependencies: ["database-plugin"],
      async onInit(container) {
        container.registerSingleton("authService", () => new AuthService());
        const authService = container.get("authService");
        await authService.initialize();
      },
    },
  ],
};

// Method 2: manual register (must install/activate yourself)
import { getPluginManager } from "jsr:@dreamer/dweb";

const pluginManager = getPluginManager(app.container);
await pluginManager.register({
  name: "auth-plugin",
  version: "1.0.0",
  dependencies: ["database-plugin"],
  async onInit(container) {
    container.registerSingleton("authService", () => new AuthService());
    const authService = container.get("authService");
    await authService.initialize();
  },
});
await pluginManager.install("auth-plugin");
await pluginManager.activate("auth-plugin");
```

**Socket plugin events**: When `socket.adapter` (`socketio` or `websocket`) is
configured, the framework calls `onSocket` and `onSocketClose` on
connect/disconnect for auth, logging, etc.:

```typescript
{
  name: "socket-auth-plugin",
  version: "1.0.0",
  async onSocket(ctx, container) {
    // ctx = Socket.IO or WebSocket socket context
    // Called on connect; can do auth, logging, etc.
  },
  async onSocketClose(ctx, container) {
    // Called on disconnect
  },
}
```

### Database operations

The framework bundles `@dreamer/database`. Configure `config.database` and get
it from the container:

```typescript
// Get database from container
const db = app.container.get("database");

// Query
const users = await db.table("users")
  .select("id", "name", "email")
  .where("age", ">", 18)
  .orderBy("created_at", "desc")
  .limit(10)
  .execute();

// Insert
await db.table("users").insert({
  name: "Alice",
  email: "alice@example.com",
  age: 30,
});

// Transaction
await db.transaction(async (trx) => {
  await trx.table("users").insert({ name: "Bob" });
  await trx.table("orders").insert({ user_id: 1, amount: 100 });
});
```

### Config management

Two kinds of config: **framework config** (`config/main.ts`) and **business
config** (`config/params.ts`). Use `app.container` to access them in main.ts,
plugins, middleware, API routes, etc.

#### 1. Framework config (config/main.ts)

From `config/main.ts`, `config/main.{env}.ts` (e.g. `main.dev.ts`); merged into
`AppConfig`.

```typescript
import { getConfig, getConfigManager, getConfigValue } from "jsr:@dreamer/dweb";

const container = app.container;

// Full AppConfig
const config = getConfig(container);
console.log(config.name, config.server?.port, config.database);

// Single value by dot path ("server.port", "database.default.host", etc.)
const port = getConfigValue<number>(container, "server.port", 3000);
const dbHost = getConfigValue<string>(
  container,
  "database.default.connection.host",
  "localhost",
);

// ConfigManager (envPrefix, hot reload, etc.)
const configManager = getConfigManager(container);
const value = configManager.get("custom.key", "default");
```

#### 2. Business config (config/params.ts)

From `config/params.ts`; for feature flags, API URLs, pagination, timeouts, etc.
Separate from framework config.

**params.ts example**:

```typescript
// config/params.ts
export default {
  features: {
    enablePay: true,
    maxUploadSize: 10 * 1024 * 1024,
  },
  api: {
    externalUrl: "https://api.example.com",
    timeout: 30000,
  },
  pagination: {
    defaultPageSize: 20,
    maxPageSize: 100,
  },
};
```

**Access**:

```typescript
import { getParams, getParamValue } from "jsr:@dreamer/dweb";

const container = app.container;

const params = getParams(container);

const enablePay = getParamValue<boolean>(
  container,
  "features.enablePay",
  false,
);
const timeout = getParamValue<number>(container, "api.timeout", 30000);
const pageSize = getParamValue<number>(
  container,
  "pagination.defaultPageSize",
  20,
);
```

#### 3. Environment variables (two ways)

**Via Config (recommended, no runtime-adapter)**:

With `envPrefix`, ConfigManager merges prefixed env vars into config. Use
`getConfigValue` or `getConfigManager().get()`; no need for
`@dreamer/runtime-adapter`.

```typescript
// AppConfig: envPrefix: "APP_"
const app = new App({
  envPrefix: "APP_",
  // ...
});

// APP_PORT, APP_SERVER_HOST, APP_DATABASE_HOST, etc. merged into config
// APP_SERVER_PORT -> server.port, APP_DATABASE_HOST -> database.host (underscore to nested)
const port = getConfigValue<string>(container, "server.port", "3000");
const host = getConfigValue<string>(container, "server.host", "127.0.0.1");
const dbHost = getConfigValue<string>(container, "database.host", "localhost");
```

**Env var naming** (with `envPrefix: "APP_"`):

| Env var                       | Config key                |
| ----------------------------- | ------------------------- |
| `APP_PORT`                    | `port`                    |
| `APP_SERVER_PORT`             | `server.port`             |
| `APP_DATABASE_HOST`           | `database.host`           |
| `APP_DATABASE_CONNECTION_URL` | `database.connection.url` |

**Direct env read (with runtime-adapter)**:

When **defining** config in `config/main.ts`, or for **unprefixed** env vars,
use `getEnv`:

```typescript
import { getEnv } from "jsr:@dreamer/runtime-adapter";

const dbHost = getEnv("DB_HOST") ?? "localhost";
const port = parseInt(getEnv("PORT") ?? "3000");
```

**In config/main.ts** (Config not loaded yet; use getEnv):

```typescript
// config/main.ts
import type { AppConfig } from "jsr:@dreamer/dweb";
import { getEnv } from "jsr:@dreamer/runtime-adapter";

export default {
  name: "my-app",
  version: "1.0.0",
  envPrefix: "APP_",
  server: {
    port: parseInt(getEnv("PORT") ?? "3000"),
    host: getEnv("HOST") ?? "127.0.0.1",
  },
  database: {
    default: {
      adapter: "postgresql",
      connection: {
        host: getEnv("DB_HOST") ?? "localhost",
        port: parseInt(getEnv("DB_PORT") ?? "5432"),
        database: getEnv("DB_NAME") ?? "mydb",
        username: getEnv("DB_USER") ?? "user",
        password: getEnv("DB_PASSWORD") ?? "",
      },
    },
  },
} satisfies AppConfig;
```

**Summary**: Prefer `getConfigValue` / `getConfigManager().get()` at runtime
(includes env vars). Use `getEnv` only when defining config or for unprefixed
env vars.

#### 4. Config load order

| Priority | File                         | Description                      |
| -------- | ---------------------------- | -------------------------------- |
| Low      | `common/config/main.ts`      | Shared (multi-app)               |
| Mid      | `config/main.ts`             | Base config                      |
| Mid      | `config/main.{env}.ts`       | Env override (main.dev.ts, etc.) |
| High     | Config passed to `new App()` | Overrides                        |

`params.ts` loads separately; stored under `params`; use `getParams` /
`getParamValue`.

#### 5. Config directory and files

| File                   | Description                       | Loaded when      |
| ---------------------- | --------------------------------- | ---------------- |
| `config/main.ts`       | Base config, shared across envs   | App init         |
| `config/main.{env}.ts` | Env override (main.dev.ts, etc.)  | By RUNTIME_ENV   |
| `config/params.ts`     | Business params (flags, API URLs) | With main series |

**Config dir**: Inferred from entry path (e.g. `src/backend/main.ts` →
`src/backend/config`); fallback `./config`, `./src/config`.

### Data validation

```typescript
import { number, object, string, validate } from "jsr:@dreamer/utils/validator";

const schema = object({
  name: string().min(2).required(),
  email: string().email().required(),
  age: number().min(18).max(100).required(),
});

const result = validate(req.body, schema);
if (!result.success) {
  return res.status(400).json({ errors: result.errors });
}
```

### Logging

```typescript
const logger = app.container.get("logger");

logger.info("App started");
logger.warn("Warning");
logger.error("Error");
```

### Unified error handling

`DwebError` with error codes and i18n:

```typescript
import {
  createDwebError,
  DwebErrorCode,
  isDwebError,
  setDwebErrorTranslator,
  throwDwebError,
} from "jsr:@dreamer/dweb";

throwDwebError(DwebErrorCode.CONFIG_NAME_INVALID);
throwDwebError(DwebErrorCode.ENTRY_PATH_INVALID, {
  reason: "Too many segments",
  hint: "...",
  path: "/foo",
});

const err = createDwebError(DwebErrorCode.FILE_READ_FAILED, {
  path: "config.json",
});

if (isDwebError(error)) {
  console.log(error.code, error.messageKey, error.params);
}

setDwebErrorTranslator((key, params) => {
  if (key === "errors.DWEB_E01") return "Config 'name' must be string";
  return key;
});
```

**Built-in i18n**: The framework provides built-in internationalization for CLI,
logs, error messages, and other framework copy. See below for supported
languages and configuration.

#### Internationalization (i18n)

**Supported languages** (9 locales):

| Locale  | Language           |
| ------- | ------------------ |
| `zh-CN` | 简体中文           |
| `en-US` | English (US)       |
| `ja-JP` | 日本語             |
| `ko-KR` | 한국어             |
| `es-ES` | Español            |
| `pt-BR` | Português (Brasil) |
| `id-ID` | Bahasa Indonesia   |
| `de-DE` | Deutsch            |
| `fr-FR` | Français           |

**Configuration**:

1. **Config** (recommended): Set `language` in `config/main.ts`:
   ```typescript
   const config: AppConfig = {
     language: "zh-CN",
     // ...
   };
   ```

2. **Environment variables** (auto-detect): `LANGUAGE`, `LC_ALL`, or `LANG`
   (e.g. `LANGUAGE=zh_CN` or `LANG=ja_JP.UTF-8`).

**Priority** (highest first): `config.language` > env vars > default `en-US`.

**Fallback**: If an unsupported locale is configured, the framework falls back
to `en-US`.

Error code ranges: E01–E19 config, E20–E21 entry path, E22 runtime, E23–E29
features, E30–E32 file/HTTP, E33 unknown, E34 cache home. See
[utils/errors.ts](./src/utils/errors.ts).

---

## Render modes

Configure via `render.mode`: `ssr`, `csr`, `ssg`, `hybrid`.

### Server-side rendering (SSR)

```typescript
const app = new App({
  render: { engine: "preact", mode: "ssr" },
  router: { routesDir: "./src/routes" },
  // ...
});
```

**SSR client hydration** (optional): Set `render.ssr.hydrate` (default `true`)
to enable client-side activation of the current page (e.g. counters, click
handlers) without enabling client-side routing; link clicks perform full page
navigation. See
[APP_CONFIG](./docs/en-US/APP_CONFIG.md#ssrssg-client-hydration).

### Client-side rendering (CSR)

```typescript
const app = new App({
  render: { engine: "preact", mode: "csr" },
  router: { routesDir: "./src/routes" },
  // ...
});
```

### Hybrid mode

```typescript
// SSR first screen, CSR for subsequent routes + client hydration
const app = new App({
  render: { engine: "preact", mode: "hybrid" },
  router: { routesDir: "./src/routes" },
  // ...
});
```

### Static site generation (SSG)

```typescript
// Serve pre-rendered static HTML; build step must call @dreamer/render renderSSG to output to config.render.ssg.outputDir (default dist/static)
const app = new App({
  render: {
    engine: "preact",
    mode: "ssg",
    ssg: { outputDir: "dist/static" },
  },
  router: { routesDir: "./src/routes" },
  // ...
});
```

**SSG use cases**:

- Blogs, docs sites
- Marketing pages
- Product pages
- Any page without dynamic data

**SSG benefits**:

- ✅ Fast load (CDN cache)
- ✅ Better SEO (static HTML)
- ✅ Lower server cost (no runtime)
- ✅ Higher security (no server execution)

**SSG client hydration** (optional): Set `render.ssg.hydrate` (default `true`)
to inject hydration data and the client script into pre-rendered HTML so the
page can become interactive in the browser (e.g. counters) without client-side
routing. See [APP_CONFIG](./docs/en-US/APP_CONFIG.md#ssrssg-client-hydration).

## Dev tools

### CLI

Use via `deno task` in the project, or install globally as `dweb-cli`
(`deno run -A jsr:@dreamer/dweb/setup`).

**Single-app**:

```bash
deno task dev      # Start dev server
deno task build    # Build for production
deno task start    # Start production (built version)
deno task test     # Run tests
deno task fmt      # Format
deno task lint     # Lint
```

**Multi-app**:

```bash
deno task dev:backend    # Backend dev server
deno task dev:frontend   # Frontend dev server
deno task dev:mobile     # Mobile dev server

deno task build:backend  # Build backend
deno task build:frontend # Build frontend
deno task build:mobile   # Build mobile

deno task start:backend  # Start backend production
deno task start:frontend # Start frontend production
deno task start:mobile   # Start mobile production

deno task test   # Run tests
deno task fmt    # Format
deno task lint   # Lint
```

### HMR (Hot Module Replacement)

HMR is enabled in dev mode; code changes trigger automatic refresh without
manual reload.

## Framework comparison

| Feature           | @dreamer/dweb | Next.js | Remix   | SvelteKit |
| ----------------- | ------------- | ------- | ------- | --------- |
| Runtime           | Deno / Bun    | Node.js | Node.js | Node.js   |
| File routing      | ✅            | ✅      | ✅      | ✅        |
| SSR               | ✅            | ✅      | ✅      | ✅        |
| CSR               | ✅            | ✅      | ✅      | ✅        |
| SSG               | ✅            | ✅      | ✅      | ✅        |
| Hybrid            | ✅            | ✅      | ✅      | ✅        |
| Middleware        | ✅            | ✅      | ✅      | ✅        |
| Plugin system     | ✅            | ❌      | ❌      | ❌        |
| Service container | ✅            | ❌      | ❌      | ❌        |
| Database          | ✅            | ❌      | ❌      | ❌        |
| TypeScript        | ✅            | ✅      | ✅      | ✅        |

## Application mode comparison

| Aspect            | Single-app                                          | Multi-app                                                                    |
| ----------------- | --------------------------------------------------- | ---------------------------------------------------------------------------- |
| **App instances** | One                                                 | Multiple                                                                     |
| **Structure**     | Simple (routes, main.ts or src/routes, src/main.ts) | Complex (backend, frontend, mobile or src/backend, src/frontend, src/mobile) |
| **Config**        | Single config dir                                   | Per-app config + shared (common/config)                                      |
| **Use case**      | Small/medium, full-stack                            | Large, frontend/backend split, multi-platform                                |
| **Sharing**       | Direct                                              | Via common/                                                                  |
| **Startup**       | Single entry                                        | Multiple entries (can run in parallel)                                       |
| **Complexity**    | Low                                                 | Medium–high                                                                  |

**Recommendation**:

- **Single-app**: Default for most projects; simple and direct
- **Multi-app**: For large projects, frontend/backend separation, multi-platform
  (Web, Mobile)

---

## 📚 API reference

### Core API

| API                          | Description                                                                                                                |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `App`                        | Main class; integrates services, middleware, plugins, router, render                                                       |
| `app.use(middleware)`        | Register global middleware                                                                                                 |
| `app.use(path, middleware)`  | Register path-prefix middleware                                                                                            |
| `app.registerPlugin(plugin)` | Register plugin                                                                                                            |
| `app.on(stage, hook)`        | Lifecycle hooks (init, start, stop, build, error)                                                                          |
| `app.start()`                | Start app (dev/production server)                                                                                          |
| `app.stop()`                 | Stop app                                                                                                                   |
| `app.build()`                | Build for production                                                                                                       |
| `app.shutdown()`             | Graceful shutdown (SIGTERM/SIGINT)                                                                                         |
| `app.container`              | Service container (getConfig, getLogger, etc.)                                                                             |
| `app.stage`                  | Current lifecycle stage                                                                                                    |
| `isApiKind(config)`          | Check if config is an API app (kind === "api")                                                                             |
| `isConsoleKind(config)`      | Check if config is a Console app (kind === "console")                                                                      |
| `resolveAppKind(config)`     | Resolve app kind, falling back to default "web"                                                                            |
| `sse(ctx, start, options?)`  | SSE response for file routes; writes event-stream headers, retry, and heartbeat, and cleans up when the client disconnects |

### Config and params

| API                                        | Description                        |
| ------------------------------------------ | ---------------------------------- |
| `getConfig(container)`                     | Full AppConfig                     |
| `getConfigValue(container, path, default)` | Config value by dot path           |
| `getConfigManager(container)`              | ConfigManager (hot reload)         |
| `getParams(container)`                     | Business config (config/params.ts) |
| `getParamValue(container, path, default)`  | Business param by dot path         |

### Services and modules

| API                              | Description                                      |
| -------------------------------- | ------------------------------------------------ |
| `getLogger(container)`           | Logger                                           |
| `getRouter(container)`           | Router                                           |
| `getRender(container)`           | Render service                                   |
| `getBuild(container)`            | Build service                                    |
| `getServer(container)`           | HTTP server                                      |
| `getPluginManager(container)`    | Plugin manager                                   |
| `getLifecycleManager(container)` | Lifecycle manager                                |
| `getDatabaseManager(container)`  | Database manager (requires database config)      |
| `getSocketIoServer(container)`   | Socket.IO (requires socket.adapter: "socketio")  |
| `getWebSocketServer(container)`  | WebSocket (requires socket.adapter: "websocket") |

### Error handling

| API                              | Description                    |
| -------------------------------- | ------------------------------ |
| `throwDwebError(code, params?)`  | Throw DwebError                |
| `createDwebError(code, params?)` | Create DwebError (no throw)    |
| `isDwebError(error)`             | Type guard                     |
| `setDwebErrorTranslator(fn)`     | Register i18n translator       |
| `DwebErrorCode`                  | Error code enum (DWEB_E01–E35) |

### Type exports

| Type                | Description                                                                                                                  |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `AppConfig`         | App config interface                                                                                                         |
| `AppKind`           | App kind union ("web" \| "api" \| "console")                                                                                 |
| `IApp`              | App interface. `app.console.run` runs a console route in this process                                                        |
| `AppPlugin`         | Plugin type                                                                                                                  |
| `AppMiddleware`     | Middleware type                                                                                                              |
| `AppStage`          | Lifecycle stage                                                                                                              |
| `Context`           | Route middleware context (HttpContext alias)                                                                                 |
| `Next`              | Middleware next type                                                                                                         |
| `SocketConfig`      | Real-time config (socketio \| websocket)                                                                                     |
| `ConsoleContext`    | Console route context: args, options, arg/option/flag, keepAlive, and @dreamer/console prompts, output, tables, and progress |
| `ContextConsole`    | In-process console runner on `IApp` (`app.console`)                                                                          |
| `ConsoleRunInput`   | Optional `args`, `options`, `signal`, `cwd`, `projectRoot`, and `keepAlive` for `app.console.run`                            |
| `ConsoleMiddleware` | Global console middleware type                                                                                               |
| `ApiContext`        | Pure HTTP API route context (re-exported from @dreamer/server)                                                               |
| `LoadContext`       | Page, layout, and `_app` `load(ctx)`, and page `transition(ctx)`                                                             |
| `SsePush`           | SSE push interface (`send` / `comment` / `ping` / `close`)                                                                   |
| `SseOptions`        | Options for `sse()` (retry, pingInterval, signal, headers, status)                                                           |
| `SseContext`        | Context for `sse()` (`ApiContext` or `Request`)                                                                              |

---

## 📚 CLI commands

Use via `dweb-cli` or `deno task`:

| Command          | Description                                                                                                                 | Common options                                                                                                                                                                                         |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `init [appName]` | Create project                                                                                                              | `--beta` use beta deps                                                                                                                                                                                 |
| `dev`            | Start dev server                                                                                                            | `-a, --app` app name (multi-app)                                                                                                                                                                       |
| `build`          | Build for production                                                                                                        | `-a, --app` app name                                                                                                                                                                                   |
| `start`          | Start production                                                                                                            | `-a, --app` app name                                                                                                                                                                                   |
| `preview`        | Preview build                                                                                                               | `-p, --port` port; `-a, --app` app                                                                                                                                                                     |
| `run [route]`    | Run a console command. `hello:world` matches `hello/world`. No route opens an arrow-key menu on a TTY and exits 2 otherwise | `-l, --list [module]`; `-h, --help` (usage from `ctx` reads; does not run the command); `--timeout <ms>` (exit 124). `-a`/`--app` is rejected. A bare `--` is rejected. Command flags follow the route |
| `generate (g)`   | Code generation                                                                                                             | `-t, --type` type; `-n, --name` name; `-a, --app` app                                                                                                                                                  |
| `test`           | Run tests (host launcher; write cases with `@dreamer/test`)                                                                 | `-a/--app`; `--unit` / `--integration` / `--e2e`; `-f/--filter`; `--coverage`; `--runtime deno\|bun\|node`; `--report` (Deno and Bun); `--report-dir`; `--verbose`; path args                          |
| `lint`           | Lint                                                                                                                        | -                                                                                                                                                                                                      |
| `fmt`            | Format                                                                                                                      | -                                                                                                                                                                                                      |
| `clean`          | Clean build output                                                                                                          | -                                                                                                                                                                                                      |
| `update`         | Update deps & lockfile                                                                                                      | `--latest`, `--interactive`                                                                                                                                                                            |
| `db migrate (m)` | Database migration                                                                                                          | `-a, --action` up/down; `-n, --name`                                                                                                                                                                   |
| `db seed`        | Database seed                                                                                                               | -                                                                                                                                                                                                      |
| `db status`      | Database status                                                                                                             | -                                                                                                                                                                                                      |
| `upgrade`        | Upgrade dweb deps                                                                                                           | `--beta` use beta                                                                                                                                                                                      |

**generate types**: `route (r)`, `api (a)`, `model (m)`, `service (s)`,
`console (c)`.

**`dweb-cli run`**: put arguments after the route, for example
`dweb-cli run user/add --username admin`. Short flags such as `-f` are boolean.
`dweb-cli run --help` lists every command. `dweb-cli run hello/world -h` prints
the parameters that command reads from `ctx` and does not run it. There is one
console app. `-a`/`--app` is rejected and does not select a directory. From a
page `load` or an API handler, call `ctx.app.console.run` instead of starting
the CLI.

**`dweb-cli test`**: `--filter` and `--coverage` work on Deno, Bun, and Node. On
Node, `--filter` maps to `--test-name-pattern` and `--coverage` maps to
`--experimental-test-coverage` (a coverage directory is not forwarded). Node
does not support `--reporter`. The Node runner stays in the main process.

---

## 📚 Error codes

| Range     | Codes   | Description                                                             |
| --------- | ------- | ----------------------------------------------------------------------- |
| Config    | E01–E19 | name, version, render, middlewares, plugins validation                  |
| Entry     | E20–E21 | Entry path format, segments                                             |
| Runtime   | E22     | Deno/Bun only                                                           |
| Features  | E23–E29 | App not initialized, Socket not configured, generate, build, middleware |
| File/HTTP | E30–E32 | File read, HTTP request failure                                         |
| Unknown   | E33     | Unknown error wrapper                                                   |
| Cache     | E34     | Cannot get HOME/USERPROFILE for ~/.dreamer cache                        |

Full definitions in [src/utils/errors.ts](./src/utils/errors.ts). Use
`setDwebErrorTranslator` for i18n.

---

## 📚 Config docs

- **[AppConfig full example](./docs/en-US/APP_CONFIG.md)**: All options
  (language, `upgradePrompt`, server, router, render, build, logger, database,
  socket, plugins, middlewares, `cookie`, `session`, `csrf`).
- **[Security](./docs/en-US/SECURITY.md)**: Production cookie signing, CSRF,
  path bounds, and what the application must still do.
- **[Production checklist](./docs/en-US/PRODUCTION_CHECKLIST.md)**: Security
  headers, rate limit, session secret, and cookie flags.

### Upgrade prompt

Off by default, and only active in production (ignored in development even when
enabled). In `config/main.ts`, uncomment `// upgradePrompt: true,` and keep
`version` filled. Bump `version` when you release. The framework registers
`GET /__version` and SSE `GET /__version/stream`; open tabs are asked to refresh
when the live version is newer. The confirmed version is stored in the
`dweb:app-version` localStorage key. Ignored for `kind: "api"` / `"console"`.
See [APP_CONFIG](./docs/en-US/APP_CONFIG.md).

- **Config and params**: See "[Config management](#config-management)" above
  for:
  - Framework config (`getConfig`, `getConfigValue`)
  - Business config (`config/params.ts`) via `getParams`, `getParamValue`
  - Environment variables (`getEnv`)
  - Config load order

---

## 📦 Extension libraries

Extension libraries in the dreamer-jsr ecosystem for auth, cache, payment,
real-time, etc. dweb already includes core deps; install these only when needed.

| Library                 | Description                                                 |
| ----------------------- | ----------------------------------------------------------- |
| **@dreamer/auth**       | Auth: JWT, OAuth2, Session, refresh token, permissions      |
| **@dreamer/cache**      | Cache: memory, file, Redis, Memcached, unified API          |
| **@dreamer/console**    | Console & CLI: commands, output, tables, prompts            |
| **@dreamer/crypto**     | Crypto: hash, encrypt, sign, JWT                            |
| **@dreamer/database**   | Database: multi-adapter, ORM/ODM, query builder, migrations |
| **@dreamer/email**      | Email: SMTP client, HTML email                              |
| **@dreamer/foundry**    | Smart contracts: Foundry deploy & verify (EVM)              |
| **@dreamer/humancheck** | Human verification: captcha, TOTP, third-party              |
| **@dreamer/i18n**       | i18n: translation, formatting, multi-language               |
| **@dreamer/logger**     | Logging                                                     |
| **@dreamer/queue**      | Task queue: async, scheduled, persistent                    |
| **@dreamer/session**    | Session management                                          |
| **@dreamer/storage**    | File storage                                                |
| **@dreamer/store**      | Client state                                                |
| **@dreamer/websocket**  | Native WebSocket (Socket.IO is built into dweb)             |
| **@dreamer/web3**       | Blockchain                                                  |

Install with `deno add jsr:@dreamer/<package-name>`. See
[README (中文)](./docs/zh-CN/README.md) for full table with GitHub links.

---

## 📊 Test report

See [TEST_REPORT.md](./docs/en-US/TEST_REPORT.md).

**Summary** (local, 2026-11-27, Asia/Shanghai, v3.12.0): Deno **1546 passed**, 0
failed, 10 ignored (7m2s). Bun and Node 22.23.5: **1313 passed**, 10 skipped, 0
failed (unit 1190 / 4 skipped, integration 23, e2e 100 / 6 skipped). Covers
unit, e2e browser-render, and integration (CSR/SSR/SSG/Hybrid). Path and
config-loader tests support Windows (pathToFileUrl, makeTempDir). Official
GitHub Actions CI on `dev` was also green.

---

## Examples dependencies

This package depends on `@dreamer/view@^3.2.0`, `@dreamer/render@^1.5.7`,
`@dreamer/console@^1.1.4`, and `@dreamer/runtime-adapter@^1.2.5`. Trees under
`examples/` uses the same ranges: `@dreamer/view@^3.2.0`,
`@dreamer/render@^1.5.7`, `@dreamer/console@^1.1.4`,
`@dreamer/runtime-adapter@^1.2.5`, react `^19.3.1`, and preact `^11.3.0`. The
dweb workspace root `deno.json` sets `minimumDependencyAge: 0` (members cannot
set this field) so freshly published JSR builds install immediately; new apps
from `dweb init` get the same in their own `deno.json`, and `dweb update` passes
`--min-dep-age=0`. **You may pin any versions you need** in each example’s
`deno.json` / `package.json` (exact or range); the trees are starting points,
not locks.

## Preact versions

- **Scaffold / this package** pin **preact ^11.3.0** with
  `preact-render-to-string@6.8.4`, aligned to `@dreamer/render@^1.5.7` (Preact
  11). Prefer **one Preact major per app**.
- See `render.hydration.mismatchMode` and `render.hydration.when` in
  [APP_CONFIG](./docs/en-US/APP_CONFIG.md). Unset mismatch mode still wipes and
  mounts. `when` is optional and delays the whole view page only when reusing
  the server DOM.

## 📋 Changelog

### [Unreleased] - 2027-01-01

### Added

- **In-process console commands**: page `load` and file-route API handlers call
  `ctx.app.console.run("hello/world")`. The command runs in this process on the
  current App's container and does not start `dweb-cli`. The return value is the
  exit code. `keepAlive()` throws unless `{ keepAlive: true, signal }` is
  passed.
- **`dweb-cli run --help`**: lists command usage from `ctx` reads. `-h` on one
  route does not run that command.

### Changed

- **Rate limit skips static assets** and `/health`. HTML, `/__data`, and `/api`
  still count.
- **Hashed JS/CSS** reuse compressed bytes. Security headers are not copied when
  they are already present. `@dreamer/middlewares` is `^1.1.4`.

### Removed

- **`dweb-cli run -a`/`--app`**: the flag is rejected and is not passed to the
  command. `run` always uses the one console app.

Changelog: [CHANGELOG.md](./docs/en-US/CHANGELOG.md). Test report:
[TEST_REPORT.md](./docs/en-US/TEST_REPORT.md).

---

## 📝 Notes

- **Package**: @dreamer/dweb is the main framework package; integrates
  @dreamer/server, @dreamer/router, @dreamer/render, @dreamer/esbuild, etc.
- **Entry**: Use `App` class (`import { App } from "jsr:@dreamer/dweb"`) with
  `AppConfig` (name, version, language, server, render, router, build, logger,
  etc.)
- **Optional**: Use dweb alone or install other @dreamer/* libs (database,
  cache, storage, etc.) as needed
- **Type safety**: Full TypeScript support
- **Modes**: Single-app and multi-app

---

## 🤝 Contributing

Issues and Pull Requests welcome!

**When developing the dweb library** (in the dweb directory):

- Type check: `deno task check` or `deno check src/ tests/` (core only; excludes
  examples)
- Test: `deno test -A tests/unit` or `bun test`

---

## 📄 License

Apache License 2.0 - see [LICENSE](./LICENSE)

---

<div align="center">

**Made with ❤️ by Dreamer Team**

</div>
