import type { ConsoleContext } from "@dreamer/dweb";

export const meta = {
  description: "Keyboard prompts. Run this in a terminal",
  actions: {
    run: {
      description:
        "prompt, input, inputPassword, inputEmail, inputUsername, inputNumber, confirm, select, multiSelect, pause, interactiveMenu, interactiveMultiMenu, interactiveMenuSearch",
    },
  },
};

/**
 * Usage: dweb-cli run ctx/ask
 * Every ask method on ConsoleContext. Needs a terminal.
 */
export async function run(ctx: ConsoleContext): Promise<void> {
  ctx.title("询问");

  const nick = await ctx.prompt("昵称：", false, { default: "ada" });
  const token = await ctx.prompt("一次性口令（隐藏）：", true);
  const note = await ctx.input(
    "备注：",
    (value: string) => (value.length < 2 ? "至少 2 个字符" : null),
    false,
  );
  const password = await ctx.inputPassword("密码：", 8);
  const email = await ctx.inputEmail("邮箱：");
  const username = await ctx.inputUsername("用户名：", 3, 20);
  const age = await ctx.inputNumber("年龄：", 1, 120);
  const goOn = await ctx.confirm("继续？", true);
  const framework = await ctx.select(
    "框架：",
    ["View", "React", "Preact"],
    0,
  );
  const tools = await ctx.multiSelect(
    "运行时（逗号分隔编号）：",
    ["Deno", "Bun", "Node"],
    1,
    2,
  );

  await ctx.pause("按 Enter 进入方向键菜单");
  const menu = await ctx.interactiveMenu(
    "下一步：",
    ["列出命令", "打印结果", "结束"],
    0,
  );
  const kinds = await ctx.interactiveMultiMenu(
    "空格勾选应用：",
    ["web", "api", "console"],
    [2],
  );
  const found = await ctx.interactiveMenuSearch("搜索命令：", [
    "hello/world",
    "team/hello",
    "staff/list",
    "ctx/ask",
    "ctx/print",
  ]);

  ctx.separator();
  ctx.keyValue("prompt", nick ?? "");
  ctx.keyValue("prompt hidden", token ? "已输入" : "(empty)");
  ctx.keyValue("input", note || "(empty)");
  ctx.keyValue("inputPassword", `${password.length} chars`);
  ctx.keyValue("inputEmail", email);
  ctx.keyValue("inputUsername", username);
  ctx.keyValue("inputNumber", age);
  ctx.keyValue("confirm", String(goOn));
  ctx.keyValue("select", String(framework));
  ctx.keyValue("multiSelect", tools.join(","));
  ctx.keyValue("interactiveMenu", String(menu));
  ctx.keyValue("interactiveMultiMenu", kinds.join(","));
  ctx.keyValue("interactiveMenuSearch", String(found));
  ctx.success("询问示例结束");
}
