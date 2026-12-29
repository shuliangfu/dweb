/**
 * init 生成的 models / services / stores。
 *
 * Web 与 API 应用有 models 和 services。Web 应用另外有 stores（一页一个 service、一个 store）。
 * Console 命令每次单独起进程，不生成 services，只留空的 models。
 * 多应用的 common 目录由 generate 单独放 services、models、stores 占位，
 * 页面示例仍写在各自的 Web 应用里。
 *
 * 页面的 load(ctx: LoadContext) 在服务端从容器取数据并返回。
 * 框架把返回值交给客户端的 props.data。组件拿到 data 再写入 store，JSX 只读 store。
 * 服务方法叫 read，避免和路由 load 混在一起。
 * setState 会整表替换，所以写入时要带上 store 自己的字段（例如首页的 count）。
 */

import { $tr, getEngineDisplayName } from "../helpers.ts";
import type { ExampleLevel, InitOptions } from "../types.ts";

export interface DataLayerFile {
  relativePath: string;
  content: string;
}

interface ServiceRegistryFile {
  /** 注册到容器的 key，与 ctx.container.get 一致 */
  key: string;
  className: string;
  file: string;
}

function q(value: string): string {
  return JSON.stringify(value);
}

function stripStrong(text: string): string {
  return text.replace(/<\/?strong>/g, "");
}

function servicePluginFile(services: ServiceRegistryFile[]): string {
  const imports = services
    .map((service) =>
      `import { ${service.className} } from "./${service.file}";`
    )
    .join("\n");
  const lines = services
    .map((service) => `  ${service.key}: () => new ${service.className}(),`)
    .join("\n");
  return `/**
 * Registers every service in this app.
 * servicesPlugin puts each factory on the container as a singleton.
 * main.ts only registers this plugin.
 */

import { servicesPlugin } from "@dreamer/plugins/services";
${imports}

export const servicePlugin = servicesPlugin({
${lines}
});
`;
}

function barrel(lines: string[]): string {
  return `${lines.join("\n")}
`;
}

/** 模型文件头注释。文案来自当前语言，说明这是数据库模型的简单演示。 */
export function modelFileBanner(): string {
  const lines = [
    $tr("init.comments.modelFileTitle"),
    $tr("init.comments.modelFileDemo"),
    $tr("init.comments.modelFileNotOnly"),
  ];
  return `/**
${lines.map((line) => ` * ${line}`).join("\n")}
 */
`;
}

function greetingModel(): string {
  return `${modelFileBanner()}export interface Greeting {
  message: string;
}
`;
}

function greetingService(message: string): string {
  return `import type { Greeting } from "../models/greeting.ts";

/** Sample service. Route load(ctx) calls read() through the container. */
export class GreetingService {
  read(): Greeting {
    return { message: ${q(message)} };
  }
}
`;
}

function greetingFiles(message: string): DataLayerFile[] {
  return [
    { relativePath: "models/greeting.ts", content: greetingModel() },
    {
      relativePath: "services/greeting.ts",
      content: greetingService(message),
    },
  ];
}

function homeModel(): string {
  return `${modelFileBanner()}export interface HomeFeature {
  title: string;
  description: string;
}

export interface HomePageData {
  title: string;
  description: string;
  featuresHeading: string;
  features: HomeFeature[];
  counterHeading: string;
  counterDescription: string;
  incrementLabel: string;
  decrementLabel: string;
  resetLabel: string;
}
`;
}

function homeService(opts: InitOptions): string {
  const engineName = getEngineDisplayName(opts.engine);
  const features = [
    [
      "init.template.featureFileRouting",
      "init.template.featureFileRoutingDesc",
    ],
    ["init.template.featureSsr", "init.template.featureSsrDesc"],
    ["init.template.featureTypescript", "init.template.featureTypescriptDesc"],
  ];
  const featureLines = features
    .map(([titleKey, descKey]) =>
      `    { title: ${q($tr(titleKey))}, description: ${q($tr(descKey))} },`
    )
    .join("\n");
  return `import type { HomePageData } from "../models/home.ts";

/** Home page data. The page does not hardcode this copy. */
export class HomeService {
  read(): HomePageData {
    return {
      title: ${q($tr("init.template.indexWelcome"))},
      description: ${q($tr("init.template.indexDesc", { engine: engineName }))},
      featuresHeading: ${q($tr("init.template.indexFeatures"))},
      features: [
${featureLines}
        { title: ${q(engineName)}, description: ${
    q($tr("init.template.featureEngine"))
  } },
      ],
      counterHeading: ${q($tr("init.template.counterExample"))},
      counterDescription: ${
    q(
      opts.engine === "view"
        ? $tr("init.template.counterViewDesc")
        : $tr("init.template.counterSummary"),
    )
  },
      incrementLabel: ${q($tr("init.template.counterIncrement"))},
      decrementLabel: ${q($tr("init.template.counterDecrement"))},
      resetLabel: ${q($tr("init.template.counterReset"))},
    };
  }
}
`;
}

function homeStore(): string {
  return `import { defineStore } from "@dreamer/store";
import type { HomeFeature, HomePageData } from "../models/home.ts";

/**
 * Home page store. count belongs to the store; page copy comes from HomeService.
 * setState replaces the whole state, so applyHomePage keeps count.
 */
export const homeStore = defineStore("home", {
  state: {
    title: "",
    description: "",
    featuresHeading: "",
    features: [] as HomeFeature[],
    counterHeading: "",
    counterDescription: "",
    incrementLabel: "",
    decrementLabel: "",
    resetLabel: "",
    count: 0,
  },
  actions: {
    increment() {
      this.count += 1;
    },
    decrement() {
      this.count -= 1;
    },
    reset() {
      this.count = 0;
    },
  },
});

export function applyHomePage(data: HomePageData | undefined): void {
  if (data == null) return;
  const current = homeStore.getState();
  if (
    current.title === data.title &&
    current.description === data.description &&
    current.featuresHeading === data.featuresHeading
  ) {
    return;
  }
  homeStore.setState({
    title: data.title,
    description: data.description,
    featuresHeading: data.featuresHeading,
    features: data.features,
    counterHeading: data.counterHeading,
    counterDescription: data.counterDescription,
    incrementLabel: data.incrementLabel,
    decrementLabel: data.decrementLabel,
    resetLabel: data.resetLabel,
    count: current.count,
  });
}
`;
}

function layoutModel(): string {
  return `${modelFileBanner()}export interface NavLink {
  href: string;
  label: string;
}

export interface LayoutData {
  appName: string;
  nav: NavLink[];
  footer: string;
}
`;
}

function layoutService(appDisplayName: string): string {
  return `import type { LayoutData } from "../models/layout.ts";

/** Shared chrome for every page in this app. */
export class LayoutService {
  read(): LayoutData {
    return {
      appName: ${q(appDisplayName)},
      nav: [
        { href: "/", label: ${q($tr("init.template.navHome"))} },
        { href: "/about", label: ${q($tr("init.template.navAbout"))} },
      ],
      footer: ${q($tr("init.template.footerBuilt"))},
    };
  }
}
`;
}

function layoutStore(): string {
  return `import { defineStore } from "@dreamer/store";
import type { LayoutData, NavLink } from "../models/layout.ts";

/** Layout store. Call it from routes/_layout.tsx, not from each page. */
export const layoutStore = defineStore("layout", {
  state: {
    appName: "",
    nav: [] as NavLink[],
    footer: "",
  },
});

export function applyLayoutData(data: LayoutData | undefined): void {
  if (data == null) return;
  const current = layoutStore.getState();
  if (current.appName === data.appName && current.footer === data.footer) {
    return;
  }
  layoutStore.setState({
    appName: data.appName,
    nav: data.nav,
    footer: data.footer,
  });
}
`;
}

function aboutModel(): string {
  return `${modelFileBanner()}export interface TechItem {
  name: string;
  description: string;
}

export interface AboutPageData {
  title: string;
  description: string;
  techHeading: string;
  stack: TechItem[];
}
`;
}

function aboutService(opts: InitOptions): string {
  const engineName = getEngineDisplayName(opts.engine);
  const description = stripStrong(
    $tr("init.template.aboutDesc", { engine: engineName }),
  );
  return `import type { AboutPageData } from "../models/about.ts";

export class AboutService {
  read(): AboutPageData {
    return {
      title: ${q($tr("init.template.aboutTitle"))},
      description: ${q(description)},
      techHeading: ${q($tr("init.template.aboutTechStack"))},
      stack: [
        { name: "@dreamer/dweb", description: ${
    q($tr("init.template.techDweb"))
  } },
        { name: ${q(engineName)}, description: ${
    q($tr("init.template.techEngine"))
  } },
        { name: "Deno", description: ${q($tr("init.template.techDeno"))} },
        { name: "TypeScript", description: ${
    q($tr("init.template.techTypescript"))
  } },
      ],
    };
  }
}
`;
}

function aboutStore(): string {
  return `import { defineStore } from "@dreamer/store";
import type { AboutPageData, TechItem } from "../models/about.ts";

export const aboutStore = defineStore("about", {
  state: {
    title: "",
    description: "",
    techHeading: "",
    stack: [] as TechItem[],
  },
});

export function applyAboutPage(data: AboutPageData | undefined): void {
  if (data == null) return;
  const current = aboutStore.getState();
  if (current.title === data.title && current.description === data.description) {
    return;
  }
  aboutStore.setState({
    title: data.title,
    description: data.description,
    techHeading: data.techHeading,
    stack: data.stack,
  });
}
`;
}

function userModel(): string {
  return `${modelFileBanner()}export interface UserLink {
  href: string;
  label: string;
}

export interface UserPageData {
  id: string;
  found: boolean;
  name: string;
  email: string;
  role: string;
  title: string;
  notFoundTitle: string;
  notFoundDescription: string;
  backLabel: string;
  links: UserLink[];
}
`;
}

function userService(): string {
  const prefix = $tr("init.template.userNotFoundDescPrefix");
  const suffix = $tr("init.template.userNotFoundDescSuffix");
  return `import type { UserPageData } from "../models/user.ts";

const users: Record<string, { name: string; email: string; role: string }> = {
  "1": {
    name: ${q($tr("init.template.user1Name"))},
    email: "user1@example.com",
    role: ${q($tr("init.template.user1Role"))},
  },
  "2": {
    name: ${q($tr("init.template.user2Name"))},
    email: "user2@example.com",
    role: ${q($tr("init.template.user2Role"))},
  },
  "3": {
    name: ${q($tr("init.template.user3Name"))},
    email: "user3@example.com",
    role: ${q($tr("init.template.user3Role"))},
  },
};

export class UserService {
  read(id: string): UserPageData {
    const user = users[id];
    return {
      id,
      found: user != null,
      name: user?.name ?? "",
      email: user?.email ?? "",
      role: user?.role ?? "",
      title: ${q($tr("init.template.userDetail"))},
      notFoundTitle: ${q($tr("init.template.userNotFound"))},
      notFoundDescription: ${q(prefix)} + id + ${q(suffix)},
      backLabel: ${q($tr("init.template.backToHome"))},
      links: [
        { href: "/user/1", label: ${q($tr("init.template.user1"))} },
        { href: "/user/2", label: ${q($tr("init.template.user2"))} },
        { href: "/user/3", label: ${q($tr("init.template.user3"))} },
      ],
    };
  }
}
`;
}

function userStore(): string {
  return `import { defineStore } from "@dreamer/store";
import type { UserLink, UserPageData } from "../models/user.ts";

export const userStore = defineStore("user", {
  state: {
    id: "",
    found: false,
    name: "",
    email: "",
    role: "",
    title: "",
    notFoundTitle: "",
    notFoundDescription: "",
    backLabel: "",
    links: [] as UserLink[],
  },
});

export function applyUserPage(data: UserPageData | undefined): void {
  if (data == null) return;
  const current = userStore.getState();
  if (
    current.id === data.id && current.found === data.found &&
    current.name === data.name
  ) {
    return;
  }
  userStore.setState({
    id: data.id,
    found: data.found,
    name: data.name,
    email: data.email,
    role: data.role,
    title: data.title,
    notFoundTitle: data.notFoundTitle,
    notFoundDescription: data.notFoundDescription,
    backLabel: data.backLabel,
    links: data.links,
  });
}
`;
}

/** Web 应用：首页和布局始终生成；with-about 再加 about 与 user。 */
export function listWebDataLayerFiles(
  opts: InitOptions,
  appName?: string,
): DataLayerFile[] {
  const exampleLevel: ExampleLevel = opts.exampleLevel;
  const appDisplayName = appName ?? opts.projectName;
  const withAbout = exampleLevel === "with-about";
  const services: ServiceRegistryFile[] = [
    { key: "home", className: "HomeService", file: "home.ts" },
    { key: "layout", className: "LayoutService", file: "layout.ts" },
    { key: "greeting", className: "GreetingService", file: "greeting.ts" },
  ];
  if (withAbout) {
    services.push(
      { key: "about", className: "AboutService", file: "about.ts" },
      { key: "user", className: "UserService", file: "user.ts" },
    );
  }

  const modelExports = [
    'export type { Greeting } from "./greeting.ts";',
    'export type { HomeFeature, HomePageData } from "./home.ts";',
    'export type { LayoutData, NavLink } from "./layout.ts";',
  ];
  const storeExports = [
    'export { applyHomePage, homeStore } from "./home.ts";',
    'export { applyLayoutData, layoutStore } from "./layout.ts";',
  ];
  if (withAbout) {
    modelExports.push(
      'export type { AboutPageData, TechItem } from "./about.ts";',
      'export type { UserLink, UserPageData } from "./user.ts";',
    );
    storeExports.push(
      'export { aboutStore, applyAboutPage } from "./about.ts";',
      'export { applyUserPage, userStore } from "./user.ts";',
    );
  }

  const files: DataLayerFile[] = [
    ...greetingFiles($tr("init.template.apiHelloMessage")),
    { relativePath: "models/home.ts", content: homeModel() },
    { relativePath: "models/layout.ts", content: layoutModel() },
    {
      relativePath: "models/mod.ts",
      content: modelFileBanner() + barrel(modelExports),
    },
    { relativePath: "services/home.ts", content: homeService(opts) },
    {
      relativePath: "services/layout.ts",
      content: layoutService(appDisplayName),
    },
    {
      relativePath: "services/plugin.ts",
      content: servicePluginFile(services),
    },
    { relativePath: "stores/home.ts", content: homeStore() },
    { relativePath: "stores/layout.ts", content: layoutStore() },
    { relativePath: "stores/mod.ts", content: barrel(storeExports) },
  ];
  if (withAbout) {
    files.push(
      { relativePath: "models/about.ts", content: aboutModel() },
      { relativePath: "models/user.ts", content: userModel() },
      { relativePath: "services/about.ts", content: aboutService(opts) },
      { relativePath: "services/user.ts", content: userService() },
      { relativePath: "stores/about.ts", content: aboutStore() },
      { relativePath: "stores/user.ts", content: userStore() },
    );
  }
  return files;
}

/** API 应用：models + services，没有 stores。 */
export function listApiDataLayerFiles(): DataLayerFile[] {
  return [
    ...greetingFiles($tr("init.template.apiHelloMessage")),
    {
      relativePath: "models/mod.ts",
      content: modelFileBanner() +
        barrel(['export type { Greeting } from "./greeting.ts";']),
    },
    {
      relativePath: "services/plugin.ts",
      content: servicePluginFile([
        { key: "greeting", className: "GreetingService", file: "greeting.ts" },
      ]),
    },
  ];
}

/** Console 应用：只留空的 models。命令各自执行，不生成 services。 */
export function listConsoleDataLayerFiles(): DataLayerFile[] {
  return [
    {
      relativePath: "models/mod.ts",
      content: `${modelFileBanner()}export {};
`,
    },
  ];
}
