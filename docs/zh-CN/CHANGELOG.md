# 变更日志

本文档记录 @dreamer/dweb 的所有重要变更。

格式基于 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，
版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

---

## [3.14.0] - 2026-12-14

### 新增

- **客户端页面切换效果 `transition`**：`render.transition` 设置共用效果，页面可
  `export const transition`
  覆盖。页面导出可以是效果名、配置对象，或同步／异步方法
  `async function (ctx: PageContext)`。方法返回效果名或配置对象；不返回则不覆盖共用设置。
- **`PageContext`**：与 `LoadContext` 相同，从 `@dreamer/dweb` 导出。
- **CSR `_loading`**：`routes/_loading.tsx` 和 `routes` 下任意多层目录中的
  `_loading.tsx`（如
  `routes/a/b/c/_loading.tsx`，逐级向上查找，就近生效，层数不设上限） 覆盖全屏
  `#dweb-loading-overlay`，就近的目录文件优先。
- **CSR loading 开关 `render.loading`**：控制全屏
  `#dweb-loading-overlay`，默认关闭。关闭时首屏不输出遮罩和 loading
  样式，客户端切页不创建遮罩，`_loading` 不生效；设为 `true`
  开启后才显示遮罩，`_loading` 才生效。
- **CSR 页面预加载 `render.preload`**：默认关闭。支持
  `boolean | { routes, depth?, exclude?, concurrency? }`。`true`：首屏就绪后预加载其余全部页面模块。写成对象时
  `routes` 必须写；可用 `depth`（`/`=0）、`routes`/`exclude`（路径、段通配符
  `*`、正则；`/*`=全部，`/`=仅首页）筛选。不写的
  `depth`、`exclude`、`concurrency` 都不限制。路径筛选时 `_404`/`_500`
  不自动加入。不请求 `/__data`，也不预渲染或替换当前页 DOM。

- **目录级 `_layout` 与 `_middleware`**：`routes` 下任意多层目录都可以放
  `_layout.tsx` 和 `_middleware.ts`，包括动态目录 `[id]`、`[...slug]`、
  `[[id]]`。从匹配到的路由文件所在目录逐级向上收集，由外到内生效，层数不设上限。
  同级的静态页面不会套用旁边动态目录里的布局或中间件。例如 `user/settings.tsx`
  不会使用 `user/[id]/_layout.tsx`。
- **启动时缓存特殊文件**：服务启动或扫描路由时，把各路由的 `_layout`、
  `_middleware`、`_loading` 编入内存索引。之后的请求只读这份缓存，不再为每个
  请求重新扫目录。

### 修复

- **CSR 客户端 `/__data`**：客户端切页的数据请求按 CSR 路径正确返回数据。
- **CSR
  切页先闪白底**：切换遮罩背景改为透明，并保留当前页面的完整背景，不再先露出白底。
- **切页时底部固定导航消失**：`#app` 做位移时，`position: fixed` 的导航会跟着
  `#app` 定位。切换期间把这类固定元素临时放到
  `document.body`，结束后放回原处；离场副本里的固定导航隐藏，避免出现两份。
- **刷新出现两个 loading**：去掉 `#app` 内的 `.dweb-loading` 占位，只保留
  `#dweb-loading-overlay`。写了 `_loading` 时由它覆盖这个遮罩的内容。
- **CSR 切页背景提前变化**：点击导航时，页面自己写到 `html`、`body` 上的背景
  class 不再在切页前生效。当前页背景一直保留到新页面渲染；渲染新页面的同时
  更新这些 class。切换动画会把离开页的背景临时画到 `#app` 上，新页面渲染后
  `#app` 立刻改用新页面的背景，不再等到动画结束才变色。
- **动态目录的布局和中间件未命中**：`[id]`、`[...slug]`、`[[id]]` 目录里的
  `_layout`、`_middleware` 会按匹配到的路由文件解析。静态兄弟路由不再误用
  动态目录的布局或中间件。
- **init 完整配置的重复注释**：`config-full.ts` 里注释行前面多出来的第二个 `//`
  已去掉，例如 `//   // stream: false` 改为 `//   stream: false`。

### 变更

- **依赖**：`@dreamer/router` 升到 `^1.2.4`，用于按路由文件解析动态目录的
  布局和中间件。`@dreamer/view`、`@dreamer/plugins` 等依赖同步更新到当前版本。
