import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import { chromium } from "playwright";
import { describe, expect, it } from "vitest";

const root = new URL("..", import.meta.url).pathname;
const require = createRequire(join(root, "packages/cli/package.json"));
const execute = promisify(execFile);

async function withThemeProject(extraCss, test) {
  const cwd = await mkdtemp(join(tmpdir(), "zeron-theme-test-"));
  try {
    await symlink(join(root, "node_modules"), join(cwd, "node_modules"), "dir");
    await writeFile(join(cwd, "package.json"), JSON.stringify({
      name: "theme-test", private: true,
      dependencies: { next: "15.5.24", react: "19.2.0", tailwindcss: "^4.1.18" },
    }));
    await writeFile(join(cwd, "tsconfig.json"), JSON.stringify({ compilerOptions: { baseUrl: ".", paths: { "@/*": ["./*"] } } }));
    await writeFile(join(cwd, "components.json"), JSON.stringify({
      style: "new-york", rsc: true, tsx: true,
      tailwind: { config: "", css: "globals.css", baseColor: "neutral", cssVariables: true, prefix: "" },
      aliases: { components: "@/components", ui: "@/components/ui", lib: "@/lib", hooks: "@/hooks", utils: "@/lib/utils" },
    }));
    await writeFile(join(cwd, "globals.css"), [
      '@import "tailwindcss" source(none);',
      '@source inline("rounded-lg rounded-xl bg-primary-action text-fg-default h-control-md");',
      extraCss,
    ].join("\n"));
    const theme = JSON.parse(await readFile(join(root, "public/r/surfaces.json"), "utf8"));
    // Dependencies are already installed locally; avoid package-manager writes
    // through the shared node_modules link during this focused test.
    theme.dependencies = [];
    await writeFile(join(cwd, "surfaces.json"), JSON.stringify(theme));
    await test(cwd);
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
}

async function installTheme(cwd) {
  await execute(process.execPath, [require.resolve("shadcn"), "add", join(cwd, "surfaces.json"), "--cwd", cwd, "--yes"], { timeout: 30_000 });
  const stylesheet = join(cwd, "globals.css");
  const source = await readFile(stylesheet, "utf8");
  const { css } = await postcss([tailwind()]).process(source, { from: stylesheet });
  return { source, css };
}

// Exercise the pinned installation engine, not a hand-written approximation
// of its CSS output. The full consumer matrix separately installs dependencies.
describe("consumer theme CSS after actual Registry installation", () => {
  it.each([undefined, "1.25rem"])("compiles the base layer and preserves native/host radius (%s)", async (radius) => {
    await withThemeProject(radius ? `@theme { --radius-lg: ${radius}; }` : "", async (cwd) => {
      for (let install = 0; install < 2; install++) {
        const { source, css } = await installTheme(cwd);
        expect(source.match(/@apply border-border outline-ring\/50/g)).toHaveLength(1);
        expect(source.match(/@import "tw-animate-css"/g)).toHaveLength(1);
        expect(css).not.toContain("@apply");
        expect(css).toContain(".rounded-lg");
        expect(css).toContain(`--radius-lg: ${radius ?? "0.5rem"}`);
        expect(css).toContain(".bg-primary-action");
        const body = postcss.parse(css).nodes.flatMap((node) => node.nodes ?? []).find((node) => node.selector === "body");
        expect(body?.toString()).toContain("background-color: var(--surface-base)");
        expect(body?.toString()).toContain("color: var(--fg-default)");
        expect(css).toContain("var(--focus-ring)");
      }
    });
  }, 60_000);

  it("follows system, explicit and local color schemes after upgrading the installed theme", async () => {
    const legacyColors = ":root { --surface-base: #F6F8FB; }\n.dark { --surface-base: #181E28; --card-background: #232B38; }";
    await withThemeProject(legacyColors, async (cwd) => {
      const { css } = await installTheme(cwd);
      const browser = await chromium.launch();
      try {
        const page = await browser.newPage({ colorScheme: "dark" });
        await page.setContent(`<!doctype html>
          <main style="background-color: var(--card-background); box-shadow: var(--shadow-raised)">
            <div id="tooltip" style="background-color: var(--tooltip-background)"></div>
            <div id="local-light" style="color-scheme: light; background-color: var(--card-background)"></div>
            <div id="local-dark" style="color-scheme: dark; background-color: var(--card-background)"></div>
          </main>`);
        await page.addStyleTag({ content: css });

        const backgrounds = () => page.evaluate(() =>
          [...document.querySelectorAll("body, main, #tooltip")].map((element) => getComputedStyle(element).backgroundColor),
        );
        const shadow = () => page.locator("main").evaluate((element) => getComputedStyle(element).boxShadow);
        const light = ["rgb(246, 248, 251)", "rgb(255, 255, 255)", "rgb(0, 3, 10)"];
        const dark = ["rgb(27, 27, 27)", "rgb(41, 41, 41)", "rgb(64, 64, 64)"];
        expect(await backgrounds()).toEqual(dark);
        const systemDarkShadow = await shadow();
        await expect(page.locator("#local-light").evaluate((element) => getComputedStyle(element).backgroundColor)).resolves.toBe(light[1]);
        await page.evaluate(() => { document.documentElement.className = "light"; });
        expect(await backgrounds()).toEqual(light);

        await page.evaluate(() => { document.documentElement.className = ""; });
        await page.emulateMedia({ colorScheme: "light" });
        expect(await backgrounds()).toEqual(light);
        expect(await shadow()).not.toBe(systemDarkShadow);
        await expect(page.locator("#local-dark").evaluate((element) => getComputedStyle(element).backgroundColor)).resolves.toBe(dark[1]);
        await page.evaluate(() => { document.documentElement.className = "dark"; });
        expect(await backgrounds()).toEqual(dark);
        expect(await shadow()).toBe(systemDarkShadow);
      } finally {
        await browser.close();
      }
    });
  }, 60_000);
});
