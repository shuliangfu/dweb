# Changelog

All notable changes to @dreamer/dweb are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [3.14.0] - 2026-12-14

### Added

- **Client page transition `transition`**: `render.transition` sets the shared
  effect, and a page may override it with `export const transition`. The page
  export can be an effect name, an options object, or a sync or async
  `async function (ctx: PageContext)`. The function may return an effect name or
  options; returning nothing leaves the shared setting in place.
- **`PageContext`**: the same type as `LoadContext`, exported from
  `@dreamer/dweb`.
- **CSR `_loading`**: `routes/_loading.tsx` and a `_loading.tsx` in any
  directory under `routes` at any depth (e.g. `routes/a/b/c/_loading.tsx`;
  looked up upward, nearest wins, no depth limit) replace the fullscreen
  `#dweb-loading-overlay`. The nearest directory file wins.
- **CSR loading switch `render.loading`**: controls the fullscreen
  `#dweb-loading-overlay` and is off by default. When off, the first paint does
  not emit the overlay or its loading styles, client navigations do not create
  it, and `_loading` has no effect. Set `true` to show the overlay and make
  `_loading` take effect.
- **CSR page preload `render.preload`**: off by default. Supports
  `boolean | { routes, depth?, exclude?, concurrency? }`. `true` preloads every
  other page module after the first screen. When written as an object, `routes`
  is required. `depth` (`/` = 0), `routes`/`exclude` (paths, one-segment `*`
  wildcards, RegExp; `/*` = all, `/` = homepage only) filter the set. Omitted
  `depth`, `exclude`, and `concurrency` do not limit. With path filters,
  `_404`/`_500` are not auto-included. Does not request `/__data` and does not
  prerender or replace the current page DOM.

- **Directory `_layout` and `_middleware`**: any directory under `routes`, at
  any depth, may contain `_layout.tsx` and `_middleware.ts`, including dynamic
  directories `[id]`, `[...slug]`, and `[[id]]`. They are collected from the
  matched route file's directory upward and applied from the outside in, with no
  depth limit. A static sibling does not inherit the layout or middleware of a
  neighboring dynamic directory. For example, `user/settings.tsx` does not use
  `user/[id]/_layout.tsx`.
- **Special files cached at startup**: when the server starts or scans routes,
  `_layout`, `_middleware`, and `_loading` for every route are indexed in
  memory. Later requests only read that cache and do not rescan directories.

### Fixed

- **CSR client `/__data`**: the client navigation data request returns route
  data for CSR.
- **White flash at the start of a CSR page transition**: the transition overlay
  background is transparent and the current page background is kept, so a white
  background no longer shows first.
- **Fixed bottom navigation disappeared during a page transition**: a transform
  on `#app` made `position: fixed` navigation position against `#app`. During
  the transition those fixed elements move to `document.body` and are restored
  afterwards. The fixed bar in the outgoing clone is hidden so it is not shown
  twice.
- **Two identical loadings on refresh**: the `.dweb-loading` placeholder inside
  `#app` is removed. Only `#dweb-loading-overlay` remains. A custom `_loading`
  replaces that overlay content.
- **CSR page background changed before the switch**: a background class that the
  page writes onto `html` and `body` on click no longer takes effect before
  navigation. The current page background stays until the next page renders, and
  those classes are updated in the same render. The transition temporarily
  paints the leaving page background onto `#app`; after the next page renders,
  `#app` switches to that page's background immediately, instead of waiting
  until the animation ends.
- **Dynamic directory layouts and middleware missed**: `_layout` and
  `_middleware` inside `[id]`, `[...slug]`, and `[[id]]` directories are
  resolved from the matched route file. A static sibling no longer picks up the
  dynamic directory's layout or middleware.
- **Duplicate comments in the init full config**: the extra leading `//` on
  commented lines in `config-full.ts` is removed, for example
  `//   // stream: false` becomes `//   stream: false`.

### Changed

- **Dependencies**: `@dreamer/router` is raised to `^1.2.4`, which resolves
  dynamic-directory layouts and middleware from the route file. `@dreamer/view`,
  `@dreamer/plugins`, and other dependencies are updated to their current
  versions.
