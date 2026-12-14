/**
 * Demo page for transition="circular-reveal".
 */
export const transition = "circular-reveal";

export const metadata = {
  title: "圆形扩散 - 切换效果",
  description: "page-level transition override: circular-reveal",
};

export default function TransitionDemo() {
  return (
    <div class="py-8" data-testid="tx-demo-circular-reveal">
      <div class="mb-6 rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50 to-white p-8 shadow-sm">
        <p class="text-sm font-medium uppercase tracking-wider text-indigo-400">
          transition
        </p>
        <h1 class="mt-1 text-3xl font-bold text-indigo-800">circular-reveal</h1>
        <p class="mt-3 text-gray-600">圆形扩散</p>
        <p class="mt-2 text-sm text-gray-500">
          本页 export const transition = "circular-reveal"，覆盖 render
          共用设置。
        </p>
      </div>
      <div class="flex flex-wrap gap-3">
        <a
          href="/transitions"
          class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          返回效果列表
        </a>
        <a
          href="/"
          class="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
        >
          首页
        </a>
        <a
          href="/about"
          class="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
        >
          关于（共用 transition）
        </a>
      </div>
    </div>
  );
}
