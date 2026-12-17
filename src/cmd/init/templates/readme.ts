/**
 * init 生成的 README.md：启动项目与部署说明。
 * 文案只提供中文和英文；其他语言回退到英文。
 */

import { DEFAULT_PORT_BASE } from "../constants.ts";
import { $tr, getAppKind, resolveApps, toComposeName } from "../helpers.ts";
import type { InitOptions } from "../types.ts";

function runPrefix(opts: InitOptions): string {
  return opts.runtime === "bun" ? "bun run" : "deno task";
}

function fence(lines: string[]): string {
  return ["```bash", ...lines, "```"].join("\n");
}

export function getReadmeMd(opts: InitOptions): string {
  const apps = resolveApps(opts);
  const isMulti = opts.appMode === "multi" && apps.length > 0 &&
    (opts.appNames != null || opts.apps != null);
  const httpApps = apps.filter((a) => a.kind === "web" || a.kind === "api");
  const consoleApps = apps.filter((a) => a.kind === "console");
  const runner = runPrefix(opts);
  const lines: string[] = [`# ${opts.projectName}`, ""];

  lines.push(`## ${$tr("init.readme.start")}`, "");

  if (!isMulti && getAppKind(opts) === "console") {
    lines.push($tr("init.readme.consoleIntro"), "");
    lines.push(fence(["dweb-cli run hello/world"]), "");
  } else if (!isMulti) {
    lines.push($tr("init.readme.dev"), "");
    lines.push(fence([`${runner} dev`]), "");
    lines.push($tr("init.readme.buildStart"), "");
    lines.push(fence([`${runner} build`, `${runner} start`]), "");
  } else {
    if (httpApps.length > 0) {
      lines.push($tr("init.readme.dev"), "");
      lines.push(fence(httpApps.map((app) => `${runner} dev:${app.name}`)), "");
      lines.push($tr("init.readme.buildStart"), "");
      lines.push(
        fence(httpApps.flatMap((app) => [
          `${runner} build:${app.name}`,
          `${runner} start:${app.name}`,
        ])),
        "",
      );
    }
    for (const app of consoleApps) {
      lines.push($tr("init.readme.consoleApp", { app: app.name }), "");
      lines.push(fence([`dweb-cli run hello/world -a ${app.name}`]), "");
    }
  }

  if (httpApps.length === 0) {
    lines.push($tr("init.readme.consoleNoDocker"), "");
    return lines.join("\n");
  }

  lines.push(`## ${$tr("init.readme.deploy")}`, "");
  lines.push($tr("init.readme.deployIntro"), "");
  lines.push(
    fence([
      "./deploy.sh --dry-run",
      "./deploy.sh",
      "./deploy.sh ps",
    ]),
    "",
  );
  lines.push($tr("init.readme.exposeOnly"), "");
  lines.push(`## ${$tr("init.readme.directAccess")}`, "");
  lines.push($tr("init.readme.directIntro"), "");

  const examples = httpApps.map((app, i) => {
    const port = isMulti ? DEFAULT_PORT_BASE + i : DEFAULT_PORT_BASE;
    const service = isMulti ? app.name : toComposeName(opts.projectName);
    return { service, port };
  });

  for (const item of examples) {
    lines.push(
      $tr("init.readme.directService", {
        service: item.service,
        port: item.port,
      }),
      "",
    );
    lines.push(
      "```yaml",
      "    expose:",
      `      - '${item.port}'`,
      "```",
      "",
      $tr("init.readme.directChange"),
      "",
      "```yaml",
      "    ports:",
      `      - '${item.port}:${item.port}'`,
      "```",
      "",
    );
  }

  lines.push($tr("init.readme.directApply"), "");
  lines.push(fence(["docker compose up -d"]), "");
  lines.push($tr("init.readme.directAfter"), "");
  return lines.join("\n");
}
