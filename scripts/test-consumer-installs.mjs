/**
 * Runs the published-shaped CLI against a clean consumer.  It intentionally
 * does not link this workspace: the CLI is packed, Registry files are served
 * over HTTP, and the consumer has its own node_modules and lockfile.
 *
 * `--all` expands the component list; each item gets its own consumer so a
 * preinstalled dependency can never hide a broken Registry closure.
 */

import assert from "node:assert/strict";
import { createServer } from "node:http";
import { access, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { execFile as execFileCallback } from "node:child_process";
import { promisify } from "node:util";
import { consumerRegistryExpectations, snapshotConsumerRegistry } from "./lib/consumer-registry-expectations.mjs";
import { assertChartInstall, chartConsumerExample, verifyInstalledCharts, verifyMountedChart } from "./lib/chart-consumer-verification.mjs";
import { consumerStyleExample, verifyConsumerStyles } from "./lib/consumer-style-verification.mjs";
import { verifyFeedbackConsumer } from "./lib/feedback-consumer-verification.mjs";
import { unificationConsumerExample } from "./lib/unification-consumer-examples.mjs";
import { verifyUnificationConsumer } from "./lib/unification-consumer-verification.mjs";

const execFile = promisify(execFileCallback);
const ROOT = new URL("..", import.meta.url).pathname;
const REGISTRY_DIR = join(ROOT, "public/r");
const all = process.argv.includes("--all");
const styles = process.argv.includes("--styles");
const keepConsumers = process.env.ZERON_CONSUMER_KEEP === "1";
const verifyFeedback = process.env.ZERON_CONSUMER_FEEDBACK === "1";
const verifyUnification = process.env.ZERON_CONSUMER_UNIFICATION === "1";
const viteReactCatalog = process.env.ZERON_VITE_PNPM_CATALOG;
const legacyIconRegistry = process.env.ZERON_CONSUMER_LEGACY_ICON_REGISTRY;
const legacyChartRegistry = process.env.ZERON_CONSUMER_LEGACY_CHART_REGISTRY;
const legacyUpgrade = legacyIconRegistry || legacyChartRegistry;
const registrySnapshot = await snapshotConsumerRegistry(REGISTRY_DIR);
const registryItems = JSON.parse(registrySnapshot.get("registry.json")).items;
const allRegistryItems = registryItems.map((item) => item.name).filter((name) => typeof name === "string");
const components = styles ? ["button"] : process.env.ZERON_CONSUMER_COMPONENTS?.split(",").filter(Boolean) ?? (all
  ? allRegistryItems
  : legacyUpgrade ? [] : ["button", "card", "ask-user-questions", "code-block", "infinite-log-table-01"]);
const packageManagers = process.env.ZERON_CONSUMER_PACKAGE_MANAGERS?.split(",").filter(Boolean) ?? ["npm", "pnpm"];
const vitePackageManagers = process.env.ZERON_VITE_CONSUMER_PACKAGE_MANAGERS?.split(",").filter(Boolean) ?? ["npm"];
const viteComponents = styles ? ["button"] : process.env.ZERON_VITE_CONSUMER_COMPONENTS?.split(",").filter(Boolean) ?? (legacyUpgrade ? [] : ["button", "card", "ask-user-questions", "code-block"]);
const BUSINESS_SOURCE = "export const identity = <T>(value: T): T => value;\n";
const contextMapExample = '<ContextMap blocks={[{ id: "system", label: "System prompt", kind: "system", tokens: 100 }]} limit={1000} compaction={{ before: [{ id: "chat", label: "Chat", kind: "chat", tokens: 900 }], dropped: ["chat"] }} />';
const agentRunExample = 'const run = { id: "verified", title: "Install verified", root: { id: "lead", name: "Lead", status: "working" as const, summary: "Planning", usage: { tokens: 1000, limit: 8000 } } };';
const agentQueueExample = '<AgentQueue now={1000} name="Install verified" jobs={[{ id: "job", name: "Index docs", kind: "tool", status: "queued", enqueuedAt: 0 }]} workers={[{ id: "worker", name: "Worker" }]} />';
const fallbackChainExample = '<FallbackChain title="Install verified" attempts={[{ id: "model", model: "Primary model", status: "answered", durationMs: 850 }]} />';

if ([...packageManagers, ...vitePackageManagers].some((manager) => !["npm", "pnpm"].includes(manager))) {
  throw new Error("Consumer package managers must contain only npm and/or pnpm");
}
if (viteReactCatalog && (!["default", "modern"].includes(viteReactCatalog) || !vitePackageManagers.includes("pnpm"))) {
  throw new Error("ZERON_VITE_PNPM_CATALOG expects default or modern with a pnpm Vite consumer");
}
if (!legacyUpgrade && !(packageManagers.length * components.length + vitePackageManagers.length * viteComponents.length)) {
  throw new Error("Consumer matrix must select at least one installation target");
}

function registryServer(getSnapshot = () => registrySnapshot) {
  const server = createServer(async (request, response) => {
    const name = basename(new URL(request.url ?? "/", "http://localhost").pathname);
    if (!/^[a-z0-9-]+\.json$/.test(name)) {
      response.writeHead(404).end();
      return;
    }
    try {
      const origin = `http://${request.headers.host}`;
      const source = getSnapshot().get(name);
      if (!source) { response.writeHead(404).end(); return; }
      const data = source.replaceAll("https://zeron-ui.vercel.app/r", origin);
      response.writeHead(200, { "content-type": "application/json" }).end(data);
    } catch {
      response.writeHead(404).end();
    }
  });
  return new Promise((resolveServer) => server.listen(0, "127.0.0.1", () => resolveServer(server)));
}

async function command(file, args, options) {
  const { stdout, stderr } = await execFile(file, args, { ...options, encoding: "utf8" });
  if (stdout) process.stdout.write(stdout);
  if (stderr) process.stderr.write(stderr);
  return stdout;
}

async function writeConsumer(directory, packageManager, { starter = false } = {}) {
  await mkdir(join(directory, "app"), { recursive: true });
  await writeFile(join(directory, "package.json"), JSON.stringify({
    name: "zeron-consumer-fixture",
    private: true,
    packageManager: packageManager === "pnpm" ? "pnpm@10.12.4" : undefined,
    dependencies: { next: "15.5.24", react: "19.2.0", "react-dom": "19.2.0" },
    devDependencies: { "@tailwindcss/postcss": "4.3.3", typescript: "5.9.3", "@types/node": "20.19.9", "@types/react": "19.2.14", "@types/react-dom": "19.2.3", tailwindcss: "4.3.3" },
  }, null, 2));
  await writeFile(join(directory, "components.json"), JSON.stringify({
    style: "new-york", rsc: true, tsx: true,
    tailwind: { config: "", css: "app/globals.css", baseColor: "neutral", cssVariables: true, prefix: "" },
    aliases: { components: "@/components", ui: "@/components/ui", lib: "@/lib", hooks: "@/hooks", utils: "@/lib/utils" },
  }, null, 2));
  await writeFile(join(directory, "tsconfig.json"), JSON.stringify({
    compilerOptions: { target: "ES2023", module: "preserve", moduleResolution: "bundler", jsx: "preserve", strict: true, noEmit: true, skipLibCheck: true, esModuleInterop: true, baseUrl: ".", paths: { "@/*": ["./*"] } },
    include: ["components", "lib", "hooks", "verification.ts", "assets.d.ts", "business.ts"],
  }, null, 2));
  await writeFile(join(directory, "verification.ts"), "export {};\n");
  await writeFile(join(directory, "business.ts"), BUSINESS_SOURCE);
  await writeFile(join(directory, "app", "layout.tsx"), [
    'import "./globals.css";',
    '',
    'export default function RootLayout({ children }: { children: React.ReactNode }) {',
    '  return <html lang="en"><body>{children}</body></html>;',
    '}',
    '',
  ].join("\n"));
  await writeFile(join(directory, "postcss.config.mjs"), 'export default { plugins: { "@tailwindcss/postcss": {} } };\n');
  await writeFile(join(directory, "next.config.mjs"), 'export default { experimental: { cpus: 1 } };\n');
  // TypeScript's standalone checker does not load Next's generated asset
  // declarations. Keep this consumer fixture able to validate Registry
  // Blocks that import static SVG assets, just as a Next project does.
  await writeFile(join(directory, "assets.d.ts"), 'declare module "*.svg" {\n  const source: string;\n  export default source;\n}\n');
  // Start without compatibility tokens: the Registry must supply its own base-layer contract.
  await writeFile(join(directory, "app", "globals.css"), starter ? [
    '@import "tailwindcss";',
    ':root { --background: #ffffff; --foreground: #171717; }',
    '@theme inline { --color-background: var(--background); --color-foreground: var(--foreground); }',
    '@media (prefers-color-scheme: dark) { :root { --background: #0a0a0a; --foreground: #ededed; } }',
    'body { background: var(--background); color: var(--foreground); font-family: Arial, Helvetica, sans-serif; }',
    '',
  ].join("\n") : '@import "tailwindcss";\n');
  await command(packageManager, ["install", "--ignore-scripts"], { cwd: directory });
}

async function writeViteConsumer(directory, manager = "npm", reactSpec = "19.2.0") {
  await mkdir(join(directory, "src"), { recursive: true });
  await writeFile(join(directory, "package.json"), JSON.stringify({
    name: "zeron-vite-consumer-fixture",
    private: true,
    packageManager: manager === "pnpm" ? "pnpm@10.12.4" : undefined,
    type: "module",
    scripts: { build: "vite build" },
    dependencies: { react: reactSpec, "react-dom": reactSpec },
    devDependencies: {
      "@tailwindcss/vite": "4.3.3",
      "@types/node": "20.19.9",
      "@types/react": "19.2.14",
      "@types/react-dom": "19.2.3",
      tailwindcss: "4.3.3",
      typescript: "5.9.3",
      vite: "8.2.1",
    },
  }, null, 2));
  await writeFile(join(directory, "components.json"), JSON.stringify({
    style: "new-york", rsc: false, tsx: true,
    tailwind: { config: "", css: "src/index.css", baseColor: "neutral", cssVariables: true, prefix: "" },
    aliases: { components: "@/src/components", ui: "@/src/components/ui", lib: "@/src/lib", hooks: "@/src/hooks", utils: "@/src/lib/utils" },
  }, null, 2));
  await writeFile(join(directory, "tsconfig.json"), JSON.stringify({
    compilerOptions: { target: "ES2023", module: "ESNext", moduleResolution: "bundler", jsx: "react-jsx", strict: true, noEmit: true, skipLibCheck: true, esModuleInterop: true, baseUrl: ".", paths: { "@/*": ["./*"] } },
    include: ["src", "components", "lib", "hooks", "vite.config.ts"],
  }, null, 2));
  await writeFile(join(directory, "index.html"), '<div id="root"></div><script type="module" src="/src/main.tsx"></script>\n');
  await writeFile(join(directory, "vite.config.ts"), [
    'import { defineConfig } from "vite";',
    'import tailwindcss from "@tailwindcss/vite";',
    'import { resolve } from "node:path";',
    '',
    'export default defineConfig({',
    '  plugins: [tailwindcss()],',
    '  resolve: { alias: { "@": resolve(import.meta.dirname, ".") } },',
    '});',
    '',
  ].join("\n"));
  await writeFile(join(directory, "src", "index.css"), '@import "tailwindcss";\n');
  await command(manager, ["install", "--ignore-scripts"], { cwd: directory });
}

async function exists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function installWithCli({ consumer, component, manager, tarball }) {
  const args = ["add", component, ...(styles ? ["input", "card", "dialog"] : []), "--yes", "--cwd", consumer, "--registry", baseUrl];
  const env = { ...process.env, XDG_CACHE_HOME: join(work, "cache") };
  if (manager === "npm") {
    if (component === "button") {
      await rm(join(consumer, "components.json"));
      await command("npm", ["exec", "--yes", "--package", tarball, "--", "zeron-ui", "init", "--yes", "--cwd", consumer, "--registry", baseUrl], { env });
      await assertThemeInstallation({ consumer, cssPath: "app/globals.css", component });
      if (styles) await verifyInitializedConsumer(consumer, "next");
    }
    await command("npm", ["exec", "--yes", "--package", tarball, "--", "zeron-ui", ...args], { env });
    await assertThemeInstallation({ consumer, cssPath: "app/globals.css", component });
    if (component === "button") {
      await command("npm", ["exec", "--yes", "--package", tarball, "--", "zeron-ui", ...args], { env });
      await assertThemeInstallation({ consumer, cssPath: "app/globals.css", component });
    }
    await assertBusinessSourceUntouched(consumer, component);
    await command("npx", ["tsc", "--noEmit"], { cwd: consumer });
    await verifyNextBuild({ consumer, component });
    return;
  }
  // pnpm's dlx does not accept a local tarball as a package option in every
  // supported version. Install the exact packed CLI into this isolated
  // fixture instead; no workspace package is linked.
  await command("pnpm", ["add", "--save-dev", "--ignore-scripts", tarball], { cwd: consumer, env });
  if (component === "button") {
    await rm(join(consumer, "components.json"));
    await command("pnpm", ["exec", "zeron-ui", "init", "--yes", "--cwd", consumer, "--registry", baseUrl], { cwd: consumer, env });
    await assertThemeInstallation({ consumer, cssPath: "app/globals.css", component });
  }
  if (styles) await verifyInitializedConsumer(consumer, "next");
  await command("pnpm", ["exec", "zeron-ui", ...args], { cwd: consumer, env });
  await assertThemeInstallation({ consumer, cssPath: "app/globals.css", component });
  if (component === "button") {
    await command("pnpm", ["exec", "zeron-ui", ...args], { cwd: consumer, env });
    await assertThemeInstallation({ consumer, cssPath: "app/globals.css", component });
  }
  await assertBusinessSourceUntouched(consumer, component);
  await command("pnpm", ["exec", "tsc", "--noEmit"], { cwd: consumer });
  await verifyNextBuild({ consumer, component });
  if (await exists(join(consumer, "package-lock.json"))) {
    throw new Error(`${component}: pnpm consumer unexpectedly created package-lock.json`);
  }
  if (!(await exists(join(consumer, "pnpm-lock.yaml")))) {
    throw new Error(`${component}: pnpm consumer did not create pnpm-lock.yaml`);
  }
}

async function assertThemeInstallation({ consumer, cssPath, component }) {
  const expectations = await consumerRegistryExpectations(registrySnapshot, component);
  const css = await readFile(join(consumer, cssPath), "utf8");
  if (component === "button" && cssPath === "app/globals.css" && /body\s*\{[^}]*background:\s*var\(--background\)/.test(css)) {
    throw new Error("Next starter body colors still override the installed Zeron theme");
  }
  const animationImports = css.match(/@import\s+["']tw-animate-css["'];/g) ?? [];
  if (expectations.animation && animationImports.length !== 1) {
    throw new Error(`${component}: expected one tw-animate-css import in ${cssPath}, found ${animationImports.length}`);
  }
  for (const token of expectations.tokens.map((name) => `--${name}`)) {
    if (!css.includes(token)) throw new Error(`${component}: ${cssPath} is missing ${token}`);
  }
  const manifest = JSON.parse(await readFile(join(consumer, "package.json"), "utf8"));
  if (expectations.animation && !(manifest.dependencies?.["tw-animate-css"] ?? manifest.devDependencies?.["tw-animate-css"])) {
    throw new Error(`${component}: tw-animate-css was not recorded in package.json`);
  }
  if (expectations.mergeTokens && !(await exists(join(consumer, "lib", "tailwind-merge-tokens.ts"))) &&
      !(await exists(join(consumer, "src", "lib", "tailwind-merge-tokens.ts")))) {
    throw new Error(`${component}: generated Tailwind merge token names were not installed`);
  }
}

async function readCssTree(directory) {
  const chunks = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) chunks.push(await readCssTree(path));
    else if (entry.name.endsWith(".css")) chunks.push(await readFile(path, "utf8"));
  }
  return chunks.join("\n");
}

async function assertCompiledUtilities(directory, component) {
  if (component !== "button") return;
  const css = await readCssTree(directory);
  for (const className of ["rounded-lg", "bg-primary-action", "border-hairline", "duration-fast", "animate-in", "fade-in"]) {
    if (!css.includes(`.${className}`)) {
      throw new Error(`${component}: built CSS is missing .${className}`);
    }
  }
}

async function assertBusinessSourceUntouched(consumer, component) {
  const content = await readFile(join(consumer, "business.ts"), "utf8");
  if (content !== BUSINESS_SOURCE) {
    throw new Error(`${component}: Registry installation rewrote the unrelated business.ts fixture`);
  }
}

async function assertFreeIconInstall(consumer, component) {
  if (!["icon-context", "toast", "file-manager-01"].includes(component)) return;
  const { dependencies, optionalDependencies, devDependencies } = JSON.parse(await readFile(join(consumer, "package.json"), "utf8"));
  for (const name of Object.keys({ ...dependencies, ...optionalDependencies, ...devDependencies })) {
    assert.ok(!name.startsWith("@zeron/") && !name.startsWith("@hugeicons-pro/"), `${component} unexpectedly installed ${name}`);
  }
  const scope = await exists(join(consumer, "src/index.css")) ? "src" : "";
  for (const file of ["icon-context.tsx", "icon-catalog.ts", "huge-icon.tsx"]) {
    const source = await readFile(join(consumer, scope, "lib", file), "utf8");
    assert.doesNotMatch(source, /from ["']@zeron\//);
  }
}

async function verifyIconUpgrade(consumer, tarball) {
  const { build } = await import("esbuild");
  let activeSnapshot = await snapshotConsumerRegistry(legacyIconRegistry);
  const upgradeServer = await registryServer(() => activeSnapshot);
  const registry = `http://127.0.0.1:${upgradeServer.address().port}`;
  const cli = async (...args) => command("npm", [
    "exec", "--yes", "--package", tarball, "--", "zeron-ui", "add", ...args, "--cwd", consumer, "--registry", registry,
  ], { cwd: consumer, env: { ...process.env, XDG_CACHE_HOME: join(work, "cache") } });
  const entries = ["src/components/ui/toast.tsx", "src/components/blocks/file-manager-01/file-manager.tsx"];
  const readEntries = () => Promise.all(entries.map((file) => readFile(join(consumer, file), "utf8")));
  const check = async (phase) => {
    await command("npx", ["tsc", "--noEmit"], { cwd: consumer });
    await build({
      absWorkingDir: consumer, entryPoints: ["src/verify-icon-upgrade.tsx"], outfile: "verify-icon-upgrade.mjs",
      bundle: true, platform: "node", format: "esm", packages: "external", jsx: "automatic", loader: { ".css": "local-css" },
    });
    await command(process.execPath, ["verify-icon-upgrade.mjs", phase], { cwd: consumer });
    await assertBusinessSourceUntouched(consumer, phase);
  };
  try {
    await writeViteConsumer(consumer);
    await writeFile(join(consumer, "business.ts"), BUSINESS_SOURCE);
    await writeFile(join(consumer, "src", "verify-icon-upgrade.tsx"),
      await readFile(join(ROOT, "tests/fixtures/registry-icon-upgrade.tsx.txt"), "utf8"));
    await cli("toast", "file-manager-01", "--yes");
    const legacyEntries = await readEntries();
    assert.match(legacyEntries[0], /useIcon\("doc-info-item"\)/);
    assert.match(legacyEntries[1], /useIcon\("doc-data-grid"\)/);
    await check("legacy");

    activeSnapshot = registrySnapshot;
    await cli("icon-context", "--dry-run", "--overwrite");
    await cli("icon-context", "--yes", "--overwrite");
    assert.deepEqual(await readEntries(), legacyEntries, "Updating the Provider should preserve installed component files");
    await check("provider-only");

    await cli("toast", "file-manager-01", "--dry-run", "--overwrite");
    await cli("toast", "file-manager-01", "--yes", "--overwrite");
    const updatedEntries = await readEntries();
    assert.match(updatedEntries[0], /useIcon\("info"\)/);
    assert.match(updatedEntries[1], /useIcon\("grid"\)/);
    await check("current");
    await assertFreeIconInstall(consumer, "icon-context");
    console.log("Consumer passed: staged icon Provider upgrade");
  } finally {
    await new Promise((resolveClose) => upgradeServer.close(resolveClose));
  }
}

async function verifyChartUpgrade(consumer, tarball) {
  let activeSnapshot = await snapshotConsumerRegistry(legacyChartRegistry);
  const upgradeServer = await registryServer(() => activeSnapshot);
  const registry = `http://127.0.0.1:${upgradeServer.address().port}`;
  const block = "project-monitor-01";
  const cli = (...args) => command("npm", [
    "exec", "--yes", "--package", tarball, "--", "zeron-ui", "add", block, ...args, "--cwd", consumer, "--registry", registry,
  ], { cwd: consumer, env: { ...process.env, XDG_CACHE_HOME: join(work, "cache") } });
  const legacyChart = join(consumer, "src/components/ui/chart.tsx");
  const summary = join(consumer, "src/components/ui/chart-summary.tsx");
  const blockCharts = join(consumer, "src/components/blocks", block, "project-monitor-charts.tsx");
  async function check() {
    await command("npx", ["tsc", "--noEmit"], { cwd: consumer });
    await command("npm", ["run", "build"], { cwd: consumer });
    await verifyInstalledCharts(consumer, async page => {
      await page.locator('[data-chart="chart-existing-page"] path.recharts-area-area').waitFor();
      await page.getByRole("img", { name: "Existing breakdown" }).locator("svg path").first().waitFor();
      await page.locator('[data-slot="project-monitor"] [data-slot="time-series-chart"]').first().waitFor();
    });
    await assertBusinessSourceUntouched(consumer, block);
  }
  try {
    await writeViteConsumer(consumer);
    await writeFile(join(consumer, "business.ts"), BUSINESS_SOURCE);
    const host = await readFile(join(ROOT, "tests/fixtures/registry-chart-upgrade.tsx.txt"), "utf8");
    const hostPath = join(consumer, "src/main.tsx");
    await writeFile(hostPath, host);
    await cli("--yes");
    const originalChart = await readFile(legacyChart, "utf8");
    assert.match(await readFile(blockCharts, "utf8"), /components\/ui\/chart["']/);
    assert.equal(await exists(summary), false);
    await check();

    activeSnapshot = registrySnapshot;
    await cli("--dry-run", "--overwrite");
    await cli("--yes", "--overwrite");
    assert.equal(await readFile(legacyChart, "utf8"), originalChart);
    assert.equal(await readFile(hostPath, "utf8"), host);
    assert.match(await readFile(blockCharts, "utf8"), /components\/ui\/chart-summary["']/);
    assert.equal(await exists(summary), true);
    await check();
    console.log(`Consumer passed: staged ${block} upgrade alongside its existing chart page`);
  } finally {
    await new Promise((resolveClose) => upgradeServer.close(resolveClose));
  }
}

function iconConsumerExample(component, framework) {
  const prefix = framework === "next" ? "@/" : "@/src/";
  const examples = {
    "icon-context": [
      `import { IconProvider, useIcon } from "${prefix}lib/icon-context";`,
      'function Glyph() { const Info = useIcon("info"); return <Info aria-label="Installed icon" />; }',
      'function Page() { return <IconProvider><Glyph /></IconProvider>; }',
    ],
    toast: [
      `import { Toast } from "${prefix}components/ui/toast";`,
      'function Page() { return <ul><Toast toast={{ id: "install", title: "Install verified", status: "info" }} /></ul>; }',
    ],
    "file-manager-01": [
      `import { FileManager } from "${prefix}components/blocks/file-manager-01";`,
      'function Page() { return <FileManager items={[]} />; }',
    ],
  };
  if (!examples[component]) return undefined;
  return [
    '"use client";',
    ...examples[component],
    ...(framework === "next" ? ['export default Page;'] : [
      'import { createRoot } from "react-dom/client";',
      'import "./index.css";',
      'createRoot(document.getElementById("root")!).render(<Page />);',
    ]),
  ].join("\n");
}

function compoundConsumerExample(component, framework) {
  const prefix = framework === "next" ? "@/" : "@/src/";
  const examples = {
    dropdown: [
      `import { Dropdown, DropdownMenu, DropdownTrigger, DropdownContent } from "${prefix}components/ui/dropdown";`,
      `import { MenuItem, type MenuItemProps } from "${prefix}components/ui/menu-item";`,
      'function Page() { const item: MenuItemProps = { label: "Save" }; return <><Dropdown checkedIndex={1}><MenuItem label="Locked" disabled /><MenuItem {...item} /></Dropdown><DropdownMenu><DropdownTrigger>Open</DropdownTrigger><DropdownContent><MenuItem {...item} /></DropdownContent></DropdownMenu></>; }',
    ],
    tooltip: [
      `import { Tooltip, type TooltipProps } from "${prefix}components/ui/tooltip";`,
      'function Page() { const props: Partial<TooltipProps> = { defaultOpen: true, onOpenChange: () => {} }; return <><Tooltip content="Help" {...props}><button>Help</button></Tooltip><Tooltip content="Tip" open={false}><button>More</button></Tooltip></>; }',
    ],
    popover: [
      `import { Popover, PopoverContent, PopoverHeader, PopoverTitle, PopoverTrigger, type PopoverHeaderProps } from "${prefix}components/ui/popover";`,
      'function Page() { const header: PopoverHeaderProps = { ref: () => {} }; return <Popover liquid><PopoverTrigger>Open</PopoverTrigger><PopoverContent><PopoverHeader {...header}><PopoverTitle>Settings</PopoverTitle></PopoverHeader></PopoverContent></Popover>; }',
    ],
    command: [
      `import { Command, CommandInput, CommandList, CommandEmpty, type CommandEmptyProps } from "${prefix}components/ui/command";`,
      'function Page() { const empty: CommandEmptyProps = { className: "py-2" }; return <Command><CommandInput /><CommandList><CommandEmpty {...empty}>Empty</CommandEmpty></CommandList></Command>; }',
    ],
    "sidebar-account-menu": [
      `import { SidebarAccountMenu } from "${prefix}components/ui/sidebar-account-menu";`,
      'function Page() { return <SidebarAccountMenu primary="User" description="Account" sections={[{ items: [{ id: "theme", label: "Theme", submenu: { value: "day", options: [{ label: "Day", value: "day" }], onValueChange: () => {} } }] }]} />; }',
    ],
    "file-thumbnail": [
      'import { useState } from "react";',
      `import { FileThumbnail } from "${prefix}components/ui/file-thumbnail";`,
      'function Page() { const [file, setFile] = useState<File>(); return <><input type="file" onChange={event => setFile(event.target.files?.[0])} />{file && <FileThumbnail file={file} size={96} />}</>; }',
    ],
    "badge-overflow": [
      `import { BadgeOverflow } from "${prefix}components/ui/badge-overflow";`,
      'function Page() { return <BadgeOverflow items={["A", "B"]} measurementKey="compact" labels={{ list: "All" }} renderBadge={item => <span>{item}</span>} />; }',
    ],
    "sortable-collection": [
      `import { SortableCollection } from "${prefix}components/ui/sortable-collection";`,
      'function Page() { return <SortableCollection items={[{ id: "a", title: "A" }]} onItemsChange={() => {}} renderContent={item => item.title} labels={{ search: "Find" }} />; }',
    ],
    "color-picker": [
      `import { ColorPicker, ColorSwatch } from "${prefix}components/ui/color-picker";`,
      'function Page() { return <><ColorPicker defaultValue="#114488" /><ColorSwatch color="#114488" selected /></>; }',
    ],
    stepper: [
      `import { Stepper, StepperList, StepperItem, StepperTrigger, StepperDescription, type StepperItemProps } from "${prefix}components/ui/stepper";`,
      'const step: StepperItemProps = { value: "a" };',
      'function Page() { return <Stepper defaultValue="a"><StepperList><StepperItem {...step}><StepperTrigger>A</StepperTrigger><StepperDescription>First</StepperDescription></StepperItem></StepperList></Stepper>; }',
    ],
    tabs: [
      `import { Tabs, TabsList, TabItem } from "${prefix}components/ui/tabs";`,
      'function WrappedTab() { return <div><TabItem value="a" label="First" /></div>; }',
      'function Page() { return <Tabs selectedIndex={0}><TabsList><><WrappedTab /><TabItem value="b" label="Second" /></></TabsList></Tabs>; }',
    ],
    select: [
      `import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger } from "${prefix}components/ui/select";`,
      'const items = [{ value: "verified", label: <strong>Install verified</strong> }];',
      'function Options() { return <SelectGroup>{items.map(item => <SelectItem key={item.value} value={item.value} textValue="Install verified">{item.label}</SelectItem>)}</SelectGroup>; }',
      'function Page() { return <Select items={items} defaultValue="verified"><SelectTrigger aria-label="Pick one" /><SelectContent><Options /></SelectContent></Select>; }',
    ],
    "input-message": [
      'import { useState } from "react";',
      `import { InputMessage } from "${prefix}components/ui/input-message";`,
      'function Page() {',
      '  const [value, setValue] = useState("");',
      '  return <InputMessage value={value} onValueChange={setValue} onSend={() => setValue("")} voiceInput={{ animation: "dots" }} />;',
      '}',
    ],
  };
  if (!examples[component]) return undefined;
  return [
    '"use client";',
    ...(framework === "next" ? examples[component].map(line => line.replace(/^function Page/, "export default function Page")) : [
      ...examples[component],
      'import { createRoot } from "react-dom/client";',
      'import "./index.css";',
      'createRoot(document.getElementById("root")!).render(<Page />);',
    ]),
  ].join("\n");
}

async function verifyNextBuild({ consumer, component }) {
  const examples = {
    "chat-markdown-01": [
      '"use client";',
      'import { ChatMarkdownResponse, createChatMarkdownDemoText } from "@/components/blocks/chat-markdown-01";',
      'import { ChatMessageAuthor } from "@/components/ui/chat-message";',
      'export default function Page() { return <main><ChatMarkdownResponse text={createChatMarkdownDemoText("en")} author={<ChatMessageAuthor model="Installed model" />} /><ChatMarkdownResponse text="**Generating**" streaming /></main>; }',
    ].join("\n"),
    "usage-timeline-01": [
      '"use client";',
      'import { UsageTimeline, usageTimelineDemoProviders, usageTimelineDemoNow } from "@/components/blocks/usage-timeline-01";',
      'export default function Page() { return <UsageTimeline providers={usageTimelineDemoProviders} now={usageTimelineDemoNow} timeZone="Asia/Shanghai" />; }',
      '',
    ].join("\n"),
    "time-window-timeline": [
      '"use client";',
      'import { TimeWindowTimeline } from "@/components/ui/time-window-timeline";',
      'export default function Page() { return <TimeWindowTimeline ariaLabel="Quota windows" start={0} end={100} now={40} ticks={[{id:"tick",start:0,end:100,label:"Period"}]} groups={[{id:"group",label:"Compute",rows:[{id:"row",label:"GPU pool",intervals:[{id:"window",start:10,end:90,label:"32% used",ariaLabel:"GPU pool: 32% used",value:32}]}]}]} />; }',
      '',
    ].join("\n"),
    "resource-cost-01": [
      '"use client";',
      'import { ResourceCost, resourceCostDemoItems } from "@/components/blocks/resource-cost-01";',
      'export default function Page() { return <ResourceCost items={resourceCostDemoItems} />; }',
      '',
    ].join("\n"),
    "radar-chart": "\"use client\";\nimport {useState} from \"react\";\nimport {RadarChart,RadarGrid,RadarAxis,RadarLabels,RadarArea} from \"@/components/ui/radar-chart\";\nimport {ChartLegend} from \"@/components/ui/chart-core\";\nconst metrics=[{key:\"speed\",label:\"Speed\"},{key:\"quality\",label:\"Quality\"},{key:\"coverage\",label:\"Coverage\"}];const data=[{label:\"Current\",color:\"var(--chart-1)\",values:{speed:80,quality:70,coverage:60}}];\nexport default function Page(){const [hovered,setHovered]=useState<number|null>(null);return <><RadarChart data={data} metrics={metrics} hoveredIndex={hovered} onHoverChange={setHovered}><RadarGrid/><RadarAxis/><RadarArea index={0}/><RadarLabels/></RadarChart><ChartLegend items={data.map(item=>({label:item.label,color:item.color,value:0}))} showValue={false} hoveredIndex={hovered} onHover={setHovered}/></>;}\n",
    "ring-chart": "\"use client\";\nimport {useState} from \"react\";\nimport {RingChart,Ring,RingCenter} from \"@/components/ui/ring-chart\";\nconst data=[{label:\"Requests\",value:72,maxValue:100},{label:\"Storage\",value:48,maxValue:80}];\nexport default function Page(){const [half,setHalf]=useState(false);return <><button onClick={()=>setHalf(value=>!value)}>Update geometry</button><RingChart data={data} size={180} geometryScrubbing={half} endAngle={half?Math.PI/2:3*Math.PI/2}><><Ring index={0}/><Ring index={1} lineCap=\"butt\"/><RingCenter>{({value,label})=><span>{label}: {value}</span>}</RingCenter></></RingChart></>;}\n",
    "line-chart": "\"use client\";\nimport {LineChart,Line} from \"@/components/ui/line-chart\";\nimport {Grid,XAxis,YAxis,ChartTooltip} from \"@/components/ui/chart-core\";\nconst data=[{date:\"2026-10-01\",value:10},{date:\"2026-10-02\",value:20}];\nexport default function Page(){return <LineChart data={data}><Grid horizontal/><Line dataKey=\"value\"/><XAxis/><YAxis/><ChartTooltip/></LineChart>;}\n",
    "bar-chart": "\"use client\";\nimport {BarChart,Bar,BarXAxis,BarYAxis} from \"@/components/ui/bar-chart\";\nimport {Grid,ChartTooltip} from \"@/components/ui/chart-core\";\nconst data=[{name:\"Mon\",value:10},{name:\"Tue\",value:20}];\nexport default function Page(){return <BarChart data={data}><Grid horizontal/><Bar dataKey=\"value\"/><BarXAxis/><BarYAxis/><ChartTooltip/></BarChart>;}\n",
    "pie-chart": "\"use client\";\nimport {PieChart,PieSlice,PieCenter} from \"@/components/ui/pie-chart\";\nconst data=[{label:\"Direct\",value:30},{label:\"Search\",value:20}];\nexport default function Page(){return <PieChart data={data} innerRadius={60}><PieSlice index={0}/><PieSlice index={1}/><PieCenter/></PieChart>;}\n",
    "heatmap-chart": "\"use client\";\nimport {useState} from \"react\";\nimport {HeatmapMatrix,HeatmapChart,HeatmapCells,HeatmapXAxis,HeatmapYAxis,HeatmapTooltip} from \"@/components/ui/heatmap-chart\";\nconst data=Array.from({length:20},(_,column)=>({bin:column,bins:Array.from({length:7},(_,row)=>({bin:row,count:(column+row)%5,date:new Date(2026,0,4+column*7+row)}))}));\nexport default function Page(){const [selection,setSelection]=useState(\"\");return <><output aria-live=\"polite\">{selection}</output><HeatmapMatrix ariaLabel=\"Hourly activity\" data={data} height={240} max={4} points={[{column:0,row:1,label:\"Limit\"}]} /><HeatmapChart data={data} onCellSelect={bin=>setSelection(`${bin.date.toISOString()}: ${bin.count}`)}><HeatmapCells/><HeatmapXAxis/><HeatmapYAxis/><HeatmapTooltip/></HeatmapChart></>;}\n",
    "live-line-chart": "\"use client\";\nimport {useState,useEffect} from \"react\";\nimport {LiveLineChart,LiveLine,LiveXAxis,LiveYAxis,type LiveLinePoint} from \"@/components/ui/live-line-chart\";\nimport {Grid,ChartTooltip} from \"@/components/ui/chart-core\";\nexport default function Page(){const [data,setData]=useState<LiveLinePoint[]>([]);const [value,setValue]=useState(42);useEffect(()=>{const timer=window.setInterval(()=>{const time=Date.now()/1000;const next=42+Math.sin(time)*5;setValue(next);setData(rows=>[...rows.filter(p=>p.time>time-60),{time,value:next}]);},1000);return ()=>window.clearInterval(timer);},[]);return <LiveLineChart data={data} value={value}><Grid horizontal/><LiveLine dataKey=\"value\"/><LiveXAxis/><LiveYAxis/><ChartTooltip/></LiveLineChart>;}\n",
    "area-chart": "\"use client\";\n\nimport { AreaChart, Area } from \"@/components/ui/area-chart\";\nimport { Grid, XAxis, YAxis, ChartTooltip } from \"@/components/ui/chart-core\";\n\nconst data = [\n  {\n    \"date\": \"2026-10-01\",\n    \"requests\": 120,\n    \"comparison\": 80,\n    \"latency\": 28\n  },\n  {\n    \"date\": \"2026-10-02\",\n    \"requests\": 210,\n    \"comparison\": 140,\n    \"latency\": 34\n  },\n  {\n    \"date\": \"2026-10-03\",\n    \"requests\": 170,\n    \"comparison\": 110,\n    \"latency\": 31\n  },\n  {\n    \"date\": \"2026-10-04\",\n    \"requests\": 320,\n    \"comparison\": 220,\n    \"latency\": 42\n  },\n  {\n    \"date\": \"2026-10-05\",\n    \"requests\": 280,\n    \"comparison\": 200,\n    \"latency\": 37\n  },\n  {\n    \"date\": \"2026-10-06\",\n    \"requests\": 390,\n    \"comparison\": 270,\n    \"latency\": 48\n  },\n  {\n    \"date\": \"2026-10-07\",\n    \"requests\": 340,\n    \"comparison\": 240,\n    \"latency\": 44\n  }\n];\n\nexport default function Page() {\nreturn <AreaChart data={data}><Grid horizontal /><Area dataKey=\"requests\" /><XAxis /><YAxis /><ChartTooltip /></AreaChart>;\n}\n",
    "funnel-chart": [
      'import { FunnelChart, type FunnelStage } from "@/components/ui/funnel-chart";',
      'const data: FunnelStage[] = [{ label: "Visits", value: 100 }, { label: "Orders", value: 20 }];',
      'export default function Page() { return <FunnelChart data={data} grid />; }',
    ].join("\n"),
    "integration-monitors-01": [
      'import { IntegrationMonitors, createIntegrationMonitorsDemoData } from "@/components/blocks/integration-monitors-01";',
      'const data = createIntegrationMonitorsDemoData();',
      'export default function Page() { return <IntegrationMonitors scopeId={data.scopeId} data={data} />; }',
    ].join("\n"),
    "chart": [
      '"use client";',
      'import { TimeSeriesChart, DonutSummary } from "@/components/ui/chart";',
      'export default function Page() { return <div><TimeSeriesChart data={[{ timestamp: 1791158400000, values: { requests: 12 } }]} series={[{ id: "requests", label: "Requests" }]} locale="en" timeZone="UTC" label="Requests" /><DonutSummary segments={[{ id: "used", label: "Used", value: 80 }]} total={100} aria-label="80 of 100" center="80 / 100" /></div>; }',
    ].join("\n"),
    "chart-primitives": [
      'import { ChartLegend, SegmentedBar } from "@/components/ui/chart-primitives";',
      'const segments = [{ id: "files", label: "Files", value: 80 }];',
      'export default function Page() { return <div><SegmentedBar mode="capacity" total={100} segments={segments} valueText="80 / 100" /><ChartLegend items={[{ id: "files", label: "Files", value: "80" }]} /></div>; }',
    ].join("\n"),
    "getting-started-01": [
      'import { GettingStarted, gettingStartedDemoTasks } from "@/components/blocks/getting-started-01";',
      'export default function Page() { return <GettingStarted tasks={gettingStartedDemoTasks} />; }',
    ].join("\n"),
    "cost-estimate-01": [
      '"use client";',
      'import { useState } from "react";',
      'import { CostEstimate, costEstimateDemoInputs, costEstimateDemoRegions, costEstimateDemoRateCards } from "@/components/blocks/cost-estimate-01";',
      'export default function Page() { const [value, setValue] = useState(costEstimateDemoInputs); return <CostEstimate value={value} onValueChange={setValue} rateCard={costEstimateDemoRateCards[value.regionId]} regions={costEstimateDemoRegions} />; }',
    ].join("\n"),
    "support-analytics-01": [
      '"use client";',
      'import { useState } from "react";',

      'import { SupportAnalytics, createSupportAnalyticsDemoData, type SupportAnalyticsQuery } from "@/components/blocks/support-analytics-01";',

      'function Demo() { const [query, setQuery] = useState<SupportAnalyticsQuery>({ range: "this-week", channel: "all" }); return <SupportAnalytics scopeId="support-demo" data={createSupportAnalyticsDemoData(query)} {...query} onRangeChange={(range) => setQuery({ ...query, range })} onChannelChange={(channel) => setQuery({ ...query, channel })} />; }',

      'export default function Page() { return <Demo />; }',
    ].join("\n"),
    "transaction-details-01": [
      '"use client";',
      'import { TransactionDetails, transactionDetailsDemoData } from "@/components/blocks/transaction-details-01";',
      'export default function Page() { return <TransactionDetails transactionId={transactionDetailsDemoData.id} data={transactionDetailsDemoData} />; }',
    ].join("\n"),
    "security-overview-01": [
      '"use client";',
      'import { SecurityOverview, securityOverviewDemoData } from "@/components/blocks/security-overview-01";',
      'export default function Page() { return <SecurityOverview scopeId="northwind" data={securityOverviewDemoData} range="30d" onRangeChange={() => {}} />; }',
      '',
    ].join("\n"),
    "deployment-detail-01": [
      'import { DeploymentDetail, deploymentDetailDemoData } from "@/components/blocks/deployment-detail-01";',
      'export default function Page() { return <DeploymentDetail data={deploymentDetailDemoData} />; }',
      '',
    ].join("\n"),
    "zaiops-operations-01": [
      '"use client";',
      'import { ZaiopsOperations } from "@/components/blocks/zaiops-operations-01";',
      'export default function Page() { return <ZaiopsOperations />; }',
    ].join("\n"),
    "cluster-environment-detail-01": [
      '"use client";',
      'import { ClusterEnvironmentDetail } from "@/components/blocks/cluster-environment-detail-01";',
      'export default function Page() { return <ClusterEnvironmentDetail />; }',
    ].join("\n"),
    "inspection-report-list-01": [
      '"use client";',
      'import { InspectionReportList } from "@/components/blocks/inspection-report-list-01";',
      'export default function Page() { return <InspectionReportList />; }',
    ].join("\n"),
    "service-management-01": [
      '"use client";',
      'import { ServiceManagement } from "@/components/blocks/service-management-01";',
      'export default function Page() { return <ServiceManagement />; }',
    ].join("\n"),
    "operations-workspace-shell-01": [
      '"use client";',
      'import { OperationsWorkspaceShell } from "@/components/blocks/operations-workspace-shell-01";',
      'export default function Page() { return <OperationsWorkspaceShell title="Verify" activeNavigation="home" />; }',
    ].join("\n"),
    "list-pagination": [
      '"use client";',
      'import { ListPagination } from "@/components/ui/list-pagination";',
      'export default function Page() { return <ListPagination total={11} page={0} pageSize={5} onPageChange={() => {}} onPageSizeChange={() => {}} />; }',
    ].join("\n"),
    "cluster-environment-list-01": [
      '"use client";',
      'import { ClusterEnvironmentList } from "@/components/blocks/cluster-environment-list-01";',
      'export default function Page() { return <ClusterEnvironmentList state="stale" refreshing onRefresh={async () => {}} onRetry={async () => {}} />; }',
      '',
    ].join("\n"),
    "monitoring-alert-list-01": [
      '"use client";',
      'import { MonitoringAlertList } from "@/components/blocks/monitoring-alert-list-01";',
      'export default function Page() { return <MonitoringAlertList state="error" retainDataOnError onRefresh={async () => {}} onRetry={async () => {}} />; }',
      '',
    ].join("\n"),
    "project-monitor-01": [
      'import { ProjectMonitor, projectMonitorDemoData } from "@/components/blocks/project-monitor-01";',
      'export default function Page() { return <ProjectMonitor data={projectMonitorDemoData} />; }',
      '',
    ].join("\n"),
    "model-router-01": [
      'import { ModelRouter, modelRouterDemoData } from "@/components/blocks/model-router-01";',
      'export default function Page() { return <ModelRouter data={modelRouterDemoData} />; }',
      '',
    ].join("\n"),
    "local-models-01": [
      '"use client";',
      'import { useState } from "react";',
      'import { LocalModels, localModelsDemoData, localModelsDemoValue } from "@/components/blocks/local-models-01";',
      'export default function Page() { const [value, setValue] = useState(localModelsDemoValue); const [applied, setApplied] = useState(localModelsDemoValue); return <LocalModels data={localModelsDemoData} value={value} appliedValue={applied} onValueChange={setValue} onApply={setApplied} />; }',
      '',
    ].join("\n"),
    "storage-usage-01": [
      'import { StorageUsage, storageUsageDemoData } from "@/components/blocks/storage-usage-01";',
      'export default function Page() { return <StorageUsage data={storageUsageDemoData} />; }',
      '',
    ].join("\n"),
    "user-account-01": [
      "'use client';",
      "import { UserAccount } from \"@/components/blocks/user-account-01\";",
      "export default function Page() { return <UserAccount user={{ name: \"Install verified\" }} theme=\"dark\" onThemeChange={() => undefined} onSignOut={async () => undefined} />; }",
    ].join("\n"),
    button: [
      'import { Button } from "@/components/ui/button";',
      '',
      'export default function Page() { return <Button className="border-hairline border-border animate-in fade-in duration-fast">Install verified</Button>; }',
      '',
    ].join("\n"),
    card: [
      'import { Card, CardContent, CardTitle } from "@/components/ui/card";',
      '',
      'export default function Page() { return <Card><CardContent><CardTitle>Install verified</CardTitle></CardContent></Card>; }',
      '',
    ].join("\n"),
    "ask-user-questions": [
      'import { AskUserQuestions } from "@/components/ui/ask-user-questions";',
      '',
      'export default function Page() { return <AskUserQuestions questions={[{ id: "verified", title: "Install verified?", options: [{ title: "Yes" }, { title: "No" }] }]} />; }',
      '',
    ].join("\n"),
    "code-block": [
      'import { CodeBlock } from "@/components/ui/code-block";',
      'import { CodeEditProvider } from "@/components/ui/code-block/edit";',
      'import { preloadCode } from "@/components/ui/code-block/server";',
      'import { CodeWorkerProvider } from "@/components/ui/code-block/worker";',
      '',
      'export default async function Page() {',
      '  const code = await preloadCode({ file: { name: "verified.ts", contents: "export const verified = true;", lang: "typescript" } });',
      '  return <CodeWorkerProvider poolSize={1}><CodeEditProvider><CodeBlock {...code} /></CodeEditProvider></CodeWorkerProvider>;',
      '}',
      '',
    ].join("\n"),
    tree: [
      'import { Tree } from "@/components/ui/tree";',
      '',
      'export default function Page() { return <Tree aria-label="Install verified" items={[{ key: "verified", label: "Install verified" }]} selectionMode="single" />; }',
      '',
    ].join("\n"),
    "resource-list-page-01": [
      'import { ResourceListPage } from "@/components/blocks/resource-list-page-01";',
      '',
      'export default function Page() { return <main style={{ height: "100svh" }}><ResourceListPage className="min-h-0" /></main>; }',
      '',
    ].join("\n"),
    "ai-gateway-overview-01": [
      'import { AiGatewayOverview, createAiGatewayOverviewDemoData } from "@/components/blocks/ai-gateway-overview-01";',
      '',
      'const data = createAiGatewayOverviewDemoData("30d");',
      '',
      'export default function Page() {',
      '  return <main style={{ height: "100svh" }}><AiGatewayOverview data={data} range="30d" sidebar={false} /></main>;',
      '}',
      '',
    ].join("\n"),
    "resource-list-table-01": [
      'import { ResourceListTable } from "@/components/blocks/resource-list-table-01";',
      '',
      'export default function Page() { return <ResourceListTable showCreateAction={false} surface="plain" />; }',
      '',
    ].join("\n"),
    "member-tree": [
      'import { MemberTree } from "@/components/ui/member-tree";',
      '',
      'export default function Page() { return <MemberTree aria-label="Install verified" items={[{ key: "member:verified", type: "member", memberId: "verified", label: "Install verified" }]} />; }',
      '',
    ].join("\n"),
    "file-tree": [
      'import { FileTree } from "@/components/ui/file-tree";',
      '',
      'export default function Page() { return <FileTree aria-label="Install verified" items={[{ key: "file:verified", type: "file", label: "Install verified.txt", extension: "txt" }]} />; }',
      '',
    ].join("\n"),
    "personal-settings-01": [
      'import { PersonalSettings, personalSettingsDemoData } from "@/components/blocks/personal-settings-01";',
      '',
      'export default function Page() { return <PersonalSettings data={personalSettingsDemoData} />; }',
      '',
    ].join("\n"),
    "infinite-log-table-01": [
      'import { InfiniteLogTable, createMockLogRecords } from "@/components/blocks/infinite-log-table-01";',
      '',
      'const records = createMockLogRecords({ days: 2 });',
      '',
      'export default function Page() { return <div style={{ height: 640 }}><InfiniteLogTable enableLive={false} records={records} /></div>; }',
      '',
    ].join("\n"),
  };
  examples["credit-top-up-01"] = [
    '"use client";',
    'import { CreditTopUp, createCreditTopUpDemoData } from "@/components/blocks/credit-top-up-01";',
    'export default function Page() { return <CreditTopUp data={createCreditTopUpDemoData()} defaultPackageId="standard" onConfirm={() => {}} />; }',
    '',
  ].join("\n");
  examples["agent-runs-01"] = [
      '"use client";',
      'import { AgentRuns, createAgentRunsDemoData, agentRunsZhLabels, type AgentRunsData } from "@/components/blocks/agent-runs-01";',
      'const data: AgentRunsData = createAgentRunsDemoData();',
      'export default function Page() { return <AgentRuns data={data} labels={agentRunsZhLabels} locale="zh-CN" timeZone="Asia/Shanghai" pageSize={6} defaultExpandedRunId="run-86" />; }',
      '',
  ].join("\n");
  examples["agent-run-01"] = [
    'import { AgentRun } from "@/components/blocks/agent-run-01";',
    agentRunExample,
    'export default function Page() { return <AgentRun run={run} />; }',
  ].join("\n");
  examples["agent-orchestration-01"] = [
    'import { AgentOrchestration, createAgentOrchestrationDemoData } from "@/components/blocks/agent-orchestration-01";',
    'export default function Page() { return <AgentOrchestration data={createAgentOrchestrationDemoData()} currentTime={26.4} />; }',
  ].join("\n");
  examples["usage-forecast-02"] = [
    'import { UsageBudgetForecast, usageBudgetForecastDemoData } from "@/components/blocks/usage-forecast-02";',
    'export default function Page() { return <UsageBudgetForecast data={usageBudgetForecastDemoData} />; }',
  ].join("\n");
  examples["usage-forecast-01"] = [
    'import { UsageForecast, usageForecastDemoAccounts, usageForecastDemoNow } from "@/components/blocks/usage-forecast-01";',
    'export default function Page() { return <UsageForecast accounts={usageForecastDemoAccounts} now={usageForecastDemoNow} />; }',
  ].join("\n");
  examples["grouped-data-table-01"] = [
    '"use client";',
    'import type { ColumnDef } from "@tanstack/react-table";',
    'import { GroupedDataTable, groupedDataTableDemoItems, type GroupedDataTableDemoItem } from "@/components/blocks/grouped-data-table-01";',
    'const columns: ColumnDef<GroupedDataTableDemoItem, unknown>[] = [{accessorKey:"name",header:"Resource",enableHiding:false},{accessorKey:"kind",header:"Resource type",enableHiding:false},{accessorKey:"status",header:"Status"}];',
    'export default function Page() { return <GroupedDataTable data={groupedDataTableDemoItems} columns={columns} getRowId={(item) => item.id} groupBy="kind" />; }',
  ].join("\n");
  examples["grouped-data-table-02"] = [
    '"use client";',
    'import type { ColumnDef } from "@tanstack/react-table";',
    'import { SectionedDataTable, sectionedDataTableDemoItems, type SectionedDataTableDemoItem } from "@/components/blocks/grouped-data-table-02";',
    'const columns: ColumnDef<SectionedDataTableDemoItem, unknown>[] = [{accessorKey:"name",header:"Resource",enableHiding:false},{accessorKey:"status",header:"Status",enableHiding:false},{accessorKey:"provider",header:"Provider",enableHiding:false}];',
    'export default function Page() { return <SectionedDataTable data={sectionedDataTableDemoItems} columns={columns} getRowId={(item) => item.id} dimensions={[{columnId:"status",label:"Status"},{columnId:"provider",label:"Provider"}]} />; }',
  ].join("\n");
  examples["account-activity-01"] = [
    'import { AccountActivity, accountActivityDemoData } from "@/components/blocks/account-activity-01";',
    'export default function Page() { return <AccountActivity data={accountActivityDemoData} />; }',
  ].join("\n");
  examples["context-window-01"] = [
    '"use client";',
    'import { ContextWindow, createContextWindowDemoData } from "@/components/blocks/context-window-01";',
    'export default function Page() { return <ContextWindow data={createContextWindowDemoData()} />; }',
  ].join("\n");
  examples["tool-calls-01"] = [
    '"use client";',
    'import { ToolCallsThread, createToolCallsDemoParts } from "@/components/blocks/tool-calls-01";',
    'export default function Page() { return <main style={{ height: "100svh" }}><ToolCallsThread prompt="Check search" parts={createToolCallsDemoParts()} composer={<textarea aria-label="Message" />} /></main>; }',
  ].join("\n");
  examples["artifact-01"] = [
    '"use client";',
    'import { ArtifactWorkspace, ArtifactPreviewPanel, GeneratedArtifactCard, createArtifactDemoDocuments } from "@/components/blocks/artifact-01";',
    'import { ArtifactContent } from "@/components/blocks/artifact-01/artifact-content";',
    'const artifact = createArtifactDemoDocuments()[0];',
    'export default function Example() { return <><ArtifactContent artifact={artifact} revision={artifact.revisions[0]} view="code" /><div className="h-96"><ArtifactWorkspace artifact={artifact} composer={<textarea aria-label="Draft" />}><GeneratedArtifactCard artifact={artifact} onOpen={() => {}} /></ArtifactWorkspace></div><div className="h-96"><ArtifactPreviewPanel artifact={artifact} /></div></>; }',
  ].join("\n");
  examples["chat-workspace-01"] = [
    '"use client";',
    'import { useState } from "react";',
    'import { ChatWorkspace, ArtifactPanel, ArtifactCard, getPendingReviewResources, type ArtifactResource } from "@/components/blocks/chat-workspace-01";',
    'import { ChatAssistantMessage } from "@/components/ui/chat-thread";',
    'import { ArtifactCodePreview } from "@/components/blocks/chat-workspace-01/artifact-code-preview";',
    'const resources: ArtifactResource[] = [{ id: "code", version: "1", kind: "code", name: "test.ts", content: "export const ready = true;", previousContent: "", review: "pending" }, { id: "guide", version: "1", kind: "markdown", name: "README.md", content: "# Install verified" }];',
    'export default function Page() { const [activeId, setActiveId] = useState("code"); return <><ArtifactCodePreview resource={resources[0]} view="source" split={false} /><span>{getPendingReviewResources(resources).length} pending</span><div className="h-96"><ChatWorkspace composer={<textarea aria-label="Draft" />} artifacts={<ArtifactPanel resources={resources} activeId={activeId} onActiveIdChange={setActiveId} />}><ChatAssistantMessage id="reply" text="Install verified"><ArtifactCard resources={resources} onOpen={(item) => setActiveId(item.id)} /></ChatAssistantMessage></ChatWorkspace></div><div className="h-96"><ArtifactPanel resources={resources} /></div></>; }',
  ].join("\n");
  examples["chat-thread-01"] = [
    '"use client";',
    'import { useState } from "react";',
    'import { ChatThread, ChatUserMessage, ChatAssistantMessage, ChatMarkdown } from "@/components/blocks/chat-thread-01";',
    'import { Markdown } from "@/components/ui/markdown";',
    'import { ChatMessageAction, ChatMessageAttachments, ChatMessageCopy, ChatMessageEditor, ChatMessageBranchSwitch } from "@/components/ui/chat-message";',
    'const tableMarkdown = "| Surface | Status |\\n| --- | ---: |\\n| Chat Thread | Ready |";',
    'function StandaloneParts() { return <><Markdown text={tableMarkdown} /><ChatMessageCopy text="copy" /><ChatMessageAction label="Edit" onClick={() => {}}>E</ChatMessageAction><ChatMessageAttachments files={[{id:"f",name:"brief.md"}]} /><ChatMessageEditor text="draft" onSave={() => {}} onCancel={() => {}} /><ChatMessageBranchSwitch branch={{index:0,count:2,onChange:() => {}}} /></>; }',
    'export default function Page() { const [bookmarks, setBookmarks] = useState<string[]>([]); return <div className="h-96"><StandaloneParts /><ChatThread bookmarkedIds={bookmarks} onBookmarkChange={(id, saved) => setBookmarks(saved ? [id] : [])} composer={<textarea aria-label="Draft" />}><ChatUserMessage id="user" text="Verify installation" /><ChatAssistantMessage id="assistant" text="Install verified" model="Test model" modelLogo={<span>✦</span>} provider="Test provider" metrics={{ttftMs:42}} last><ChatMarkdown text={tableMarkdown} /></ChatAssistantMessage></ChatThread></div>; }',
    '',
  ].join("\n");
  examples["model-selector-01"] = [
    '"use client";',
    'import { useState } from "react";',
    'import { ModelSelector, createModelSelectorDemoModels, modelSelectorDemoValue } from "@/components/blocks/model-selector-01";',
    'export default function Page() { const [value, setValue] = useState(modelSelectorDemoValue); return <ModelSelector models={createModelSelectorDemoModels()} value={value} onValueChange={setValue} defaultOpen />; }',
  ].join("\n");
  examples["fleet-health-01"] = [
    'import { FleetHealth, createFleetHealthDemoData, fleetHealthDemoClusters } from "@/components/blocks/fleet-health-01";',
    'export default function Page() { return <FleetHealth data={createFleetHealthDemoData()} clusterId="kestrel-iad-3" clusters={fleetHealthDemoClusters} />; }',
  ].join("\n");
  examples["design-stack-01"] = [
    '"use client";',
    'import { DesignStack, designStackDemoItems, useDesignStackHistory } from "@/components/blocks/design-stack-01";',
    'export default function Page() { const { items, onItemsChange, history } = useDesignStackHistory(designStackDemoItems); return <DesignStack items={items} onItemsChange={onItemsChange} history={history} />; }',
  ].join("\n");
  examples["agent-tasks-01"] = [
    'import { AgentTasks, agentTasksDemoData } from "@/components/blocks/agent-tasks-01";',
    'export default function Page() { return <AgentTasks tasks={agentTasksDemoData} defaultExpandedTaskId="migration" />; }',
  ].join("\n");
  examples["fallback-chain-01"] = [
    'import { FallbackChain } from "@/components/blocks/fallback-chain-01";',
    `export default function Page() { return ${fallbackChainExample}; }`,
    "",
  ].join("\n");
  examples["agent-queue-01"] = [
    'import { AgentQueue } from "@/components/blocks/agent-queue-01";',
    `export default function Page() { return ${agentQueueExample}; }`,
  ].join("\n");
  examples["appearance-settings-01"] = [
    '"use client";',
    'import { useState } from "react";',
    'import { AppearanceSettings, defaultAppearanceSettings } from "@/components/blocks/appearance-settings-01";',
    'export default function Page() { const [value, setValue] = useState(defaultAppearanceSettings); return <AppearanceSettings value={value} onValueChange={setValue} />; }',
  ].join("\n");
  examples["file-upload-01"] = [
    '"use client";',
    'import { FileUpload } from "@/components/blocks/file-upload-01";',
    'export default function Page() { return <FileUpload items={[{ id: "verified", name: "verified.txt", size: 1024, uploadedBytes: 512, status: "uploading" }]} />; }',
    '',
  ].join("\n");
  examples["sales-conversion-funnel-01"] = [
    'import { SalesConversionFunnel, salesFunnelDemoStages, salesFunnelDemoTeams } from "@/components/blocks/sales-conversion-funnel-01";',
    'export default function Page() { return <SalesConversionFunnel stages={salesFunnelDemoStages} teams={salesFunnelDemoTeams} />; }',
    '',
  ].join("\n");
  examples["website-analytics-01"] = [
    '"use client";',
    'import { useState } from "react";',
    'import { WebsiteAnalytics, createWebsiteAnalyticsDemoData, type WebsiteAnalyticsRange } from "@/components/blocks/website-analytics-01";',
    'export default function Page() { const [range, setRange] = useState<WebsiteAnalyticsRange>("30d"); return <WebsiteAnalytics site="example.com" range={range} onRangeChange={setRange} data={createWebsiteAnalyticsDemoData(range)} />; }',
    '',
  ].join("\n");
  examples["file-type"] = [
    'import { FileType } from "@/components/ui/file-type";',
    'export default function Page() { return <div><FileType fileName="Report.PDF" /><FileType extension="xlsx" variant="solid" size="mini" /><FileType extension="sketch" variant="light" size="xl" /><FileType extension="unknown" variant="mono" /></div>; }',
  ].join("\n");
  examples["badge"] = "\"use client\";\nimport { Badge } from \"@/components/ui/badge\";\nexport default function Page() { return <Badge variant=\"strong\" status=\"danger\">Install verified</Badge>; }\n";
  examples["model-detail-02"] = "\"use client\";\nimport { ModelDetail02 } from \"@/components/blocks/model-detail-02\";\nexport default function Page() { return <ModelDetail02 />; }\n";
  const unifiedSource = component !== "chart" || verifyUnification ? unificationConsumerExample(component, "next") : undefined;
  examples["model-selector"] = [
    '"use client";',
    'import { useState } from "react";',
    'import { ModelSelector } from "@/components/ui/model-selector";',
    'export default function Page() { const [value,setValue]=useState({modelId:"auto",extendedThinking:false,webSearch:false}); return <ModelSelector models={[{id:"auto",name:"Auto",description:"Choose per message",icon:"A"}]} value={value} onValueChange={setValue} />; }',
  ].join("\n");
  examples["context-map"] = [
    'import { ContextMap } from "@/components/ui/context-map";',
    `export default function Page() { return ${contextMapExample}; }`,
  ].join("\n");
  examples["context-window"] = [
    '"use client";',
    'import { ContextWindow, ContextWindowCompact, ContextWindowUsage, type ContextWindowData } from "@/components/ui/context-window";',
    'const data: ContextWindowData = {capacity:32000,systemTokens:2000,toolTokens:1000,docs:[{id:"guide",title:"Guide",tokens:6000}],memory:[],history:[]};',
    'export default function Page() { return <><ContextWindow data={data} /><ContextWindowCompact data={data} /><ContextWindowUsage data={data} /></>; }',
  ].join("\n");
  examples["context-window-02"] = [
    '"use client";',
    'import { ContextWindowCompact, ContextWindowUsage, createContextWindowCompactDemoData } from "@/components/blocks/context-window-02";',
    'const data = createContextWindowCompactDemoData();',
    'export default function Page() { return <><ContextWindowUsage data={data} /><ContextWindowCompact data={data} /></>; }',
  ].join("\n");
  examples["artifact-card"] = [
    '"use client";',
    'import { ArtifactCard } from "@/components/ui/artifact-card";',
    'export default function Page() { return <ArtifactCard resources={[{id:"page",name:"page.html",kind:"code",description:"Generated page"}]} onOpen={() => {}} />; }',
  ].join("\n");
  examples["chat-thread"] = [
    '"use client";',
    'import { useState } from "react";',
    'import { ChatThread, ChatUserMessage, ChatAssistantMessage, ChatMarkdown } from "@/components/ui/chat-thread";',
    'import { Markdown } from "@/components/ui/markdown";',
    'import { ChatMessageAction, ChatMessageAttachments, ChatMessageCopy, ChatMessageEditor, ChatMessageBranchSwitch } from "@/components/ui/chat-message";',
    'const tableMarkdown = "| Surface | Status |\\n| --- | ---: |\\n| Chat Thread | Ready |";',
    'function StandaloneParts() { return <><Markdown text={tableMarkdown} /><ChatMessageCopy text="copy" /><ChatMessageAction label="Edit" onClick={() => {}}>E</ChatMessageAction><ChatMessageAttachments files={[{id:"f",name:"brief.md"}]} /><ChatMessageEditor text="draft" onSave={() => {}} onCancel={() => {}} /><ChatMessageBranchSwitch branch={{index:0,count:2,onChange:() => {}}} /></>; }',
    'export default function Page() { const [bookmarks, setBookmarks] = useState<string[]>([]); return <div className="h-96"><StandaloneParts /><ChatThread bookmarkedIds={bookmarks} onBookmarkChange={(id, saved) => setBookmarks(saved ? [id] : [])} composer={<textarea aria-label="Draft" />}><ChatUserMessage id="user" text="Verify installation" /><ChatAssistantMessage id="assistant" text="Install verified" model="Test model" modelLogo={<span>✦</span>} provider="Test provider" metrics={{ttftMs:42}} last><ChatMarkdown text={tableMarkdown} /></ChatAssistantMessage></ChatThread></div>; }',
    '',
  ].join("\n");
  examples["artifact-panel"] = [
    "\"use client\";",
    "import { ArtifactPanel, type ArtifactResource } from \"@/components/ui/artifact-panel\";",
    'import { ArtifactCodePreview } from "@/components/ui/artifact-panel/code-preview";',
    "const resources: ArtifactResource[] = [{id:\"guide\",version:\"1\",name:\"README.md\",kind:\"markdown\",content:\"# Preview verified\",previousContent:\"# Guide\",review:\"pending\"}];",
    "export default function Page() { return <><ArtifactCodePreview resource={resources[0]} view=\"diff\" split={true} /><div className=\"h-96\"><ArtifactPanel resources={resources} onReview={() => {}} /></div></>; }",
  ].join("\n");
  examples["artifact-preview-panel"] = [
    "\"use client\";",
    "import { ArtifactPreviewPanel, type ArtifactDocument } from \"@/components/ui/artifact-preview-panel\";",
    'import { ArtifactContent } from "@/components/ui/artifact-preview-panel/content";',
    "const artifact: ArtifactDocument = {id:\"welcome\",title:\"Welcome\",filename:\"welcome.html\",kind:\"html\",revisions:[{id:\"v1\",content:\"<h1>Welcome</h1>\"},{id:\"v2\",content:\"<h1>Welcome back</h1>\"}]};",
    "export default function Page() { return <><ArtifactContent artifact={artifact} revision={artifact.revisions[1]} previous={artifact.revisions[0]} view=\"changes\" /><div className=\"h-96\"><ArtifactPreviewPanel artifact={artifact} /></div></>; }",
  ].join("\n");
  let source = styles ? consumerStyleExample("next") : unifiedSource ?? iconConsumerExample(component, "next") ?? chartConsumerExample(component, "next") ?? compoundConsumerExample(component, "next") ?? examples[component];
  if (!source) return;
  if (verifyUnification && !unifiedSource && !styles) {
    source = source.replace("export default function Page", "function InstalledDemo")
      + `\nexport default function Page() { return <main data-consumer="${component}"><InstalledDemo /></main>; }\n`;
  }
  await writeFile(join(consumer, "app", "page.tsx"), source);
  await command("npx", ["next", "build"], { cwd: consumer });
  await assertCompiledUtilities(join(consumer, ".next", "static", "css"), component);
  if (styles) await verifyConsumerStyles({ consumer, framework: "next", phase: "components" });
}

async function verifyInitializedConsumer(consumer, framework) {
  const source = framework === "next"
    ? 'export default function Page() { return <h1>Initialization verified</h1>; }\n'
    : 'import { createRoot } from "react-dom/client";\nimport "./index.css";\ncreateRoot(document.getElementById("root")!).render(<h1>Initialization verified</h1>);\n';
  await writeFile(join(consumer, framework === "next" ? "app/page.tsx" : "src/main.tsx"), source);
  await command("npx", framework === "next" ? ["next", "build"] : ["vite", "build"], { cwd: consumer });
  await verifyConsumerStyles({ consumer, framework, phase: "init" });
}

async function runNpmCli({ consumer, component, tarball, overwrite = false }) {
  const args = ["add", component, ...(styles ? ["input", "card", "dialog"] : []), "--yes", "--cwd", consumer, "--registry", baseUrl, ...(overwrite ? ["--overwrite"] : [])];
  await command("npm", ["exec", "--yes", "--package", tarball, "--", "zeron-ui", ...args], {
    env: { ...process.env, XDG_CACHE_HOME: join(work, "cache") },
  });
}

async function assertViteRejectsNextBlock({ consumer, tarball }) {
  const packageBefore = await readFile(join(consumer, "package.json"), "utf8");
  try {
    await runNpmCli({ consumer, component: "login-01", tarball });
  } catch (error) {
    const output = `${error.stdout ?? ""}\n${error.stderr ?? ""}\n${error.message ?? ""}`;
    if (!output.includes("requires Next.js")) throw error;
    if (await readFile(join(consumer, "package.json"), "utf8") !== packageBefore) {
      throw new Error("Vite consumer package.json changed before the Next.js requirement was rejected");
    }
    if (await exists(join(consumer, "components")) || await exists(join(consumer, ".zeron"))) {
      throw new Error("Vite consumer received component files before the Next.js requirement was rejected");
    }
    return;
  }
  throw new Error("Vite consumer unexpectedly accepted the Next.js-only login-01 Block");
}

async function installViteComponent({ consumer, component, tarball, manager = "npm" }) {
  if (manager === "pnpm") await command("pnpm", ["add", "--save-dev", "--ignore-scripts", tarball], { cwd: consumer });
  const cli = async (args) => command(manager, manager === "npm"
    ? ["exec", "--yes", "--package", tarball, "--", "zeron-ui", ...args]
    : ["exec", "zeron-ui", ...args], { cwd: consumer, env: { ...process.env, XDG_CACHE_HOME: join(work, "cache") } });
  if (component === "button") {
    await rm(join(consumer, "components.json"));
    await cli(["init", "--yes", "--cwd", consumer, "--registry", baseUrl]);
    await assertThemeInstallation({ consumer, cssPath: "src/index.css", component });
    if (styles) await verifyInitializedConsumer(consumer, "vite");
  }
  const args = ["add", component, ...(styles ? ["input", "card", "dialog"] : []), "--yes", "--cwd", consumer, "--registry", baseUrl];
  await cli(args);
  await assertThemeInstallation({ consumer, cssPath: "src/index.css", component });
  if (component === "button") {
    await cli([...args, "--overwrite"]);
    await assertThemeInstallation({ consumer, cssPath: "src/index.css", component });
  }
  const examples = {
    "chat-markdown-01": [
      'import { createRoot } from "react-dom/client";',
      'import { ChatMarkdownResponse, createChatMarkdownDemoText } from "@/src/components/blocks/chat-markdown-01";',
      'import { ChatMessageAuthor } from "@/src/components/ui/chat-message";',
      'import "./index.css";',
      'createRoot(document.getElementById("root")!).render(<main><ChatMarkdownResponse text={createChatMarkdownDemoText("en")} author={<ChatMessageAuthor model="Installed model" />} /><ChatMarkdownResponse text="**Generating**" streaming /></main>);',
    ].join("\n"),
    ...Object.fromEntries([
      ["zaiops-operations-01", "ZaiopsOperations"],
      ["cluster-environment-list-01", "ClusterEnvironmentList"],
      ["cluster-environment-detail-01", "ClusterEnvironmentDetail"],
      ["inspection-report-list-01", "InspectionReportList"],
      ["monitoring-alert-list-01", "MonitoringAlertList"],
      ["service-management-01", "ServiceManagement"],
    ].map(([name, exported]) => [name, [
      'import { createRoot } from "react-dom/client";',
      `import { ${exported} } from "@/src/components/blocks/${name}";`,
      'import "./index.css";',
      `createRoot(document.getElementById("root")!).render(<${exported} />);`,
    ].join("\n")])),
    "integration-monitors-01": [
      'import { createRoot } from "react-dom/client";',
      'import { IntegrationMonitors, createIntegrationMonitorsDemoData } from "@/src/components/blocks/integration-monitors-01";',
      'import "./index.css";',
      'const data = createIntegrationMonitorsDemoData();',
      'createRoot(document.getElementById("root")!).render(<IntegrationMonitors scopeId={data.scopeId} data={data} />);',
    ].join("\n"),
    "chart": [
      'import { createRoot } from "react-dom/client";',
      'import { TimeSeriesChart, DonutSummary } from "@/src/components/ui/chart";',
      'import "./index.css";',
      'createRoot(document.getElementById("root")!).render(<div><TimeSeriesChart data={[{ timestamp: 1791158400000, values: { requests: 12 } }]} series={[{ id: "requests", label: "Requests" }]} locale="en" timeZone="UTC" label="Requests" /><DonutSummary segments={[{ id: "used", label: "Used", value: 80 }]} total={100} aria-label="80 of 100" center="80 / 100" /></div>);',
    ].join("\n"),
    "radar-chart": "import {createRoot} from \"react-dom/client\";\nimport {RadarChart,RadarGrid,RadarAxis,RadarLabels,RadarArea} from \"@/src/components/ui/radar-chart\";\nimport \"./index.css\";\nconst metrics=[{key:\"speed\",label:\"Speed\"},{key:\"quality\",label:\"Quality\"},{key:\"coverage\",label:\"Coverage\"}];const data=[{label:\"Current\",values:{speed:80,quality:70,coverage:60}}];\ncreateRoot(document.getElementById(\"root\")!).render(<RadarChart data={data} metrics={metrics} animate={false}><RadarGrid/><RadarAxis/><RadarArea index={0}/><RadarLabels/></RadarChart>);\n",
    "ring-chart": "import {createRoot} from \"react-dom/client\";\nimport {RingChart,Ring,RingCenter} from \"@/src/components/ui/ring-chart\";\nimport \"./index.css\";\nconst data=[{label:\"Requests\",value:72,maxValue:100},{label:\"Storage\",value:48,maxValue:80}];\ncreateRoot(document.getElementById(\"root\")!).render(<RingChart data={data} size={180} geometryScrubbing><><Ring index={0}/><Ring index={1} lineCap=\"butt\"/><RingCenter>{({value,label})=><span>{label}: {value}</span>}</RingCenter></></RingChart>);\n",
    "line-chart": "\"use client\";\nimport {LineChart,Line} from \"@/src/components/ui/line-chart\";\nimport {Grid,XAxis,YAxis,ChartTooltip} from \"@/src/components/ui/chart-core\";\nconst data=[{date:\"2026-10-01\",value:10},{date:\"2026-10-02\",value:20}];\nfunction Page(){return <LineChart data={data}><Grid horizontal/><Line dataKey=\"value\"/><XAxis/><YAxis/><ChartTooltip/></LineChart>;}\nimport {createRoot} from \"react-dom/client\";\nimport \"./index.css\";\ncreateRoot(document.getElementById(\"root\")!).render(<Page/>);\n",
    "bar-chart": "\"use client\";\nimport {BarChart,Bar,BarXAxis,BarYAxis} from \"@/src/components/ui/bar-chart\";\nimport {Grid,ChartTooltip} from \"@/src/components/ui/chart-core\";\nconst data=[{name:\"Mon\",value:10},{name:\"Tue\",value:20}];\nfunction Page(){return <BarChart data={data}><Grid horizontal/><Bar dataKey=\"value\"/><BarXAxis/><BarYAxis/><ChartTooltip/></BarChart>;}\nimport {createRoot} from \"react-dom/client\";\nimport \"./index.css\";\ncreateRoot(document.getElementById(\"root\")!).render(<Page/>);\n",
    "pie-chart": "\"use client\";\nimport {PieChart,PieSlice,PieCenter} from \"@/src/components/ui/pie-chart\";\nconst data=[{label:\"Direct\",value:30},{label:\"Search\",value:20}];\nfunction Page(){return <PieChart data={data} innerRadius={60}><PieSlice index={0}/><PieSlice index={1}/><PieCenter/></PieChart>;}\nimport {createRoot} from \"react-dom/client\";\nimport \"./index.css\";\ncreateRoot(document.getElementById(\"root\")!).render(<Page/>);\n",
    "heatmap-chart": "\"use client\";\nimport {useState} from \"react\";\nimport {HeatmapMatrix,HeatmapChart,HeatmapCells,HeatmapXAxis,HeatmapYAxis,HeatmapTooltip} from \"@/src/components/ui/heatmap-chart\";\nconst data=Array.from({length:20},(_,column)=>({bin:column,bins:Array.from({length:7},(_,row)=>({bin:row,count:(column+row)%5,date:new Date(2026,0,4+column*7+row)}))}));\nfunction Page(){const [selection,setSelection]=useState(\"\");return <><output aria-live=\"polite\">{selection}</output><HeatmapMatrix ariaLabel=\"Hourly activity\" data={data} height={240} max={4} points={[{column:0,row:1,label:\"Limit\"}]} /><HeatmapChart data={data} onCellSelect={bin=>setSelection(`${bin.date.toISOString()}: ${bin.count}`)}><HeatmapCells/><HeatmapXAxis/><HeatmapYAxis/><HeatmapTooltip/></HeatmapChart></>;}\nimport {createRoot} from \"react-dom/client\";\nimport \"./index.css\";\ncreateRoot(document.getElementById(\"root\")!).render(<Page/>);\n",
    "live-line-chart": "\"use client\";\nimport {useState,useEffect} from \"react\";\nimport {LiveLineChart,LiveLine,LiveXAxis,LiveYAxis,type LiveLinePoint} from \"@/src/components/ui/live-line-chart\";\nimport {Grid,ChartTooltip} from \"@/src/components/ui/chart-core\";\nfunction Page(){const [data,setData]=useState<LiveLinePoint[]>([]);const [value,setValue]=useState(42);useEffect(()=>{const timer=window.setInterval(()=>{const time=Date.now()/1000;const next=42+Math.sin(time)*5;setValue(next);setData(rows=>[...rows.filter(p=>p.time>time-60),{time,value:next}]);},1000);return ()=>window.clearInterval(timer);},[]);return <LiveLineChart data={data} value={value}><Grid horizontal/><LiveLine dataKey=\"value\"/><LiveXAxis/><LiveYAxis/><ChartTooltip/></LiveLineChart>;}\nimport {createRoot} from \"react-dom/client\";\nimport \"./index.css\";\ncreateRoot(document.getElementById(\"root\")!).render(<Page/>);\n",
    "area-chart": "\"use client\";\n\nimport { AreaChart, Area } from \"@/src/components/ui/area-chart\";\nimport { Grid, XAxis, YAxis, ChartTooltip } from \"@/src/components/ui/chart-core\";\n\nconst data = [\n  {\n    \"date\": \"2026-10-01\",\n    \"requests\": 120,\n    \"comparison\": 80,\n    \"latency\": 28\n  },\n  {\n    \"date\": \"2026-10-02\",\n    \"requests\": 210,\n    \"comparison\": 140,\n    \"latency\": 34\n  },\n  {\n    \"date\": \"2026-10-03\",\n    \"requests\": 170,\n    \"comparison\": 110,\n    \"latency\": 31\n  },\n  {\n    \"date\": \"2026-10-04\",\n    \"requests\": 320,\n    \"comparison\": 220,\n    \"latency\": 42\n  },\n  {\n    \"date\": \"2026-10-05\",\n    \"requests\": 280,\n    \"comparison\": 200,\n    \"latency\": 37\n  },\n  {\n    \"date\": \"2026-10-06\",\n    \"requests\": 390,\n    \"comparison\": 270,\n    \"latency\": 48\n  },\n  {\n    \"date\": \"2026-10-07\",\n    \"requests\": 340,\n    \"comparison\": 240,\n    \"latency\": 44\n  }\n];\n\nfunction Example() {\nreturn <AreaChart data={data}><Grid horizontal /><Area dataKey=\"requests\" /><XAxis /><YAxis /><ChartTooltip /></AreaChart>;\n}\nimport { createRoot } from \"react-dom/client\";\nimport \"./index.css\";\ncreateRoot(document.getElementById(\"root\")!).render(<Example />);\n",
    "funnel-chart": [
      'import { createRoot } from "react-dom/client";',
      'import { FunnelChart, type FunnelStage } from "@/src/components/ui/funnel-chart";',
      'import "./index.css";',
      'const data: FunnelStage[] = [{ label: "Visits", value: 100 }, { label: "Orders", value: 20 }];',
      'createRoot(document.getElementById("root")!).render(<FunnelChart data={data} grid />);',
    ].join("\n"),
    "chart-primitives": [
      'import { createRoot } from "react-dom/client";',
      'import { ChartLegend, SegmentedBar } from "@/src/components/ui/chart-primitives";',
      'import "./index.css";',
      'const segments = [{ id: "files", label: "Files", value: 80 }];',
      'createRoot(document.getElementById("root")!).render(<div><SegmentedBar mode="capacity" total={100} segments={segments} valueText="80 / 100" /><ChartLegend items={[{ id: "files", label: "Files", value: "80" }]} /></div>);',
    ].join("\n"),
    "getting-started-01": [
      'import { createRoot } from "react-dom/client";',
      'import { GettingStarted, gettingStartedDemoTasks } from "@/src/components/blocks/getting-started-01";',
      'import "./index.css";',
      'createRoot(document.getElementById("root")!).render(<GettingStarted tasks={gettingStartedDemoTasks} />);',
    ].join("\n"),
    "ai-gateway-overview-01": [
      'import { createRoot } from "react-dom/client";',
      'import { AiGatewayOverview, createAiGatewayOverviewDemoData } from "@/src/components/blocks/ai-gateway-overview-01";',
      'import "./index.css";',
      'createRoot(document.getElementById("root")!).render(<AiGatewayOverview data={createAiGatewayOverviewDemoData("30d")} range="30d" />);',
    ].join("\n"),
    "deployment-detail-01": [
      'import { createRoot } from "react-dom/client";',
      'import { DeploymentDetail, deploymentDetailDemoData } from "@/src/components/blocks/deployment-detail-01";',
      'import "./index.css";',
      'createRoot(document.getElementById("root")!).render(<DeploymentDetail data={deploymentDetailDemoData} />);',
      '',
    ].join("\n"),
    "cost-estimate-01": [
      'import { createRoot } from "react-dom/client";',
      'import { useState } from "react";',
      'import { CostEstimate, costEstimateDemoInputs, costEstimateDemoRegions, costEstimateDemoRateCards } from "@/src/components/blocks/cost-estimate-01";',
      'import "./index.css";',
      'function Demo() { const [value, setValue] = useState(costEstimateDemoInputs); return <CostEstimate value={value} onValueChange={setValue} rateCard={costEstimateDemoRateCards[value.regionId]} regions={costEstimateDemoRegions} />; }',
      'createRoot(document.getElementById("root")!).render(<Demo />);',
    ].join("\n"),
    "support-analytics-01": [
      'import { createRoot } from "react-dom/client";',
      'import { useState } from "react";',

      'import { SupportAnalytics, createSupportAnalyticsDemoData, type SupportAnalyticsQuery } from "@/src/components/blocks/support-analytics-01";',

      'import "./index.css";',

      'function Demo() { const [query, setQuery] = useState<SupportAnalyticsQuery>({ range: "this-week", channel: "all" }); return <SupportAnalytics scopeId="support-demo" data={createSupportAnalyticsDemoData(query)} {...query} onRangeChange={(range) => setQuery({ ...query, range })} onChannelChange={(channel) => setQuery({ ...query, channel })} />; }',

      'createRoot(document.getElementById("root")!).render(<Demo />);',
    ].join("\n"),
    "transaction-details-01": [
      'import { createRoot } from "react-dom/client";',
      'import { TransactionDetails, transactionDetailsDemoData } from "@/src/components/blocks/transaction-details-01";',
      'import "./index.css";',
      'createRoot(document.getElementById("root")!).render(<TransactionDetails transactionId={transactionDetailsDemoData.id} data={transactionDetailsDemoData} />);',
    ].join("\n"),
    "security-overview-01": [
      'import { createRoot } from "react-dom/client";',
      'import { SecurityOverview, securityOverviewDemoData } from "@/src/components/blocks/security-overview-01";',
      'import "./index.css";',
      'createRoot(document.getElementById("root")!).render(<SecurityOverview scopeId="northwind" data={securityOverviewDemoData} range="30d" onRangeChange={() => {}} />);',
      '',
    ].join("\n"),
    "project-monitor-01": [
      'import { createRoot } from "react-dom/client";',
      'import { ProjectMonitor, projectMonitorDemoData } from "@/src/components/blocks/project-monitor-01";',
      'import "./index.css";',
      'createRoot(document.getElementById("root")!).render(<ProjectMonitor data={projectMonitorDemoData} />);',
      '',
    ].join("\n"),
    "model-router-01": [
      'import { createRoot } from "react-dom/client";',
      'import { ModelRouter, modelRouterDemoData } from "@/src/components/blocks/model-router-01";',
      'import "./index.css";',
      'createRoot(document.getElementById("root")!).render(<ModelRouter data={modelRouterDemoData} />);',
      '',
    ].join("\n"),
    "local-models-01": [
      'import { createRoot } from "react-dom/client";',
      'import { useState } from "react";',
      'import { LocalModels, localModelsDemoData, localModelsDemoValue } from "@/src/components/blocks/local-models-01";',
      'import "./index.css";',
      'function Example() { const [value, setValue] = useState(localModelsDemoValue); const [applied, setApplied] = useState(localModelsDemoValue); return <LocalModels data={localModelsDemoData} value={value} appliedValue={applied} onValueChange={setValue} onApply={setApplied} />; }',
      'createRoot(document.getElementById("root")!).render(<Example />);',
      '',
    ].join("\n"),
    "storage-usage-01": [
      'import { createRoot } from "react-dom/client";',
      'import { StorageUsage, storageUsageDemoData } from "@/src/components/blocks/storage-usage-01";',
      'import "./index.css";',
      'createRoot(document.getElementById("root")!).render(<StorageUsage data={storageUsageDemoData} />);',
      '',
    ].join("\n"),
    "user-account-01": [
      "import { createRoot } from \"react-dom/client\";",
      "import { UserAccount } from \"@/src/components/blocks/user-account-01\";",
      "import \"./index.css\";",
      "createRoot(document.getElementById(\"root\")!).render(<UserAccount user={{ name: \"Install verified\" }} theme=\"dark\" onThemeChange={() => undefined} onSignOut={async () => undefined} />);",
    ].join("\n"),
    button: [
      'import { createRoot } from "react-dom/client";',
      'import { Button } from "@/src/components/ui/button";',
      'import "./index.css";',
      'createRoot(document.getElementById("root")!).render(<Button className="border-hairline border-border animate-in fade-in duration-fast">Install verified</Button>);',
      '',
    ].join("\n"),
    card: [
      'import { createRoot } from "react-dom/client";',
      'import { Card, CardContent, CardTitle } from "@/src/components/ui/card";',
      'import "./index.css";',
      'createRoot(document.getElementById("root")!).render(<Card><CardContent><CardTitle>Install verified</CardTitle></CardContent></Card>);',
      '',
    ].join("\n"),
    "ask-user-questions": [
      'import { createRoot } from "react-dom/client";',
      'import { AskUserQuestions } from "@/src/components/ui/ask-user-questions";',
      'import "./index.css";',
      'createRoot(document.getElementById("root")!).render(<AskUserQuestions questions={[{ id: "verified", title: "Install verified?", options: [{ title: "Yes" }, { title: "No" }] }]} />);',
      '',
    ].join("\n"),
    "code-block": [
      'import { createRoot } from "react-dom/client";',
      'import { CodeBlock } from "@/src/components/ui/code-block";',
      'import { CodeEditProvider } from "@/src/components/ui/code-block/edit";',
      'import { CodeStream } from "@/src/components/ui/code-block/stream";',
      'import { CodeWorkerProvider } from "@/src/components/ui/code-block/worker";',
      'import "./index.css";',
      '',
      'const file = { name: "verified.ts", contents: "export const verified = true;", lang: "typescript" as const };',
      'const source = () => new ReadableStream<string>({ start(controller) { controller.enqueue(file.contents); controller.close(); } });',
      'createRoot(document.getElementById("root")!).render(<CodeWorkerProvider poolSize={1}><CodeEditProvider><CodeBlock file={file} /><CodeStream source={source} /></CodeEditProvider></CodeWorkerProvider>);',
      '',
    ].join("\n"),
    tree: [
      'import { createRoot } from "react-dom/client";',
      'import { Tree } from "@/src/components/ui/tree";',
      'import "./index.css";',
      'createRoot(document.getElementById("root")!).render(<Tree aria-label="Install verified" items={[{ key: "verified", label: "Install verified" }]} selectionMode="single" />);',
      '',
    ].join("\n"),
    "resource-list-page-01": [
      'import { createRoot } from "react-dom/client";',
      'import { ResourceListPage } from "@/src/components/blocks/resource-list-page-01";',
      'import "./index.css";',
      'createRoot(document.getElementById("root")!).render(<main style={{ height: "100svh" }}><ResourceListPage className="min-h-0" /></main>);',
      '',
    ].join("\n"),
    "resource-list-table-01": [
      'import { createRoot } from "react-dom/client";',
      'import { ResourceListTable } from "@/src/components/blocks/resource-list-table-01";',
      'import "./index.css";',
      'createRoot(document.getElementById("root")!).render(<ResourceListTable showCreateAction={false} surface="plain" />);',
      '',
    ].join("\n"),
    "member-tree": [
      'import { createRoot } from "react-dom/client";',
      'import { MemberTree } from "@/src/components/ui/member-tree";',
      'import "./index.css";',
      'createRoot(document.getElementById("root")!).render(<MemberTree aria-label="Install verified" items={[{ key: "member:verified", type: "member", memberId: "verified", label: "Install verified" }]} />);',
      '',
    ].join("\n"),
    "file-tree": [
      'import { createRoot } from "react-dom/client";',
      'import { FileTree } from "@/src/components/ui/file-tree";',
      'import "./index.css";',
      'createRoot(document.getElementById("root")!).render(<FileTree aria-label="Install verified" items={[{ key: "file:verified", type: "file", label: "Install verified.txt", extension: "txt" }]} />);',
      '',
    ].join("\n"),
    "operations-workspace-shell-01": [
      'import { createRoot } from "react-dom/client";',
      'import { OperationsWorkspaceShell } from "@/src/components/blocks/operations-workspace-shell-01";',
      'import "./index.css";',
      'createRoot(document.getElementById("root")!).render(<OperationsWorkspaceShell title="Verify" activeNavigation="home" />);',
    ].join("\n"),
    "list-pagination": [
      'import { createRoot } from "react-dom/client";',
      'import { ListPagination } from "@/src/components/ui/list-pagination";',
      'import "./index.css";',
      'createRoot(document.getElementById("root")!).render(<ListPagination total={11} page={0} pageSize={5} onPageChange={() => {}} onPageSizeChange={() => {}} />);',
    ].join("\n"),
  };
  examples["agent-runs-01"] = [
    'import { createRoot } from "react-dom/client";',
    'import { AgentRuns, createAgentRunsDemoData, agentRunsZhLabels, type AgentRunsData } from "@/src/components/blocks/agent-runs-01";',
    'import "./index.css";',
    'const data: AgentRunsData = createAgentRunsDemoData();',
    'createRoot(document.getElementById("root")!).render(<AgentRuns data={data} labels={agentRunsZhLabels} locale="zh-CN" timeZone="Asia/Shanghai" pageSize={6} defaultExpandedRunId="run-86" />);',
  ].join("\n");
  examples["agent-run-01"] = [
    'import { createRoot } from "react-dom/client";',
    'import { AgentRun } from "@/src/components/blocks/agent-run-01";',
    'import "./index.css";',
    agentRunExample,
    'createRoot(document.getElementById("root")!).render(<AgentRun run={run} />);',
  ].join("\n");
  examples["agent-orchestration-01"] = [
    'import { createRoot } from "react-dom/client";',
    'import { AgentOrchestration, createAgentOrchestrationDemoData } from "@/src/components/blocks/agent-orchestration-01";',
    'import "./index.css";',
    'createRoot(document.getElementById("root")!).render(<AgentOrchestration data={createAgentOrchestrationDemoData()} currentTime={26.4} />);',
  ].join("\n");
  examples["account-activity-01"] = [
    'import { createRoot } from "react-dom/client";',
    'import { AccountActivity, accountActivityDemoData } from "@/src/components/blocks/account-activity-01";',
    'import "./index.css";',
    'createRoot(document.getElementById("root")!).render(<AccountActivity data={accountActivityDemoData} />);',
  ].join("\n");
  examples["context-window-01"] = [
    'import { createRoot } from "react-dom/client";',
    'import { ContextWindow, createContextWindowDemoData } from "@/src/components/blocks/context-window-01";',
    'import "./index.css";',
    'createRoot(document.getElementById("root")!).render(<ContextWindow data={createContextWindowDemoData()} />);',
  ].join("\n");
  examples["tool-calls-01"] = [
    'import { createRoot } from "react-dom/client";',
    'import { ToolCallsThread, createToolCallsDemoParts } from "@/src/components/blocks/tool-calls-01";',
    'import "./index.css";',
    'createRoot(document.getElementById("root")!).render(<div className="h-96"><ToolCallsThread prompt="Check search" parts={createToolCallsDemoParts()} composer={<textarea aria-label="Message" />} /></div>);',
  ].join("\n");
  examples["artifact-01"] = [
    'import { createRoot } from "react-dom/client";',
    'import "./index.css";',
    'import { ArtifactWorkspace, ArtifactPreviewPanel, GeneratedArtifactCard, createArtifactDemoDocuments } from "@/src/components/blocks/artifact-01";',
    'import { ArtifactContent } from "@/src/components/blocks/artifact-01/artifact-content";',
    'const artifact = createArtifactDemoDocuments()[0];',
    'function Example() { return <><ArtifactContent artifact={artifact} revision={artifact.revisions[0]} view="code" /><div className="h-96"><ArtifactWorkspace artifact={artifact} composer={<textarea aria-label="Draft" />}><GeneratedArtifactCard artifact={artifact} onOpen={() => {}} /></ArtifactWorkspace></div><div className="h-96"><ArtifactPreviewPanel artifact={artifact} /></div></>; }',
    'createRoot(document.getElementById("root")!).render(<Example />);',
  ].join("\n");
  examples["chat-workspace-01"] = [
    'import { createRoot } from "react-dom/client";',
    'import { useState } from "react";',
    'import { ChatWorkspace, ArtifactPanel, ArtifactCard, getPendingReviewResources, type ArtifactResource } from "@/src/components/blocks/chat-workspace-01";',
    'import { ChatAssistantMessage } from "@/src/components/ui/chat-thread";',
    'import "./index.css";',
    'import { ArtifactCodePreview } from "@/src/components/blocks/chat-workspace-01/artifact-code-preview";',
    'const resources: ArtifactResource[] = [{ id: "code", version: "1", kind: "code", name: "test.ts", content: "export const ready = true;", previousContent: "", review: "pending" }, { id: "guide", version: "1", kind: "markdown", name: "README.md", content: "# Install verified" }];',
    'function Example() { const [activeId, setActiveId] = useState("code"); return <><ArtifactCodePreview resource={resources[0]} view="source" split={false} /><span>{getPendingReviewResources(resources).length} pending</span><div className="h-96"><ChatWorkspace composer={<textarea aria-label="Draft" />} artifacts={<ArtifactPanel resources={resources} activeId={activeId} onActiveIdChange={setActiveId} />}><ChatAssistantMessage id="reply" text="Install verified"><ArtifactCard resources={resources} onOpen={(item) => setActiveId(item.id)} /></ChatAssistantMessage></ChatWorkspace></div><div className="h-96"><ArtifactPanel resources={resources} /></div></>; }',
    'createRoot(document.getElementById("root")!).render(<Example />);',
  ].join("\n");
  examples["chat-thread-01"] = [
    'import {createRoot} from "react-dom/client";',
    'import { useState } from "react";',
    'import "./index.css";',
    'import { ChatThread, ChatUserMessage, ChatAssistantMessage, ChatMarkdown } from "@/src/components/blocks/chat-thread-01";',
    'import { Markdown } from "@/src/components/ui/markdown";',
    'import { ChatMessageAction, ChatMessageAttachments, ChatMessageCopy, ChatMessageEditor, ChatMessageBranchSwitch } from "@/src/components/ui/chat-message";',
    'const tableMarkdown = "| Surface | Status |\\n| --- | ---: |\\n| Chat Thread | Ready |";',
    'function StandaloneParts() { return <><Markdown text={tableMarkdown} /><ChatMessageCopy text="copy" /><ChatMessageAction label="Edit" onClick={() => {}}>E</ChatMessageAction><ChatMessageAttachments files={[{id:"f",name:"brief.md"}]} /><ChatMessageEditor text="draft" onSave={() => {}} onCancel={() => {}} /><ChatMessageBranchSwitch branch={{index:0,count:2,onChange:() => {}}} /></>; }',
    'function Demo() { const [bookmarks, setBookmarks] = useState<string[]>([]); return <div className="h-96"><StandaloneParts /><ChatThread bookmarkedIds={bookmarks} onBookmarkChange={(id, saved) => setBookmarks(saved ? [id] : [])} composer={<textarea aria-label="Draft" />}><ChatUserMessage id="user" text="Verify installation" /><ChatAssistantMessage id="assistant" text="Install verified" model="Test model" modelLogo={<span>✦</span>} provider="Test provider" metrics={{ttftMs:42}} last><ChatMarkdown text={tableMarkdown} /></ChatAssistantMessage></ChatThread></div>; }',
    'createRoot(document.getElementById("root")!).render(<Demo />);',
    '',
  ].join("\n");
  examples["model-selector-01"] = [
    'import { createRoot } from "react-dom/client";',
    'import { useState } from "react";',
    'import { ModelSelector, createModelSelectorDemoModels, modelSelectorDemoValue } from "@/src/components/blocks/model-selector-01";',
    'import "./index.css";',
    'function Demo() { const [value, setValue] = useState(modelSelectorDemoValue); return <ModelSelector models={createModelSelectorDemoModels()} value={value} onValueChange={setValue} defaultOpen />; }',
    'createRoot(document.getElementById("root")!).render(<Demo />);',
  ].join("\n");
  examples["usage-forecast-02"] = [
    'import { createRoot } from "react-dom/client";',
    'import { UsageBudgetForecast, usageBudgetForecastDemoData } from "@/src/components/blocks/usage-forecast-02";',
    'import "./index.css";',
    'createRoot(document.getElementById("root")!).render(<UsageBudgetForecast data={usageBudgetForecastDemoData} />);',
  ].join("\n");
  examples["usage-forecast-01"] = [
    'import { createRoot } from "react-dom/client";',
    'import { UsageForecast, usageForecastDemoAccounts, usageForecastDemoNow } from "@/src/components/blocks/usage-forecast-01";',
    'import "./index.css";',
    'createRoot(document.getElementById("root")!).render(<UsageForecast accounts={usageForecastDemoAccounts} now={usageForecastDemoNow} />);',
  ].join("\n");
  examples["fleet-health-01"] = [
    'import { createRoot } from "react-dom/client";',
    'import { FleetHealth, createFleetHealthDemoData, fleetHealthDemoClusters } from "@/src/components/blocks/fleet-health-01";',
    'import "./index.css";',
    'createRoot(document.getElementById("root")!).render(<FleetHealth data={createFleetHealthDemoData()} clusterId="kestrel-iad-3" clusters={fleetHealthDemoClusters} />);',
  ].join("\n");
  examples["design-stack-01"] = [
    'import { createRoot } from "react-dom/client";',
    'import { DesignStack, designStackDemoItems, useDesignStackHistory } from "@/src/components/blocks/design-stack-01";',
    'function App() { const { items, onItemsChange, history } = useDesignStackHistory(designStackDemoItems); return <DesignStack items={items} onItemsChange={onItemsChange} history={history} />; }',
    'createRoot(document.getElementById("root")!).render(<App />);',
  ].join("\n");
  examples["agent-tasks-01"] = [
    'import { createRoot } from "react-dom/client";',
    'import { AgentTasks, agentTasksDemoData } from "@/src/components/blocks/agent-tasks-01";',
    'import "./index.css";',
    'createRoot(document.getElementById("root")!).render(<AgentTasks tasks={agentTasksDemoData} defaultExpandedTaskId="migration" />);',
  ].join("\n");
  examples["agent-queue-01"] = [
    'import { createRoot } from "react-dom/client";',
    'import { AgentQueue } from "@/src/components/blocks/agent-queue-01";',
    'import "./index.css";',
    `createRoot(document.getElementById("root")!).render(${agentQueueExample});`,
  ].join("\n");
  examples["fallback-chain-01"] = [
    'import { createRoot } from "react-dom/client";',
    'import { FallbackChain } from "@/src/components/blocks/fallback-chain-01";',
    'import "./index.css";',
    `createRoot(document.getElementById("root")!).render(${fallbackChainExample});`,
  ].join("\n");
  examples["appearance-settings-01"] = [
    'import { createRoot } from "react-dom/client";',
    'import { useState } from "react";',
    'import { AppearanceSettings, defaultAppearanceSettings } from "@/src/components/blocks/appearance-settings-01";',
    'import "./index.css";',
    'function Example() { const [value, setValue] = useState(defaultAppearanceSettings); return <AppearanceSettings value={value} onValueChange={setValue} />; }',
    'createRoot(document.getElementById("root")!).render(<Example />);',
  ].join("\n");
  examples["file-upload-01"] = [
    'import { createRoot } from "react-dom/client";',
    'import { FileUpload } from "@/src/components/blocks/file-upload-01";',
    'import "./index.css";',
    'createRoot(document.getElementById("root")!).render(<FileUpload items={[{ id: "verified", name: "verified.txt", size: 1024, uploadedBytes: 512, status: "uploading" }]} />);',
    '',
  ].join("\n");
  examples["sales-conversion-funnel-01"] = [
    'import { createRoot } from "react-dom/client";',
    'import { SalesConversionFunnel, salesFunnelDemoStages, salesFunnelDemoTeams } from "@/src/components/blocks/sales-conversion-funnel-01";',
    'import "./index.css";',
    'createRoot(document.getElementById("root")!).render(<SalesConversionFunnel stages={salesFunnelDemoStages} teams={salesFunnelDemoTeams} />);',
    '',
  ].join("\n");
  examples["website-analytics-01"] = [
    'import { createRoot } from "react-dom/client";',
    'import { useState } from "react";',
    'import { WebsiteAnalytics, createWebsiteAnalyticsDemoData, type WebsiteAnalyticsRange } from "@/src/components/blocks/website-analytics-01";',
    'import "./index.css";',
    'function Example() { const [range, setRange] = useState<WebsiteAnalyticsRange>("30d"); return <WebsiteAnalytics site="example.com" range={range} onRangeChange={setRange} data={createWebsiteAnalyticsDemoData(range)} />; }',
    'createRoot(document.getElementById("root")!).render(<Example />);',
    '',
  ].join("\n");
  examples["file-type"] = [
    'import { createRoot } from "react-dom/client";',
    'import { FileType } from "@/src/components/ui/file-type";',
    'import "./index.css";',
    'createRoot(document.getElementById("root")!).render(<div><FileType fileName="Report.PDF" /><FileType extension="xlsx" variant="solid" size="mini" /><FileType extension="sketch" variant="light" size="xl" /><FileType extension="unknown" variant="mono" /></div>);',
  ].join("\n");
  examples["badge"] = "import { Badge } from \"@/src/components/ui/badge\";\nexport default function App() { return <Badge variant=\"strong\" status=\"danger\">Install verified</Badge>; }\n";
  examples["model-detail-02"] = "import { ModelDetail02 } from \"@/src/components/blocks/model-detail-02\";\nexport default function App() { return <ModelDetail02 />; }\n";
  const unifiedSource = component !== "chart" || verifyUnification ? unificationConsumerExample(component, "vite") : undefined;
  examples["resource-cost-01"] = [
    'import { createRoot } from "react-dom/client";',
    'import { ResourceCost, resourceCostDemoItems } from "@/src/components/blocks/resource-cost-01";',
    'import "./index.css";',
    'createRoot(document.getElementById("root")!).render(<ResourceCost items={resourceCostDemoItems} />);',
    '',
  ].join("\n");
  examples["model-selector"] = [
    'import { createRoot } from "react-dom/client";',
    'import { useState } from "react";',
    'import { ModelSelector } from "@/src/components/ui/model-selector";',
    'import "./index.css";',
    'function Example() { const [value,setValue]=useState({modelId:"auto",extendedThinking:false,webSearch:false}); return <ModelSelector models={[{id:"auto",name:"Auto",description:"Choose per message",icon:"A"}]} value={value} onValueChange={setValue} />; }',
    'createRoot(document.getElementById("root")!).render(<Example />);',
  ].join("\n");
  examples["context-map"] = [
    'import { createRoot } from "react-dom/client";',
    'import { ContextMap } from "@/src/components/ui/context-map";',
    'import "./index.css";',
    `createRoot(document.getElementById("root")!).render(${contextMapExample});`,
  ].join("\n");
  examples["context-window"] = [
    "import { createRoot } from \"react-dom/client\";",
    "import { ContextWindow, ContextWindowCompact, ContextWindowUsage, type ContextWindowData } from \"@/src/components/ui/context-window\";",
    "const data: ContextWindowData = {capacity:32000,systemTokens:2000,toolTokens:1000,docs:[{id:\"guide\",title:\"Guide\",tokens:6000}],memory:[],history:[]};",
    "import \"./index.css\";",
    "createRoot(document.getElementById(\"root\")!).render(<><ContextWindow data={data} /><ContextWindowCompact data={data} /><ContextWindowUsage data={data} /></>);",
  ].join("\n");
  examples["context-window-02"] = [
    'import { createRoot } from "react-dom/client";',
    'import { ContextWindowCompact, ContextWindowUsage, createContextWindowCompactDemoData } from "@/src/components/blocks/context-window-02";',
    'import "./index.css";',
    'const data = createContextWindowCompactDemoData();',
    'createRoot(document.getElementById("root")!).render(<><ContextWindowUsage data={data} /><ContextWindowCompact data={data} /></>);',
  ].join("\n");
  examples["artifact-card"] = [
    'import { createRoot } from "react-dom/client";',
    'import { ArtifactCard } from "@/src/components/ui/artifact-card";',
    'import "./index.css";',
    'createRoot(document.getElementById("root")!).render(<ArtifactCard resources={[{id:"page",name:"page.html",kind:"code",description:"Generated page"}]} onOpen={() => {}} />);',
  ].join("\n");
  examples["chat-thread"] = [
    'import {createRoot} from "react-dom/client";',
    'import { useState } from "react";',
    'import "./index.css";',
    'import { ChatThread, ChatUserMessage, ChatAssistantMessage, ChatMarkdown } from "@/src/components/ui/chat-thread";',
    'import { Markdown } from "@/src/components/ui/markdown";',
    'import { ChatMessageAction, ChatMessageAttachments, ChatMessageCopy, ChatMessageEditor, ChatMessageBranchSwitch } from "@/src/components/ui/chat-message";',
    'const tableMarkdown = "| Surface | Status |\\n| --- | ---: |\\n| Chat Thread | Ready |";',
    'function StandaloneParts() { return <><Markdown text={tableMarkdown} /><ChatMessageCopy text="copy" /><ChatMessageAction label="Edit" onClick={() => {}}>E</ChatMessageAction><ChatMessageAttachments files={[{id:"f",name:"brief.md"}]} /><ChatMessageEditor text="draft" onSave={() => {}} onCancel={() => {}} /><ChatMessageBranchSwitch branch={{index:0,count:2,onChange:() => {}}} /></>; }',
    'function Demo() { const [bookmarks, setBookmarks] = useState<string[]>([]); return <div className="h-96"><StandaloneParts /><ChatThread bookmarkedIds={bookmarks} onBookmarkChange={(id, saved) => setBookmarks(saved ? [id] : [])} composer={<textarea aria-label="Draft" />}><ChatUserMessage id="user" text="Verify installation" /><ChatAssistantMessage id="assistant" text="Install verified" model="Test model" modelLogo={<span>✦</span>} provider="Test provider" metrics={{ttftMs:42}} last><ChatMarkdown text={tableMarkdown} /></ChatAssistantMessage></ChatThread></div>; }',
    'createRoot(document.getElementById("root")!).render(<Demo />);',
    '',
  ].join("\n");
  examples["artifact-panel"] = [
    "import { createRoot } from \"react-dom/client\";",
    "import \"./index.css\";",
    "import { ArtifactPanel, type ArtifactResource } from \"@/src/components/ui/artifact-panel\";",
    'import { ArtifactCodePreview } from "@/src/components/ui/artifact-panel/code-preview";',
    "const resources: ArtifactResource[] = [{id:\"guide\",version:\"1\",name:\"README.md\",kind:\"markdown\",content:\"# Preview verified\",previousContent:\"# Guide\",review:\"pending\"}];",
    "createRoot(document.getElementById(\"root\")!).render(<><ArtifactCodePreview resource={resources[0]} view=\"diff\" split={true} /><div className=\"h-96\"><ArtifactPanel resources={resources} onReview={() => {}} /></div></>);",
  ].join("\n");
  examples["artifact-preview-panel"] = [
    "import { createRoot } from \"react-dom/client\";",
    "import \"./index.css\";",
    "import { ArtifactPreviewPanel, type ArtifactDocument } from \"@/src/components/ui/artifact-preview-panel\";",
    'import { ArtifactContent } from "@/src/components/ui/artifact-preview-panel/content";',
    "const artifact: ArtifactDocument = {id:\"welcome\",title:\"Welcome\",filename:\"welcome.html\",kind:\"html\",revisions:[{id:\"v1\",content:\"<h1>Welcome</h1>\"},{id:\"v2\",content:\"<h1>Welcome back</h1>\"}]};",
    "createRoot(document.getElementById(\"root\")!).render(<><ArtifactContent artifact={artifact} revision={artifact.revisions[1]} previous={artifact.revisions[0]} view=\"changes\" /><div className=\"h-96\"><ArtifactPreviewPanel artifact={artifact} /></div></>);",
  ].join("\n");
  let source = styles ? consumerStyleExample("vite") : unifiedSource ?? iconConsumerExample(component, "vite") ?? chartConsumerExample(component, "vite") ?? compoundConsumerExample(component, "vite") ?? examples[component];
  if (!source) throw new Error(`No Vite entry example is defined for ${component}`);
  if (verifyUnification && !unifiedSource && !styles) {
    source = source.replace(/\.render\(([\s\S]+)\);?\s*$/, `.render(<main data-consumer="${component}">$1</main>);\n`);
  }
  await writeFile(join(consumer, "src", "main.tsx"), source);
  await command("npx", ["tsc", "--noEmit"], { cwd: consumer });
  await command(manager, ["run", "build"], { cwd: consumer });
  if (manager === "pnpm" && await exists(join(consumer, "package-lock.json"))) throw new Error(`${component}: Vite pnpm consumer created package-lock.json`);
  await assertCompiledUtilities(join(consumer, "dist", "assets"), component);
  if (styles) await verifyConsumerStyles({ consumer, framework: "vite", phase: "components" });
}

const work = await mkdtemp(join(tmpdir(), "zeron-consumer-"));
const server = await registryServer();
const address = server.address();
const baseUrl = `http://127.0.0.1:${address.port}`;

try {
  const pack = JSON.parse(await command("npm", ["pack", "--json", "--pack-destination", work], { cwd: join(ROOT, "packages/cli") }));
  const tarballName = pack[0]?.filename;
  if (typeof tarballName !== "string") throw new Error("npm pack did not report a CLI tarball filename");
  const tarball = join(work, tarballName);
  for (const manager of packageManagers) {
    for (const component of components) {
      const consumer = join(work, `${manager}-${component}`);
      await mkdir(consumer, { recursive: true });
      await writeConsumer(consumer, manager, { starter: component === "button" });
      await installWithCli({ consumer, component, manager, tarball });
      await assertFreeIconInstall(consumer, component);
      await assertChartInstall(consumer, component, manager);
      if (verifyFeedback && ["badge", "alert", "inline-notice"].includes(component)) {
        await verifyFeedbackConsumer({ consumer, framework: "next", component, packageManager: manager, registrySnapshot });
      }
      if (verifyUnification) await verifyUnificationConsumer({ consumer, framework: "next", component, packageManager: manager, registrySnapshot });
      console.log(`Consumer passed: ${manager}/${component}`);
      if (!keepConsumers) await rm(consumer, { recursive: true, force: true });
    }
  }
  for (const manager of vitePackageManagers) for (const component of viteComponents) {
    const workspace = join(work, `vite-${manager}-${component}`);
    const catalog = manager === "pnpm" ? viteReactCatalog : undefined;
    const consumer = catalog ? join(workspace, "app") : workspace;
    await mkdir(consumer, { recursive: true });
    const reactSpec = catalog ? `catalog:${catalog === "default" ? "" : catalog}` : undefined;
    if (catalog) {
      await writeFile(join(workspace, "package.json"), '{"private":true}\n');
      const versions = "react: 19.2.0\nreact-dom: 19.2.0";
      const section = catalog === "default" ? "catalog:\n" : "catalogs:\n  modern:\n";
      const indent = catalog === "default" ? "  " : "    ";
      await writeFile(join(workspace, "pnpm-workspace.yaml"), `packages:\n  - app\n${section}${versions.split("\n").map(line => indent + line).join("\n")}\n`);
    }
    await writeViteConsumer(consumer, manager, reactSpec);
    await installViteComponent({ consumer, component, tarball, manager });
    await assertFreeIconInstall(consumer, component);
    await assertChartInstall(workspace, component, manager);
    if (process.env.ZERON_CONSUMER_CHARTS === "1") await verifyMountedChart(consumer, component);
    if (verifyFeedback && ["badge", "alert", "inline-notice"].includes(component)) {
      await verifyFeedbackConsumer({ consumer, framework: "vite", component, packageManager: manager, registrySnapshot });
    }
    if (verifyUnification) await verifyUnificationConsumer({ consumer, framework: "vite", component, packageManager: manager, registrySnapshot });
    if (catalog) {
      const { dependencies } = JSON.parse(await readFile(join(consumer, "package.json"), "utf8"));
      assert.equal(dependencies.react, reactSpec);
      assert.equal(dependencies["react-dom"], reactSpec);
    }
    console.log(`Consumer passed: ${manager === "npm" ? "vite" : "vite-pnpm"}/${component}${catalog ? ` (catalog: ${catalog})` : ""}`);
    if (!keepConsumers) await rm(workspace, { recursive: true, force: true });
  }
  if (legacyIconRegistry) {
    await verifyIconUpgrade(join(work, "icon-upgrade"), tarball);
  }
  if (legacyChartRegistry) {
    await verifyChartUpgrade(join(work, "chart-upgrade"), tarball);
  }
  if (!styles && viteComponents.length > 0 && vitePackageManagers.length > 0) {
    const rejectionConsumer = join(work, "vite-next-rejection");
    await mkdir(rejectionConsumer, { recursive: true });
    await writeViteConsumer(rejectionConsumer);
    await assertViteRejectsNextBlock({ consumer: rejectionConsumer, tarball });
  }
  console.log(`Consumer ${styles ? "browser styles" : all ? "full" : "smoke"} matrix passed (${components.join(", ")} via ${packageManagers.join(", ")}; Vite: ${viteComponents.join(", ")})`);
} finally {
  await new Promise((resolveClose) => server.close(resolveClose));
  if (keepConsumers) console.log(`Consumer artifacts retained: ${work}`);
  else await rm(work, { recursive: true, force: true });
}
