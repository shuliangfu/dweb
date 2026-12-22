import type { ConsoleContext } from "@dreamer/dweb";

export const meta = {
  description: "ANSI colors and cursor control",
  actions: {
    run: {
      description:
        "colors, colorize, stripAnsiCodes, shouldUseColor, clearScreen, hideCursor, showCursor, moveCursor, clearLine",
    },
  },
};

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Usage: dweb-cli run ctx/color */
export async function run(ctx: ConsoleContext): Promise<void> {
  ctx.title("颜色");
  ctx.info(ctx.shouldUseColor() ? "终端使用颜色" : "终端不使用颜色");

  const { colors } = ctx;
  ctx.info(`${colors.red}红色${colors.reset}`);
  ctx.info(`${colors.green}绿色${colors.reset}`);
  ctx.info(`${colors.yellow}黄色${colors.reset}`);
  ctx.info(`${colors.blue}蓝色${colors.reset}`);
  ctx.info(`${colors.magenta}洋红${colors.reset}`);
  ctx.info(`${colors.cyan}青色${colors.reset}`);
  ctx.info(`${colors.white}白色${colors.reset}`);
  ctx.info(`${colors.gray}灰色${colors.reset}`);
  ctx.info(`${colors.bright}加亮${colors.reset}`);
  ctx.info(`${colors.dim}变淡${colors.reset}`);

  ctx.info(ctx.colorize("普通绿色", "green"));
  ctx.info(ctx.colorize("加粗青色", "cyan", true));
  ctx.info(ctx.colorize("加粗白色", "white", true));
  ctx.info(ctx.colorize("加粗灰色", "gray", true));
  const painted = ctx.colorize("可去掉颜色码", "red");
  ctx.keyValue("原文", painted);
  ctx.keyValue("stripAnsiCodes", ctx.stripAnsiCodes(painted));

  ctx.title("光标");
  ctx.hideCursor();
  try {
    ctx.info("光标已隐藏");
    await wait(200);
    ctx.clearLine();
    ctx.info("当前行已清除，并移到左上角");
    ctx.moveCursor(1, 1);
    await wait(200);
  } finally {
    ctx.showCursor();
  }

  ctx.clearScreen();
  ctx.success("屏幕已清除，光标已恢复");
}
