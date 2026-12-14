/**
 * Demo: transition="none" (disable animation).
 */
export const transition = "none";

export const metadata = {
  title: "Transition: none",
  description: "page-level transition override: none",
};

export default function NoneTransitionDemo() {
  return (
    <div class="mx-auto max-w-xl space-y-4 py-8" data-testid="transition-none">
      <div class="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <p class="text-xs font-semibold uppercase tracking-wider text-gray-500">
          transition
        </p>
        <h1 class="mt-1 text-2xl font-bold text-gray-900">none</h1>
        <p class="mt-2 text-sm text-gray-600">
          本页 export const transition = "none"，关闭切页动画（覆盖 render
          共用设置）。
        </p>
        <a
          href="/transitions"
          class="mt-4 inline-flex text-sm font-medium text-indigo-600 hover:underline"
        >
          ← 返回效果列表
        </a>
      </div>
      <a
        href="/about"
        class="inline-flex rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white"
      >
        关于（共用 transition）
      </a>
    </div>
  );
}
