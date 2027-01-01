/**
 * 从 console 路由源码抽出 `ctx` 读取的参数，供 `dweb-cli run --help`。
 * 只看动作函数和紧挨着它的注释，不执行函数。
 */

import { $tr } from "../utils/i18n.ts";

/** 一个位置参数、选项或交互提问 */
export interface ConsoleUsageItem {
  /** 位置参数下标，或选项名 */
  index?: number;
  name?: string;
  /** 终端提问原文 */
  prompt?: string;
  /** inputArg / inputOption 的 required */
  required?: boolean;
  /** confirm / confirmFlag 的默认值 */
  defaultValue?: boolean;
  /** inputPassword 的第二次提问 */
  confirmPrompt?: string;
  /** 选项是否为布尔旗标。带值的选项为 false */
  flag?: boolean;
  kind: "positional" | "option" | "prompt";
  /** prompt 的交互类型 */
  promptKind?: "password" | "confirm" | "input";
}

/** 一条命令能从源码里看到的用法 */
export interface ConsoleActionUsage {
  positionals: ConsoleUsageItem[];
  options: ConsoleUsageItem[];
  prompts: ConsoleUsageItem[];
}

const EMPTY: ConsoleActionUsage = { positionals: [], options: [], prompts: [] };

function skipString(source: string, start: number): number {
  const quote = source[start];
  let i = start + 1;
  if (quote !== "`") {
    while (i < source.length) {
      if (source[i] === "\\") {
        i += 2;
        continue;
      }
      if (source[i] === quote || source[i] === "\n") return i;
      i++;
    }
    return i;
  }
  while (i < source.length) {
    if (source[i] === "\\") {
      i += 2;
      continue;
    }
    if (source[i] === "`") return i;
    if (source[i] === "$" && source[i + 1] === "{") {
      i += 2;
      let depth = 1;
      while (i < source.length && depth > 0) {
        const c = source[i];
        if (c === '"' || c === "'" || c === "`") {
          i = skipString(source, i) + 1;
          continue;
        }
        if (c === "{") depth++;
        else if (c === "}") depth--;
        i++;
      }
      continue;
    }
    i++;
  }
  return i;
}

function skipComment(source: string, start: number): number {
  if (source[start + 1] === "/") {
    let i = start;
    while (i < source.length && source[i] !== "\n") i++;
    return i;
  }
  let i = start + 2;
  while (i < source.length && !(source[i] === "*" && source[i + 1] === "/")) {
    i++;
  }
  return Math.min(source.length - 1, i + 1);
}

/** 配对括号内部文本，不含两端括号。字符串和注释里的括号不计。 */
function sliceBracket(source: string, openAt: number): string | null {
  const open = source[openAt];
  const close = open === "("
    ? ")"
    : open === "{"
    ? "}"
    : open === "["
    ? "]"
    : "";
  if (!close) return null;
  let depth = 0;
  for (let i = openAt; i < source.length; i++) {
    const c = source[i];
    if (c === '"' || c === "'" || c === "`") {
      i = skipString(source, i);
      continue;
    }
    if (c === "/" && (source[i + 1] === "/" || source[i + 1] === "*")) {
      i = skipComment(source, i);
      continue;
    }
    if (c === open) depth++;
    else if (c === close) {
      depth--;
      if (depth === 0) return source.slice(openAt + 1, i);
    }
  }
  return null;
}

function splitTopLevel(inner: string): string[] {
  const parts: string[] = [];
  let start = 0;
  let paren = 0;
  let brace = 0;
  let bracket = 0;
  for (let i = 0; i < inner.length; i++) {
    const c = inner[i];
    if (c === '"' || c === "'" || c === "`") {
      i = skipString(inner, i);
      continue;
    }
    if (c === "/" && (inner[i + 1] === "/" || inner[i + 1] === "*")) {
      i = skipComment(inner, i);
      continue;
    }
    if (c === "(") paren++;
    else if (c === ")") paren--;
    else if (c === "{") brace++;
    else if (c === "}") brace--;
    else if (c === "[") bracket++;
    else if (c === "]") bracket--;
    else if (c === "," && paren === 0 && brace === 0 && bracket === 0) {
      parts.push(inner.slice(start, i).trim());
      start = i + 1;
    }
  }
  const last = inner.slice(start).trim();
  if (last) parts.push(last);
  return parts;
}

function unquote(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const text = raw.trim();
  const quote = text[0];
  if (
    (quote !== '"' && quote !== "'" && quote !== "`") || text.at(-1) !== quote
  ) {
    return undefined;
  }
  const body = text.slice(1, -1);
  if (quote !== "`") return body;
  return body.replace(/\$\{[^}]*\}/g, "…");
}

function leadingComment(source: string, from: number): string {
  let i = from - 1;
  while (i >= 0 && /\s/.test(source[i]!)) i--;
  if (i >= 1 && source[i] === "/" && source[i - 1] === "*") {
    const start = source.lastIndexOf("/*", i);
    if (start < 0) return "";
    return source.slice(start, i + 1);
  }
  const lines: string[] = [];
  const head = source.slice(0, from).split("\n");
  for (let n = head.length - 1; n >= 0; n--) {
    const line = head[n]!.trim();
    if (!line) continue;
    if (!line.startsWith("//")) break;
    lines.push(line);
  }
  return lines.reverse().join("\n");
}

function actionPatterns(name: string): RegExp[] {
  if (name === "default") {
    return [
      /export\s+default\s+async\s+function\b/,
      /export\s+default\s+function\b/,
      /export\s+default\s+async\s*\(/,
      /export\s+default\s*\(/,
    ];
  }
  return [
    new RegExp(`export\\s+async\\s+function\\s+${name}\\b`),
    new RegExp(`export\\s+function\\s+${name}\\b`),
    new RegExp(`export\\s+const\\s+${name}\\s*=\\s*async\\b`),
    new RegExp(`export\\s+const\\s+${name}\\s*=\\s*function\\b`),
    new RegExp(`export\\s+const\\s+${name}\\s*=\\s*\\(`),
  ];
}

function findActionAt(source: string, action: string): number {
  const names = action === "default" ? ["default", "run", "main"] : [action];
  for (const name of names) {
    for (const pattern of actionPatterns(name)) {
      const match = pattern.exec(source);
      if (match) return match.index;
    }
  }
  return -1;
}

function firstParen(source: string, from: number): number {
  for (let i = from; i < source.length; i++) {
    const c = source[i];
    if (c === '"' || c === "'" || c === "`") {
      i = skipString(source, i);
      continue;
    }
    if (c === "/" && (source[i + 1] === "/" || source[i + 1] === "*")) {
      i = skipComment(source, i);
      continue;
    }
    if (c === "(") return i;
    if (c === "{" || c === ";") return -1;
  }
  return -1;
}

function functionBody(source: string, afterParams: number): string {
  let angle = 0;
  let paren = 0;
  for (let i = afterParams; i < source.length; i++) {
    const c = source[i];
    if (c === '"' || c === "'" || c === "`") {
      i = skipString(source, i);
      continue;
    }
    if (c === "/" && (source[i + 1] === "/" || source[i + 1] === "*")) {
      i = skipComment(source, i);
      continue;
    }
    if (c === "<") angle++;
    else if (c === ">" && angle > 0) angle--;
    else if (c === "(") paren++;
    else if (c === ")") paren--;
    else if (c === "{" && angle === 0 && paren === 0) {
      return sliceBracket(source, i) ?? "";
    } else if (c === ";" && angle === 0 && paren === 0) {
      return "";
    }
  }
  return "";
}

function ctxNameOf(params: string): string | undefined {
  const match = /^\s*([A-Za-z_$][\w$]*)/.exec(params);
  const name = match?.[1];
  if (!name || name === "void") return undefined;
  return name;
}

function boolLiteral(raw: string | undefined): boolean | undefined {
  const text = raw?.trim();
  if (text === "true") return true;
  if (text === "false") return false;
  return undefined;
}

interface UsageAcc {
  positionals: Map<number, ConsoleUsageItem>;
  options: Map<string, ConsoleUsageItem>;
  prompts: ConsoleUsageItem[];
}

function addPositional(
  acc: UsageAcc,
  index: number,
  prompt?: string,
  required?: boolean,
): void {
  if (!Number.isInteger(index) || index < 0) return;
  const prev = acc.positionals.get(index);
  if (!prev) {
    acc.positionals.set(index, {
      kind: "positional",
      index,
      prompt,
      required,
    });
    return;
  }
  if (prompt && !prev.prompt) prev.prompt = prompt;
  if (required) prev.required = true;
}

function addOption(
  acc: UsageAcc,
  name: string,
  style: "value" | "flag",
  prompt?: string,
  required?: boolean,
): void {
  if (!name) return;
  const prev = acc.options.get(name);
  if (!prev) {
    acc.options.set(name, {
      kind: "option",
      name,
      flag: style === "flag",
      prompt,
      required,
    });
    return;
  }
  if (style === "value") prev.flag = false;
  if (prompt) prev.prompt = prompt;
  if (required) prev.required = true;
}

function addPrompt(acc: UsageAcc, item: ConsoleUsageItem): void {
  const key = `${item.promptKind}\0${item.prompt}\0${item.confirmPrompt ?? ""}`;
  if (
    acc.prompts.some((p) =>
      `${p.promptKind}\0${p.prompt}\0${p.confirmPrompt ?? ""}` === key
    )
  ) return;
  acc.prompts.push(item);
}

function callArgs(source: string, openAt: number): string[] | null {
  if (source[openAt] !== "(") return null;
  const inner = sliceBracket(source, openAt);
  if (inner == null) return null;
  return splitTopLevel(inner);
}

function scanReads(text: string, ctx: string, acc: UsageAcc): void {
  const pattern = new RegExp(
    `(^|[^\\w$])${
      ctx.replace(/[\\^$*+?.()|[\]{}]/g, "\\$&")
    }\\.(args|options|inputArg|inputOption|inputPassword|inputEmail|inputUsername|inputNumber|confirmFlag|option|flag|arg|confirm|input)\\b`,
    "g",
  );
  for (const match of text.matchAll(pattern)) {
    const method = match[2]!;
    let at = (match.index ?? 0) + match[0].length;
    if (text[at] === "?" && text[at + 1] === ".") at += 2;
    if (method === "args") {
      if (text[at] !== "[") continue;
      const index = Number(sliceBracket(text, at)?.trim());
      addPositional(acc, index);
      continue;
    }
    if (method === "options") {
      if (text[at] === ".") {
        const name = /^([A-Za-z_$][\w$]*)/.exec(text.slice(at + 1))?.[1];
        if (name) addOption(acc, name, "value");
      } else if (text[at] === "[") {
        const name = unquote(sliceBracket(text, at)?.trim());
        if (name) addOption(acc, name, "value");
      }
      continue;
    }
    if (text[at] !== "(") continue;
    const args = callArgs(text, at);
    if (!args) continue;
    if (method === "arg") {
      addPositional(acc, Number(args[0]));
    } else if (method === "inputArg") {
      addPositional(
        acc,
        Number(args[0]),
        unquote(args[1]),
        boolLiteral(args[3]),
      );
    } else if (method === "option") {
      const name = unquote(args[0]);
      if (name) addOption(acc, name, "value");
    } else if (method === "inputOption") {
      const name = unquote(args[0]);
      if (name) {
        addOption(acc, name, "value", unquote(args[1]), boolLiteral(args[3]));
      }
    } else if (method === "flag" || method === "confirmFlag") {
      const name = unquote(args[0]);
      if (name) addOption(acc, name, "flag", unquote(args[1]));
    } else if (method === "inputPassword") {
      const prompt = unquote(args[0]);
      if (prompt) {
        addPrompt(acc, {
          kind: "prompt",
          promptKind: "password",
          prompt,
          confirmPrompt: unquote(args[2]),
        });
      }
    } else if (method === "confirm") {
      const prompt = unquote(args[0]);
      if (prompt) {
        addPrompt(acc, {
          kind: "prompt",
          promptKind: "confirm",
          prompt,
          defaultValue: boolLiteral(args[1]),
        });
      }
    } else {
      const prompt = unquote(args[0]);
      if (prompt) {
        addPrompt(acc, {
          kind: "prompt",
          promptKind: "input",
          prompt,
        });
      }
    }
  }
}

function scanCommentFlags(comment: string, acc: UsageAcc): void {
  const pattern = /--([A-Za-z][\w-]*)(\s*<[^>\n]+>|=[^\s,，。)]+)?/g;
  for (const match of comment.matchAll(pattern)) {
    const name = match[1]!;
    if (acc.options.has(name)) continue;
    addOption(acc, name, match[2] ? "value" : "flag");
  }
}

/**
 * 抽出 `action` 对应导出里的参数。
 * `default` 按执行顺序找 default、run、main。
 * 别的文件里的 helper 读不到；写进该函数或它紧上方注释的 `ctx.options["name"]`、`--name` 可以。
 */
export function extractConsoleActionUsage(
  source: string,
  action: string,
): ConsoleActionUsage {
  const at = findActionAt(source, action);
  if (at < 0) return EMPTY;
  const parenAt = firstParen(source, at);
  if (parenAt < 0) return EMPTY;
  const params = sliceBracket(source, parenAt);
  if (params == null) return EMPTY;
  const close = parenAt + params.length + 1;
  const body = functionBody(source, close + 1);
  const comment = leadingComment(source, at);
  const ctx = ctxNameOf(params);
  const acc: UsageAcc = {
    positionals: new Map(),
    options: new Map(),
    prompts: [],
  };
  if (ctx) {
    scanReads(body, ctx, acc);
    scanReads(comment, ctx, acc);
  }
  scanCommentFlags(comment, acc);
  return {
    positionals: [...acc.positionals.values()].sort((a, b) =>
      (a.index ?? 0) - (b.index ?? 0)
    ),
    options: [...acc.options.values()].sort((a, b) =>
      (a.name ?? "").localeCompare(b.name ?? "")
    ),
    prompts: acc.prompts,
  };
}

function positionalToken(item: ConsoleUsageItem): string {
  const cleaned = (item.prompt ?? "").replace(/[:：]\s*$/, "").replace(
    /\s+/g,
    " ",
  )
    .trim();
  if (cleaned && cleaned.length <= 24 && !cleaned.includes("\n")) {
    return cleaned;
  }
  return `arg${(item.index ?? 0) + 1}`;
}

/** 一行用法：`dweb-cli run admin/create [管理员账号] [--force]` */
export function formatConsoleUsageLine(
  route: string,
  usage: ConsoleActionUsage,
): string {
  const value = $tr("run.helpValue");
  const positionals = usage.positionals.map((item) =>
    ` [${positionalToken(item)}]`
  );
  const options = usage.options.map((item) =>
    item.flag ? ` [--${item.name}]` : ` [--${item.name} <${value}>]`
  );
  return `dweb-cli run ${route}${positionals.join("")}${options.join("")}`;
}

function describePositional(item: ConsoleUsageItem): string {
  const bits = [
    $tr("run.helpPositional", { index: (item.index ?? 0) + 1 }),
  ];
  if (item.prompt) bits.push($tr("run.helpAsk", { prompt: item.prompt }));
  return bits.join(". ");
}

function describePrompt(item: ConsoleUsageItem): string {
  const label = item.prompt || $tr("run.helpPrompts");
  if (item.promptKind === "password") {
    const again = item.confirmPrompt
      ? $tr("run.helpPasswordAgain", { prompt: item.confirmPrompt })
      : "";
    return [label, $tr("run.helpPassword"), again].filter(Boolean).join(" ");
  }
  if (item.promptKind === "confirm") {
    const fallback = item.defaultValue === true
      ? $tr("run.helpConfirmYes")
      : item.defaultValue === false
      ? $tr("run.helpConfirmNo")
      : "";
    return [label, fallback].filter(Boolean).join(" ");
  }
  return label;
}

/**
 * 单条命令的帮助正文（不含总标题）。
 */
export function formatConsoleCommandDetail(
  route: string,
  description: string | undefined,
  usage: ConsoleActionUsage,
): string {
  const lines = [route];
  if (description) lines.push(description);
  lines.push($tr("run.helpUsage"), `  ${formatConsoleUsageLine(route, usage)}`);
  if (usage.positionals.length > 0 || usage.options.length > 0) {
    lines.push($tr("run.helpParams"));
    for (const item of usage.positionals) {
      lines.push(`  [${positionalToken(item)}]  ${describePositional(item)}`);
    }
    const value = $tr("run.helpValue");
    for (const item of usage.options) {
      const head = item.flag ? `--${item.name}` : `--${item.name} <${value}>`;
      const ask = item.prompt
        ? $tr("run.helpAsk", { prompt: item.prompt })
        : "";
      lines.push(ask ? `  ${head}  ${ask}` : `  ${head}`);
    }
  }
  if (usage.prompts.length > 0) {
    lines.push($tr("run.helpPrompts"));
    for (const item of usage.prompts) {
      lines.push(`  ${describePrompt(item)}`);
    }
  }
  return lines.join("\n");
}
