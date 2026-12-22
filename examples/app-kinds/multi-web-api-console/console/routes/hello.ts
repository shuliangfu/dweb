import type { ConsoleContext } from "@dreamer/dweb";

export const meta = {
  description: "Hello console commands",
  actions: {
    world: { description: "Print a greeting (supports --name)" },
    world2: { description: "Ask for a name when --name is missing" },
  },
};

export function world(ctx: ConsoleContext): void {
  const name = typeof ctx.options.name === "string" ? ctx.options.name : "dweb";
  console.log(`Hello, ${name}!`);
}

/**
 * Usage:
 *   dweb-cli run hello/world2 --name 张三
 *   dweb-cli run hello/world2
 *
 * `--name` is returned as-is. Without it, the terminal is asked.
 */
export async function world2(ctx: ConsoleContext): Promise<void> {
  const name = await ctx.inputOption("name", "名字：");
  console.log(`Hello, ${name}!`);
}
