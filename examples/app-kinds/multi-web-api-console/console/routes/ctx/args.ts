import type { ConsoleContext } from "@dreamer/dweb";

export const meta = {
  description: "Read CLI values, then ask only for what is missing",
  actions: {
    run: {
      description: "arg, option, flag, inputArg, inputOption, confirmFlag",
    },
  },
};

/**
 * Usage:
 *   dweb-cli run ctx/args ada@example.com --name Ada --force
 *   dweb-cli run ctx/args
 *
 * Values already on the command line are returned. Missing text and an
 * unset flag ask on the terminal.
 */
export async function run(ctx: ConsoleContext): Promise<void> {
  ctx.title("已有参数");
  ctx.keyValue("arg(0)", ctx.arg(0) ?? "(none)");
  ctx.keyValue("option(name)", String(ctx.option("name") ?? "(none)"));
  ctx.keyValue("flag(force)", String(ctx.flag("force")));
  ctx.keyValue("flag(name)", String(ctx.flag("name")));
  ctx.separator();

  const email = await ctx.inputArg(0, "邮箱：");
  const name = await ctx.inputOption("name", "名字：");
  const force = await ctx.confirmFlag("force", "覆盖已有记录？", false);

  ctx.success(`${name} <${email}>`);
  ctx.info(force ? "将覆盖已有记录" : "保留已有记录");
}
