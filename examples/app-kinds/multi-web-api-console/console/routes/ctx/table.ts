import type { ConsoleContext } from "@dreamer/dweb";

export const meta = {
  description: "Tables and progress bars",
  actions: {
    run: {
      description:
        "table, keyValueTable, progressBar, progressBarLive, progressBarLiveFinish",
    },
  },
};

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Usage: dweb-cli run ctx/table */
export async function run(ctx: ConsoleContext): Promise<void> {
  const rows = [
    { name: "Ada", kind: "console" },
    { name: "Grace", kind: "api" },
    { name: "Lin", kind: "web" },
  ];

  ctx.title("表格");
  ctx.table(rows);
  ctx.table(
    rows,
    [
      { header: "姓名", align: "left" },
      { header: "种类", align: "left" },
    ],
    { border: true, borderStyle: "rounded", header: true },
  );

  ctx.keyValueTable({
    项目: "multi-web-api-console",
    路由: ctx.name,
    应用: ctx.config.name ?? "console",
  }, { border: true, borderStyle: "rounded" });

  ctx.title("边框、对齐、格式化");
  ctx.table(
    rows,
    [
      { header: "姓名", align: "left", width: 8 },
      { header: "种类", align: "center" },
    ],
    { border: true, borderStyle: "double", header: true },
  );
  ctx.table(
    [
      { name: "Ada", n: 3 },
      { name: "Lin", n: 12 },
    ],
    [
      { header: "name", align: "left" },
      {
        header: "n",
        align: "right",
        formatter: (value: unknown) => {
          const n = Number(value);
          return Number.isFinite(n)
            ? String(n).padStart(2, "0")
            : String(value ?? "");
        },
      },
    ],
    { border: true, borderStyle: "single" },
  );
  ctx.info("无边框、无表头");
  ctx.table(rows, undefined, { border: false, header: false });
  ctx.info("空表");
  ctx.table([]);
  ctx.table(
    [{ name: ctx.colorize("Ada", "green"), kind: "console" }],
    [
      { header: "姓名", align: "left" },
      { header: "种类", align: "left" },
    ],
    { border: true, borderStyle: "rounded" },
  );

  ctx.title("进度");
  for (const current of [0, 50, 100]) {
    ctx.progressBar(current, 100, 24, "batch");
  }

  for (let current = 0; current <= 100; current += 20) {
    ctx.progressBarLive(current, 100, 24, "live");
    await wait(80);
  }
  ctx.progressBarLiveFinish();
  ctx.success("进度结束");
}
