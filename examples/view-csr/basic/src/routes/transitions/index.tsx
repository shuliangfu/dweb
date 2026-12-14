/**
 * Page-transition gallery for CSR client navigations.
 */
export const metadata = {
  title: "页面切换效果 - Dweb Basic",
  description: "CSR page transition gallery",
};

type Effect = { name: string; label: string; hint: string };

const EFFECTS: Effect[] = [
  { name: "none", label: "无动画 None", hint: "关闭切页动画" },
  { name: "push", label: "右进左出 Push", hint: "下级页从右侧滑入" },
  { name: "pop", label: "左进右出 Pop", hint: "返回/左侧切入" },
  { name: "slide-up", label: "下进上出 Slide Up", hint: "模态/底部抽屉" },
  { name: "slide-top", label: "上进下出 Slide Top", hint: "顶部面板" },
  {
    name: "slide-down",
    label: "Slide Down",
    hint: "与 slide-top 同类从上滑入",
  },
  { name: "fade", label: "淡入淡出 Fade", hint: "Tab/并列切换" },
  { name: "fade-shift", label: "叠化+微位移", hint: "淡化带 16px 位移" },
  { name: "zoom-in", label: "中心放大 Zoom In", hint: "从中心放大进入" },
  { name: "scale-down", label: "缩小退出 Scale Down", hint: "当前页缩小淡出" },
  { name: "zoom-out", label: "Zoom Out", hint: "与 scale-down 同类缩小退出" },
  { name: "parallax", label: "视差 Parallax", hint: "前后层不同速度" },
  { name: "flip", label: "3D 翻转 Flip", hint: "卡片翻转" },
  {
    name: "page-curl",
    label: "书本翻页 Curl",
    hint: "近似翻页（非真实纸张物理）",
  },
  { name: "fold", label: "折纸/百叶窗 Fold", hint: "纵向折叠展开" },
  { name: "circular-reveal", label: "圆形扩散", hint: "圆心遮罩扩大" },
  { name: "wipe", label: "方向擦除 Wipe", hint: "矩形遮罩显现" },
  { name: "spring", label: "弹簧 Spring", hint: "弹簧曲线缩放" },
  {
    name: "shared-element",
    label: "共享元素 Shared",
    hint: "需 data-dweb-shared；有 VT 才是元素级，否则淡入淡出",
  },
  {
    name: "hero",
    label: "Hero（shared-element 别名）",
    hint: "shared-element 别名；同样依赖 data-dweb-shared + VT",
  },
  {
    name: "container-transform",
    label: "容器变换",
    hint: "缩放+圆角近似，非完整 Material 容器变换",
  },
];

export default function TransitionsIndex() {
  return (
    <div class="py-6" data-testid="transitions-gallery">
      <h1 class="mb-2 text-3xl font-bold text-gray-900">页面切换效果</h1>
      <p class="mb-6 max-w-2xl text-gray-600">
        共用配置：
        <code class="rounded bg-gray-100 px-1">render.transition</code>
        ；页面覆盖：
        <code class="rounded bg-gray-100 px-1">export const transition</code>
      </p>
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {EFFECTS.map((e) => (
          <a
            href={"/transitions/" + e.name}
            class="block rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition hover:border-indigo-300 hover:shadow-md"
            data-testid={"tx-link-" + e.name}
          >
            <div class="text-base font-semibold text-indigo-700">{e.label}</div>
            <div class="mt-1 text-xs text-gray-400">{e.name}</div>
            <p class="mt-2 text-sm text-gray-600">{e.hint}</p>
          </a>
        ))}
      </div>
    </div>
  );
}
