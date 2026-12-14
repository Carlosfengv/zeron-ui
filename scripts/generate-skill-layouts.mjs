import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { build } from "esbuild";

const target = new URL("../.agents/skills/zeron-page-builder/references/layout-starters.md", import.meta.url);

export function renderLayoutStarters(layoutStarters) {
  const sections = layoutStarters.map(({ id, title, href, code }) =>
    [`## ${id}`, "", `${title.zh} / ${title.en} · \`${href}\``, "",
      ...(id === "resource-detail-skeleton" ? ["管理详情优先用 [ResourceDetailPage 模板](page-templates.md#resource-detail)。下面仅示范明确选择的通用布局。", ""] : []),
      "```tsx", code, "```"].join("\n"));
  return [
    "# Zeron UI layout starters",
    "Generated from docs/catalog/layout-starters.ts by scripts/generate-skill-layouts.mjs.",
    "按选择的 ID 读取对应段落。先查看 [布局验收](layout-acceptance.md) 的宿主边界。代码中的导入别名按实际安装路径替换，业务槽位传入真实内容。已有外壳只取缺少的内层，已有 PageContent 时检查 embedded 适配。独立应用需有主题、图标等项目所需的 provider。",
    "先选[页面模板](page-templates.md)和[身份范围](shell-context.md)。侧栏 account、projectContext 是接收 compact 的渲染函数，分别传入 UserAccount 和授权菜单。compact 时切换器用当前对象头像触发，手机完整显示。已有外壳复用其入口。广场和广场详情以完整页面替换顶栏骨架的默认主区。",
    ...sections,
  ].join("\n\n") + "\n";
}

async function loadStarters() {
  const temporary = await mkdtemp(resolve(tmpdir(), "zeron-layouts-"));
  try {
    const outfile = resolve(temporary, "starters.mjs");
    const source = fileURLToPath(new URL("../docs/catalog/layout-starters.ts", import.meta.url));
    await build({ entryPoints: [source], outfile, bundle: true, platform: "node", format: "esm", logLevel: "silent" });
    return (await import(pathToFileURL(outfile).href)).layoutStarters;
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const body = renderLayoutStarters(await loadStarters());
  if (process.argv.includes("--check")) {
    if (await readFile(target, "utf8") !== body) throw new Error("Run node scripts/generate-skill-layouts.mjs to sync the Skill with the documentation.");
  } else {
    await writeFile(target, body);
  }
}
