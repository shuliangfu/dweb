import type { ConsoleContext } from "@dreamer/dweb";

export const meta = {
  description: "Styled lines, lists, and key/value output",
  actions: {
    run: {
      description:
        "success, error, warning, info, title, separator, keyValue, keyValuePairs, list, numberedList",
    },
  },
};

/** Usage: dweb-cli run ctx/print */
export function run(ctx: ConsoleContext): void {
  ctx.title("输出");
  ctx.success("操作成功完成");
  ctx.error("这是一条错误示例");
  ctx.warning("这是一条警告");
  ctx.info("这是一条说明");

  ctx.separator();
  ctx.keyValue("应用", ctx.config.name ?? "console");
  ctx.keyValue("路由", ctx.name);
  ctx.separator("=", 40);

  ctx.keyValuePairs({
    项目: "multi-web-api-console",
    命令: ctx.name,
    参数个数: ctx.args.length,
  });

  ctx.list(["web", "api", "console"]);
  ctx.list(["宿主路由优先", "插件命令其次"], "→");
  ctx.numberedList(["读取参数", "缺少时再询问", "打印结果"]);
  ctx.numberedList(["第 0 步", "第 1 步"], 0);
}
