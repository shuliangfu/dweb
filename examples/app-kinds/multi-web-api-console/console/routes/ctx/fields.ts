import type { ConsoleContext } from "@dreamer/dweb";

export const meta = {
  description: "Context fields and how CLI tokens land on args and options",
  actions: {
    run: {
      description:
        "name, cwd, config, app, signal, log, --name=, -f, and repeated keys",
    },
  },
};

/**
 * A count already on the command line is checked here and is not typed again.
 * Returning a string throws Error. Returning null accepts the text.
 */
function countOk(value: string): string | null {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 999
    ? null
    : "数量须为 1–999 的整数";
}

/**
 * Usage:
 *   dweb-cli run ctx/fields one two --name=Ada --count 3 --bad 0 -f --tag first --tag last
 *
 * `-v` is the framework version flag, so a command short flag uses another
 * letter (`-f`). `--count 3` stays a string. A repeated `--tag` keeps the last
 * value. A validator on an existing option throws and does not prompt.
 */
export async function run(ctx: ConsoleContext): Promise<void> {
  ctx.title("上下文");
  ctx.keyValue("name", ctx.name);
  ctx.keyValue("cwd", ctx.cwd);
  ctx.keyValue("config.name", ctx.config.name ?? "(none)");
  ctx.keyValue("config.kind", String(ctx.config.kind ?? "(none)"));
  ctx.keyValue("config.version", ctx.config.version ?? "(none)");
  ctx.keyValue("app.name", ctx.app.name);
  ctx.keyValue("app.version", ctx.app.version);
  ctx.keyValue("same container", String(ctx.container === ctx.app.container));
  ctx.keyValue("signal.aborted", String(ctx.signal.aborted));
  ctx.keyValue("args", ctx.args.join(" ") || "(none)");

  ctx.separator();
  ctx.title("选项形态");
  const name = ctx.option("name");
  const count = ctx.option("count");
  const tag = ctx.option("tag");
  ctx.keyValue("option(name)", `${String(name)} (${typeof name})`);
  ctx.keyValue("option(count)", `${String(count)} (${typeof count})`);
  ctx.keyValue("option(tag)", `${String(tag)} (${typeof tag})`);
  ctx.keyValue("flag(f)", String(ctx.flag("f")));
  ctx.keyValue("flag(name)", String(ctx.flag("name")));
  ctx.keyValue("arg(0)", ctx.arg(0) ?? "(none)");
  ctx.keyValue("arg(1)", ctx.arg(1) ?? "(none)");
  ctx.keyValue("arg(2)", ctx.arg(2) ?? "(none)");

  const countText = await ctx.inputOption("count", "数量：", countOk);
  ctx.success(`count = ${countText}`);

  try {
    await ctx.inputOption("bad", "非法数量：", countOk);
    ctx.error("校验应当拒绝 --bad");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    ctx.warning(message);
  }

  ctx.log.info(`logger info for ${ctx.name}`);
  ctx.info("styled info（ctx.info，不是 ctx.log）");
}
