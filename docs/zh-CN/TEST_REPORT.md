# @dreamer/dweb 测试报告

> 📖 [English](../en-US/TEST_REPORT.md) | 中文

## 📋 测试概览

| 项目     | 值                                                                                  |
| -------- | ----------------------------------------------------------------------------------- |
| 框架版本 | 3.19.0                                                                              |
| 测试框架 | @dreamer/test@^1.2.6                                                                |
| 测试时间 | 2027-01-01（Asia/Shanghai）                                                         |
| 测试环境 | 本机 Deno、Bun、Node 全量，以及 `dev` 上的 GitHub Actions CI。见下方 v3.19.0 章节。 |

---

## 📊 三端测试结果

### v3.19.0 发版检查（2027-01-01）

本机全量跑在改版本号之前的 3.19.0 工作区上，依赖已是
`@dreamer/middlewares@1.1.4`。Deno `deno test -A --no-check tests/`：1705
通过，0 失败，10 忽略。Bun `--max-concurrency=1`：unit 1337 条、124
个文件，integration 23 条、18 个文件，e2e 16 个文件，退出码都是 0。Node：unit
124 个文件、integration 18 个文件、e2e 16 个文件，全部通过。`dev` 上的 GitHub
Actions CI 九个任务全部通过：`f4af6c44`
（https://github.com/shuliangfu/dweb/actions/runs/53094106449）和 `102efc3d`
（https://github.com/shuliangfu/dweb/actions/runs/53094805765）。

### v3.18.1 发版检查（2026-12-31）

3.18.1 把未配置的构建 `clean` 改为默认 true，每个应用的输出目录会在插件
`onBuild` 之前清空。显式 `false` 才保留旧产物。同时把 `@dreamer/storage` 升到
`^1.2.0`，开发依赖 `tsx` 升到 `^4.23.18`，并刷新 `deno.lock`。发版前，提交
`1b21eb68` 在 `dev` 上的官方 GitHub Actions CI 九个任务全部通过
（https://github.com/shuliangfu/dweb/actions/runs/52895377867）。改完版本号后
未在本机重跑测试。下方全量数字仍为早期版本记录。

### v3.18.0 发版检查（2026-12-29）

3.18.0 发布内容：`_app` 的 `load`，页面、`_layout`、`_app` 的路由视图
props，以及路由匹配没有 query 时从请求 URL 读取 GET `query`。`GET /__data`
按方法调用路由器的 `getSpecialFile("_app")`，保留 `this`。发版前，提交
`2bc1866c` 在 `dev` 上的官方 GitHub Actions CI 九个任务全部通过
（https://github.com/shuliangfu/dweb/actions/runs/52499747318）。本机 Deno 跑过
`tests/unit`、`tests/integration`、`tests/e2e`，1678 通过、0 失败、10
忽略。其后的 Bun 端到端被中途停下，因此本次不记录新的本机全量总数。下方数字仍为
早期版本记录。

### v3.17.0 发版检查（2026-12-29）

3.17.0 发布内容：init 数据层（models、services、Web
stores、`services/plugin.ts`）、 `ConsoleContext.keepAlive()`，以及 cssnano
`^10.3.0`。发版前，提交 `20388eb5` 在 `dev` 上的官方 GitHub Actions CI
九个任务全部通过
（https://github.com/shuliangfu/dweb/actions/runs/52462677471）。本机
`deno test -A tests/e2e/` 为 145 通过、0 失败、8
忽略。下方全量数字仍为早期版本记录。

### v3.16.0 发版检查（2026-12-22）

3.16.0 发布内容：`ConsoleContext` 挂上控制台方法、可选的
`render.hydration.when`、不带路由时 `dweb-cli run` 的交互菜单、冒号路由，以及
示例依赖对齐。发版前，提交 `33369771` 在 `dev` 上的官方 GitHub Actions CI
九个任务全部通过（https://github.com/shuliangfu/dweb/actions/runs/50980483367）。
本次发版未在本机重跑测试；下方全量数字仍为早期版本记录。

### v3.15.1 发版检查（2026-12-17）

3.15.1 发布内容：init 生成的 `deploy.sh` 同步部署修复，测试站 nginx 同步改为
设置 `SHARED_NGINX_CONF_DIR`
后才执行，单应用的服务名、容器名和镜像名使用项目名。 用户确认功能提交 `6dba51ea`
的 CI 已全绿，并要求把提交钩子留下的 `docker.ts`
格式化一并提交。按发版规则，改完版本号后不再单独跑一轮测试；本次发版未在本机
重跑测试。

### v3.15.0 发版检查（2026-12-15）

3.15.0 发布内容：init 生成去掉注释、按当前语言输出的 `deploy.sh`，生成启动和
部署说明 `README.md`（仅中英文），生成的 `docker-compose.yml` 改为滚动升级，
单应用服务名为 `app`，生成项目加入最新的 `@dreamer/storage`，并提交
`deno.lock`。用户确认功能提交 `82cebc88` 的 CI 已全绿。随后提交 `01093f8f` 纳入
`deno.lock`。按发版规则，改完版本号后不再单独跑一轮测试；本次发版未在本机
重跑测试。

### v3.14.2 发版检查（2026-12-15）

3.14.2 发布内容：客户端切页按当前路由用 localStorage 缓存 `/__data`，有缓存时
先渲染缓存并立即关闭 loading，没有缓存时等 `/__data` 返回并渲染完成后再关闭；
自定义 `_loading` 的挂载改为 async，生成的客户端脚本可以构建。发版前，提交
`59ea6638` 在 `dev` 上的官方 GitHub Actions CI 九个任务全部通过
（https://github.com/shuliangfu/dweb/actions/runs/49529301232）。本次发版未在本机
重跑测试；下方全量数字仍为早期版本记录。

### v3.14.1 发版检查（2026-12-14）

3.14.1 发布内容：插件页面 JSON 按 JSON
加载、配置语言在启动日志和客户端生成前生效、 init 的 Tailwind CSS 增加 dark
自定义变体，以及 init 模板和生成客户端注释的多语言。 发版前，提交 `069bd379` 在
`dev` 上的官方 GitHub Actions CI 九个任务全部通过
（https://github.com/shuliangfu/dweb/actions/runs/49300902603）。本次发版未在本机
重跑测试；下方全量数字仍为早期版本记录。

### v3.14.0 发版检查（2026-12-14）

3.14.0 发布内容：目录级嵌套 `_layout` 与 `_middleware`、CSR `_loading`、页面切换
效果 `transition`、CSR 预加载 `render.preload`。发版前，提交 `6c3ef6b3` 在 `dev`
上的官方 GitHub Actions CI 九个任务全部通过
（https://github.com/shuliangfu/dweb/actions/runs/49259006586）。按用户要求，本次
发版未在本机重跑测试；下方全量数字仍为早期版本记录。

### v3.13.1 发版检查（2026-12-13）

客户端切页首帧复用布局的修复，本机已用
`deno test -A tests/unit/csr-client-builder.test.ts` 验证（36 通过、0 失败，含
新增 2 条用例）。修复提交 `c61d544e` 在 `dev` 上的官方 GitHub Actions CI 已全绿
（9 个任务；https://github.com/shuliangfu/dweb/actions/runs/49124216570）。
文档提交 `4c1823ae` 的
CI（https://github.com/shuliangfu/dweb/actions/runs/49124247541）在按用户要求
发布 3.13.1 时，9 个任务中 8 个已通过，`test-node (macos-latest)` 仍在运行，
当时尚未全绿。下方全量数字仍为早期版本记录；本补丁未在本机再跑完整 Deno/Bun/Node
矩阵。

### v3.13.0 官方 CI（2026-12-04）

`_client.dep.tsx` 生成器改为插件页写出包名加子路径、不再写 jsr 地址的改动，
本机已用
`deno test -A tests/unit/plugin-page-routes.test.ts tests/unit/remote-plugin-module.test.ts tests/unit/plugin-page-url-plugin.test.ts tests/unit/csr-client-builder.test.ts`
验证（Deno 80 通过、0 失败；Bun 73 通过、2 个原有 Deno-only 用例跳过； Node
同样这些文件通过）。`dev` 上的官方 GitHub Actions
CI（`d433d986`）也已全绿（15:08–15:23，Asia/Shanghai；
https://github.com/shuliangfu/dweb/actions/runs/47286786475；9 个任务）。
下方全量数字仍为 v3.12.0 本机记录；本补丁未再跑完整 Deno/Bun/Node 矩阵。

### v3.12.3 官方 CI（2026-12-01）

生产 `--build` 前初始化 router、让 `onRoute` 插件页进入 `ROUTE_LOADERS` 的修复，
本机已用
`deno test -A tests/unit/plugin-page-routes.test.ts tests/unit/console-plugin-routes.test.ts`
验证（29 通过，0 失败，Asia/Shanghai）。`dev` 上的官方 GitHub Actions
CI（`68899ead`）也已全绿（12:12–12:26，Asia/Shanghai；
https://github.com/shuliangfu/dweb/actions/runs/46574078006）。下方全量数字仍为
v3.12.0 本机记录；本补丁未再跑完整 Deno/Bun/Node 矩阵。

### v3.12.2 官方 CI（2026-11-30）

客户端脚本中间件先于 `onRequest` 挂载的修复，本机已用
`deno test -A tests/unit/csr-client-middleware.test.ts tests/unit/app-render-pipeline.test.ts`
验证（31 通过，0 失败，13:15，Asia/Shanghai）。`dev` 上的官方 GitHub Actions
CI（`1531b814`）也已全绿（13:15–13:29，Asia/Shanghai；
https://github.com/shuliangfu/dweb/actions/runs/46358373447）。下方全量数字仍为
v3.12.0 本机记录；本补丁未再跑完整 Deno/Bun/Node 矩阵。

### v3.12.1 官方 CI（2026-11-27）

`--build` 在 JSR/https 下误用 `fileURLToPath` 的修复，本机已用
`deno test -A tests/unit/build.test.ts` 验证（29 通过，0 失败，20:29，
Asia/Shanghai）。`dev` 上的官方 GitHub Actions CI（`42a67470`）也已全绿
（20:35–20:50，Asia/Shanghai）。下方全量数字仍为 v3.12.0 本机记录；本补丁未再
跑完整 Deno/Bun/Node 矩阵。

### v3.12.0 本机全量（2026-11-27）

本轮在 Mac 上跑完 Deno、Bun、Node 22.23.5 的 unit + integration +
e2e，全部通过。 `dev` 上的官方 GitHub Actions CI（`be4ee3f7`）也已全绿。

| 运行时       | 命令                                                               | 结果                                                                                                                                           |
| ------------ | ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Deno         | `deno test -A --no-check tests/unit tests/integration tests/e2e`   | **1546 通过**，0 失败，10 忽略（7m2s）                                                                                                         |
| Bun          | `bun test --max-concurrency=1`：unit、integration，再逐个 e2e 文件 | 单测 1190 通过 / 4 跳过，集成 23 通过，e2e 100 通过 / 6 跳过；合计 **1313 通过**，10 跳过，0 失败（单测 4.84s，集成 11.04s，e2e 约 6m1s）      |
| Node 22.23.5 | `npm run test:node` / `test:node:integration` / `test:node:e2e`    | 单测 1190 通过 / 4 跳过（112 文件），集成 23 通过（18 文件），e2e 100 通过 / 6 跳过（16 文件）；合计 **1313 通过**，10 跳过，0 失败（约 7m1s） |

### v3.11.0 本机全量（2026-11-23）

本轮在 Mac 上跑完 Deno、Bun、Node 22.23.5 / 24.22.3 / 26.13.1 的 unit +
integration + e2e，全部通过。Node 24 / 26 的 e2e 使用本地
`@dreamer/runtime-adapter`（`writeResponseToNodeRes` 改为
`pipeline(Readable.fromWeb(...), res)`）。已发布的 1.2.3
在客户端提前断开时，会因 `Writable.toWeb` + `pipeTo` 触发
`ERR_INTERNAL_ASSERTION` 把进程打崩。本轮未推 CI、未发版。

| 运行时       | 命令                                                               | 结果                                                                                                                                       |
| ------------ | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Deno         | `deno test -A --no-check tests/unit tests/integration tests/e2e`   | **1513 通过**，0 失败，10 忽略（6m56s）                                                                                                    |
| Bun          | `bun test --max-concurrency=1`：unit、integration，再逐个 e2e 文件 | 单测 1159 通过 / 4 跳过，集成 23 通过，e2e 100 通过 / 6 跳过；合计 **1282 通过**，10 跳过，0 失败（单测 4.45s，集成 13.91s，e2e 约 6m11s） |
| Node 22.23.5 | `npm run test:node` / `test:node:integration` / `test:node:e2e`    | 单测 1159 通过 / 4 跳过（108 文件），集成 23 通过（18 文件），e2e 100 通过 / 6 跳过（16 文件）；合计 **1282 通过**，10 跳过，0 失败        |
| Node 24.22.3 | 同上                                                               | 同上：合计 **1282 通过**，10 跳过，0 失败（单测、集成先绿；e2e 在示例链到本地适配器后 16 个文件全过）                                      |
| Node 26.13.1 | 同上                                                               | 同上：合计 **1282 通过**，10 跳过，0 失败（全量约 7m12s）                                                                                  |

### v3.7.6 本地检查

仅依赖升级：`@dreamer/server` → `^1.2.2`。
`deno test -A --minimum-dependency-age=0 --no-check tests/unit/`：**901
通过**，0 失败，2 忽略（约 38s）。 下方三端 CI 矩阵仍以 v3.7.3
为基线，除非另附新 CI 链接。

### v3.7.5 本地检查

`deno test -A --no-check tests/unit/init.test.ts --filter "刚发布"`：1 通过，0
失败（该文件里另外 9 条被过滤掉）。覆盖 `dweb-cli init` 写入 `deno.json` 的
`"minimumDependencyAge": 0`。下面的三端 CI 仍是 v3.7.3 的记录，3.7.5
没有重跑整套。

### v3.7.4 本地检查

`deno test -A --no-check tests/unit/runtime.test.ts`：26 通过，0 失败。覆盖
`dweb-cli upgrade` 用到的 `withFreshDependencyAge` 和包装脚本改写。下面的三端 CI
仍是 v3.7.3 的记录，3.7.4 没有重跑整套。

### CI（v3.7.3）

[Run 41198009045](https://github.com/shuliangfu/dweb/actions/runs/41198009045)，提交
`32dd4130`。9 个 job 全部成功。

| Job                                 | 结果    | 日志中的计数                                                                        |
| ----------------------------------- | ------- | ----------------------------------------------------------------------------------- |
| test-linux（Deno）                  | ✅ 通过 | 1099 passed，0 failed，10 ignored（6 分 33 秒）                                     |
| test-windows（Deno）                | ✅ 通过 | 1101 passed，0 failed，8 ignored（12 分 10 秒）                                     |
| test-macos（Deno）                  | ✅ 通过 | job 成功；用例总数未抄入本文                                                        |
| test-linux-bun                      | ✅ 通过 | unit：791 pass、0 fail，81 个文件共 793 条；integration：20 pass、0 fail，17 个文件 |
| test-macos-bun / test-windows-bun   | ✅ 通过 | job 成功                                                                            |
| test-linux-node                     | ✅ 通过 | 68 个 unit 文件通过；16 个 e2e 文件通过；fail 0                                     |
| test-macos-node / test-windows-node | ✅ 通过 | job 成功                                                                            |

下面的分文件清单是 v3.7.1 的记录，3.7.3 没有逐文件重数。

### 三端摘要（v3.7.1 清单）

| 运行时  | 范围               | 文件数 | 结果    |
| ------- | ------------------ | ------ | ------- |
| Deno    | unit + integration | 86     | ✅ 通过 |
| Bun     | unit               | 64     | ✅ 通过 |
| Node.js | unit + e2e         | 67     | ✅ 通过 |

> **Node.js**：64 个 unit 测试中 51 个在 Node CI 运行（排除 13
> 个：`cmd-*.test.ts`、
> `init.test.ts`、`project.test.ts`、`test-launcher.test.ts`——这些启动真实 dweb
> 子进程， 具运行时专有行为）。另经 `test-node-e2e.mjs` 跑 16 个 e2e
> 浏览器测试（Playwright Chromium，覆盖与 Deno e2e 一致：Preact/React/View ×
> CSR/SSR/SSG/Hybrid + server-request）。 排除 integration（15
> 文件，启动示例项目）。Bun 浏览器 e2e 暂不开启（Playwright 兼容性）。

---

## 📊 测试结果

### 升级战役本地检查（2026-11-05）

推送前脏树验证（tip 为本 commit／`dev`）：

| 运行时  | 命令                                                                              | 结果                                   |
| ------- | --------------------------------------------------------------------------------- | -------------------------------------- |
| Deno    | `deno test -A --no-check --minimum-dependency-age=0 tests/unit tests/integration` | **960 通过**，0 失败，2 忽略（约 51s） |
| Bun     | `bun test tests/unit tests/integration`                                           | **817 通过**，2 skip，0 失败（约 16s） |
| Node 22 | `node test-node.mjs`（Node 22.22.2）                                              | **68/68 文件通过**（约 19s）           |

另：`deno check src/ tests/`＋`deno lint` 绿。依赖含 `@dreamer/view@^3.0.1`。

### 总体统计（Deno 全量，v3.7.1 清单）

| 指标         | 数值                                     |
| ------------ | ---------------------------------------- |
| 测试文件数   | 86                                       |
| 测试用例总数 | 875（865 通过 + 10 忽略）                |
| 通过用例数   | 865                                      |
| 忽略用例数   | 10                                       |
| 失败用例数   | 0                                        |
| 通过率       | 100%                                     |
| 测试执行时间 | 约 8m1s（`deno test -A tests` 一次执行） |

### 测试文件统计

#### 单元测试 (tests/unit/)

| 文件名                              | 测试用例数   | 状态        |
| ----------------------------------- | ------------ | ----------- |
| `app.test.ts`                       | 20           | ✅ 全部通过 |
| `asset-manifest.test.ts`            | 6            | ✅ 全部通过 |
| `build-dirs.test.ts`                | 18           | ✅ 全部通过 |
| `config.test.ts`                    | 64           | ✅ 全部通过 |
| `context.test.ts`                   | 26           | ✅ 全部通过 |
| `render.test.ts`                    | 46           | ✅ 全部通过 |
| `command.test.ts`                   | 42           | ✅ 全部通过 |
| `build.test.ts`                     | 23           | ✅ 全部通过 |
| `windows.test.ts`                   | 46（2 忽略） | ✅ 全部通过 |
| `path.test.ts`                      | 19           | ✅ 全部通过 |
| `plugin-events.test.ts`             | 17           | ✅ 全部通过 |
| `logger.test.ts`                    | 18           | ✅ 全部通过 |
| `runtime-adapter.test.ts`           | 18           | ✅ 全部通过 |
| `server.test.ts`                    | 14           | ✅ 全部通过 |
| `plugin.test.ts`                    | 16           | ✅ 全部通过 |
| `sanitize.test.ts`                  | 16           | ✅ 全部通过 |
| `database.test.ts`                  | 16           | ✅ 全部通过 |
| `lifecycle.test.ts`                 | 13           | ✅ 全部通过 |
| `middleware.test.ts`                | 15           | ✅ 全部通过 |
| `router.test.ts`                    | 13           | ✅ 全部通过 |
| `errors.test.ts`                    | 13           | ✅ 全部通过 |
| `jsr-versions.test.ts`              | 12           | ✅ 全部通过 |
| `i18n.test.ts`                      | 14           | ✅ 全部通过 |
| `load-route-module.test.ts`         | 8            | ✅ 全部通过 |
| `service.test.ts`                   | 10           | ✅ 全部通过 |
| `runtime.test.ts`                   | 12           | ✅ 全部通过 |
| `csr-client-builder.test.ts`        | 7            | ✅ 全部通过 |
| `socket-io.test.ts`                 | 10           | ✅ 全部通过 |
| `websocket.test.ts`                 | 8            | ✅ 全部通过 |
| `generate.test.ts`                  | 7            | ✅ 全部通过 |
| `csr-client-middleware.test.ts`     | 7            | ✅ 全部通过 |
| `csr-client-route-manifest.test.ts` | 3            | ✅ 全部通过 |
| `load-data-middleware.test.ts`      | 6            | ✅ 全部通过 |
| `security.test.ts`                  | 4            | ✅ 全部通过 |
| `config-loader.test.ts`             | 5            | ✅ 全部通过 |
| `module-cache.test.ts`              | 6            | ✅ 全部通过 |
| `cmd-build.test.ts`                 | 4            | ✅ 全部通过 |
| `cmd-clean.test.ts`                 | 4            | ✅ 全部通过 |
| `render-hybrid.test.ts`             | 7            | ✅ 全部通过 |
| `render-ssr.test.ts`                | 7            | ✅ 全部通过 |
| `render-ssg.test.ts`                | 6            | ✅ 全部通过 |
| `db.test.ts`                        | 4            | ✅ 全部通过 |
| `init.test.ts`                      | 6            | ✅ 全部通过 |
| `project.test.ts`                   | 4            | ✅ 全部通过 |
| `version.test.ts`                   | 4            | ✅ 全部通过 |
| `render-csr.test.ts`                | 4            | ✅ 全部通过 |
| `cmd-dev.test.ts`                   | 3            | ✅ 全部通过 |
| `cmd-fmt.test.ts`                   | 3            | ✅ 全部通过 |
| `cmd-lint.test.ts`                  | 3            | ✅ 全部通过 |
| `cmd-preview.test.ts`               | 3            | ✅ 全部通过 |
| `cmd-start.test.ts`                 | 3            | ✅ 全部通过 |
| `cmd-test.test.ts`                  | 3            | ✅ 全部通过 |
| `cmd-upgrade.test.ts`               | 3            | ✅ 全部通过 |
| `cmd-update.test.ts`                | 4            | ✅ 全部通过 |
| `cli.test.ts`                       | 2            | ✅ 全部通过 |

> **说明**：共 10 个用例忽略：`windows.test.ts` 中 2 个为 Windows 平台专属（非
> Windows 上 `skipIf` 忽略）；e2e 浏览器 SSG/SSR 中 8 个（含 SSG/SSR 模式下忽略
> 「应能注入 layout 与页面 load 数据」等）。

#### 端到端测试 (tests/e2e/)

| 文件名                                      | 测试用例数 | 状态        | 说明                                                     |
| ------------------------------------------- | ---------- | ----------- | -------------------------------------------------------- |
| `browser-render-preact-csr.test.ts`         | 9          | ✅ 全部通过 | Preact CSR basic/advanced：首页、关于、计数器、metadata  |
| `browser-render-preact-ssr.test.ts`         | 9          | ✅ 全部通过 | Preact SSR                                               |
| `browser-render-preact-ssg.test.ts`         | 9          | ✅ 全部通过 | Preact SSG                                               |
| `browser-render-preact-hybrid.test.ts`      | 9          | ✅ 全部通过 | Preact Hybrid                                            |
| `browser-render-preact-hybrid-flat.test.ts` | 9          | ✅ 全部通过 | Preact Hybrid（无 src）                                  |
| `browser-render-react-csr.test.ts`          | 9          | ✅ 全部通过 | React CSR basic/advanced                                 |
| `browser-render-react-ssr.test.ts`          | 9          | ✅ 全部通过 | React SSR                                                |
| `browser-render-react-ssg.test.ts`          | 9          | ✅ 全部通过 | React SSG                                                |
| `browser-render-react-hybrid.test.ts`       | 9          | ✅ 全部通过 | React Hybrid                                             |
| `browser-render-react-hybrid-flat.test.ts`  | 9          | ✅ 全部通过 | React Hybrid（无 src）                                   |
| `browser-render-view-csr.test.ts`           | 9          | ✅ 全部通过 | View CSR                                                 |
| `browser-render-view-ssr.test.ts`           | 9          | ✅ 全部通过 | View SSR                                                 |
| `browser-render-view-ssg.test.ts`           | 9          | ✅ 全部通过 | View SSG                                                 |
| `browser-render-view-hybrid.test.ts`        | 9          | ✅ 全部通过 | View Hybrid                                              |
| `browser-render-view-hybrid-flat.test.ts`   | 9          | ✅ 全部通过 | View Hybrid（无 src）                                    |
| `server-request.test.ts`                    | 3          | ✅ 全部通过 | 启动服务器并返回 HTML                                    |
| **小计**                                    | **145**    | ✅ 全部通过 | 执行时间含在总时长约 8m1s 内（SSG/SSR 下 8 个 e2e 忽略） |

#### 集成测试 (tests/integration/)

| 文件名                             | 测试用例数 | 状态        | 说明                           |
| ---------------------------------- | ---------- | ----------- | ------------------------------ |
| `config-lifecycle.test.ts`         | 3          | ✅ 全部通过 | 配置加载与生命周期钩子         |
| `csr-preact-build.test.ts`         | 3          | ✅ 全部通过 | CSR + Preact 构建              |
| `csr-react-build.test.ts`          | 3          | ✅ 全部通过 | CSR + React 构建               |
| `csr-view-build.test.ts`           | 3          | ✅ 全部通过 | CSR + View 构建                |
| `hybrid-preact-build.test.ts`      | 3          | ✅ 全部通过 | Hybrid + Preact 构建           |
| `hybrid-preact-flat-build.test.ts` | 3          | ✅ 全部通过 | Hybrid + Preact 构建（无 src） |
| `hybrid-react-build.test.ts`       | 3          | ✅ 全部通过 | Hybrid + React 构建            |
| `hybrid-react-flat-build.test.ts`  | 3          | ✅ 全部通过 | Hybrid + React 构建（无 src）  |
| `hybrid-view-build.test.ts`        | 3          | ✅ 全部通过 | Hybrid + View 构建             |
| `ssg-preact-build.test.ts`         | 3          | ✅ 全部通过 | SSG + Preact 构建              |
| `ssg-react-build.test.ts`          | 3          | ✅ 全部通过 | SSG + React 构建               |
| `ssg-view-build.test.ts`           | 3          | ✅ 全部通过 | SSG + View 构建                |
| `ssr-preact-build.test.ts`         | 4          | ✅ 全部通过 | SSR + Preact 构建及启动验证    |
| `ssr-react-build.test.ts`          | 4          | ✅ 全部通过 | SSR + React 构建及启动验证     |
| `ssr-view-build.test.ts`           | 4          | ✅ 全部通过 | SSR + View 构建及启动验证      |
| **小计**                           | **45**     | ✅ 全部通过 | 执行时间约 25s                 |

---

## 🔍 功能测试详情

### 1. 配置管理 (config.test.ts) - 64 个测试

#### 1.1 validateConfig() 验证

- ✅ 接受有效的基础配置
- ✅ 接受空配置对象
- ✅ 拒绝非字符串类型的 name
- ✅ 拒绝非字符串类型的 version
- ✅ 拒绝非字符串类型的 envPrefix
- ✅ 拒绝非布尔类型的 hotReload
- ✅ 接受有效的渲染配置
- ✅ 接受所有有效的 engine 值 (react, preact)
- ✅ 接受所有有效的 mode 值 (ssr, csr, ssg, hybrid)
- ✅ 拒绝非对象类型的 render
- ✅ 拒绝 null 类型的 render
- ✅ 拒绝无效的 engine 值
- ✅ 拒绝无效的 mode 值
- ✅ 接受字符串路径的中间件
- ✅ 接受有名称的函数中间件
- ✅ 接受带 name 属性的对象中间件
- ✅ 拒绝非数组类型的 middlewares
- ✅ 拒绝空路径的中间件
- ✅ 拒绝匿名函数中间件
- ✅ 拒绝没有 name 的对象中间件
- ✅ 拒绝无效类型的中间件
- ✅ 接受带 name 属性的插件对象
- ✅ 接受字符串路径的插件
- ✅ 拒绝非数组类型的 plugins
- ✅ 拒绝没有 name 的插件
- ✅ 接受有效的 server 配置
- ✅ 拒绝非对象类型的 server
- ✅ 接受有效的 router 配置
- ✅ 拒绝非对象类型的 router
- ✅ 接受有效的 build 配置
- ✅ 拒绝非对象类型的 build
- ✅ 接受有效的 logger 配置
- ✅ 拒绝非对象类型的 logger

#### 1.2 deepMergeConfig() 合并

- ✅ 合并两个简单配置对象
- ✅ 源配置覆盖目标配置的同名属性
- ✅ 深度合并嵌套对象
- ✅ 保持原对象不变（不可变性）
- ✅ 合并不同名称的插件
- ✅ 用同名插件替换已有插件
- ✅ 目标为空数组时使用源数组
- ✅ 合并不同名称的中间件
- ✅ 用同名中间件替换已有中间件
- ✅ 支持字符串路径的中间件合并
- ✅ 正确处理多层嵌套配置
- ✅ 处理空配置对象

### 2. 插件系统 (plugin.test.ts) - 15 个测试

#### 2.1 initializePlugin()

- ✅ 创建插件管理器实例
- ✅ 将插件管理器注册到服务容器
- ✅ 接受配置选项
- ✅ 使用默认配置选项
- ✅ 多次调用抛出错误（服务已注册）

#### 2.2 getPluginManager()

- ✅ 从容器中获取插件管理器
- ✅ 未初始化时抛出错误

#### 2.3 registerPlugin()

- ✅ 注册插件到管理器
- ✅ 支持多个插件注册
- ✅ 支持带生命周期钩子的插件
- ✅ 支持带配置的插件
- ✅ 支持带依赖的插件

#### 2.4 插件安装和激活

- ✅ 能安装已注册的插件
- ✅ 能激活已安装的插件
- ✅ 通过 triggerInit 调用 onInit 钩子

### 3. 服务器集成 (server.test.ts) - 13 个测试

#### 3.1 initializeServer()

- ✅ 创建服务器实例
- ✅ 将服务器注册到服务容器
- ✅ 使用配置中的端口号
- ✅ 使用配置中的主机名
- ✅ 使用默认配置
- ✅ 多次调用抛出错误

#### 3.2 getServer()

- ✅ 从容器中获取服务器实例
- ✅ 未初始化时抛出错误

#### 3.3 服务器配置

- ✅ 支持 dev 模式配置
- ✅ 支持 prod 模式配置
- ✅ 支持 shutdownTimeout 配置
- ✅ 支持 onListen 回调配置
- ✅ 支持 onError 回调配置

### 4. 生命周期管理 (lifecycle.test.ts) - 12 个测试

#### 4.1 initializeLifecycle()

- ✅ 创建生命周期管理器实例
- ✅ 将生命周期管理器注册到服务容器
- ✅ 使用配置中的 lifecycle 选项
- ✅ 使用默认配置
- ✅ 多次调用抛出错误

#### 4.2 getLifecycleManager()

- ✅ 从容器中获取生命周期管理器
- ✅ 未初始化时抛出错误

#### 4.3 registerLifecycleHook()

- ✅ 注册生命周期钩子
- ✅ 支持多个钩子注册到同一阶段
- ✅ 支持不同阶段的钩子

#### 4.4 生命周期阶段转换

- ✅ 支持完整的生命周期流程
- ✅ 能获取当前阶段

### 5. 中间件系统 (middleware.test.ts) - 12 个测试

#### 5.1 initializeMiddleware()

- ✅ 创建中间件链实例
- ✅ 将中间件链注册到服务容器
- ✅ 多次调用抛出错误

#### 5.2 getMiddlewareChain()

- ✅ 从容器中获取中间件链
- ✅ 未初始化时抛出错误

#### 5.3 registerMiddleware()

- ✅ 注册中间件到链中
- ✅ 支持多个中间件按顺序执行
- ✅ 支持带名称的中间件注册
- ✅ 中间件能访问上下文对象
- ✅ 中间件能修改上下文对象

#### 5.4 中间件错误处理

- ✅ 中间件抛出的错误传播
- ✅ 后续中间件不在前一个错误后执行

### 6. 插件事件系统 (plugin-events.test.ts) - 16 个测试

#### 6.1 emitPluginEvent()

- ✅ 触发已激活插件的事件钩子
- ✅ 不触发未激活插件的事件钩子
- ✅ 传递参数给事件钩子
- ✅ 触发多个插件的事件钩子
- ✅ 钩子出错时继续执行其他插件

#### 6.2 生命周期事件触发函数

- ✅ emitOnInit 触发 onInit 钩子
- ✅ emitOnStart 触发 onStart 钩子
- ✅ emitOnStop 触发 onStop 钩子
- ✅ emitOnShutdown 触发 onShutdown 钩子

#### 6.3 构建事件触发函数

- ✅ emitOnBuild 触发 onBuild 钩子并传递选项
- ✅ emitOnBuildComplete 触发 onBuildComplete 钩子并传递结果

#### 6.4 Socket 事件触发函数

- ✅ emitOnSocket 触发 onSocket 钩子
- ✅ emitOnSocketClose 触发 onSocketClose 钩子
- ✅ 无 pluginManager 时 emitOnSocket 静默返回
- ✅ 无 pluginManager 时 emitOnSocketClose 静默返回

#### 6.5 事件执行顺序

- ✅ 按插件注册顺序触发事件

### 7. 数据库集成 (database.test.ts) - 11 个测试

#### 7.1 initializeDatabase()

- ✅ 创建数据库管理器实例
- ✅ 将数据库管理器注册到服务容器
- ✅ 接受数据库配置
- ✅ 多次调用抛出错误

#### 7.2 getDatabaseManager()

- ✅ 从容器中获取数据库管理器
- ✅ 未初始化时抛出错误
- ✅ 支持命名管理器

#### 7.3 getDatabaseStatus()

- ✅ 无连接时返回空数组
- ✅ 管理器未初始化时返回空数组

#### 7.4 数据库配置

- ✅ 支持默认连接配置
- ✅ 支持多个命名连接配置

### 8. 构建集成 (build.test.ts) - 24 个测试

#### 9.1 initializeBuild()

- ✅ 创建构建器实例
- ✅ 将构建器注册到服务容器
- ✅ 使用配置中的构建模式
- ✅ 使用渲染配置确定客户端引擎
- ✅ 使用默认配置
- ✅ 多次调用抛出错误

#### 9.2 getBuild()

- ✅ 从容器中获取构建器实例
- ✅ 未初始化时抛出错误

#### 9.3 构建配置

- ✅ 支持服务端配置
- ✅ 支持客户端配置
- ✅ 支持资源处理配置
- ✅ 支持缓存配置
- ✅ 支持清理配置
- ✅ 支持增量构建配置
- ✅ 支持静默模式配置
- ✅ 支持日志级别配置

### 9. 渲染集成 (render.test.ts) - 45 个测试

#### 9.1 initializeRender()

- ✅ 初始化渲染服务并包含 renderSSR 与 renderSSG
- ✅ 将渲染服务注册为单例
- ✅ 多次调用应抛出错误（服务已注册）

#### 9.2 getRender()

- ✅ 从容器中获取渲染服务并包含 renderSSR、renderSSG
- ✅ 未初始化时调用应抛出错误

#### 9.3 renderSSR 方法

- ✅ Preact/React 应为函数且调用后返回 Promise
- ✅ 应使用配置中的 engine 作为默认值
- ✅ 正确渲染、带 props、带 layout、skipLayouts
- ✅ component 为 null/undefined 时应抛出异常

#### 9.4 renderSSG 方法

- ✅ 应为函数
- ✅ 调用后应返回 Promise<string[]>
- ✅ routes 非空时正确调用 loadRouteComponent
- ✅ loadRouteComponent 返回 null 时应抛出

#### 9.5 渲染引擎与模式配置

- ✅ 配置 react / preact 引擎时服务应正常初始化
- ✅ 配置 ssr / csr / ssg 模式时服务应正常初始化

### 10. 路由集成 (router.test.ts) - 13 个测试

#### 10.1 initializeRouter()

- ✅ 创建路由实例
- ✅ 将路由注册到服务容器
- ✅ 使用配置中的路由目录
- ✅ 使用渲染配置确定框架和 SSR 模式
- ✅ 使用默认路由目录

#### 10.2 getRouter()

- ✅ 从容器中获取路由实例
- ✅ 未初始化时抛出错误

#### 10.3 路由扫描

- ✅ 扫描路由目录
- ✅ 扫描包含路由文件的目录

#### 10.4 API 模式配置

- ✅ 支持 restful API 模式
- ✅ 支持 action API 模式

### 11. CLI 命令模块 (command.test.ts) - 41 个测试

#### 11.1 Command 类构造函数

- ✅ 创建 Command 实例
- ✅ 使用名称和描述创建 Command 实例
- ✅ 创建服务容器
- ✅ 每个 Command 实例有独立的服务容器

#### 11.2 Command.app 属性

- ✅ 未初始化时访问 app 抛出错误

#### 11.3 Command.container 属性

- ✅ 返回服务容器
- ✅ 可以注册和获取服务

#### 11.4 Command.action()

- ✅ 设置命令处理函数
- ✅ 支持链式调用
- ✅ 设置命令处理函数并返回自身

#### 11.5 Command.command() 子命令

- ✅ 创建子命令
- ✅ 子命令是扩展的 Command 类型
- ✅ 支持多级子命令

#### 11.6 Command 选项和参数

- ✅ 支持选项定义
- ✅ 支持参数定义
- ✅ 支持选项链式定义

#### 11.7 重导出的 API - ANSI 颜色和样式

- ✅ 导出 colorize 函数
- ✅ 导出 colors 对象
- ✅ 导出 stripAnsiCodes 函数
- ✅ 导出 shouldUseColor 函数

#### 11.8 重导出的 API - 光标控制

- ✅ 导出 clearLine 函数
- ✅ 导出 clearScreen 函数
- ✅ 导出 moveCursor 函数
- ✅ 导出 hideCursor 函数
- ✅ 导出 showCursor 函数

#### 11.9 重导出的 API - 输出格式化

- ✅ 导出 success 函数
- ✅ 导出 error 函数
- ✅ 导出 warning 函数
- ✅ 导出 info 函数
- ✅ 导出 title 函数
- ✅ 导出 separator 函数
- ✅ 导出 list 函数
- ✅ 导出 numberedList 函数
- ✅ 导出 keyValue 函数
- ✅ 导出 keyValuePairs 函数

#### 11.10 重导出的 API - 表格显示

- ✅ 导出 table 函数
- ✅ 导出 keyValueTable 函数
- ✅ 导出 progressBar 函数

#### 11.11 重导出的 API - 用户交互

- ✅ 导出 input 函数
- ✅ 导出 select 函数
- ✅ 导出 confirm 函数

### 12. 日志集成 (logger.test.ts) - 17 个测试

#### 12.1 initializeLogger()

- ✅ 创建日志实例
- ✅ 将日志实例注册到服务容器
- ✅ 使用配置中的日志级别
- ✅ 使用配置中的日志格式
- ✅ 使用默认配置
- ✅ 多次调用抛出错误

#### 12.2 getLogger()

- ✅ 从容器中获取日志实例
- ✅ 未初始化时抛出错误

#### 12.3 日志功能

- ✅ 支持所有日志级别
- ✅ 支持带参数的日志

### 13. 服务容器集成 (service.test.ts) - 9 个测试

#### 13.1 initializeServiceContainer()

- ✅ 创建服务容器实例
- ✅ 将容器自身注册为单例服务
- ✅ 每次调用创建新的容器实例
- ✅ 支持注册和获取服务
- ✅ 单例服务返回相同实例

#### 13.2 getServiceContainer()

- ✅ 从容器中获取已注册的服务容器
- ✅ 与 initializeServiceContainer 注册的容器一致

#### 13.3 服务容器功能

- ✅ 支持多个服务的注册和获取
- ✅ 支持服务之间的依赖注入

### 14. 统一错误处理 (errors.test.ts) - 12 个测试

- ✅ createDwebError 创建错误实例、带参数创建
- ✅ throwDwebError 抛出错误、带 cause 抛出
- ✅ assertRejects 异步错误断言
- ✅ isDwebError 类型守卫
- ✅ DwebError 实例方法 toString、toJSON
- ✅ setDwebErrorTranslator i18n 翻译器、传入 null 清除

### 15. 运行时适配器 (runtime-adapter.test.ts) - 17 个测试

- ✅ 进程与环境：getEnv、setEnv、cwd、args、exit
- ✅ 路径：join、resolve、dirname、basename
- ✅ 文件系统：readFileSync、readTextFile、writeTextFile、mkdir、exists
- ✅ cwd() 返回非空字符串、join() 拼接路径

### 16. CSR 客户端构建与渲染器 (csr-client-builder.test.ts / render-csr.test.ts)

- ✅
  clearClientScriptCache、getCachedClientScript、createClientScriptMiddleware（5
  个用例）
- ✅ createRendererCSR 返回函数、接受 (ctx, match) 两参数（3 个用例）

### 17. SSR / Hybrid / SSG 渲染器 (render-ssr.test.ts / render-hybrid.test.ts / render-ssg.test.ts)

- ✅ createRendererSSR（6 个用例）、createRendererHybrid（6
  个用例）、createRendererSSG（5 个用例） 均返回函数且签名为两参数；match.isApi
  为 true 时返回 null

### 18. 版本 (version.test.ts) - 3 个测试

- ✅ DWEB_VERSION 导出字符串、语义化版本格式、非空

### 19. CLI (cli.test.ts) - 1 个测试

- ✅ createCLI() 返回 Command、具备 execute 方法

### 20. 路由上下文 (context.test.ts) - 22 个测试

- ✅ **parseCookies()**：无/空 Cookie 头、单/多
  cookie、重复键、去空格、跳过非法段
- ✅ **createMetaContext()**：返回 url、params、query
- ✅ **createLoadContext()**：从 Request 填充 method、headers、cookies；可选
  session、response
- ✅
  **createServerResponse()**：redirect（302/301）、**json**（**`{ success,
  data }`**
  封装；非 2xx
  状态）、html、text、binary（Uint8Array/ArrayBuffer）、body、status（含
  statusText）

### 21. 其他单元测试（app、asset-manifest、build-dirs、sanitize、path、runtime 等）

- ✅ **app.test.ts** (20)：App
  构造函数、use()、registerPlugin()、on()、stage、init 流程
- ✅ **asset-manifest.test.ts** (6)：replaceAssetPathsInHtml 等资源清单
- ✅ **build-dirs.test.ts** (18)：构建目录推断与清理
- ✅ **sanitize.test.ts** (15)：sanitizeRequestParams 危险键过滤、NUL
  过滤、空值处理
- ✅ **path.test.ts**
  (18)：isPathWithinProject、pathForLog、normalizePathForCompare、extractComponentPathFromRouteFile（使用
  makeTempDir 支持 Windows 跨平台）
- ✅ **runtime.test.ts** (12)：getRuntime、getTaskArgs、getTestArgs、getLintArgs
  等
- ✅ **module-cache.test.ts** (5)：invalidateModule、getModuleVersion（使用
  pathToFileUrl 支持 Windows 跨平台）
- ✅ **load-route-module.test.ts**
  (7)：loadRouteModule、clearCssRouteCacheForPath、含 CSS 导入
- ✅ **config-loader.test.ts** (4)：loadProjectConfig（使用
  pathToFileUrl，已移除 Windows skip）
- ✅ **csr-client-middleware.test.ts** (6)：createClientScriptMiddleware、next
  调用、生产模式、chunk 文件
- ✅ **i18n.test.ts** (13)：$t、setDwebLocale、detectLocale
- ✅ **generate.test.ts** (6)：生成 service、api、model、route，不支持 type
  时输出错误
- ✅ **socket-io.test.ts**
  (9)：initializeSocketIo、getSocketIoServer、getSocketIoPath、createSocketIoMiddleware、传入
  handlers 时 connection 触发 onConnection
- ✅ **websocket.test.ts**
  (7)：initializeWebSocket、getWebSocketServer、getWebSocketPath、createWebSocketMiddleware、传入
  handlers 时 connection 触发 onConnection
- ✅ **cmd-clean.test.ts** (3)：main 清理 dist 等目录
- ✅ **cmd-build.test.ts** (3)：main 无 deno.json / 无 build task 时行为
- ✅ **cmd-dev/start/preview/fmt/lint/test.test.ts** (各 2)：main 无 deno.json
  时提前返回
- ✅ **cmd-upgrade.test.ts** (2)：main 正常执行、--beta 选项
- ✅ **cmd-update.test.ts** (3)：main 无 deno.json 时返回、有 deno.json 时执行
  update
- ✅ **windows.test.ts** (48，2
  忽略)：路径规范化、构建输出推断、模块缓存、组件路径提取、路径安全校验、日志友好路径（Windows
  平台专属用例在非 Windows 时跳过）

---

## 📈 测试覆盖分析

### 接口方法覆盖

| 模块                  | 方法                                                                                    | 覆盖状态 |
| --------------------- | --------------------------------------------------------------------------------------- | -------- |
| app                   | App 构造函数                                                                            | ✅       |
| app                   | App.use()                                                                               | ✅       |
| app                   | App.registerPlugin()                                                                    | ✅       |
| app                   | App.on()                                                                                | ✅       |
| app                   | App.stage                                                                               | ✅       |
| config                | validateConfig()                                                                        | ✅       |
| config                | deepMergeConfig()                                                                       | ✅       |
| service               | initializeServiceContainer()                                                            | ✅       |
| service               | getServiceContainer()                                                                   | ✅       |
| lifecycle             | initializeLifecycle()                                                                   | ✅       |
| lifecycle             | getLifecycleManager()                                                                   | ✅       |
| lifecycle             | registerLifecycleHook()                                                                 | ✅       |
| middleware            | initializeMiddleware()                                                                  | ✅       |
| middleware            | getMiddlewareChain()                                                                    | ✅       |
| middleware            | registerMiddleware()                                                                    | ✅       |
| plugin                | initializePlugin()                                                                      | ✅       |
| plugin                | getPluginManager()                                                                      | ✅       |
| plugin                | registerPlugin()                                                                        | ✅       |
| plugin-events         | emitPluginEvent()                                                                       | ✅       |
| plugin-events         | emitOnInit()                                                                            | ✅       |
| plugin-events         | emitOnStart()                                                                           | ✅       |
| plugin-events         | emitOnStop()                                                                            | ✅       |
| plugin-events         | emitOnShutdown()                                                                        | ✅       |
| plugin-events         | emitOnBuild()                                                                           | ✅       |
| plugin-events         | emitOnBuildComplete()                                                                   | ✅       |
| plugin-events         | emitOnSocket()                                                                          | ✅       |
| plugin-events         | emitOnSocketClose()                                                                     | ✅       |
| server                | initializeServer()                                                                      | ✅       |
| server                | getServer()                                                                             | ✅       |
| database              | initializeDatabase()                                                                    | ✅       |
| database              | getDatabaseManager()                                                                    | ✅       |
| database              | getDatabaseStatus()                                                                     | ✅       |
| database              | connectDatabases()                                                                      | ⬜       |
| database              | disconnectDatabases()                                                                   | ⬜       |
| build                 | initializeBuild()                                                                       | ✅       |
| build                 | getBuild()                                                                              | ✅       |
| render                | initializeRender()                                                                      | ✅       |
| render                | getRender()                                                                             | ✅       |
| render                | renderSSR()                                                                             | ✅       |
| render                | renderSSG()                                                                             | ✅       |
| router                | initializeRouter()                                                                      | ✅       |
| router                | getRouter()                                                                             | ✅       |
| logger                | initializeLogger()                                                                      | ✅       |
| logger                | getLogger()                                                                             | ✅       |
| command               | Command 构造函数                                                                        | ✅       |
| command               | Command.initApp()                                                                       | ⬜       |
| command               | Command.app                                                                             | ✅       |
| command               | Command.container                                                                       | ✅       |
| command               | Command.action()                                                                        | ✅       |
| command               | Command.command()                                                                       | ✅       |
| command               | 重导出 API (colorize, colors 等)                                                        | ✅       |
| runtime-adapter       | getEnv / cwd / join / readTextFile 等                                                   | ✅       |
| errors                | createDwebError / throwDwebError / isDwebError / setDwebErrorTranslator                 | ✅       |
| csr-client-builder    | clearClientScriptCache / createClientScriptMiddleware                                   | ✅       |
| render-csr            | createRendererCSR()                                                                     | ✅       |
| render-ssr            | createRendererSSR()                                                                     | ✅       |
| render-hybrid         | createRendererHybrid()                                                                  | ✅       |
| render-ssg            | createRendererSSG()                                                                     | ✅       |
| version               | DWEB_VERSION                                                                            | ✅       |
| cli                   | createCLI() / execute                                                                   | ✅       |
| context               | parseCookies() / createLoadContext() / createMetaContext() / createServerResponse()     | ✅       |
| sanitize              | sanitizeRequestParams()                                                                 | ✅       |
| path                  | isPathWithinProject / pathForLog / normalizePathForCompare                              | ✅       |
| runtime               | getRuntime / getTaskArgs / getTestArgs / getLintArgs                                    | ✅       |
| module-cache          | invalidateModule / getModuleVersion                                                     | ✅       |
| load-route-module     | loadRouteModule / clearCssRouteCacheForPath                                             | ✅       |
| asset-manifest        | replaceAssetPathsInHtml                                                                 | ✅       |
| config-loader         | loadProjectConfig                                                                       | ✅       |
| csr-client-middleware | createClientScriptMiddleware                                                            | ✅       |
| socket-io             | initializeSocketIo / getSocketIoServer / getSocketIoPath / createSocketIoMiddleware     | ✅       |
| websocket             | initializeWebSocket / getWebSocketServer / getWebSocketPath / createWebSocketMiddleware | ✅       |

### 边界情况覆盖

| 边界情况            | 覆盖状态 |
| ------------------- | -------- |
| 空配置对象          | ✅       |
| 无效类型配置        | ✅       |
| 服务重复注册        | ✅       |
| 服务未注册时获取    | ✅       |
| 多个插件/中间件     | ✅       |
| 中间件错误传播      | ✅       |
| 插件钩子错误隔离    | ✅       |
| 配置深度合并        | ✅       |
| 同名插件/中间件替换 | ✅       |

### 错误处理覆盖

| 错误场景         | 覆盖状态 |
| ---------------- | -------- |
| 配置验证错误     | ✅       |
| 服务重复注册错误 | ✅       |
| 服务未找到错误   | ✅       |
| 中间件执行错误   | ✅       |
| 插件钩子执行错误 | ✅       |
| 数据验证错误     | ✅       |

---

## 📝 优点

1. **完整的核心模块覆盖**：config、service、lifecycle、middleware、plugin、plugin-events
   全部测试
2. **配置验证测试充分**：validateConfig 和 deepMergeConfig 覆盖了各种场景
3. **错误隔离测试**：验证了插件错误不会影响其他插件
4. **服务容器测试**：验证了单例服务和依赖注入功能
5. **中间件洋葱模型**：验证了中间件按顺序执行

---

## 🎯 结论

@dreamer/dweb 框架的测试在文件级已全面覆盖，共 **865** 个测试用例通过；另有
**10** 个用例在相应环境下忽略（2 个 Windows 专属、8 个 e2e SSG/SSR
场景）。测试通过 `deno test -A tests` 一次执行，总时长约
**8m1s**。所有测试均为实质性测试，验证了具体的功能行为。单元测试包含
**context.test.ts**（parseCookies、createLoadContext、createMetaContext、
createServerResponse）。测试覆盖了：

- ✅ 配置管理（验证和合并，含 render.mode hybrid）
- ✅ 服务容器集成
- ✅ 生命周期管理
- ✅ 中间件系统
- ✅ 插件系统
- ✅ 插件事件系统（含 onSocket、onSocketClose）
- ✅ 服务器集成
- ✅ 数据库集成
- ✅ 构建工具集成
- ✅ 渲染引擎集成（renderSSR、renderSSG）
- ✅ 路由系统集成
- ✅ 日志系统集成
- ✅ CLI 命令模块（createCLI）
- ✅
  路由上下文（parseCookies、createLoadContext、createMetaContext、createServerResponse）
- ✅ 运行时适配器（runtime-adapter re-export）
- ✅ 统一错误处理（DwebError、throwDwebError、i18n 翻译器）
- ✅ CSR 客户端构建与 createRendererCSR
- ✅ createRendererSSR / createRendererHybrid / createRendererSSG
- ✅ 版本（DWEB_VERSION）
- ✅ 工具模块（sanitize、path、runtime、asset-manifest、config-loader）
- ✅
  功能模块（module-cache、load-route-module、csr-client-middleware、socket-io、websocket）
- ✅ CLI
  子命令（clean、build、dev、start、preview、fmt、lint、test、upgrade、update）
- ✅ Windows
  兼容性（路径规范化、构建输出推断、模块缓存、组件路径提取、路径安全校验、日志友好路径）
- ✅
  **端到端测试**：浏览器渲染（各示例首页、关于、计数器、metadata）、服务器请求
- ✅ **集成测试**：配置与生命周期、CSR/SSR/SSG/Hybrid
  多种引擎与构建形态的构建与启动验证

框架核心功能与端到端、集成场景已完成全面测试验证。
