# multi-web-api-console

Minimal **AppKind** smoke example: one project with three apps.

| App        | `kind`    | How to run                                                                                                                                                                  |
| ---------- | --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `web/`     | `web`     | `deno task dev:web`                                                                                                                                                         |
| `api/`     | `api`     | `deno task dev:api` → `GET /hello`                                                                                                                                          |
| `console/` | `console` | `deno task run:hello` / `deno task run:hello:world2` / `deno task run:team` / `deno task run:staff` / `deno task run:whoami` / `deno task run:list` / `deno task run:ctx:*` |

## Console DX

`console/main.ts` is the Console App entry (`export default app`). Middleware
and plugins can be declared there (`app.use`, `app.registerPlugin` / `plugins`)
and in `console/config` (`plugins` / `middlewares`). Both take effect on
`dweb-cli run`. Do not call `start()` in the entry; the CLI starts the app.

```bash
# list names
deno task run:list

# usage from each command's ctx reads; does not run the command
deno run -A ../../../src/cli.ts run --help
deno run -A ../../../src/cli.ts run hello/world -h

# one console app; -a/--app is rejected

# no directory middleware (hello/world and hello/world2 live at routes/hello.ts)
deno task run:hello
deno task run:hello:world2
# or: deno run -A ../../../src/cli.ts run hello/world --name 张三
# hello/world2 asks only when --name is missing

# directory middleware wraps routes/team/* only
deno task run:team
deno task run:team:list
# or: deno run -A ../../../src/cli.ts run team/hello --name 李四

# module help (named actions only — exit 2 with action list)
deno run -A ../../../src/cli.ts run hello

# timeout (ms); exit 124 on timeout
deno run -A ../../../src/cli.ts run hello/world --timeout 10000
```

`team/hello` and `team/list` go through `console/routes/team/_middleware.ts`.
`hello/world` does not. Expected order for `deno task run:team` (outer to
inner):

1. Plugin `onInit`: `[plugin] console-ready` (from `config.plugins`)
2. Global `console/middlewares/timing.ts` (logs duration at `info`)
3. `config.middlewares`: `[config] team/hello`
4. `app.use()` in `console/main.ts`: `[entry] team/hello`
5. Directory `_middleware.ts`: `[team] start team/hello` …
   `[team] done team/hello`
6. Action: `你好，张三！`
7. Timing line: `console team/hello took …ms`

Middleware order (outer to inner):

1. Global `console/middlewares/*.ts` (filename sort; see `timing.ts`)
2. `config.middlewares` (including `main.dev.ts` / `main.prod.ts`)
3. `app.use()` in `console/main.ts`
4. Directory `_middleware.ts` under `routes/` (root to the command directory)
5. Route module `before` / action / `after`

`timing.ts` logs with `ctx.log.info`. Debug-level logs are hidden when
`logger.level` is `info`.

## Plugin console commands

A plugin configured in `console/config` or `console/main.ts` can provide
commands. This example does both, without changing `@dreamer/plugin`:

- `staffPlugin` is registered in `console/config/main.ts` and scans `routes/`
  under the plugin (the same directory name as host `console/routes`). The
  command directory is passed at the call site and can be changed. Run
  `deno task run:staff` or `deno task run:staff:list`.

```ts
// console/config/main.ts
plugins: [
  readyPlugin(),
  staffPlugin({ routesDir: "routes", basePath: "staff" }),
],
  // or in console/main.ts
  app.registerPlugin(staffPlugin({ routesDir: "routes", basePath: "staff" }));
```

- `whoamiPlugin()` is registered in `console/main.ts` and is a single plugin
  file that provides one command. Run `deno task run:whoami`.

```bash
deno task run:staff
# [plugin] console-ready
# [config] staff/hello
# [entry] staff/hello
# 你好，张三！（staff 插件）

deno task run:whoami
# 当前用户：张三

deno task run:list
# includes staff/hello, staff/list, and whoami
```

Host routes still win if a plugin reuses the same route name. Directory
`_middleware.ts` under the plugin command directory wraps those plugin commands
the same way as host `routes/`.

## Console context (`ctx`)

`dweb-cli run` passes one `ConsoleContext`. These commands call the prompt,
output, table, progress, spinner, and color methods, plus the context fields and
the module `before` / `after` hooks. They do not call `keepAlive()`: that method
stays pending until `dweb-cli run --timeout` aborts `ctx.signal`. `ctx/ask`
reads the keyboard. The others do not, as long as the sample values below are on
the command line.

```bash
# values already on the command line; no prompt
deno task run:ctx:args
# or ask for the missing ones:
# deno run -A ../../../src/cli.ts run ctx/args

deno task run:ctx:fields
deno task run:ctx:hooks
# exit 2: deno run -A ../../../src/cli.ts run ctx/hooks --fail

deno task run:ctx:ask       # terminal only
deno task run:ctx:print
deno task run:ctx:table
deno task run:ctx:spinner
deno task run:ctx:color
```

`ctx:print` is the same route as `ctx/print`.

| Command       | What it shows                                                                                                                                                                                     |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ctx/args`    | `arg`, `option`, `flag`, `inputArg`, `inputOption`, `confirmFlag`                                                                                                                                 |
| `ctx/fields`  | `name`, `cwd`, `config`, `app`, `container`, `signal`, `args`, `log`, `--name=`, short `-f`, repeated keys, string numbers, validator on an existing value                                        |
| `ctx/hooks`   | module `before`, action return code, module `after`                                                                                                                                               |
| `ctx/ask`     | `prompt`, `input`, `inputPassword`, `inputEmail`, `inputUsername`, `inputNumber`, `confirm`, `select`, `multiSelect`, `pause`, `interactiveMenu`, `interactiveMultiMenu`, `interactiveMenuSearch` |
| `ctx/print`   | `success`, `error`, `warning`, `info`, `title`, `separator`, `keyValue`, `keyValuePairs`, `list`, `numberedList`                                                                                  |
| `ctx/table`   | `table` (single, double, rounded, align, formatter, no border, empty), `keyValueTable`, `progressBar`, `progressBarLive`, `progressBarLiveFinish`                                                 |
| `ctx/spinner` | `startSpinner`, `stopSpinner`, `succeedSpinner`, `failSpinner`                                                                                                                                    |
| `ctx/color`   | `colors` (including bright, dim, white, gray), `colorize`, `stripAnsiCodes`, `shouldUseColor`, `clearScreen`, `hideCursor`, `showCursor`, `moveCursor`, `clearLine`                               |

`ctx/fields` is given
`one two --name=Ada --count 3 --bad 0 -f --tag first --tag last`. `--count 3`
stays the string `"3"`. `--tag` keeps `last`. `--bad 0` fails the validator and
throws `Error` without asking. `-v` is reserved by `dweb-cli` (`--version`), so
the short flag in this example is `-f`.

`ctx/hooks` returns `0`. `--fail` returns `2`. `after` still runs and receives
that code. `--list` shows `ctx/hooks`, not `ctx/hooks/before` or
`ctx/hooks/after`. Global middleware, config middleware, and the entry `app.use`
still wrap the command; only `routes/team/_middleware.ts` stays on `team/*`.

`ctx.log` is the application logger. `ctx.success` and `ctx.error` are the
styled lines. Arrow-key menus fall back to numbers when raw mode is unavailable.
`ConsoleContext` does not include the console package command parser, raw-mode
helpers, or locale helpers.

## Notes

- Uses local `@dreamer/dweb` via `../../../src/mod.ts` (workspace smoke, not
  JSR).
- At most **one** `console/` per project (product rule).
- Pure API handlers live under `api/routes/` (flat), not forced under
  `routes/api/`.
