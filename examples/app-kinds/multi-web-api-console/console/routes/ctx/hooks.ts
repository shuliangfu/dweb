import type { ConsoleContext } from "@dreamer/dweb";

export const meta = {
  description: "Module before and after hooks, and a numeric exit code",
  actions: {
    run: {
      description: "Return 0, or 2 when --fail is set",
    },
  },
};

/** Runs after middleware and before the action. */
export function before(ctx: ConsoleContext): void {
  ctx.info(`before ${ctx.name}`);
}

/** Runs after the action, including when the action returns a number. */
export function after(ctx: ConsoleContext, code: number): void {
  ctx.info(`after ${ctx.name} exit ${code}`);
}

/**
 * Usage:
 *   dweb-cli run ctx/hooks
 *   dweb-cli run ctx/hooks --fail
 *
 * Only a finite number becomes the process exit code. Anything else is 0.
 */
export function run(ctx: ConsoleContext): number {
  const fail = ctx.flag("fail");
  ctx.keyValue("flag(fail)", String(fail));
  return fail ? 2 : 0;
}
