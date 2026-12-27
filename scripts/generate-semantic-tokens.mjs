import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { interFontPreload } from "../app/site-font.mjs";
import {
  colorTokens,
  foregroundColorTokens,
  fillColorTokens,
  boundaryColorTokens,
  overlayColorTokens,
  supportColorTokens,
  componentColorTokens,
  surfaceTokens,
  opacityTokens,
  shadowSupportTokens,
  shadowTokens,
  typographyTokens,
  motionTokens,
  motionDurationTokens,
  borderWidthTokens,
  fontTokens,
  controlHeightTokens,
  badgeHeightTokens,
  layerTokens,
  semanticTokens,
} from "../packages/ui/src/tokens/semantic-tokens.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const GLOBALS_PATH = `${ROOT}/app/globals.css`;
const REGISTRY_PATH = `${ROOT}/packages/ui/registry.json`;
const DOC_PATH = `${ROOT}/SEMANTIC-TOKENS.md`;
const TOKEN_PACKAGE_CSS_PATH = `${ROOT}/packages/tokens/tokens.css`;
const TOKEN_PACKAGE_JS_PATH = `${ROOT}/packages/tokens/index.mjs`;
const SPRINGS_PATH = `${ROOT}/packages/ui/src/system/springs.ts`;
const MERGE_TOKENS_PATH = `${ROOT}/packages/ui/src/system/tailwind-merge-tokens.ts`;
const START = "/* BEGIN GENERATED SEMANTIC TOKENS — DO NOT EDIT */";
const END = "/* END GENERATED SEMANTIC TOKENS */";
const concentricBorderRadius = "max(0px, calc(var(--concentric-outer, var(--radius-xl)) - var(--concentric-pad, var(--spacing))))";

const indentLines = (value, spaces = 2) =>
  value.split("\n").map((line) => `${" ".repeat(spaces)}${line}`).join("\n");

const cssDeclaration = (name, value) => `--${name}: ${value};`;
const schemeColor = ({ light, dark }) => light === dark ? light : `light-dark(${light}, ${dark})`;
const semanticColorTokens = [...colorTokens, ...supportColorTokens, ...componentColorTokens];
const contrastMedia = "@media (prefers-contrast: more)";
const contrastSelector = ":root, .light, .dark";
const contrastVariables = Object.fromEntries(semanticColorTokens
  .filter((token) => token.moreContrast)
  .map(({ name, moreContrast }) => [`--${name}`, schemeColor(moreContrast)]));
const opacityVariables = Object.fromEntries(opacityTokens.flatMap(({ name, light, dark }) => [
  [`opacity-${name}-light`, light],
  [`opacity-${name}-dark`, dark],
]));

function shadowVariables(mode) {
  return Object.fromEntries(shadowTokens.map((token) => [`--shadow-${token.name}`, token[mode]]));
}

export function registryCssVars() {
  const theme = {
    "font-sans": "var(--font-family-sans)",
    // The pinned Registry installer adds a shadcn base layer even for custom
    // themes. Keep its utilities backed by Zeron's light/dark semantic roles.
    "color-background": "var(--surface-base)",
    "color-foreground": "var(--fg-default)",
    "color-ring": "var(--focus-ring)",
    "radius-concentric": concentricBorderRadius,
  };
  const light = {
    "font-family-sans": fontTokens.family,
  };
  const dark = {
    "font-family-sans": fontTokens.family,
  };

  // Publish the same color pairs in both blocks so reinstalling the theme
  // replaces the older per-mode declarations in an existing stylesheet.
  for (const token of semanticColorTokens) {
    theme[`color-${token.utility ?? token.name}`] = `var(--${token.name})`;
    light[token.name] = dark[token.name] = schemeColor(token);
  }

  for (const token of surfaceTokens) {
    const name = `surface-${token.name}`;
    theme[`color-${name}`] = `var(--${name})`;
    light[name] = dark[name] = schemeColor(token);
  }
  Object.assign(light, opacityVariables, shadowSupportTokens);
  Object.assign(dark, opacityVariables, shadowSupportTokens);
  for (const token of shadowTokens) {
    theme[`shadow-${token.name}`] = `var(--shadow-${token.name})`;
    light[`shadow-${token.name}`] = token.light;
    dark[`shadow-${token.name}`] = token.dark;
  }

  for (const token of typographyTokens) {
    theme[`text-${token.name}`] = `var(--font-size-${token.name})`;
    theme[`text-${token.name}--line-height`] = `var(--line-height-${token.name})`;
    for (const target of [light, dark]) {
      target[`font-size-${token.name}`] = token.size;
      target[`line-height-${token.name}`] = token.lineHeight;
    }
  }
  for (const token of motionDurationTokens) {
    theme[`transition-duration-${token.name}`] = `var(--motion-duration-${token.name})`;
    light[`motion-duration-${token.name}`] = token.value;
    dark[`motion-duration-${token.name}`] = token.value;
  }
  for (const token of borderWidthTokens) {
    theme[`border-width-${token.name}`] = token.value;
    light[`border-width-${token.name}`] = token.value;
    dark[`border-width-${token.name}`] = token.value;
  }
  for (const token of controlHeightTokens) {
    theme[`spacing-control-${token.name}`] = `var(--control-height-${token.name})`;
    light[`control-height-${token.name}`] = token.value;
    dark[`control-height-${token.name}`] = token.value;
  }
  for (const token of badgeHeightTokens) {
    theme[`spacing-badge-${token.name}`] = `var(--badge-height-${token.name})`;
    light[`badge-height-${token.name}`] = token.value;
    dark[`badge-height-${token.name}`] = token.value;
  }

  for (const token of layerTokens) {
    light[`layer-${token.name}`] = String(token.value);
    dark[`layer-${token.name}`] = String(token.value);
  }

  return { theme, light, dark };
}

const concentricRadiusRules = [
  [".concentric-lg", { "--concentric-outer": "var(--radius-lg)", "--concentric-pad": "var(--spacing)" }],
  [".concentric-xl", { "--concentric-outer": "var(--radius-xl)", "--concentric-pad": "var(--spacing)" }],
  [".concentric-2xl", { "--concentric-outer": "var(--radius-2xl)", "--concentric-pad": "var(--spacing)" }],
  [".rounded-concentric", { "border-radius": concentricBorderRadius }],
];

function renderConcentricUtilityCss() {
  return concentricRadiusRules
    .map(([selector, props]) => {
      const body = Object.entries(props).map(([k, v]) => `${k}: ${v};`).join(" ");
      return `${selector} { ${body} }`;
    })
    .join("\n");
}

export function registryCssRules() {
  const systemRoot = ":root:where(:not(.light, .dark))";
  return Object.fromEntries([
    [systemRoot, { "color-scheme": "light dark" }],
    [".light", { "color-scheme": "light", ...shadowVariables("light") }],
    [".dark", { "color-scheme": "dark" }],
    ["@media (prefers-color-scheme: dark)", { [systemRoot]: shadowVariables("dark") }],
    [contrastMedia, { [contrastSelector]: contrastVariables }],
    ...layerTokens.map((token) => [`.z-${token.name}`, { "z-index": `var(--layer-${token.name})` }]),
    ...concentricRadiusRules,
  ]);
}

export function renderTailwindMergeTokensModule() {
  const heightTokenNames = [
    ...controlHeightTokens.map(({ name }) => `control-${name}`),
    ...badgeHeightTokens.map(({ name }) => `badge-${name}`),
  ];
  return `// Generated by scripts/generate-semantic-tokens.mjs. Do not edit.\n` +
    `export const mergeBorderWidthTokenNames = ${JSON.stringify(borderWidthTokens.map(({ name }) => name))} as const;\n` +
    `export const mergeHeightTokenNames = ${JSON.stringify(heightTokenNames)} as const;\n` +
    `export const mergeMotionDurationTokenNames = ${JSON.stringify(motionDurationTokens.map(({ name }) => name))} as const;\n` +
    `export const mergeTypographyTokenNames = ${JSON.stringify(typographyTokens.map(({ name }) => name))} as const;\n`;
}

function renderThemeDeclarations() {
  const vars = registryCssVars().theme;
  return Object.entries(vars).map(([name, value]) => cssDeclaration(name, value)).join("\n");
}

function renderRootDeclarations() {
  const lines = [];
  for (const token of surfaceTokens) {
    lines.push(cssDeclaration(`surface-${token.name}`, schemeColor(token)));
  }
  for (const [name, value] of Object.entries(opacityVariables)) {
    lines.push(cssDeclaration(name, value));
  }
  for (const token of semanticColorTokens) {
    lines.push(cssDeclaration(token.name, schemeColor(token)));
  }
  for (const [name, value] of Object.entries(shadowSupportTokens)) {
    lines.push(cssDeclaration(name, value));
  }
  for (const token of shadowTokens) {
    lines.push(cssDeclaration(`shadow-light-${token.name}`, token.light));
    lines.push(cssDeclaration(`shadow-dark-${token.name}`, token.dark));
    lines.push(cssDeclaration(`shadow-${token.name}`, `var(--shadow-light-${token.name})`));
  }

  lines.push(cssDeclaration("font-family-sans", fontTokens.family));
  for (const token of typographyTokens) {
    lines.push(cssDeclaration(`font-size-${token.name}`, token.size));
    lines.push(cssDeclaration(`line-height-${token.name}`, token.lineHeight));
  }
  for (const token of motionDurationTokens) lines.push(cssDeclaration(`motion-duration-${token.name}`, token.value));
  for (const token of borderWidthTokens) lines.push(cssDeclaration(`border-width-${token.name}`, token.value));
  for (const token of controlHeightTokens) lines.push(cssDeclaration(`control-height-${token.name}`, token.value));
  for (const token of badgeHeightTokens) lines.push(cssDeclaration(`badge-height-${token.name}`, token.value));
  for (const token of layerTokens) lines.push(cssDeclaration(`layer-${token.name}`, token.value));
  return lines.join("\n");
}

function renderModeSelection(mode) {
  return [
    ...shadowTokens.map((token) =>
      cssDeclaration(`shadow-${token.name}`, `var(--shadow-${mode}-${token.name})`)
    ),
  ].join("\n");
}

function renderContrastOverrides() {
  const declarations = Object.entries(contrastVariables).map(([name, value]) => `${name}: ${value};`);
  return `${contrastMedia} {
  ${contrastSelector} {
${indentLines(declarations.join("\n"), 4)}
  }
}`;
}

export function renderGlobalsBlock() {
  const layerClasses = layerTokens
    .map((token) => `.z-${token.name} { z-index: var(--layer-${token.name}); }`)
    .join("\n");
  return `${START}
/* Generated from packages/ui/src/tokens/semantic-tokens.mjs by scripts/generate-semantic-tokens.mjs. */

@custom-variant dark (&:is(.dark *));

@font-face {
  font-family: "Inter";
  src: url("${interFontPreload.href}") format("woff2");
  font-weight: 100 900;
  font-display: swap;
}

:root { color-scheme: light dark; }

:root,
.light,
.dark {
${indentLines(renderRootDeclarations())}
}

@media (prefers-color-scheme: dark) {
  :root:not(.light) {
${indentLines(renderModeSelection("dark"), 4)}
  }
}

.light {
  color-scheme: light;
${indentLines(renderModeSelection("light"))}
}

.dark {
  color-scheme: dark;
${indentLines(renderModeSelection("dark"))}
}

${renderContrastOverrides()}

@theme inline {
${indentLines(renderThemeDeclarations())}

  /* Reserved for the canonical-shadcn comparison page only. */
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
}

@layer utilities {
${indentLines(layerClasses)}
${indentLines(renderConcentricUtilityCss())}
}
${END}`;
}

/**
 * The standalone package intentionally excludes the application's @font-face
 * declaration. A consuming app owns its font files, while this package only
 * supplies the semantic token contract and optional Tailwind theme mapping.
 */
export function renderTokenPackageCss() {
  const layerClasses = layerTokens
    .map((token) => `.z-${token.name} { z-index: var(--layer-${token.name}); }`)
    .join("\n");

  return `/* Generated from packages/ui/src/tokens/semantic-tokens.mjs. Do not edit. */
@custom-variant dark (&:is(.dark *));

:root { color-scheme: light dark; }

:root,
.light,
.dark {
${indentLines(renderRootDeclarations())}
}

@media (prefers-color-scheme: dark) {
  :root:not(.light) {
${indentLines(renderModeSelection("dark"), 4)}
  }
}

.light {
  color-scheme: light;
${indentLines(renderModeSelection("light"))}
}

.dark {
  color-scheme: dark;
${indentLines(renderModeSelection("dark"))}
}

${renderContrastOverrides()}

@theme inline {
${indentLines(renderThemeDeclarations())}
}

@layer utilities {
${indentLines(layerClasses)}
${indentLines(renderConcentricUtilityCss())}
}
`;
}

export function renderTokenPackageModule() {
  const data = JSON.stringify(semanticTokens, null, 2);
  return `// Generated from packages/ui/src/tokens/semantic-tokens.mjs. Do not edit.\n\nconst tokenData = ${data};\n\nexport const colors = tokenData.colors;\nexport const foregroundColorTokens = tokenData.foregrounds;\nexport const fillColorTokens = tokenData.fills;\nexport const boundaryColorTokens = tokenData.boundaries;\nexport const overlayColorTokens = tokenData.overlays;\nexport const supportColorTokens = tokenData.supportColors;\nexport const componentColorTokens = tokenData.componentColors;\nexport const surfaceTokens = tokenData.surfaces;\nexport const shadowTokens = tokenData.shadows;\nexport const typographyTokens = tokenData.typography;\nexport const motionDurationTokens = tokenData.motionDurations;\nexport const borderWidthTokens = tokenData.borderWidths;\nexport const fontTokens = tokenData.fonts;\nexport const controlHeightTokens = tokenData.controlHeights;\nexport const badgeHeightTokens = tokenData.badgeHeights;\nexport const layerTokens = tokenData.layers;\nexport const semanticTokens = tokenData;\n\nexport default semanticTokens;\n`;
}

/** Generates the public Framer Motion helper from the canonical motion tiers. */
export function renderSpringsModule() {
  const tiers = motionTokens.map((tier) => `  ${tier.name}: {
    type: "spring" as const,
    duration: ${tier.enterMs / 1000},
    bounce: ${tier.bounce},
    exit: { duration: ${tier.exitMs / 1000} },
  },`).join("\n");

  return `// Generated from packages/ui/src/tokens/semantic-tokens.mjs. Do not edit.
// CSS duration utilities and these Framer Motion tiers share one source.
// Use spring.<tier> for entry and spring.<tier>.exit for dismissal.

export const spring = {
${tiers}
} as const;

// Fallback delay (ms) for deferred-unmount timers. The safety buffer keeps a
// throttled/background tab from leaving an exited portal mounted forever.
export const exitFallbackMs = (tier: { exit: { duration: number } }) =>
  Math.round(tier.exit.duration * 1000) + 100;
`;
}

const table = (headers, rows) => [
  `| ${headers.join(" | ")} |`,
  `| ${headers.map(() => "---").join(" | ")} |`,
  ...rows.map((row) => `| ${row.join(" | ")} |`),
].join("\n");

export function renderDocumentation() {
  const tokenRows = (tokens) => tokens.map((t) => [
    `\`--${t.name}\``, `\`${t.light}\``, `\`${t.dark}\``, `${t.classification.channel} / ${t.classification.intent}`, t.usage,
  ]);
  const foregroundRows = tokenRows(foregroundColorTokens);
  const fillRows = tokenRows(fillColorTokens);
  const boundaryRows = tokenRows(boundaryColorTokens);
  const overlayRows = tokenRows(overlayColorTokens);
  const supportRows = tokenRows(supportColorTokens);
  const componentRows = componentColorTokens.map((t) => [
    `\`--${t.name}\``, `\`bg-${t.utility ?? t.name}\``, `\`${t.light}\``, `\`${t.dark}\``, t.usage,
  ]);
  const surfaceRows = surfaceTokens.map((t) => [
    `\`--surface-${t.name}\``, `\`bg-surface-${t.name}\``, `\`${t.light}\``, `\`${t.dark}\``, t.usage,
  ]);
  const opacityRows = opacityTokens.map((t) => [
    `\`--opacity-${t.name}-light\` / \`--opacity-${t.name}-dark\``, `\`${t.light}\``, `\`${t.dark}\``, t.usage,
  ]);
  const typeRows = typographyTokens.map((t) => [
    `\`text-${t.name}\``, `\`--font-size-${t.name}\``, `${t.px}px / ${t.linePx}px`, t.usage,
  ]);
  const motionRows = motionDurationTokens.map((t) => [
    `\`--motion-duration-${t.name}\``, `\`duration-${t.name}\``, t.value, t.usage,
  ]);
  const borderWidthRows = borderWidthTokens.map((t) => [
    `\`--border-width-${t.name}\``, `\`border-${t.name}\``, t.value, t.usage,
  ]);
  const controlRows = controlHeightTokens.map((t) => [
    `\`--control-height-${t.name}\``, `\`h-control-${t.name}\``, `${t.px}px`, t.usage,
  ]);
  const badgeRows = badgeHeightTokens.map((t) => [
    `\`--badge-height-${t.name}\``, `\`h-badge-${t.name}\``, `${t.px}px`, t.usage,
  ]);
  const shadowRows = shadowTokens.map((t) => [
    `\`--shadow-${t.name}\``, `\`shadow-${t.name}\``, t.usage,
  ]);
  const layerRows = layerTokens.map((t) => [
    `\`--layer-${t.name}\``, `\`z-${t.name}\``, String(t.value), t.usage,
  ]);

  return `# Zeron Design 语义设计令牌（Semantic Tokens）

> 本文档由 \`packages/ui/src/tokens/semantic-tokens.mjs\` 自动生成。请勿直接修改本文档、\`app/globals.css\` 的生成区块或 \`packages/ui/registry.json\` 的主题数据。

## 阅读约定

- 本文使用“设计令牌”指代 Design Token，使用“承载面”指代 Surface。
- CSS 变量、Tailwind 类名和组件 API 均保留英文原名，便于设计与研发逐项对照。
- 浅色与深色模式分别对应表格中的 \`Light\` 与 \`Dark\`；数值是实现基准，语义角色才是组件选择令牌的依据。

## 设计原则

1. 组件只引用语义角色，不直接引用品牌色值或孤立的像素值。
2. CSS 变量是运行时主题 API；Tailwind 类是组件实现 API。
3. 浅色与深色模式只改变设计令牌的值，不改变组件结构。
4. 需要增加新的视觉角色时，应新增设计令牌；不要为了复用某个数值而误用已有角色。
5. \`surfaces\` 保留为组件注册表的主题安装名；其内容已覆盖完整的语义设计令牌，以兼容现有安装地址。
6. 颜色设计令牌必须提供明确的浅色与深色绝对值；不要在 CSS 运行时混合语义颜色。

## Reference 与 Semantic

\`packages/ui/src/tokens/reference-colors.mjs\` 是内部参考调色板：它只提供中性色、Danger 和 Warning 的可复用色阶，
不生成 CSS 变量、Tailwind 颜色或组件 API。组件只能消费本文件列出的语义角色，例如
\`text-fg-danger\`、\`bg-danger-surface\` 和 \`border-danger-border\`，不能引用 \`neutral.500\`、
\`danger.500\` 等参考色阶。这样可以在不改变组件含义的前提下调整具体配方。

## 修改与生成

\`\`\`bash
# 1. 修改唯一源
packages/ui/src/tokens/semantic-tokens.mjs

# 2. 生成 CSS、组件注册表、运行时圆角数据和本文档
pnpm tokens:build

# 3. 生成可安装的 public/r 产物
pnpm registry:build

# 4. 验证没有漂移
pnpm tokens:check
\`\`\`

## 作为项目依赖使用

\`@zeron/tokens\` 是独立的、可发布的 token 包；只需要令牌时无需通过 CLI 安装组件。

\`\`\`bash
pnpm add @zeron/tokens
# 或 npm install @zeron/tokens
\`\`\`

在全局 CSS 入口导入 CSS 变量和 Tailwind v4 的语义工具类映射：

\`\`\`css
@import "@zeron/tokens/styles.css";
\`\`\`

导入后可直接使用 \`var(--surface-base)\`、\`var(--fg-default)\` 等运行时变量；在 Tailwind v4
项目中也可使用 \`bg-surface-base\`、\`text-fg-default\` 等语义类。包不包含字体文件，消费项目应自行加载字体。

JavaScript 和 TypeScript 使用方可读取同一份 token 元数据：

\`\`\`ts
import { semanticTokens, surfaceTokens } from "@zeron/tokens";
\`\`\`

\`semanticTokens\` 适用于主题编辑器、设计令牌检查和其他构建工具；它的名称与 CSS 入口保持一致。

## 前景颜色

${table(["CSS 令牌", "浅色", "深色", "分类", "用途"], foregroundRows)}

- \`fg-default / muted / subtle\` 表达前景的强调程度，不由字号决定。
- \`fg-brand / fg-danger\` 用于普通承载面上的彩色文字和图标，不能直接复用填充色。
- \`fg-on-*\` 中的 \`on\` 表示背景配对关系，只能与名称对应的高强调填充共同使用。
- 完整控件禁用时使用组件级 \`opacity-50\`。

\`fg\` 是 Foreground（前景）的缩写，同时覆盖文字和继承 \`currentColor\` 的图标。\`fg-brand\` 表示
“普通承载面上的品牌色前景”，\`fg-on-brand\` 表示“品牌色填充上的对比前景”；两者不能互换。
设计端使用 \`color/fg/default\`、\`color/fg/on/brand\` 路径，研发端对应
\`--fg-default\`、\`--fg-on-brand\` 和 \`text-fg-*\` Tailwind 类。

浅色与深色模式下的 Default、Muted、Subtle 均须在五级承载面上达到普通文字 4.5:1 的最低对比度。

## 填充颜色

${table(["CSS 令牌", "浅色", "深色", "分类", "用途"], fillRows)}

合法的高对比填充配对：

\`\`\`text
primary-action     + fg-on-primary-action
neutral-action     + fg-on-neutral-action
destructive-action + fg-on-destructive-action
secondary-action   + fg-default
brand               + fg-on-brand
destructive         + fg-on-danger
inverse-background  + fg-on-inverse
\`\`\`

状态信息不使用高强调操作填充：错误状态组合 \`danger-surface + fg-danger + danger-border\`；
警告状态组合 \`warning-surface + fg-warning + warning-border\`；成功状态组合
\`success-surface + fg-success + success-border\`。

Alert 的 info、warning、danger 状态使用独立的 \`alert-*-surface\` 背景，浅色映射到参考色板
100 档，深色映射到 950 档；非 default 状态的边框使用对应状态边界，透明度为 0.35。
大面积异常容器使用 \`danger-surface-subtle\` 或 \`warning-surface-subtle\`，浅色为 50 档，
深色为 950 档。两类背景保留不同的浅色强调层级，普通 \`*-surface\` 仍供嵌套状态内容使用。

\`brand\` 与 \`focus-ring\` 是两个独立语义。运行时修改品牌色不得同时修改焦点环。
自定义品牌色时，必须同时覆盖品牌表达配色包
\`brand / brand-hover / brand-active / fg-on-brand / fg-brand\` 与主要操作配色包
\`primary-action / primary-action-hover / primary-action-active / fg-on-primary-action\`；
运行时派生结果也必须写入绝对十六进制颜色，不依赖浏览器混色。

## 边界颜色

${table(["CSS 令牌", "浅色", "深色", "分类", "用途"], boundaryRows)}

- 表单和选择控件使用 \`input / input-hover\`。系统启用增强对比度（\`prefers-contrast: more\`）时，这两种边框色与各层背景的对比度均至少为 3:1。
- 卡片、分隔线和普通容器使用 \`border\`；更轻的紧凑边界使用 \`border-subtle\`。
- 无效状态使用 \`danger-border\`；警告状态使用 \`warning-border\`；成功状态使用 \`success-border\`；焦点环始终使用独立的 \`focus-ring\` 语义。

## 叠加颜色（Overlay）

${table(["CSS 令牌", "浅色", "深色", "分类", "用途"], overlayRows)}

\`hover\` 表示悬停或预高亮；\`active\` 表示按下、拖拽或展开；\`selection\` 表示持久选择。三者不得混用。

滚动条使用 \`scrollbar-thumb / hover / active\` 三个支持色，保证原生和自定义滚动条共享相同的状态配方。

## 支持颜色

${table(["CSS 令牌", "浅色", "深色", "分类", "用途"], supportRows)}

## 组件颜色

${table(["CSS 令牌", "Tailwind", "浅色", "深色", "用途"], componentRows)}

组件颜色是稳定的组件配方，不是新的承载面层级。Card 默认使用 \`bg-card\`，其值由
\`--card-background\` 提供；需要特殊承载关系时，调用方仍可用明确的 \`bg-surface-*\` 类覆盖。

## 承载面（Surface）

${table(["CSS 令牌", "Tailwind", "浅色", "深色", "用途"], surfaceRows)}

### 承载面的命名与层级决策

以上视觉角色构成承载面 API。运行时、CSS、Tailwind、组件注册表、
文档和组件源码均不再发布或引用数字化的承载面层级。嵌套关系由语义角色顺序计算，不需要暴露中间插值层。

#### 为什么不使用 Card、Dialog 等组件名称作为基础承载面名称

组件类型不等于视觉高度。同一个卡片可以位于页面、弹出框或对话框内；同一个下拉菜单
也可能从页面或模态内容中打开。固定的 \`--surface-card\` 或 \`--surface-dialog\` 无法正确表达
这些嵌套关系，暗色模式下还可能让子容器比父容器更暗，产生错误的下沉感。

#### 相对层级规则

- 页面默认从 \`surface-base\` 开始。
- 静态容器优先使用 \`surface-raised\`；没有视觉抬升需求时，继续继承父级承载面。
- 输入框、表格和代码区使用 \`surface-floating\` 作为内嵌底色。名称沿用现有主题 API。
- 下拉菜单、选择器和弹出框以 \`surface-popup\` 为最低角色；位于模态承载面中时解析为
  \`surface-top\`，避免与父级融合。
- 对话框、抽屉和侧滑面板使用 \`surface-overlay\`；其内部弹层可提升至 \`surface-top\`。
- \`surface-top\` 是上限，不用于通过“再升一级”修复结构或遮挡问题。
- 不支持无限嵌套；超过 5 个可感知层级通常意味着交互架构需要简化。

#### 分离承载面、阴影与 z-index

三者表达不同维度，不应通过相同编号强制绑定：

| 维度 | 回答的问题 | 推荐语义 |
| --- | --- | --- |
| 承载面 | 容器相对于其承载环境处于什么视觉高度 | \`base / floating / raised / popup / overlay / top\` |
| 阴影 | 元素需要多强的边缘与空间分离感 | \`raised / floating / overlay\` |
| z-index | 元素在浏览器堆叠上下文中的绘制顺序是什么 | 继续使用现有层级令牌 |

嵌套的下拉菜单可以使用 \`surface-top\` 背景，同时继续使用 \`shadow-floating\`。背景随承载面
变化，不代表阴影必须不断增强。\`Elevated\` 独立接受语义化的阴影角色，背景承载面和
空间分离强度不会被同一个编号绑死。

## 不透明度

图表在描边颜色中使用 \`light-dark()\` 选择透明度，以跟随图表容器的 \`color-scheme\`。

${table(["CSS 令牌", "浅色", "深色", "用途"], opacityRows)}

## 字号与行高

${table(["Tailwind", "CSS 令牌", "字号 / 行高", "用途"], typeRows)}

字号和行高成对发布；组件优先使用 \`text-body\` 这类语义类，不再使用任意像素字号工具类。字体族为 \`font-sans\`。

### 字重

| 实现工具类 | Tailwind 默认值 | 推荐用途 |
| --- | ---: | --- |
| \`font-normal\` | 400 | 默认正文、未选中标签和输入值 |
| \`font-medium\` | 500 | 控件标签、徽标、工具提示和轻度强调 |
| \`font-semibold\` | 600 | 标题、选中项、展开项和重要标签 |
| \`font-bold\` | 700 | 页面主标题和少量强强调内容 |

字重直接使用 Tailwind 原生类，不发布 \`typography/font-weight/*\` 设计令牌、\`--type-weight-*\` CSS 变量或运行时辅助函数。以上数值是 Zeron 默认主题；消费项目显式覆盖 Tailwind \`--font-weight-*\` 时，组件将跟随宿主主题。

## 动效时长

${table(["CSS 令牌", "Tailwind", "时长", "用途"], motionRows)}

CSS transition 使用以上时长层级；Framer Motion 使用同名的 \`spring\` tier，或从该 tier 派生的退出时长。组件不得直接写入通用时长数值；描边路径等特殊微动效可在组件内保留独立时长。

## 边框宽度

${table(["CSS 令牌", "Tailwind", "值", "用途"], borderWidthRows)}

\`hairline\` 用于细分隔线与轻量边界，并支持 \`border-t-hairline\`、\`border-x-hairline\` 等 Tailwind 方向变体。普通控件边框、强调边框和焦点指示器继续使用其既有宽度。

## 间距

### 间距策略决策

项目不提供运行时密度切换、间距主题或品牌级缩放，因此普通布局间距直接使用 Tailwind CSS
默认间距刻度，不再为相同数值维护第二套语义别名。Tailwind 的间距刻度本身就是
统一的设计刻度；使用 \`gap-4\`、\`px-3\` 并不等于使用无约束的原始像素值。

项目不发布普通间距设计令牌、\`--space-*\` CSS 变量或自定义间距工具类。
组件直接使用宿主 Tailwind 主题的原生刻度。

| Tailwind 刻度 | 默认值 | 示例 |
| --- | --- | --- |
| \`1\` | 4px | \`gap-1\` / \`p-1\` |
| \`2\` | 8px | \`gap-2\` / \`p-2\` |
| \`3\` | 12px | \`gap-3\` / \`px-3\` |
| \`4\` | 16px | \`gap-4\` / \`px-4\` |
| \`5\` | 20px | \`gap-5\` / \`px-5\` |
| \`6\` | 24px | \`gap-6\` / \`px-6\` |
| \`8\` | 32px | \`gap-8\` / \`px-8\` |
| \`12\` | 48px | \`gap-12\` / \`py-12\` |
| \`16\` | 64px | \`gap-16\` / \`py-16\` |

#### 使用规则

- Flex、Grid 布局和组件内部同级元素的间距优先使用 \`gap-*\`。
- 容器内边距直接使用 \`p-*\`、\`px-*\`、\`py-*\`。
- 页面边距使用响应式组合，例如 \`px-4 md:px-6 lg:px-8\`，而不是专用的页面边距令牌。
- \`space-x-*\` / \`space-y-*\` 只用于简单、不会换行的线性文档流；复杂布局优先使用 \`gap-*\`。
- 避免任意值，例如可以使用 \`gap-3\` 时不要使用 \`gap-[12px]\`。
- 控件高度、字号、承载面和层级仍属于跨组件设计契约，应继续使用语义设计令牌。

推荐示例：

\`\`\`tsx
<main className="px-4 py-8 md:px-6 lg:px-8">
  <section className="grid gap-4 lg:gap-6">...</section>
</main>
\`\`\`

## 控件高度

${table(["CSS 令牌", "Tailwind", "值", "用途"], controlRows)}

图标按钮和文字按钮应共享同一高度令牌。图标按钮的宽度可复用同一控件尺寸，例如 \`w-control-sm\`。

## 徽标高度

${table(["CSS 令牌", "Tailwind", "值", "用途"], badgeRows)}

Badge 不借用 Control Height。\`h-badge-*\` 只用于状态标签等非标准交互控件。

## 圆角

组件直接使用 Tailwind 原生圆角刻度，不发布自定义 Radius Token 或运行时 Shape Provider。

| Tailwind | 默认值 | 用途 |
| --- | --- | --- |
| \`rounded-sm\` | 4px | 微控件：Checkbox (16px)、Kbd、Badge sm、行内链接 |
| \`rounded-md\` | 6px | 紧凑控件：Button/Input/Select xs/sm、Badge md/lg、Tooltip、Toast 图标底 |
| \`rounded-lg\` | 8px | 常规交互控件：Button/Input/Select md/lg/xl、Textarea、InlineNotice 外框 |
| \`rounded-xl\` | 12px | 卡片、浮层面板、菜单组、对话框、Alert、Table bordered、PageContent |
| \`rounded-2xl\` | 16px | 外层包裹容器：Container 外框 |
| \`rounded-full\` | 完全圆角 | Avatar、Radio、Switch、Slider 圆形滑块、状态圆点 |

### 动态同心圆角（Concentric Radius）

嵌套容器严格遵守 $R_{\\text{inner}} = \\max(0,\\; R_{\\text{outer}} - \\text{padding})$。外层容器通过 \`concentric-lg\` / \`concentric-xl\` / \`concentric-2xl\` 声明当前外圆角基准，内层元素使用 \`rounded-concentric\` 由纯 CSS \`calc()\` 动态派生内圆角——即使宿主覆盖 Tailwind \`--radius-*\` 主题刻度（例如直角或大圆角主题），内外圆角依然保持精确同心且不会产生负值：

| 外层工具类 | 内层工具类 | 默认计算（\`p-1\` = 4px） | 典型组件 |
| --- | --- | --- | --- |
| \`concentric-2xl\` | \`rounded-concentric\` | \`16px - 4px = 12px\` | \`Container\` → \`ContainerBody\` |
| \`concentric-xl\` | \`rounded-concentric\` | \`12px - 4px = 8px\` | \`Tabs\` / \`Dropdown\` / \`Select\` / \`Command\` → 内部高亮项 |
| \`concentric-lg\` | \`rounded-concentric\` | \`8px - 4px = 4px\` | \`InlineNotice\` → 内嵌 \`Badge sm\` |

组件会跟随宿主 Tailwind Theme 对 \`--radius-*\` 的配置。需要按四个角动画选区的组件从实际元素的 computed \`border-radius\` 读取数值，不能在 JavaScript 中重复写死圆角。

## 阴影

### 阴影策略决策

承载面与阴影有关联，但不一一绑定。承载面表达背景相对于承载环境的视觉高度；阴影
表达元素边缘需要多强的空间分离感。嵌套会改变承载面背景，但不会自动改变组件的阴影类型。

公开 API 包含以下语义角色：

${table(["CSS 令牌", "Tailwind", "用途"], shadowRows)}

\`shadow-none\` 继续用于没有空间分离需求的页面和扁平容器。不增加 \`shadow-base\` 或
\`shadow-top\`：基础承载面默认没有阴影；顶层承载面是背景层级的上限，不代表阴影必须最强。\`control\`
与 \`knob\` 是控件内部的局部投影，不表示承载面高度。

#### 承载面与阴影的组合

| 组件场景 | 承载面 | 阴影 |
| --- | --- | --- |
| 页面 | \`surface-base\` | \`none\` |
| 普通工具区 | \`surface-raised\` | \`none\` 或 \`raised\` |
| 扁平或描边卡片 | \`surface-raised\` | \`none\`，通过边框分离 |
| 抬升卡片 | \`surface-raised\` | \`raised\` |
| 下拉菜单 / 菜单 / 弹出框 | \`surface-popup\` | \`floating\` |
| 对话框 / 抽屉 / 侧滑面板 | \`surface-overlay\` | \`overlay\` |
| 对话框内的下拉菜单 | \`surface-top\` | \`floating\` |

嵌套的下拉菜单是关键约束：背景提升至 \`surface-top\` 以避免与对话框融合，但仍保持
\`shadow-floating\`，因为组件与承载面的空间距离没有变成“最高级阴影”。

#### 浅色 / 深色模式配方规则

- 浅色模式下，多个承载面可能同为白色，主要通过阴影与边框表达空间分离。
- 深色模式下，承载面已通过亮度变化表达层级，阴影应更克制，避免黑边过重或层层发光。
- 焦点环、边框和选中描边不属于阴影等级，不应并入上述三个角色。
- 阴影的具体配方只在设计令牌源中维护，组件不得内联自定义投影。

\`Elevated\` 使用 \`shadow="raised" | "floating" | "overlay"\`。组件不得传入或推导数字阴影。

## 层级

${table(["CSS 令牌", "CSS 类", "值", "用途"], layerRows)}

层级具有局部语义，不应通过不断增加任意 z-index 值来解决遮挡问题。组件内部装饰使用 \`content/raised/action\`，全局浮层使用 \`overlay/popover/tooltip/toast\`。

## 目标组件示例

以下示例展示完成承载面与阴影语义迁移后的目标 API：

\`\`\`tsx
<button className="h-control-md rounded-lg px-4 text-body bg-primary-action text-fg-on-primary-action">
  保存更改
</button>

<section className="flex flex-col gap-4 rounded-xl bg-surface-raised p-4 shadow-raised">
  <h2 className="text-title text-fg-default">账户</h2>
  <p className="text-body text-fg-muted">管理你的账户设置。</p>
</section>
\`\`\`

## 组件注册表合约

- 每个 \`registry:ui\` 条目都依赖 \`surfaces\`，安装任意组件时都会安装完整的设计令牌。
- \`packages/ui/registry.json\` 中的 \`cssVars\` 和层级 CSS 类由生成器写入。
- \`public/r\` 是发布产物，不是设计令牌源。
- 安装引擎会注入 shadcn 基础样式，因此主题提供 \`color-background\` → \`surface-base\`、\`color-foreground\` → \`fg-default\`、\`color-ring\` → \`focus-ring\` 三个兼容映射。它们不引入独立颜色值；组件继续使用 Zeron 语义角色。\`color-border\` 已由语义边界令牌提供。
- 圆角由宿主 Tailwind 默认主题或自定义 \`@theme\` 提供；Registry 不覆盖原生 \`--radius-*\`。
- 如果消费项目已有自己的主题，可在分支版本中移除 UI 条目的 \`surfaces\` 依赖，但必须实现本文档列出的同名 CSS/Tailwind 合约。
`;
}

function replaceBlock(source, block) {
  if (source.includes(START) && source.includes(END)) {
    const pattern = new RegExp(`${START.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[\\s\\S]*?${END.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`);
    return source.replace(pattern, block);
  }
  const start = source.indexOf('@custom-variant dark');
  const endMarker = "/* ============================================================================\n   4. BASE STYLES";
  const end = source.indexOf(endMarker);
  if (start === -1 || end === -1) throw new Error("Could not locate the existing token section in app/globals.css");
  return `${source.slice(0, start)}${block}\n\n${source.slice(end)}`;
}

export function updateRegistry(registry) {
  registry.items = registry.items.filter((entry) => entry.name !== "font-weight");
  for (const entry of registry.items) {
    if (!Array.isArray(entry.registryDependencies)) continue;
    entry.registryDependencies = entry.registryDependencies.filter(
      (dependency) => dependency !== "font-weight"
    );
  }

  const item = registry.items.find((entry) => entry.name === "surfaces");
  if (!item) throw new Error('packages/ui/registry.json is missing the "surfaces" theme item');
  item.title = "Semantic Design Tokens";
  item.description = "Complete semantic token system: color, typography, control sizes, border widths, motion durations, shadows, surfaces, and layers. Layout spacing and border radii use Tailwind's native scale. The historical surfaces slug is retained for compatibility.";
  item.dependencies = ["tw-animate-css"];
  item.cssVars = registryCssVars();
  item.css = registryCssRules();

  const controlSizeName = "control-size";
  const controlSizeItem = registry.items.find((entry) => entry.name === controlSizeName);
  const controlSizeDefinition = {
    name: controlSizeName,
    type: "registry:lib",
    title: "Control Size",
    description: "Shared control-size types, height classes, and visual recipes for standard Zeron controls.",
    files: [
      {
        path: "packages/ui/src/tokens/control-size.ts",
        type: "registry:lib",
        target: "lib/tokens/control-size.ts",
      },
    ],
  };
  if (controlSizeItem) Object.assign(controlSizeItem, controlSizeDefinition);
  else registry.items.splice(registry.items.indexOf(item) + 1, 0, controlSizeDefinition);

  const mergeTokensName = "tailwind-merge-tokens";
  const mergeTokensItem = registry.items.find((entry) => entry.name === mergeTokensName);
  const mergeTokensDefinition = {
    name: mergeTokensName,
    type: "registry:lib",
    title: "Tailwind Merge Tokens",
    description: "Generated semantic token names used by the Zeron class merger.",
    files: [
      {
        path: "packages/ui/src/system/tailwind-merge-tokens.ts",
        type: "registry:lib",
        target: "lib/tailwind-merge-tokens.ts",
      },
    ],
  };
  if (mergeTokensItem) Object.assign(mergeTokensItem, mergeTokensDefinition);
  else registry.items.splice(registry.items.indexOf(controlSizeItem ?? item) + 1, 0, mergeTokensDefinition);

  const utils = registry.items.find((entry) => entry.name === "utils");
  if (!utils) throw new Error('packages/ui/registry.json is missing the "utils" item');
  utils.registryDependencies = [
    ...new Set([...(utils.registryDependencies ?? []), mergeTokensName]),
  ];

  for (const entry of registry.items) {
    if (entry.type !== "registry:ui") continue;
    entry.dependencies = [...new Set([...(entry.dependencies ?? []), "tw-animate-css"])];
    entry.registryDependencies ??= [];
    entry.registryDependencies = [
      "surfaces",
      ...entry.registryDependencies.filter((dependency) => dependency !== "surfaces"),
    ];
  }

  const badge = registry.items.find((entry) => entry.name === "badge");
  if (!badge) throw new Error('packages/ui/registry.json is missing the "badge" UI item');
  badge.description = "Compact label with semantic statuses, strong fills, and named or custom categorical colors.";
  const badgeColorsPath = "packages/ui/src/components/badge-colors.ts";
  if (!badge.files.some((file) => file.path === badgeColorsPath)) {
    badge.files.push({
      path: badgeColorsPath,
      type: "registry:ui",
      target: "components/ui/badge-colors.ts",
    });
  }

  for (const componentName of ["button", "input", "input-group", "select"]) {
    const component = registry.items.find((entry) => entry.name === componentName);
    if (!component) throw new Error(`packages/ui/registry.json is missing the "${componentName}" UI item`);
    component.registryDependencies = [
      ...new Set([...(component.registryDependencies ?? []), controlSizeName]),
    ];
  }

  const tree = registry.items.find((entry) => entry.name === "tree");
  if (tree) {
    tree.dependencies = [...new Set([...(tree.dependencies ?? []), "motion"])];
    tree.registryDependencies = [
      ...new Set([...(tree.registryDependencies ?? []), "springs"]),
    ];
  }
  return registry;
}

async function expectedArtifacts() {
  const globals = await readFile(GLOBALS_PATH, "utf8");
  const registry = JSON.parse(await readFile(REGISTRY_PATH, "utf8"));
  return {
    globals: replaceBlock(globals, renderGlobalsBlock()),
    registry: `${JSON.stringify(updateRegistry(registry), null, 2)}\n`,
    documentation: renderDocumentation(),
    tokenPackageCss: renderTokenPackageCss(),
    tokenPackageModule: renderTokenPackageModule(),
    springs: renderSpringsModule(),
    mergeTokens: renderTailwindMergeTokensModule(),
  };
}

async function main() {
  const check = process.argv.includes("--check");
  const expected = await expectedArtifacts();
  const targets = [
    [GLOBALS_PATH, expected.globals],
    [REGISTRY_PATH, expected.registry],
    [TOKEN_PACKAGE_CSS_PATH, expected.tokenPackageCss],
    [TOKEN_PACKAGE_JS_PATH, expected.tokenPackageModule],
    [SPRINGS_PATH, expected.springs],
    [MERGE_TOKENS_PATH, expected.mergeTokens],
  ];

  // The generated local reference is intentionally ignored. A fresh checkout
  // must still be able to validate versioned build outputs, while an existing
  // local copy remains checked so it cannot silently drift.
  if (!check || await readFile(DOC_PATH, "utf8").then(() => true).catch(() => false)) {
    targets.splice(2, 0, [DOC_PATH, expected.documentation]);
  }

  if (check) {
    const stale = [];
    for (const [path, content] of targets) {
      const current = await readFile(path, "utf8").catch(() => "");
      if (current !== content) stale.push(path.replace(`${ROOT}/`, ""));
    }
    if (stale.length) {
      throw new Error(`Generated semantic-token artifacts are stale: ${stale.join(", ")}. Run pnpm tokens:build.`);
    }
    console.log("✓ semantic-token artifacts are up to date");
    return;
  }

  for (const [path, content] of targets) await writeFile(path, content);
  console.log("✓ generated app/globals.css token block");
  console.log("✓ generated packages/ui/registry.json semantic theme");
  console.log("✓ generated SEMANTIC-TOKENS.md");
  console.log("✓ generated @zeron/tokens CSS and JavaScript entrypoints");
  console.log("✓ generated packages/ui Framer Motion tiers");
  console.log("✓ generated packages/ui Tailwind merge token names");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
