/**
 * Demo: transition="hero" (alias of shared-element).
 */
export const transition = "hero";

export const metadata = {
  title: "Transition: hero",
  description: "hero alias demo with data-dweb-shared",
};

export default function HeroTransitionDemo() {
  return (
    <div class="mx-auto max-w-xl space-y-4 py-8" data-testid="transition-hero">
      <div class="rounded-2xl border border-indigo-100 bg-white p-6 shadow-sm">
        <p class="text-xs font-semibold uppercase tracking-wider text-indigo-500">
          transition
        </p>
        <h1 class="mt-1 text-2xl font-bold text-gray-900">hero</h1>
        <p class="mt-2 text-sm text-gray-600">
          hero 是 shared-element 的别名。下方色块 data-dweb-shared="card" 与
          /transitions/shared-element 对应；支持 View Transitions
          时才有元素级过渡，否则整页淡入淡出。
        </p>
        <div
          data-dweb-shared="card"
          class="mt-4 h-40 w-full rounded-3xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 shadow-xl"
        />
        <a
          href="/transitions/shared-element"
          class="mt-4 inline-flex text-sm font-medium text-indigo-600 hover:underline"
        >
          ← 回 shared-element
        </a>
        <a
          href="/transitions"
          class="mt-2 block text-sm font-medium text-gray-500 hover:underline"
        >
          ← 返回效果列表
        </a>
      </div>
    </div>
  );
}
