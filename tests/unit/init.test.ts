/**
 * init 脚手架测试
 *
 * 测试 src/cmd/init.ts：
 * - generate() 能正确生成单应用项目结构
 * - generate() 能正确生成多应用项目结构
 * - 生成的文件不包含 Socket.IO 相关代码
 * - 应用名称从 config/main.ts 读取，deno.json 不包含 name 字段（避免 Deno 警告）
 * - View 引擎：首页用 load(ctx) 取服务端数据，客户端写入 store，再用 useStoreSignal 读取
 */

import "../setup.ts";
import { describe, expect, it } from "@dreamer/test";
import {
  exists,
  join,
  makeTempDir,
  readTextFile,
  remove,
} from "@dreamer/runtime-adapter";
import { generate, type InitOptions } from "../../src/cmd/init.ts";
import { $tr } from "../../src/utils/i18n.ts";
import { getDenoJson } from "../../src/cmd/init/templates/deno-json.ts";

describe("init (cmd/init.ts)", () => {
  let testDir: string;

  it(
    "generate() 应能生成单应用项目（Preact + Tailwind + with-about）",
    async () => {
      // 使用「父级临时目录 + 不存在的子路径」作为 targetDir，避免 generate() 内 exists 为 true 触发 confirm（测试不交互）
      const parentDir = await makeTempDir({ prefix: "dweb-init-single-" });
      testDir = join(parentDir, "test-app");

      const opts: InitOptions = {
        targetDir: testDir,
        projectName: "test-app",
        appMode: "single",
        runtime: "deno",
        engine: "preact",
        renderMode: "hybrid",
        style: "tailwind",
        useSrc: true,
        exampleLevel: "with-about",
      };

      await generate(opts);

      // 验证目录结构（单应用 useSrc 时 config 在 src/config）；Deno 运行时仅生成 deno.json
      expect(await exists(join(testDir, "deno.json"))).toBe(true);
      expect(await exists(join(testDir, "package.json"))).toBe(false);
      expect(await exists(join(testDir, ".npmrc"))).toBe(false);
      expect(await exists(join(testDir, ".gitignore"))).toBe(true);
      expect(await exists(join(testDir, "src", "config", "main.ts"))).toBe(
        true,
      );
      expect(await exists(join(testDir, "src", "config", "main.dev.ts"))).toBe(
        true,
      );
      expect(await exists(join(testDir, "src", "main.ts"))).toBe(true);
      expect(await exists(join(testDir, "src", "routes", "_app.tsx"))).toBe(
        true,
      );
      expect(await exists(join(testDir, "src", "routes", "_layout.tsx"))).toBe(
        true,
      );
      expect(await exists(join(testDir, "src", "routes", "index.tsx"))).toBe(
        true,
      );
      expect(await exists(join(testDir, "src", "routes", "about.tsx"))).toBe(
        true,
      );
      expect(await exists(join(testDir, "src", "routes", "user", "[id].tsx")))
        .toBe(true);
      expect(await exists(join(testDir, "src", "models", "home.ts"))).toBe(
        true,
      );
      const homeModel = await readTextFile(
        join(testDir, "src", "models", "home.ts"),
      );
      expect(homeModel).toContain($tr("init.comments.modelFileTitle"));
      expect(homeModel).toContain($tr("init.comments.modelFileDemo"));
      expect(homeModel).toContain($tr("init.comments.modelFileNotOnly"));
      expect(await exists(join(testDir, "src", "services", "plugin.ts"))).toBe(
        true,
      );
      const pluginTs = await readTextFile(
        join(testDir, "src", "services", "plugin.ts"),
      );
      expect(pluginTs).toContain(
        'import { servicesPlugin } from "@dreamer/plugins/services"',
      );
      expect(pluginTs).toContain(
        "export const servicePlugin = servicesPlugin(",
      );
      expect(pluginTs).toContain("home: () => new HomeService()");
      expect(await exists(join(testDir, "src", "stores", "home.ts"))).toBe(
        true,
      );
      expect(await exists(join(testDir, "src", "stores", "about.ts"))).toBe(
        true,
      );
      expect(await exists(join(testDir, "src", "models", "user.ts"))).toBe(
        true,
      );
      expect(await exists(join(testDir, "src", "assets", "tailwind.css"))).toBe(
        true,
      );
      // 统一测试入口：示例用例（执行用 dweb-cli test）
      expect(await exists(join(testDir, "tests", "unit", "example.test.ts")))
        .toBe(true);

      // 验证 main.ts 不包含 socket-io，单应用使用 new App() 由框架从 config/main.ts 加载配置
      const mainTs = await readTextFile(join(testDir, "src", "main.ts"));
      expect(mainTs).not.toContain("socket");
      expect(mainTs).not.toContain("Socket");
      expect(mainTs).toContain("tailwindPlugin");
      expect(mainTs).toContain('from "./services/plugin.ts"');
      expect(mainTs).toContain("registerPlugin(servicePlugin)");
      expect(mainTs).not.toContain("@dreamer/plugins/services");

      const indexTsx = await readTextFile(
        join(testDir, "src", "routes", "index.tsx"),
      );
      expect(indexTsx).toContain("export function load(ctx: LoadContext)");
      expect(indexTsx).toContain(".read()");
      expect(indexTsx).toContain("applyHomePage(data)");
      expect(indexTsx).toContain('from "@dreamer/store/preact"');
      expect(indexTsx).not.toContain("createSignal");
      expect(indexTsx).not.toContain("useState");

      // 验证 config/main.ts 包含 name / kind 字段（应用名称由此读取）
      const configTs = await readTextFile(
        join(testDir, "src", "config", "main.ts"),
      );
      expect(configTs).toContain('name: "test-app"');
      expect(configTs).toContain('kind: "web"');
      expect(configTs).toContain("// upgradePrompt: true");
      expect(configTs).not.toMatch(/^\s*upgradePrompt:\s*true/m);
      expect(configTs).not.toContain("socketIo");

      // 验证 deno.json 不包含 name 字段（避免 Deno 警告），且不包含 socket-io 依赖
      const denoJson = await readTextFile(join(testDir, "deno.json"));
      expect(denoJson).not.toContain('"name":');
      expect(denoJson).not.toContain("socket-io");

      // 验证 deno.json 包含必要依赖：dweb、render、router、plugins（仅主包）、tailwind 相关
      expect(denoJson).toContain("@dreamer/dweb");
      expect(denoJson).toContain("@dreamer/render");
      expect(denoJson).toContain("@dreamer/router");
      expect(denoJson).toContain("@dreamer/plugins");
      expect(denoJson).toContain("@dreamer/test");
      expect(denoJson).toContain("@dreamer/store");
      expect(denoJson).toContain("postcss");
      expect(denoJson).toContain("tailwindcss");
      expect(denoJson).toContain("@tailwindcss/postcss");

      // 未使用 --beta 时，render/router/plugins 从 JSR 获取最新稳定版；@dreamer/* 使用 ^ 符号
      expect(denoJson).toMatch(/@dreamer\/render@\^1\.\d+\.\d+/);
      expect(denoJson).toMatch(/@dreamer\/router@\^1\.\d+\.\d+/);

      await remove(parentDir, { recursive: true });
    },
    { timeout: 20_000 },
  );

  it(
    "generate() 应能生成多应用项目",
    async () => {
      const parentDir = await makeTempDir({ prefix: "dweb-init-multi-" });
      testDir = join(parentDir, "test-multi");

      const opts: InitOptions = {
        targetDir: testDir,
        projectName: "test-multi",
        appMode: "multi",
        appNames: ["backend", "frontend"],
        runtime: "deno",
        engine: "preact",
        renderMode: "ssr",
        style: "tailwind",
        useSrc: true,
        exampleLevel: "minimal",
      };

      await generate(opts);

      // 验证 common 目录
      expect(await exists(join(testDir, "src", "common", "config", "main.ts")))
        .toBe(true);
      expect(await exists(join(testDir, "src", "common", "models", "mod.ts")))
        .toBe(true);
      const commonModels = await readTextFile(
        join(testDir, "src", "common", "models", "mod.ts"),
      );
      expect(commonModels).toContain($tr("init.comments.modelFileTitle"));
      expect(await exists(join(testDir, "src", "common", "services", "mod.ts")))
        .toBe(true);
      expect(await exists(join(testDir, "src", "common", "stores", "mod.ts")))
        .toBe(true);
      expect(await exists(join(testDir, "src", "common", "model"))).toBe(
        false,
      );
      expect(await exists(join(testDir, "src", "common", "service"))).toBe(
        false,
      );

      // Deno 运行时：有 deno.json，无 package.json
      expect(await exists(join(testDir, "deno.json"))).toBe(true);
      expect(await exists(join(testDir, "package.json"))).toBe(false);

      // 验证 deno.json 不包含 name 字段
      const denoJson = await readTextFile(join(testDir, "deno.json"));
      expect(denoJson).not.toContain('"name":');

      // 验证各应用 config/main.ts 中 name 为「项目名-应用目录名」（如 test-multi-backend）
      for (const app of ["backend", "frontend"]) {
        expect(await exists(join(testDir, "src", app, "main.ts"))).toBe(true);
        expect(await exists(join(testDir, "src", app, "config", "main.ts")))
          .toBe(
            true,
          );
        expect(await exists(join(testDir, "src", app, "routes", "index.tsx")))
          .toBe(true);
        expect(await exists(join(testDir, "src", app, "models", "home.ts")))
          .toBe(true);
        expect(await exists(join(testDir, "src", app, "services", "home.ts")))
          .toBe(true);
        expect(await exists(join(testDir, "src", app, "stores", "layout.ts")))
          .toBe(true);
        expect(await exists(join(testDir, "src", app, "stores", "about.ts")))
          .toBe(false);
        const appConfigTs = await readTextFile(
          join(testDir, "src", app, "config", "main.ts"),
        );
        expect(appConfigTs).toContain(`name: "test-multi-${app}"`);
        expect(appConfigTs).toContain('kind: "web"');
        expect(appConfigTs).toContain("// upgradePrompt: true");
        expect(appConfigTs).not.toMatch(/^\s*upgradePrompt:\s*true/m);
      }

      await remove(parentDir, { recursive: true });
    },
    // Windows CI 上临时目录与多应用写入较慢，与单应用 / View 用例一致放宽超时
    { timeout: 20_000 },
  );

  it(
    "generate() 应能生成单应用 API 项目（无 _app，routes/index.ts）",
    async () => {
      const parentDir = await makeTempDir({ prefix: "dweb-init-api-" });
      testDir = join(parentDir, "api-app");

      const opts: InitOptions = {
        targetDir: testDir,
        projectName: "api-app",
        appMode: "single",
        kind: "api",
        apps: [{ name: "api-app", kind: "api" }],
        runtime: "deno",
        engine: "view",
        renderMode: "hybrid",
        style: "none",
        useSrc: true,
        exampleLevel: "with-about",
      };

      await generate(opts);

      expect(await exists(join(testDir, "src", "routes", "index.ts"))).toBe(
        true,
      );
      expect(await exists(join(testDir, "src", "routes", "users", "index.ts")))
        .toBe(true);
      expect(await exists(join(testDir, "src", "routes", "_app.tsx"))).toBe(
        false,
      );
      expect(await exists(join(testDir, "src", "routes", "index.tsx"))).toBe(
        false,
      );
      expect(await exists(join(testDir, "src", "models", "greeting.ts"))).toBe(
        true,
      );
      const greetingModel = await readTextFile(
        join(testDir, "src", "models", "greeting.ts"),
      );
      expect(greetingModel).toContain($tr("init.comments.modelFileTitle"));
      expect(greetingModel).toContain($tr("init.comments.modelFileNotOnly"));
      expect(await exists(join(testDir, "src", "services", "greeting.ts")))
        .toBe(true);
      expect(await exists(join(testDir, "src", "stores"))).toBe(false);

      const configTs = await readTextFile(
        join(testDir, "src", "config", "main.ts"),
      );
      expect(configTs).toContain('kind: "api"');
      // render is listed only as a commented option in API configs
      expect(configTs).not.toMatch(/^\s*render:/m);

      const denoJson = await readTextFile(join(testDir, "deno.json"));
      expect(denoJson).toContain('"dev":');
      expect(denoJson).not.toContain("tailwindcss");
      expect(denoJson).not.toMatch(/"preact":\s*"npm:preact/);
      expect(denoJson).not.toContain("@dreamer/store");

      const indexTs = await readTextFile(
        join(testDir, "src", "routes", "index.ts"),
      );
      expect(indexTs).toContain(
        'ctx.container.get<GreetingService>("greeting")',
      );
      expect(indexTs).toContain(".read()");
      const apiMain = await readTextFile(join(testDir, "src", "main.ts"));
      expect(apiMain).toContain('from "./services/plugin.ts"');
      expect(apiMain).toContain("registerPlugin(servicePlugin)");

      await remove(parentDir, { recursive: true });
    },
    { timeout: 20_000 },
  );

  it(
    "generate() 应能生成单应用 Console 项目（无 HTTP task）",
    async () => {
      const parentDir = await makeTempDir({ prefix: "dweb-init-console-" });
      testDir = join(parentDir, "cli-app");

      const opts: InitOptions = {
        targetDir: testDir,
        projectName: "cli-app",
        appMode: "single",
        kind: "console",
        apps: [{ name: "cli-app", kind: "console" }],
        runtime: "deno",
        engine: "view",
        renderMode: "hybrid",
        style: "none",
        useSrc: true,
        exampleLevel: "with-about",
      };

      await generate(opts);

      expect(await exists(join(testDir, "src", "routes", "hello.ts"))).toBe(
        true,
      );
      expect(await exists(join(testDir, "src", "routes", "crond.ts"))).toBe(
        true,
      );
      expect(await exists(join(testDir, "src", "routes", "_app.tsx"))).toBe(
        false,
      );
      expect(await exists(join(testDir, "src", "models", "mod.ts"))).toBe(
        true,
      );
      expect(await exists(join(testDir, "src", "models", "greeting.ts"))).toBe(
        false,
      );
      expect(await exists(join(testDir, "src", "services"))).toBe(false);
      expect(await exists(join(testDir, "src", "stores"))).toBe(false);

      const helloTs = await readTextFile(
        join(testDir, "src", "routes", "hello.ts"),
      );
      expect(helloTs).toContain("Hello from dweb console");
      expect(helloTs).not.toContain("GreetingService");
      const consoleModel = await readTextFile(
        join(testDir, "src", "models", "mod.ts"),
      );
      expect(consoleModel).toContain($tr("init.comments.modelFileDemo"));

      const configTs = await readTextFile(
        join(testDir, "src", "config", "main.ts"),
      );
      expect(configTs).toContain('kind: "console"');

      const mainTs = await readTextFile(join(testDir, "src", "main.ts"));
      expect(mainTs).not.toMatch(/^\s*app\.start\(\);?/m);
      expect(mainTs).toContain("dweb-cli run");
      expect(mainTs).not.toContain("servicePlugin");
      expect(mainTs).not.toContain("services/plugin.ts");

      const denoJson = await readTextFile(join(testDir, "deno.json"));
      expect(denoJson).toContain("run:hello");
      expect(denoJson).not.toContain('"dev":');
      expect(denoJson).not.toContain("@dreamer/store");
      expect(denoJson).not.toContain("@dreamer/plugins");

      await remove(parentDir, { recursive: true });
    },
    { timeout: 20_000 },
  );

  it(
    "generate() 多应用混合 web + api + console",
    async () => {
      const parentDir = await makeTempDir({ prefix: "dweb-init-mixed-" });
      testDir = join(parentDir, "mixed");

      const opts: InitOptions = {
        targetDir: testDir,
        projectName: "mixed",
        appMode: "multi",
        apps: [
          { name: "web", kind: "web" },
          { name: "api", kind: "api" },
          { name: "console", kind: "console" },
        ],
        appNames: ["web", "api", "console"],
        runtime: "deno",
        engine: "preact",
        renderMode: "ssr",
        style: "none",
        useSrc: true,
        exampleLevel: "minimal",
      };

      await generate(opts);

      expect(await exists(join(testDir, "src", "web", "routes", "_app.tsx")))
        .toBe(true);
      expect(await exists(join(testDir, "src", "api", "routes", "index.ts")))
        .toBe(true);
      expect(await exists(join(testDir, "src", "api", "routes", "_app.tsx")))
        .toBe(false);
      expect(
        await exists(join(testDir, "src", "console", "routes", "hello.ts")),
      )
        .toBe(true);
      expect(await exists(join(testDir, "src", "web", "stores", "home.ts")))
        .toBe(true);
      expect(await exists(join(testDir, "src", "web", "models", "home.ts")))
        .toBe(true);
      expect(await exists(join(testDir, "src", "api", "models", "greeting.ts")))
        .toBe(true);
      expect(await exists(join(testDir, "src", "api", "stores"))).toBe(false);
      expect(
        await exists(join(testDir, "src", "console", "models", "mod.ts")),
      ).toBe(true);
      expect(
        await exists(
          join(testDir, "src", "console", "models", "greeting.ts"),
        ),
      ).toBe(false);
      expect(await exists(join(testDir, "src", "console", "services"))).toBe(
        false,
      );
      expect(await exists(join(testDir, "src", "console", "stores"))).toBe(
        false,
      );
      expect(await exists(join(testDir, "src", "common", "stores", "mod.ts")))
        .toBe(true);
      expect(await exists(join(testDir, "src", "common", "services", "mod.ts")))
        .toBe(true);
      expect(await exists(join(testDir, "src", "common", "models", "mod.ts")))
        .toBe(true);

      const apiConfig = await readTextFile(
        join(testDir, "src", "api", "config", "main.ts"),
      );
      expect(apiConfig).toContain('kind: "api"');
      const consoleConfig = await readTextFile(
        join(testDir, "src", "console", "config", "main.ts"),
      );
      expect(consoleConfig).toContain('kind: "console"');

      const denoJson = await readTextFile(join(testDir, "deno.json"));
      expect(denoJson).toContain("dev:web");
      expect(denoJson).toContain("dev:api");
      expect(denoJson).not.toContain("dev:console");
      expect(denoJson).toContain("run:hello");

      await remove(parentDir, { recursive: true });
    },
    { timeout: 20_000 },
  );

  it(
    "generate() 选择 unocss 时应包含 unocss 依赖",
    async () => {
      const parentDir = await makeTempDir({ prefix: "dweb-init-unocss-" });
      testDir = join(parentDir, "unocss-app");

      const opts: InitOptions = {
        targetDir: testDir,
        projectName: "unocss-app",
        appMode: "single",
        runtime: "deno",
        engine: "preact",
        renderMode: "csr",
        style: "unocss",
        useSrc: true,
        exampleLevel: "minimal",
      };

      await generate(opts);

      const denoJson = await readTextFile(join(testDir, "deno.json"));
      expect(denoJson).toContain("@dreamer/plugins");
      expect(denoJson).toContain("@unocss/core");
      expect(denoJson).toContain("@unocss/preset-wind3");
      expect(denoJson).toContain("@unocss/preset-icons");

      await remove(parentDir, { recursive: true });
    },
    // 与多应用用例相同：CI Windows + Bun 下 generate 易超默认 5s
    { timeout: 20_000 },
  );

  it("generate() 选择 Bun 运行时应生成 package.json 与 .npmrc，且不生成 deno.json", async () => {
    const parentDir = await makeTempDir({ prefix: "dweb-init-bun-" });
    testDir = join(parentDir, "bun-app");

    const opts: InitOptions = {
      targetDir: testDir,
      projectName: "bun-app",
      appMode: "single",
      runtime: "bun",
      engine: "preact",
      renderMode: "hybrid",
      style: "tailwind",
      useSrc: true,
      exampleLevel: "minimal",
    };

    await generate(opts);

    expect(await exists(join(testDir, "package.json"))).toBe(true);
    expect(await exists(join(testDir, ".npmrc"))).toBe(true);
    expect(await exists(join(testDir, "deno.json"))).toBe(false);

    const packageJson = await readTextFile(join(testDir, "package.json"));
    expect(packageJson).toContain('"version": "1.0.0"');
    expect(packageJson).toContain('"dev":');
    expect(packageJson).toContain('"build":');
    expect(packageJson).toContain('"start":');
    expect(packageJson).toContain('"test": "dweb-cli test"');
    expect(packageJson).toContain("bun run");
    expect(packageJson).toContain("@dreamer/dweb");
    expect(packageJson).toContain("@dreamer/store");
    expect(packageJson).toContain("@dreamer/test");
    expect(await exists(join(testDir, "tests", "unit", "example.test.ts")))
      .toBe(true);

    const npmrc = await readTextFile(join(testDir, ".npmrc"));
    expect(npmrc).toContain("@jsr:registry=");

    const dockerfile = await readTextFile(join(testDir, "Dockerfile"));
    expect(dockerfile).toContain("oven/bun");

    expect(await exists(join(testDir, "tsconfig.json"))).toBe(true);
    const tsconfig = await readTextFile(join(testDir, "tsconfig.json"));
    expect(tsconfig).toContain("react-jsx");
    expect(tsconfig).toContain('"jsxImportSource": "preact"');
    expect(tsconfig).toContain("src/**/*");
    expect(tsconfig).toContain("node_modules");
    expect(tsconfig).toContain("nodenext");

    await remove(parentDir, { recursive: true });
  });

  it(
    "generate() View 引擎：首页 load 数据写入 store，再用 useStoreSignal 读取",
    async () => {
      const parentDir = await makeTempDir({ prefix: "dweb-init-view-" });
      const dir = join(parentDir, "view-app");

      const opts: InitOptions = {
        targetDir: dir,
        projectName: "view-app",
        appMode: "single",
        runtime: "deno",
        engine: "view",
        renderMode: "hybrid",
        style: "tailwind",
        useSrc: true,
        exampleLevel: "minimal",
      };

      await generate(opts);

      const indexTsx = await readTextFile(
        join(dir, "src", "routes", "index.tsx"),
      );
      expect(indexTsx).toContain(
        'import { useStoreSignal } from "@dreamer/store/view"',
      );
      expect(indexTsx).toContain("export function load(ctx: LoadContext)");
      expect(indexTsx).toContain("applyHomePage(data)");
      expect(indexTsx).toContain("useStoreSignal(homeStore)");
      expect(indexTsx).toContain("state.increment()");
      expect(indexTsx).not.toContain("createSignal");
      expect(indexTsx).not.toMatch(/\[count,\s*setCount\]\s*=\s*createSignal/);
      const homeStoreTs = await readTextFile(
        join(dir, "src", "stores", "home.ts"),
      );
      expect(homeStoreTs).toContain('defineStore("home"');

      const configTs = await readTextFile(
        join(dir, "src", "config", "main.ts"),
      );
      expect(configTs).toContain('engine: "view"');
      expect(configTs).toContain('mode: "hybrid"');

      const denoJson = await readTextFile(join(dir, "deno.json"));
      expect(denoJson).toContain("@dreamer/view");
      expect(denoJson).toContain("@dreamer/store");
      expect(denoJson).toContain('"jsxImportSource": "@dreamer/view"');
      expect(denoJson).not.toContain("jsx.d.ts");
      expect(await exists(join(dir, "jsx.d.ts"))).toBe(false);

      await remove(parentDir, { recursive: true });
    },
    { timeout: 20_000 },
  );

  it("生成的 deno.json 应允许安装刚发布的依赖", () => {
    const denoJson = getDenoJson(
      {
        targetDir: "/tmp/demo",
        projectName: "demo",
        appMode: "single",
        runtime: "deno",
        engine: "preact",
        renderMode: "ssr",
        style: "none",
        useSrc: false,
        exampleLevel: "minimal",
      },
      {
        dweb: "3.7.5",
        render: "1.0.0",
        router: "1.0.0",
        plugins: "1.0.0",
        storage: "1.1.0",
        view: "1.0.0",
        store: "2.0.0",
      },
    );
    const parsed = JSON.parse(denoJson);
    expect(parsed.minimumDependencyAge).toBe(0);
  });
});
