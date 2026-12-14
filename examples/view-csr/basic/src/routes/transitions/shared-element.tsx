/**
 * Demo: transition="shared-element".
 * Pair with /transitions/hero via data-dweb-shared="card".
 */
export const transition = "shared-element";

export const metadata = {
  title: "Transition: shared-element",
  description: "shared-element demo with data-dweb-shared",
};

export default function SharedElementDemo() {
  return (
    <div
      class="mx-auto max-w-xl space-y-4 py-8"
      data-testid="transition-shared-element"
    >
      <div class="rounded-2xl border border-indigo-100 bg-white p-6 shadow-sm">
        <p class="text-xs font-semibold uppercase tracking-wider text-indigo-500">
          transition
        </p>
        <h1 class="mt-1 text-2xl font-bold text-gray-900">shared-element</h1>
        <p class="mt-2 text-sm text-gray-600">
          本页 export const transition = "shared-element"。支持 View Transitions
          时，下方色块与 /transitions/hero 相同 data-dweb-shared="card"
          可做元素级过渡；否则退化为整页淡入淡出。
        </p>
        <div
          data-dweb-shared="card"
          class="mt-4 h-28 w-full rounded-2xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 shadow-lg"
        />
        <a
          href="/transitions/hero"
          class="mt-4 inline-flex text-sm font-medium text-indigo-600 hover:underline"
        >
          去 hero 页看共享色块 →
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
