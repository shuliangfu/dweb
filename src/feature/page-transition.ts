/**
 * Client-side page transition config and CSS helpers.
 *
 * Applies to SPA navigations in CSR / Hybrid (and SSR/SSG once they hydrate and
 * use the client router). Full document reloads are not animated.
 *
 * Shared default: `render.transition`
 * Per-page override: `export const transition = "push"` (options object, or async function(ctx))
 */

/** Built-in transition names (config values). */
export type PageTransitionName =
  | "none"
  | "push"
  | "pop"
  | "slide-up"
  | "slide-down"
  | "slide-top"
  | "fade"
  | "fade-shift"
  | "zoom-in"
  | "zoom-out"
  | "scale-down"
  | "parallax"
  | "flip"
  | "page-curl"
  | "fold"
  | "circular-reveal"
  | "wipe"
  | "spring"
  | "hero"
  | "shared-element"
  | "container-transform";

export type PageTransitionOptions = {
  /** Transition type / name */
  type?: PageTransitionName;
  /** Alias of type for brevity */
  name?: PageTransitionName;
  /** Duration in ms (default 320) */
  durationMs?: number;
  /** CSS easing; spring uses a spring-like cubic-bezier when omitted */
  easing?: string;
  /** For wipe / circular-reveal: direction or origin hint */
  origin?: string;
};

export type PageTransitionConfig = PageTransitionName | PageTransitionOptions;

/** Per-page `export const transition = async (ctx) => ...`. */
export type PageTransitionFn = (
  ctx: import("../types/context.ts").PageContext,
) =>
  | PageTransitionConfig
  | void
  | Promise<PageTransitionConfig | void>;

/** Page export: effect name, options, or async function. */
export type PageTransitionExport = PageTransitionConfig | PageTransitionFn;

export const PAGE_TRANSITION_NAMES: readonly PageTransitionName[] = [
  "none",
  "push",
  "pop",
  "slide-up",
  "slide-down",
  "slide-top",
  "fade",
  "fade-shift",
  "zoom-in",
  "zoom-out",
  "scale-down",
  "parallax",
  "flip",
  "page-curl",
  "fold",
  "circular-reveal",
  "wipe",
  "spring",
  "hero",
  "shared-element",
  "container-transform",
] as const;

/** Normalize config into options. */
export function normalizePageTransition(
  raw: PageTransitionConfig | null | undefined,
):
  & Required<Pick<PageTransitionOptions, "type" | "durationMs" | "easing">>
  & Pick<PageTransitionOptions, "origin"> {
  if (raw == null || raw === "none") {
    return { type: "none", durationMs: 0, easing: "ease" };
  }
  if (typeof raw === "string") {
    const type = (PAGE_TRANSITION_NAMES.includes(raw)
      ? raw
      : "fade") as PageTransitionName;
    const spring = type === "spring";
    return {
      type,
      durationMs: spring ? 480 : 320,
      easing: spring
        ? "cubic-bezier(0.22, 1.2, 0.36, 1)"
        : "cubic-bezier(0.22, 0.61, 0.36, 1)",
    };
  }
  const type = (raw.type ?? raw.name ?? "fade") as PageTransitionName;
  const spring = type === "spring";
  return {
    type: PAGE_TRANSITION_NAMES.includes(type) ? type : "fade",
    durationMs: raw.durationMs ?? (spring ? 480 : 320),
    easing: raw.easing ??
      (spring
        ? "cubic-bezier(0.22, 1.2, 0.36, 1)"
        : "cubic-bezier(0.22, 0.61, 0.36, 1)"),
    origin: raw.origin,
  };
}

/** Merge page override over app default (page wins when set). */
export function resolvePageTransition(
  appDefault: PageTransitionConfig | null | undefined,
  pageOverride: PageTransitionConfig | null | undefined,
): ReturnType<typeof normalizePageTransition> {
  if (pageOverride != null) return normalizePageTransition(pageOverride);
  return normalizePageTransition(appDefault);
}

/** Injected once for SPA page transitions. */
export const PAGE_TRANSITION_STYLES = `<style id="dweb-page-transition-styles">
.dweb-pt-host{position:relative;isolation:isolate}
.dweb-pt-host.dweb-pt-front{z-index:1}
.dweb-pt-outgoing{position:fixed;inset:0;z-index:0;pointer-events:none;overflow:hidden}
.dweb-pt-outgoing.dweb-pt-front{z-index:1}
.dweb-pt-outgoing > *{height:100%}
.dweb-pt-dim{position:absolute;inset:0;background:#000;opacity:0;pointer-events:none}
@keyframes dweb-pt-enter-push{from{transform:translate3d(100%,0,0)}to{transform:translate3d(0,0,0)}}
@keyframes dweb-pt-leave-push{from{transform:translate3d(0,0,0)}to{transform:translate3d(-22%,0,0)}}
@keyframes dweb-pt-enter-pop{from{transform:translate3d(-100%,0,0)}to{transform:translate3d(0,0,0)}}
@keyframes dweb-pt-leave-pop{from{transform:translate3d(0,0,0)}to{transform:translate3d(100%,0,0)}}
@keyframes dweb-pt-enter-up{from{transform:translate3d(0,100vh,0)}to{transform:translate3d(0,0,0)}}
@keyframes dweb-pt-leave-up{from{transform:translate3d(0,0,0)}to{transform:translate3d(0,12vh,0)}}
@keyframes dweb-pt-enter-down{from{clip-path:inset(0 0 100% 0)}to{clip-path:inset(0 0 0 0)}}
@keyframes dweb-pt-leave-down{from{transform:translate3d(0,0,0)}to{transform:translate3d(0,12vh,0)}}
@keyframes dweb-pt-fade-in{from{opacity:0}to{opacity:1}}
@keyframes dweb-pt-fade-out{from{opacity:1}to{opacity:0}}
@keyframes dweb-pt-fade-shift-in{from{opacity:0;transform:translate3d(0,16px,0)}to{opacity:1;transform:translate3d(0,0,0)}}
@keyframes dweb-pt-fade-shift-out{from{opacity:1;transform:translate3d(0,0,0)}to{opacity:0;transform:translate3d(0,-10px,0)}}
@keyframes dweb-pt-zoom-in{from{opacity:0;transform:scale(.86)}to{opacity:1;transform:scale(1)}}
@keyframes dweb-pt-zoom-out-leave{from{opacity:1;transform:scale(1)}to{opacity:0;transform:scale(.88)}}
@keyframes dweb-pt-parallax-in{from{transform:translate3d(100%,0,0)}to{transform:translate3d(0,0,0)}}
@keyframes dweb-pt-parallax-out{from{transform:translate3d(0,0,0)}to{transform:translate3d(-40%,0,0)}}
@keyframes dweb-pt-flip-in{from{transform:perspective(1200px) rotateY(-90deg)}to{transform:perspective(1200px) rotateY(0)}}
@keyframes dweb-pt-flip-out{from{transform:perspective(1200px) rotateY(0)}to{transform:perspective(1200px) rotateY(90deg)}}
@keyframes dweb-pt-curl-in{from{transform:perspective(1400px) rotateY(-28deg) translate3d(40%,0,0)}to{transform:none}}
@keyframes dweb-pt-curl-out{from{transform:none}to{transform:perspective(1400px) rotateY(18deg) translate3d(-18%,0,0)}}
@keyframes dweb-pt-fold-in{from{transform:scaleY(.08);transform-origin:top}to{transform:scaleY(1);transform-origin:top}}
@keyframes dweb-pt-fold-out{from{transform:scaleY(1);transform-origin:top}to{transform:scaleY(.08);transform-origin:top}}
@keyframes dweb-pt-wipe-in{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
@keyframes dweb-pt-wipe-out{from{clip-path:inset(0 0 0 0)}to{clip-path:inset(0 0 0 100%)}}
@keyframes dweb-pt-circle-in{from{clip-path:circle(0% at var(--dweb-pt-ox,50%) var(--dweb-pt-oy,50%))}to{clip-path:circle(150% at var(--dweb-pt-ox,50%) var(--dweb-pt-oy,50%))}}
@keyframes dweb-pt-circle-out{from{clip-path:circle(150% at var(--dweb-pt-ox,50%) var(--dweb-pt-oy,50%))}to{clip-path:circle(0% at var(--dweb-pt-ox,50%) var(--dweb-pt-oy,50%))}}
@keyframes dweb-pt-container-in{from{opacity:0;transform:scale(.92);border-radius:24px}to{opacity:1;transform:scale(1);border-radius:0}}
@keyframes dweb-pt-container-out{from{opacity:1;transform:scale(1)}to{opacity:0;transform:scale(1.04)}}
.dweb-pt-enter-push{animation:dweb-pt-enter-push var(--dweb-pt-ms,320ms) var(--dweb-pt-ease, ease) both}
.dweb-pt-leave-push{animation:dweb-pt-leave-push var(--dweb-pt-ms,320ms) var(--dweb-pt-ease, ease) both}
.dweb-pt-enter-pop{animation:dweb-pt-enter-pop var(--dweb-pt-ms,320ms) var(--dweb-pt-ease, ease) both}
.dweb-pt-leave-pop{animation:dweb-pt-leave-pop var(--dweb-pt-ms,320ms) var(--dweb-pt-ease, ease) both}
.dweb-pt-enter-slide-up{animation:dweb-pt-enter-up var(--dweb-pt-ms,320ms) var(--dweb-pt-ease, ease) both}
.dweb-pt-leave-slide-up{animation:dweb-pt-leave-up var(--dweb-pt-ms,320ms) var(--dweb-pt-ease, ease) both}
.dweb-pt-enter-slide-top,.dweb-pt-enter-slide-down{animation:dweb-pt-enter-down var(--dweb-pt-ms,320ms) var(--dweb-pt-ease, ease) both}
.dweb-pt-leave-slide-top,.dweb-pt-leave-slide-down{animation:dweb-pt-leave-down var(--dweb-pt-ms,320ms) var(--dweb-pt-ease, ease) both}
.dweb-pt-enter-fade,.dweb-pt-enter-shared-element,.dweb-pt-enter-hero{animation:dweb-pt-fade-in var(--dweb-pt-ms,320ms) var(--dweb-pt-ease, ease) both}
.dweb-pt-leave-fade,.dweb-pt-leave-shared-element,.dweb-pt-leave-hero{animation:dweb-pt-fade-out var(--dweb-pt-ms,320ms) var(--dweb-pt-ease, ease) both}
.dweb-pt-enter-fade-shift{animation:dweb-pt-fade-shift-in var(--dweb-pt-ms,320ms) var(--dweb-pt-ease, ease) both}
.dweb-pt-leave-fade-shift{animation:dweb-pt-fade-shift-out var(--dweb-pt-ms,320ms) var(--dweb-pt-ease, ease) both}
.dweb-pt-enter-zoom-in,.dweb-pt-enter-spring{animation:dweb-pt-zoom-in var(--dweb-pt-ms,320ms) var(--dweb-pt-ease, ease) both}
.dweb-pt-leave-zoom-in,.dweb-pt-leave-spring{animation:dweb-pt-fade-out var(--dweb-pt-ms,320ms) var(--dweb-pt-ease, ease) both}
.dweb-pt-enter-scale-down,.dweb-pt-enter-zoom-out{animation:dweb-pt-fade-in var(--dweb-pt-ms,320ms) var(--dweb-pt-ease, ease) both}
.dweb-pt-leave-scale-down,.dweb-pt-leave-zoom-out{animation:dweb-pt-zoom-out-leave var(--dweb-pt-ms,320ms) var(--dweb-pt-ease, ease) both}
.dweb-pt-enter-parallax{animation:dweb-pt-parallax-in var(--dweb-pt-ms,360ms) var(--dweb-pt-ease, ease) both}
.dweb-pt-leave-parallax{animation:dweb-pt-parallax-out var(--dweb-pt-ms,360ms) var(--dweb-pt-ease, ease) both}
.dweb-pt-enter-flip{animation:dweb-pt-flip-in var(--dweb-pt-ms,420ms) var(--dweb-pt-ease, ease) both;transform-style:preserve-3d;backface-visibility:hidden}
.dweb-pt-leave-flip{animation:dweb-pt-flip-out var(--dweb-pt-ms,420ms) var(--dweb-pt-ease, ease) both;transform-style:preserve-3d;backface-visibility:hidden}
.dweb-pt-enter-page-curl{animation:dweb-pt-curl-in var(--dweb-pt-ms,480ms) var(--dweb-pt-ease, ease) both;transform-origin:left center}
.dweb-pt-leave-page-curl{animation:dweb-pt-curl-out var(--dweb-pt-ms,480ms) var(--dweb-pt-ease, ease) both;transform-origin:left center}
.dweb-pt-enter-fold{animation:dweb-pt-fold-in var(--dweb-pt-ms,380ms) var(--dweb-pt-ease, ease) both}
.dweb-pt-leave-fold{animation:dweb-pt-fold-out var(--dweb-pt-ms,380ms) var(--dweb-pt-ease, ease) both}
.dweb-pt-enter-wipe{animation:dweb-pt-wipe-in var(--dweb-pt-ms,360ms) var(--dweb-pt-ease, ease) both}
.dweb-pt-leave-wipe{animation:dweb-pt-wipe-out var(--dweb-pt-ms,360ms) var(--dweb-pt-ease, ease) both}
.dweb-pt-enter-circular-reveal{animation:dweb-pt-circle-in var(--dweb-pt-ms,420ms) var(--dweb-pt-ease, ease) both}
.dweb-pt-leave-circular-reveal{animation:dweb-pt-circle-out var(--dweb-pt-ms,420ms) var(--dweb-pt-ease, ease) both}
.dweb-pt-enter-container-transform{animation:dweb-pt-container-in var(--dweb-pt-ms,380ms) var(--dweb-pt-ease, ease) both}
.dweb-pt-leave-container-transform{animation:dweb-pt-container-out var(--dweb-pt-ms,380ms) var(--dweb-pt-ease, ease) both}
.dweb-pt-leave-push .dweb-pt-dim,.dweb-pt-leave-parallax .dweb-pt-dim{opacity:.18;transition:opacity var(--dweb-pt-ms,320ms) var(--dweb-pt-ease, ease)}
</style>`;
