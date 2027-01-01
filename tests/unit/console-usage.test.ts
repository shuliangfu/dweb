/**
 * console --help 从动作源码抽出 ctx 参数。
 */

import "../setup.ts";
import { describe, expect, it } from "@dreamer/test";
import {
  extractConsoleActionUsage,
  formatConsoleCommandDetail,
  formatConsoleUsageLine,
} from "../../src/feature/console-usage.ts";

const ADMIN_CREATE = `
export const meta = { description: "后台管理员" };

export async function run(ctx: { inputArg: Function }): Promise<number> {
  const username = (await ctx.inputArg(
    0,
    "管理员账号: ",
    (v) => (v ? null : "bad"),
    true,
  )).toLowerCase();
  const password = await ctx.inputPassword("密码: ", 8, "再输入一次密码: ");
  const bindFa = await ctx.confirm("是否绑定谷歌验证器(FA)？", true);
  return username && password && bindFa ? 0 : 1;
}
`;

const EMAIL_SEND = `
export async function send(ctx: { options: Record<string, unknown>; args: string[] }): Promise<number> {
  const to = ctx.options.to || (ctx.args[0] ?? "");
  const subject = ctx.options.subject;
  const text = ctx.options.text;
  const html = ctx.options["html"];
  return to && subject && text && html ? 0 : 2;
}
`;

const SYNC = `
/**
 * \`ctx.options["dry-run"]\` 为试运行。
 * \`--links-only\` 只改关联。
 */
export async function run(ctx: { options: Record<string, unknown> }): Promise<number> {
  const linksOnly = ctx.options["links-only"];
  return linksOnly ? 0 : 1;
}
`;

describe("console-usage", () => {
  it("抽出位置参数、隐藏密码和确认", () => {
    const usage = extractConsoleActionUsage(ADMIN_CREATE, "default");
    expect(usage.positionals.map((item) => item.index)).toEqual([0]);
    expect(usage.positionals[0]?.prompt).toBe("管理员账号: ");
    expect(usage.positionals[0]?.required).toBe(true);
    expect(usage.prompts.map((item) => item.promptKind)).toEqual([
      "password",
      "confirm",
    ]);
    expect(usage.prompts[0]?.confirmPrompt).toBe("再输入一次密码: ");
    expect(usage.prompts[1]?.defaultValue).toBe(true);
    expect(formatConsoleUsageLine("admin/create", usage)).toBe(
      "dweb-cli run admin/create [管理员账号]",
    );
    const detail = formatConsoleCommandDetail(
      "admin/create",
      "后台管理员",
      usage,
    );
    expect(detail).toContain("admin/create");
    expect(detail).toContain("密码:");
    expect(detail).toContain("是否绑定谷歌验证器(FA)？");
  });

  it("抽出 options 与 args 下标", () => {
    const usage = extractConsoleActionUsage(EMAIL_SEND, "send");
    expect(usage.positionals.map((item) => item.index)).toEqual([0]);
    expect(usage.options.map((item) => item.name)).toEqual([
      "html",
      "subject",
      "text",
      "to",
    ]);
    expect(usage.options.every((item) => item.flag === false)).toBe(true);
    const line = formatConsoleUsageLine("email/send", usage);
    expect(line).toContain("dweb-cli run email/send");
    expect(line).toContain("[--to ");
    expect(line).toContain("[--html ");
  });

  it("注释里的选项和旗标写法一并列入", () => {
    const usage = extractConsoleActionUsage(SYNC, "default");
    expect(usage.options.map((item) => item.name)).toEqual([
      "dry-run",
      "links-only",
    ]);
    expect(usage.options.every((item) => item.flag === false)).toBe(true);
  });

  it("具名动作不扫到同文件的另一个函数", () => {
    const source = `
      export function check(ctx: { flag: Function }) {
        return ctx.flag("verbose");
      }
      export function send(ctx: { option: Function }) {
        return ctx.option("to");
      }
    `;
    const check = extractConsoleActionUsage(source, "check");
    expect(check.options.map((item) => item.name)).toEqual(["verbose"]);
    expect(check.options[0]?.flag).toBe(true);
    const send = extractConsoleActionUsage(source, "send");
    expect(send.options.map((item) => item.name)).toEqual(["to"]);
    expect(send.options[0]?.flag).toBe(false);
  });

  it("模板字符串里的确认题会换成省略号", () => {
    const source = `
      export async function run(ctx: { confirm: Function }): Promise<number> {
        const ok = await ctx.confirm(\`确认删除管理员 \${username}？此操作不可恢复\`, false);
        return ok ? 0 : 1;
      }
    `;
    const usage = extractConsoleActionUsage(source, "default");
    expect(usage.prompts[0]?.prompt).toBe("确认删除管理员 …？此操作不可恢复");
    expect(usage.prompts[0]?.defaultValue).toBe(false);
  });

  it("没有 ctx 读取时用法只有路由", () => {
    const source = `export function world(_ctx: unknown): void {}`;
    const usage = extractConsoleActionUsage(source, "world");
    expect(usage.positionals).toEqual([]);
    expect(usage.options).toEqual([]);
    expect(usage.prompts).toEqual([]);
    expect(formatConsoleUsageLine("hello/world", usage)).toBe(
      "dweb-cli run hello/world",
    );
  });
});
