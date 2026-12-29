/**
 * Console 命令上下文
 *
 * 传给 `routes/*.ts` 导出的动作方法（如 `world(ctx)` / `start(ctx)`）。
 * 交互、输出、表格、进度和光标方法与 @dreamer/console 同名同签名。
 * 不挂命令注册器：`dweb-cli run` 已经把参数放进 args / options。
 */

import type { Logger } from "@dreamer/logger";
import type { ServiceContainer } from "@dreamer/service";
import * as consoleIo from "@dreamer/console";
import type { InputOptions, ParsedOptions } from "@dreamer/console";
import type { App } from "../core/app.ts";
import type { AppConfig } from "../types/app.ts";
import { getConfig } from "../core/config.ts";
import { getLogger } from "../utils/logger.ts";
import { cwd } from "../core/runtime-adapter.ts";

/** input / inputArg / inputOption 的校验函数，返回错误文案或 null。 */
export type ConsoleInputValidator = (value: string) => string | null;

/**
 * Console 命令执行上下文
 */
export interface ConsoleContext {
  /** console 模式启动的 App（无 HTTP listen） */
  app: App;
  /** 与 Web 相同的 DI 容器 */
  container: ServiceContainer;
  /** 已合并的应用配置 */
  config: AppConfig;
  /** 位置参数（路由之后） */
  args: string[];
  /** 解析后的 CLI 选项（含传给命令的 `--foo`） */
  options: ParsedOptions;
  /** 项目根（cwd） */
  cwd: string;
  /** 统一日志 */
  log: Logger;
  /** Ctrl+C / 超时取消。交互方法在开始前看到已取消会抛出。 */
  signal: AbortSignal;
  /** 当前命令路由名，如 `hello/world` */
  name: string;

  /** 第 index 个位置参数；没有则为 undefined。 */
  arg(index: number): string | undefined;
  /** 已解析选项。`--flag` 为 true，`--name value` 为字符串。 */
  option(
    name: string,
  ): string | boolean | number | string[] | undefined;
  /** 选项严格等于 true。带值的 `--name Ada` 不是旗标。 */
  flag(name: string): boolean;
  /**
   * 位置参数已有非空文本则直接返回（并按 validator 校验）。
   * 否则与 `input` 相同，向终端询问。
   */
  inputArg(
    index: number,
    message: string,
    validator?: ConsoleInputValidator,
    required?: boolean,
    options?: InputOptions,
  ): Promise<string>;
  /**
   * 同名选项已是非空字符串或有限数字则返回其文本。
   * 布尔旗标不当作文本。否则与 `input` 相同。
   */
  inputOption(
    name: string,
    message: string,
    validator?: ConsoleInputValidator,
    required?: boolean,
    options?: InputOptions,
  ): Promise<string>;
  /**
   * 同名选项已是 true / false 则直接返回。
   * 否则调用 `confirm`。
   */
  confirmFlag(
    name: string,
    message: string,
    defaultValue?: boolean,
  ): Promise<boolean>;
  /**
   * 挂起当前命令，直到 `signal` 被取消（`dweb-cli run --timeout`）。
   * `dweb-cli run` 会在命令函数返回后退出进程。长驻服务要 await 这个方法，
   * 作用与 @dreamer/console 的 `Command.keepAlive()` 相同：命令结束后不自动退出。
   * Ctrl+C 仍由 App 的信号处理结束进程。
   */
  keepAlive(): Promise<void>;

  prompt: typeof consoleIo.prompt;
  confirm: typeof consoleIo.confirm;
  input: typeof consoleIo.input;
  inputPassword: typeof consoleIo.inputPassword;
  inputEmail: typeof consoleIo.inputEmail;
  inputUsername: typeof consoleIo.inputUsername;
  inputNumber: typeof consoleIo.inputNumber;
  select: typeof consoleIo.select;
  multiSelect: typeof consoleIo.multiSelect;
  pause: typeof consoleIo.pause;
  interactiveMenu: typeof consoleIo.interactiveMenu;
  interactiveMultiMenu: typeof consoleIo.interactiveMultiMenu;
  interactiveMenuSearch: typeof consoleIo.interactiveMenuSearch;

  success: typeof consoleIo.success;
  error: typeof consoleIo.error;
  warning: typeof consoleIo.warning;
  info: typeof consoleIo.info;
  separator: typeof consoleIo.separator;
  title: typeof consoleIo.title;
  keyValue: typeof consoleIo.keyValue;
  keyValuePairs: typeof consoleIo.keyValuePairs;
  list: typeof consoleIo.list;
  numberedList: typeof consoleIo.numberedList;

  table: typeof consoleIo.table;
  keyValueTable: typeof consoleIo.keyValueTable;
  progressBar: typeof consoleIo.progressBar;
  progressBarLive: typeof consoleIo.progressBarLive;
  progressBarLiveFinish: typeof consoleIo.progressBarLiveFinish;

  startSpinner: typeof consoleIo.startSpinner;
  stopSpinner: typeof consoleIo.stopSpinner;
  succeedSpinner: typeof consoleIo.succeedSpinner;
  failSpinner: typeof consoleIo.failSpinner;

  colors: typeof consoleIo.colors;
  colorize: typeof consoleIo.colorize;
  stripAnsiCodes: typeof consoleIo.stripAnsiCodes;
  shouldUseColor: typeof consoleIo.shouldUseColor;
  clearScreen: typeof consoleIo.clearScreen;
  hideCursor: typeof consoleIo.hideCursor;
  showCursor: typeof consoleIo.showCursor;
  moveCursor: typeof consoleIo.moveCursor;
  clearLine: typeof consoleIo.clearLine;
}

export interface CreateConsoleContextOptions {
  app: App;
  routeName: string;
  args?: string[];
  options?: ParsedOptions;
  signal?: AbortSignal;
  cwd?: string;
}

function abortError(signal: AbortSignal): Error {
  if (signal.reason instanceof Error) return signal.reason;
  const err = new Error("The operation was aborted");
  err.name = "AbortError";
  return err;
}

function ensureRunning(signal: AbortSignal): void {
  if (signal.aborted) throw abortError(signal);
}

function guard<A extends unknown[], R>(
  signal: AbortSignal,
  fn: (...args: A) => Promise<R>,
): (...args: A) => Promise<R> {
  return (...args: A) => {
    ensureRunning(signal);
    return fn(...args);
  };
}

function optionText(
  value: string | boolean | number | string[] | undefined,
): string | undefined {
  if (typeof value === "string") {
    const text = value.trim();
    return text.length > 0 ? text : undefined;
  }
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return undefined;
}

function applyValidator(
  text: string,
  validator?: ConsoleInputValidator,
): string {
  if (!validator) return text;
  const message = validator(text);
  if (message) throw new Error(message);
  return text;
}

/**
 * 构建 ConsoleContext
 */
export function createConsoleContext(
  opts: CreateConsoleContextOptions,
): ConsoleContext {
  const { app } = opts;
  const args = opts.args ?? [];
  const options = opts.options ?? {};
  const signal = opts.signal ?? new AbortController().signal;

  const ctx: ConsoleContext = {
    app,
    container: app.container,
    config: getConfig(app.container),
    args,
    options,
    cwd: opts.cwd ?? cwd(),
    log: getLogger(app.container),
    signal,
    name: opts.routeName,

    arg(index) {
      return args[index];
    },
    option(name) {
      return options[name];
    },
    flag(name) {
      return options[name] === true;
    },
    async inputArg(index, message, validator, required, inputOpts) {
      const existing = args[index]?.trim();
      if (existing) return applyValidator(existing, validator);
      ensureRunning(signal);
      return await consoleIo.input(message, validator, required, inputOpts);
    },
    async inputOption(name, message, validator, required, inputOpts) {
      const existing = optionText(options[name]);
      if (existing != null) return applyValidator(existing, validator);
      ensureRunning(signal);
      return await consoleIo.input(message, validator, required, inputOpts);
    },
    async confirmFlag(name, message, defaultValue = false) {
      const value = options[name];
      if (value === true || value === false) return value;
      ensureRunning(signal);
      return await consoleIo.confirm(message, defaultValue);
    },
    keepAlive() {
      if (signal.aborted) return Promise.resolve();
      return new Promise<void>((resolve) => {
        signal.addEventListener("abort", () => resolve(), { once: true });
      });
    },

    prompt: guard(signal, consoleIo.prompt),
    confirm: guard(signal, consoleIo.confirm),
    input: guard(signal, consoleIo.input),
    inputPassword: guard(signal, consoleIo.inputPassword),
    inputEmail: guard(signal, consoleIo.inputEmail),
    inputUsername: guard(signal, consoleIo.inputUsername),
    inputNumber: guard(signal, consoleIo.inputNumber),
    select: guard(signal, consoleIo.select),
    multiSelect: guard(signal, consoleIo.multiSelect),
    pause: guard(signal, consoleIo.pause),
    interactiveMenu: guard(signal, consoleIo.interactiveMenu),
    interactiveMultiMenu: guard(signal, consoleIo.interactiveMultiMenu),
    interactiveMenuSearch: guard(signal, consoleIo.interactiveMenuSearch),

    success: consoleIo.success,
    error: consoleIo.error,
    warning: consoleIo.warning,
    info: consoleIo.info,
    separator: consoleIo.separator,
    title: consoleIo.title,
    keyValue: consoleIo.keyValue,
    keyValuePairs: consoleIo.keyValuePairs,
    list: consoleIo.list,
    numberedList: consoleIo.numberedList,

    table: consoleIo.table,
    keyValueTable: consoleIo.keyValueTable,
    progressBar: consoleIo.progressBar,
    progressBarLive: consoleIo.progressBarLive,
    progressBarLiveFinish: consoleIo.progressBarLiveFinish,

    startSpinner: consoleIo.startSpinner,
    stopSpinner: consoleIo.stopSpinner,
    succeedSpinner: consoleIo.succeedSpinner,
    failSpinner: consoleIo.failSpinner,

    colors: consoleIo.colors,
    colorize: consoleIo.colorize,
    stripAnsiCodes: consoleIo.stripAnsiCodes,
    shouldUseColor: consoleIo.shouldUseColor,
    clearScreen: consoleIo.clearScreen,
    hideCursor: consoleIo.hideCursor,
    showCursor: consoleIo.showCursor,
    moveCursor: consoleIo.moveCursor,
    clearLine: consoleIo.clearLine,
  };
  return ctx;
}
