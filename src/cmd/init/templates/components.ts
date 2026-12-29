/**
 * init 生成的路由组件模板：_app、_layout、index、about、user/[id]
 *
 * 页面文案在 services 里。load 从容器取出，组件写入 store，JSX 只读 store。
 * 文案在生成时按当前语言写死，运行时不再走 i18n。
 */

import {
  getAppPropsTypeSnippet,
  getLayoutPropsTypeSnippet,
} from "../helpers.ts";
import type { Engine, InitOptions } from "../types.ts";
import { $tr } from "../../../utils/i18n.ts";

/**
 * 简单示例 Button 组件：单应用放在 components/，多应用放在 common/components/ 共用。
 * 支持 variant：primary / secondary / ghost，与计数器示例样式一致。
 */
export function getButtonTsx(opts: InitOptions): string {
  const isView = opts.engine === "view";
  const attr = isView ? "class" : "className";
  const variantStyles = isView
    ? `const base = "rounded-lg px-4 py-2";
  const styles = {
    primary: "border-0 bg-[#667eea] text-white hover:opacity-90",
    secondary: "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50",
    ghost: "border border-gray-300 bg-gray-100 text-gray-600 hover:bg-gray-200",
  };`
    : `const base = "rounded-lg px-4 py-2";
  const styles = {
    primary: "border-0 bg-[#667eea] text-white hover:opacity-90",
    secondary: "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50",
    ghost: "border border-gray-300 bg-gray-100 text-gray-600 hover:bg-gray-200",
  };`;
  return `/**
 * ${$tr("init.template.buttonComment")}
 */

interface ButtonProps {
  variant?: "primary" | "secondary" | "ghost";
  onClick?: () => void;
  children?: unknown;
}

export function Button({
  variant = "primary",
  onClick,
  children,
}: ButtonProps) {
  ${variantStyles}
  return (
    <button
      type="button"
      ${attr}={\`\${base} \${styles[variant]}\`}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
`;
}

export function getAppTsx(opts: InitOptions): string {
  const titleName = opts.projectName;
  const propsSnippet = getAppPropsTypeSnippet(opts.engine);
  /** View 引擎 JSX 推荐使用 class；Preact/React 使用 className */
  const attr = opts.engine === "view" ? "class" : "className";
  return `/**
 * ${$tr("init.comments.appRootComponent")}
 */

${propsSnippet}
  params?: Record<string, string>;
  query?: Record<string, string>;
  cookies?: Record<string, string>;
  path?: string;
  pathname?: string;
  search?: string;
  url?: string;
  method?: string;
  requestId?: string;
  data?: Record<string, unknown>;
  title?: string;
  description?: string;
}

export default function App({
  children,
  title = "${titleName}",
  description = "${$tr("init.template.appDescription")}",
}: AppProps) {
  return (
    <html lang="en">
      <head>
        <meta charSet="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <meta name="description" content={description} />
        <link rel="icon" href="/assets/favicon.svg" type="image/svg+xml" />
        <title>{title}</title>
      </head>
      <body ${attr}="bg-gray-100 text-gray-900 antialiased">
        <div id="app">{children}</div>
      </body>
    </html>
  );
}
`;
}

function storeHook(engine: Engine): { importLine: string; bind: string } {
  if (engine === "view") {
    return {
      importLine: 'import { useStoreSignal } from "@dreamer/store/view";',
      bind: "const state = useStoreSignal",
    };
  }
  if (engine === "preact") {
    return {
      importLine: 'import { useStore } from "@dreamer/store/preact";',
      bind: "const state = useStore",
    };
  }
  return {
    importLine: 'import { useStore } from "@dreamer/store/react";',
    bind: "const state = useStore",
  };
}

export function getLayoutTsx(opts: InitOptions, _appName?: string): string {
  const accentClass = opts.style === "tailwind"
    ? "text-primary-600 hover:text-primary-700"
    : "text-indigo-600 hover:text-indigo-700";
  const linkClass = opts.style === "tailwind"
    ? "text-gray-600 hover:text-primary-600 transition-colors"
    : "text-gray-600 hover:text-indigo-600 transition-colors";
  const styleComment = opts.style === "unocss"
    ? $tr("init.template.styleUno")
    : opts.style === "tailwind"
    ? $tr("init.template.styleTailwind")
    : $tr("init.template.styleGeneric");
  const hook = storeHook(opts.engine);
  const importAndProps = getLayoutPropsTypeSnippet(opts.engine).replace(
    /\n\}$/,
    "\n  params?: Record<string, string>;\n  query?: Record<string, string>;\n  cookies?: Record<string, string>;\n  path?: string;\n  pathname?: string;\n  search?: string;\n  url?: string;\n  method?: string;\n  requestId?: string;\n  data?: LayoutData;\n}",
  ).replace(
    "\n\n",
    `\n${hook.importLine}
import type { LoadContext } from "@dreamer/dweb";
import type { LayoutData } from "../models/layout.ts";
import type { LayoutService } from "../services/layout.ts";
import { applyLayoutData, layoutStore } from "../stores/layout.ts";

`,
  );
  /** View 引擎 JSX 推荐使用 class，与 index/Button 模板一致 */
  const attr = opts.engine === "view" ? "class" : "className";

  return `/**
 * ${$tr("init.template.layoutComment", { style: styleComment })}
 * load(ctx) runs on the server and returns layout data.
 * The framework gives that return value to the client as props.data.
 * Write data into the store, then render only from the store.
 */

${importAndProps}
export function load(ctx: LoadContext): LayoutData {
  return ctx.container.get<LayoutService>("layout").read();
}

export default function Layout({ children, data }: LayoutProps) {
  applyLayoutData(data);
  ${hook.bind}(layoutStore);
  return (
    <div ${attr}="min-h-screen flex flex-col">
      <header ${attr}="bg-white shadow-sm sticky top-0 z-50">
        <div ${attr}="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav ${attr}="flex items-center justify-between h-16">
            <a
              href="/"
              ${attr}="text-xl font-bold ${accentClass}"
            >
              {state.appName}
            </a>
            <ul ${attr}="flex items-center gap-6 list-none m-0 p-0">
              {state.nav.map((item) => (
                <li key={item.href}>
                  <a href={item.href} ${attr}="${linkClass}">
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>

      <main ${attr}="flex-1">
        <div ${attr}="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {children}
        </div>
      </main>

      <footer ${attr}="bg-gray-800 text-white py-8">
        <div ${attr}="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <p ${attr}="text-gray-400">{state.footer}</p>
        </div>
      </footer>
    </div>
  );
}
`;
}

export function getIndexTsx(opts: InitOptions): string {
  const heroGradient = "bg-linear-to-br from-[#667eea] to-[#764ba2]";
  const featuresHeadingGradient = "bg-linear-to-r from-[#667eea] to-[#764ba2]";
  const isView = opts.engine === "view";
  const attr = isView ? "class" : "className";
  const isMulti = opts.appMode === "multi" && (opts.appNames?.length ?? 0) > 0;
  const buttonImport = isMulti
    ? 'import { Button } from "@common/components/Button.tsx";'
    : 'import { Button } from "../components/Button.tsx";';
  const hook = storeHook(opts.engine);
  const counterBody =
    `      <section ${attr}="mb-10 rounded-xl border border-gray-200 bg-white p-6 shadow-md">
        <h2 ${attr}="mb-4 text-center text-[#667eea]">{state.counterHeading}</h2>
        <p ${attr}="mb-4 text-center text-sm text-gray-500">{state.counterDescription}</p>
        <div ${attr}="flex flex-col items-center justify-center gap-4">
          <span ${attr}="text-2xl font-semibold">count: {state.count}</span>
          <div ${attr}="flex flex-wrap items-center justify-center gap-2">
            <Button variant="primary" onClick={() => state.increment()}>
              {state.incrementLabel}
            </Button>
            <Button variant="secondary" onClick={() => state.decrement()}>
              {state.decrementLabel}
            </Button>
            <Button variant="ghost" onClick={() => state.reset()}>
              {state.resetLabel}
            </Button>
          </div>
        </div>
      </section>`;
  const counterSection = isView
    ? `      {() => (
${counterBody}
      )}`
    : counterBody;

  return `/**
 * ${$tr("init.comments.homePage")}
 * ${$tr("init.comments.homeRoute")}
 * load(ctx) runs on the server. The client receives the result as props.data and writes the store.
 */

import type { LoadContext } from "@dreamer/dweb";
${hook.importLine}
${buttonImport}
import type { HomePageData } from "../models/home.ts";
import type { HomeService } from "../services/home.ts";
import { applyHomePage, homeStore } from "../stores/home.ts";

export function load(ctx: LoadContext): HomePageData {
  return ctx.container.get<HomeService>("home").read();
}

interface HomeProps {
  params?: Record<string, string>;
  query?: Record<string, string>;
  cookies?: Record<string, string>;
  path?: string;
  pathname?: string;
  search?: string;
  url?: string;
  method?: string;
  requestId?: string;
  data?: HomePageData;
}

export default function Home({ data }: HomeProps) {
  applyHomePage(data);
  ${hook.bind}(homeStore);
  return (
    <div ${attr}="py-5">
      <section ${attr}="mb-10 rounded-xl ${heroGradient} px-5 py-15 text-center text-white">
        <h1 ${attr}="mb-4 text-4xl">{state.title}</h1>
        <p ${attr}="text-xl text-white/90">{state.description}</p>
      </section>

      <section ${attr}="mb-10">
        <h2 ${attr}="mb-8 text-center text-2xl font-bold tracking-wide bg-clip-text text-transparent ${featuresHeadingGradient}">{state.featuresHeading}</h2>
        <div ${attr}="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {state.features.map((feature) => (
            <div key={feature.title} ${attr}="rounded-lg bg-white p-6 shadow-md">
              <h3 ${attr}="mb-2.5 text-[#667eea]">{feature.title}</h3>
              <p>{feature.description}</p>
            </div>
          ))}
        </div>
      </section>

${counterSection}
    </div>
  );
}
`;
}

export function getAboutTsx(opts: InitOptions): string {
  const attr = opts.engine === "view" ? "class" : "className";
  const hook = storeHook(opts.engine);
  return `/**
 * ${$tr("init.comments.aboutPage")}
 * ${$tr("init.comments.aboutRoute")}
 * load(ctx) runs on the server. The client receives the result as props.data and writes the store.
 */

import type { LoadContext } from "@dreamer/dweb";
${hook.importLine}
import type { AboutPageData } from "../models/about.ts";
import type { AboutService } from "../services/about.ts";
import { aboutStore, applyAboutPage } from "../stores/about.ts";

export function load(ctx: LoadContext): AboutPageData {
  return ctx.container.get<AboutService>("about").read();
}

interface AboutProps {
  params?: Record<string, string>;
  query?: Record<string, string>;
  cookies?: Record<string, string>;
  path?: string;
  pathname?: string;
  search?: string;
  url?: string;
  method?: string;
  requestId?: string;
  data?: AboutPageData;
}

export default function About({ data }: AboutProps) {
  applyAboutPage(data);
  ${hook.bind}(aboutStore);
  return (
    <div ${attr}="py-5">
      <h1 ${attr}="mb-8 text-3xl font-bold">{state.title}</h1>

      <section ${attr}="rounded-lg bg-white p-8 shadow-md">
        <p ${attr}="mb-6">{state.description}</p>

        <h2 ${attr}="mb-4 mt-6 text-xl font-semibold text-indigo-600">{state.techHeading}</h2>
        <ul ${attr}="ml-5 list-disc space-y-2">
          {state.stack.map((item) => (
            <li key={item.name}>
              <strong>{item.name}</strong> - {item.description}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
`;
}

export function getUserByIdTsx(opts: InitOptions): string {
  const avatarGradient = "bg-linear-to-br from-indigo-500 to-purple-600";
  const attr = opts.engine === "view" ? "class" : "className";
  const hook = storeHook(opts.engine);
  const linkClass =
    "rounded-md bg-gray-100 px-5 py-2.5 text-gray-800 no-underline transition-colors hover:bg-gray-200";
  return `/**
 * ${$tr("init.comments.userDetailPage")}
 * ${$tr("init.comments.dynamicRoute")}
 * load(ctx) runs on the server. The client receives the result as props.data and writes the store.
 */

import type { LoadContext } from "@dreamer/dweb";
${hook.importLine}
import type { UserPageData } from "../../models/user.ts";
import type { UserService } from "../../services/user.ts";
import { applyUserPage, userStore } from "../../stores/user.ts";

export function load(ctx: LoadContext): UserPageData {
  const id = ctx.params.id ?? "";
  return ctx.container.get<UserService>("user").read(id);
}

interface UserProps {
  params?: Record<string, string>;
  query?: Record<string, string>;
  cookies?: Record<string, string>;
  path?: string;
  pathname?: string;
  search?: string;
  url?: string;
  method?: string;
  requestId?: string;
  data?: UserPageData;
}

export default function User({ data }: UserProps) {
  applyUserPage(data);
  ${hook.bind}(userStore);
  const links = (
    <div ${attr}="mt-8 flex flex-wrap gap-4">
      {state.links.map((item) => (
        <a key={item.href} href={item.href} ${attr}="${linkClass}">
          {item.label}
        </a>
      ))}
    </div>
  );

  if (!state.found) {
    return (
      <div ${attr}="py-16 px-5 text-center">
        <h1 ${attr}="mb-4 text-2xl font-bold text-red-500">{state.notFoundTitle}</h1>
        <p ${attr}="mb-4">{state.notFoundDescription}</p>
        <a
          href="/"
          ${attr}="mt-5 inline-block rounded-md bg-blue-600 px-5 py-2.5 text-white no-underline hover:bg-blue-700"
        >
          {state.backLabel}
        </a>
        {links}
      </div>
    );
  }

  return (
    <div ${attr}="py-5">
      <h1 ${attr}="mb-8 text-3xl font-bold">{state.title}</h1>

      <div ${attr}="flex items-center gap-6 rounded-xl bg-white p-8 shadow-md">
        <div ${attr}="flex h-20 w-20 shrink-0 items-center justify-center rounded-full ${avatarGradient} text-3xl font-bold text-white">
          {state.name.charAt(0)}
        </div>
        <div>
          <h2 ${attr}="mb-2 text-2xl font-semibold">{state.name}</h2>
          <p ${attr}="mb-2.5 text-gray-600">{state.email}</p>
          <span ${attr}="inline-block rounded-full bg-indigo-500 px-3 py-1 text-sm text-white">
            {state.role}
          </span>
        </div>
      </div>

      {links}
    </div>
  );
}
`;
}
