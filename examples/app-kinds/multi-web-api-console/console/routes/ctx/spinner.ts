import type { ConsoleContext } from "@dreamer/dweb";

export const meta = {
  description: "Braille spinner start, stop, success, and failure",
  actions: {
    run: {
      description: "startSpinner, stopSpinner, succeedSpinner, failSpinner",
    },
  },
};

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Usage: dweb-cli run ctx/spinner */
export async function run(ctx: ConsoleContext): Promise<void> {
  ctx.title("旋转指示");

  ctx.startSpinner("处理中");
  await wait(400);
  ctx.stopSpinner();
  ctx.info("已停止，没有结果行");

  ctx.startSpinner("正在保存");
  await wait(400);
  ctx.succeedSpinner("已保存");

  ctx.startSpinner("正在检查");
  await wait(400);
  ctx.failSpinner("检查未通过（示例）");
}
