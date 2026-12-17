/**
 * init 生成的 Dockerfile 与 docker-compose.yml
 */

import { DEFAULT_PORT_BASE } from "../constants.ts";
import { $tr, getAppKind, resolveApps, toComposeName } from "../helpers.ts";
import type { InitOptions, Runtime } from "../types.ts";

/** 端口转 /proc/net/tcp 十六进制格式（如 3000 → 0BB8） */
function portToHex(port: number): string {
  return port.toString(16).toUpperCase().padStart(4, "0");
}

/**
 * 生成单个 docker-compose service 块（单应用或多应用中的一个）
 * @param runtime 运行时，决定 command 与 volumes（Deno 挂载 deno-dir，Bun 不挂载）
 */
function buildDockerService(options: {
  serviceName: string;
  port: number;
  command: string[];
  /** 单应用设为项目名，使容器名不再拼成 project-service-1 */
  containerName?: string;
  /** 单应用设为项目名，避免镜像名按 project-service 拼成重复的项目名 */
  imageName?: string;
  runtime: Runtime;
}): string {
  const { serviceName, port, command, containerName, imageName, runtime } = options;
  const portHex = portToHex(port);
  const volumesBlock = runtime === "deno"
    ? `    volumes:
      - .:/app
      - \${DENO_CACHE_DIR:-./runtime/deno-cache}:/deno-dir`
    : `    volumes:
      - .:/app`;
  const containerNameLine = containerName
    ? `    container_name: ${containerName}\n`
    : "";
  const imageNameLine = imageName
    ? `    image: ${imageName}\n`
    : "";
  return `  ${serviceName}:
    build:
      context: .
      dockerfile: Dockerfile
      target: base
${imageNameLine}${containerNameLine}    restart: unless-stopped
    stop_grace_period: 15s
    user: '0:0'
    expose:
      - '${port}'
    command: ${JSON.stringify(command)}
${volumesBlock}
    healthcheck:
      # ${$tr("init.comments.dockerHealthcheckProcTcp", { port, portHex })}
      test: ['CMD-SHELL', 'grep -q ":${portHex}" /proc/net/tcp /proc/net/tcp6 2>/dev/null || exit 1']
      interval: 10s
      timeout: 5s
      retries: 5
      start_period: 5s
    logging:
      driver: 'local'
      options:
        max-size: '10m'
        max-file: '3'
        compress: 'true'`;
}

export function getDockerfile(opts: InitOptions): string {
  if (opts.runtime === "bun") {
    return `# ============================================
# ${$tr("init.comments.dockerBaseStageBun")}
# ============================================
FROM oven/bun:latest AS base

# ${$tr("init.comments.dockerWorkDirMountBun")}
WORKDIR /app
`;
  }
  return `# ============================================
# ${$tr("init.comments.dockerBaseStageMinimal")}
# ============================================
FROM denoland/deno:latest AS base

# ${$tr("init.comments.dockerWorkDirMount")}
WORKDIR /app
`;
}

export function getDockerComposeYml(opts: InitOptions): string {
  const apps = resolveApps(opts);
  const isMulti = opts.appMode === "multi" && apps.length > 0 &&
    (opts.appNames != null || opts.apps != null);
  const httpApps = apps.filter((a) => a.kind === "web" || a.kind === "api");

  if (isMulti) {
    if (httpApps.length === 0) {
      return `# docker-compose.yml
# ${$tr("init.comments.dockerConsoleOnly")}
# ${$tr("init.comments.dockerRunBuildSingle")}

services: {}
`;
    }
    const services = httpApps
      .map((app, i) => {
        const port = DEFAULT_PORT_BASE + i;
        const command = opts.runtime === "bun"
          ? ["bun", "run", `dist/${app.name}/server.js`]
          : ["deno", "run", "-A", `dist/${app.name}/server.js`];
        return buildDockerService({
          serviceName: app.name,
          port,
          command,
          runtime: opts.runtime,
        });
      })
      .join("\n\n");

    return `# docker-compose.yml
# ${$tr("init.comments.dockerMultiApp")}
# ${$tr("init.comments.dockerRunBuildSingle")}
# ${$tr("init.comments.dockerCacheMount")}

services:
${services}

networks:
  default:
    driver: bridge
`;
  }

  if (getAppKind(opts) === "console") {
    return `# docker-compose.yml
# ${$tr("init.comments.dockerConsoleOnly")}

services: {}
`;
  }

  // 单应用：service 名与 container_name 均用项目名，避免默认 Compose 名 project-service-N
  const composeName = toComposeName(opts.projectName);
  const serviceBlock = buildDockerService({
    serviceName: composeName,
    containerName: composeName,
    imageName: composeName,
    port: DEFAULT_PORT_BASE,
    command: opts.runtime === "bun"
      ? ["bun", "run", "dist/server.js"]
      : ["deno", "run", "-A", "dist/server.js"],
    runtime: opts.runtime,
  });

  return `# docker-compose.yml
# ${$tr("init.comments.dockerSingleApp")}
# ${$tr("init.comments.dockerRunBuildSingle")}
# ${$tr("init.comments.dockerCacheMount")}

services:
${serviceBlock}

networks:
  default:
    driver: bridge
`;
}
