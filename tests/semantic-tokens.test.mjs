import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { compile } from "tailwindcss";
import { interFontPreload } from "../app/site-font.mjs";
import {
  registryCssRules,
  registryCssVars,
  renderDocumentation,
  renderGlobalsBlock,
  renderSpringsModule,
  renderTailwindMergeTokensModule,
  renderTokenPackageCss,
  renderTokenPackageModule,
} from "../scripts/generate-semantic-tokens.mjs";
import {
  colorTokens,
  foregroundColorTokens,
  fillColorTokens,
  boundaryColorTokens,
  componentColorTokens,
  borderWidthTokens,
  motionTokens,
  supportColorTokens,
  semanticTokens,
  shadowTokens,
  surfaceTokens,
  opacityTokens,
  typographyTokens,
} from "../packages/ui/src/tokens/semantic-tokens.mjs";
import {
  compositeColors,
  contrastRatio,
  parseCssColor,
  resolveTokenColor,
} from "./helpers/token-contrast.mjs";

function tokenByName(tokens, name) {
  const token = tokens.find((candidate) => candidate.name === name);
  if (!token) throw new Error(`Missing token: ${name}`);
  return token;
}

const resolveColorValue = (value, mode, overrides) => resolveTokenColor(value, {
  mode,
  tokens: colorTokens,
  overrides,
});

const ROOT = new URL("..", import.meta.url).pathname;
const read = (path) => readFileSync(join(ROOT, path), "utf8");
const registry = JSON.parse(read("packages/ui/registry.json"));

function sourceFiles(directory) {
  return readdirSync(join(ROOT, directory), { withFileTypes: true })
    .flatMap((entry) => {
      const path = `${directory}/${entry.name}`;
      if (entry.isDirectory()) return sourceFiles(path);
      return /\.[jt]sx?$/.test(entry.name) ? [path] : [];
    });
}

describe("token contrast helper", () => {
  it("calculates canonical contrast values and composites alpha", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBe(21);
    expect(contrastRatio("#123456", "#123456")).toBe(1);

    const middleGray = compositeColors(parseCssColor("rgba(0, 0, 0, 0.5)"), parseCssColor("#FFFFFF"));
    expect(middleGray).toMatchObject({ r: 127.5, g: 127.5, b: 127.5, a: 1 });
  });

  it("rejects unsupported colors, missing aliases, and alias cycles", () => {
    expect(() => parseCssColor("rebeccapurple")).toThrow("Unsupported CSS color");
    expect(() => resolveTokenColor("var(--missing)", { mode: "light", tokens: [] }))
      .toThrow("Missing color token alias");
    expect(() => resolveTokenColor("var(--one)", {
      mode: "light",
      tokens: [
        { name: "one", light: "var(--two)" },
        { name: "two", light: "var(--one)" },
      ],
    })).toThrow("Circular color token alias");
  });
});

describe("semantic token generation", () => {
  it("keeps UI text, reading text and subtitles at 14px with independent line heights", () => {
    for (const [name, linePx] of [["body", 20], ["reading", 22], ["subtitle", 22]]) {
      expect(tokenByName(typographyTokens, name)).toMatchObject({ size: "0.875rem", px: 14, linePx });
    }
    expect(typographyTokens.map(({ px }) => px)).not.toContain(15);
    expect(registryCssVars().light).toMatchObject({
      "line-height-body": "1.25rem",
      "line-height-reading": "1.375rem",
      "line-height-code": "1.5rem",
    });
    expect(registryCssVars().theme).toMatchObject({
      "text-reading": "var(--font-size-reading)",
      "text-reading--line-height": "var(--line-height-reading)",
    });
  });

  it("publishes five series slots plus neutral and danger chart slots independently from brand tokens", () => {
    const pairs = [["#0060D2", "#1483FD"], ["#06B6D4", "#22D3EE"], ["#F59E0B", "#FBBF24"], ["#10B981", "#34D399"], ["#8B5CF6", "#A78BFA"], ["#D4D4D4", "#A3A3A3"], ["#EF4444", "#F87171"]];
    const { theme, light, dark } = registryCssVars();
    expect(componentColorTokens.filter(({ name }) => name.startsWith("chart-"))).toHaveLength(7);
    expect(tokenByName(componentColorTokens, "chart-6").classification).toMatchObject({ channel: "component", intent: "neutral" });
    expect(tokenByName(componentColorTokens, "chart-7").classification).toMatchObject({ channel: "component", intent: "danger" });
    for (const [index, [lightValue, darkValue]] of pairs.entries()) {
      const name = `chart-${index + 1}`;
      expect(tokenByName(componentColorTokens, name)).toMatchObject({ light: lightValue, dark: darkValue });
      expect(theme[`color-${name}`]).toBe(`var(--${name})`);
      const schemeColor = `light-dark(${lightValue}, ${darkValue})`;
      expect(light[name]).toBe(schemeColor);
      expect(dark[name]).toBe(schemeColor);
      expect(renderTokenPackageCss()).toContain(`--${name}: ${schemeColor};`);
      expect(JSON.parse(renderTokenPackageModule().match(/const tokenData = ([\s\S]*?);\n/)[1]).componentColors).toContainEqual(expect.objectContaining({ name, light: lightValue, dark: darkValue }));
    }
  });
  it("generates CSS durations and Framer Motion tiers from one motion source", () => {
    expect(read("packages/ui/src/system/springs.ts")).toBe(renderSpringsModule());
    expect(motionTokens).toEqual([
      expect.objectContaining({ name: "fast", enterMs: 80, exitMs: 60, bounce: 0 }),
      expect.objectContaining({ name: "moderate", enterMs: 160, exitMs: 120, bounce: 0 }),
      expect.objectContaining({ name: "slow", enterMs: 240, exitMs: 160, bounce: 0.12 }),
    ]);
    for (const tier of motionTokens) {
      expect(renderGlobalsBlock()).toContain(`--motion-duration-${tier.name}: ${tier.enterMs}ms;`);
      expect(renderGlobalsBlock()).toContain(`--motion-duration-${tier.name}-exit: ${tier.exitMs}ms;`);
      expect(renderSpringsModule()).toContain(`duration: ${tier.enterMs / 1000}`);
      expect(renderSpringsModule()).toContain(`exit: { duration: ${tier.exitMs / 1000} }`);
    }
    const { theme } = registryCssVars();
    expect(theme).not.toHaveProperty("duration-fast");
    expect(theme).toMatchObject({
      "transition-duration-fast": "var(--motion-duration-fast)",
      "transition-duration-moderate-exit": "var(--motion-duration-moderate-exit)",
    });
  });

  it("generates the class-merger token names from the same metadata", () => {
    expect(read("packages/ui/src/system/tailwind-merge-tokens.ts"))
      .toBe(renderTailwindMergeTokensModule());
    for (const token of borderWidthTokens) {
      expect(renderTailwindMergeTokensModule()).toContain(`\"${token.name}\"`);
    }
    for (const token of motionTokens.flatMap(({ name }) => [name, `${name}-exit`])) {
      expect(renderTailwindMergeTokensModule()).toContain(`\"${token}\"`);
    }
  });

  it("generates native Tailwind utilities for semantic durations and hairline borders", async () => {
    expect(borderWidthTokens).toEqual([
      expect.objectContaining({ name: "hairline", value: "0.5px" }),
    ]);
    expect(semanticTokens.borderWidths).toBe(borderWidthTokens);

    const { theme } = registryCssVars();
    const themeCss = Object.entries(theme)
      .map(([name, value]) => `--${name}: ${value};`)
      .join("\n");
    const compiler = await compile(`@theme { ${themeCss} }\n@tailwind utilities;`);
    const css = compiler.build([
      "border-hairline",
      "border-t-hairline",
      "border-x-hairline",
      "hover:border-hairline",
      "duration-fast",
      "duration-moderate-exit",
    ]);

    expect(css).toContain(".border-hairline");
    expect(css).toContain("border-width: var(--border-width-hairline)");
    expect(css).toContain(".border-t-hairline");
    expect(css).toContain("border-top-width: var(--border-width-hairline)");
    expect(css).toContain(".border-x-hairline");
    expect(css).toContain(".duration-fast");
    expect(css).toContain("transition-duration: var(--transition-duration-fast)");
    expect(css).toContain(".duration-moderate-exit");
  });

  it("loads the shared CSS animation utilities at the application entry", () => {
    const styles = read("app/globals.css");
    expect(styles).toContain('@import "tailwindcss" source(none);\n@import "tw-animate-css";');
    expect(read("package.json")).toContain('"tw-animate-css": "^1.4.0"');
  });

  it("uses the preloaded, content-versioned Inter file for the full variable weight range", () => {
    const bytes = readFileSync(join(ROOT, "public", interFontPreload.href));
    const version = createHash("sha256").update(bytes).digest("hex").slice(0, 12);
    expect(bytes.toString("ascii", 0, 4)).toBe("wOF2");
    expect(interFontPreload).toMatchObject({
      href: `/fonts/InterVariable.${version}.woff2`,
      rel: "preload",
      as: "font",
      type: "font/woff2",
      crossOrigin: "anonymous",
    });
    const face = renderGlobalsBlock().match(/@font-face\s*\{[^}]*\}/)?.[0];
    expect(face).toContain('font-family: "Inter"');
    expect(face).toContain(`src: url("${interFontPreload.href}") format("woff2");`);
    expect(face).toContain("font-weight: 100 900");
    expect(face).toContain("font-display: swap");
  });

  it("sets a 14px document default without changing the rem-based type scale", () => {
    const styles = read("app/globals.css");
    const sharedRules = styles.match(/html, body\s*\{(?<rules>[^}]*)\}/)
      ?.groups?.rules;

    expect(styles).toMatch(/^body\s*\{[^}]*font-size:\s*var\(--font-size-body\);/m);
    expect(styles).toMatch(/^body\s*\{[^}]*line-height:\s*var\(--line-height-body\);/m);
    expect(sharedRules).not.toContain("font-size");
  });

  it("uses 14px / 20px for the default component text token", () => {
    expect(typographyTokens.find(({ name }) => name === "body")).toMatchObject({
      px: 14,
      linePx: 20,
    });
  });

  it("keeps the generated globals.css block in sync with the token source", () => {
    expect(read("app/globals.css")).toContain(renderGlobalsBlock());
  });

  it("keeps the registry theme in sync with the token source", () => {
    const theme = registry.items.find((item) => item.name === "surfaces");
    expect(theme.cssVars).toEqual(registryCssVars());
    expect(theme.css).toEqual(registryCssRules());
  });

  it("publishes scheme-aware surfaces and per-mode shadows", () => {
    const { theme, light, dark } = registryCssVars();

    expect(theme).toMatchObject({
      "color-card": "var(--card-background)",
      "color-surface-base": "var(--surface-base)",
      "color-surface-raised": "var(--surface-raised)",
      "color-surface-floating": "var(--surface-floating)",
      "color-surface-popup": "var(--surface-popup)",
      "color-surface-overlay": "var(--surface-overlay)",
      "color-surface-top": "var(--surface-top)",
      "shadow-raised": "var(--shadow-raised)",
      "shadow-floating": "var(--shadow-floating)",
      "shadow-overlay": "var(--shadow-overlay)",
    });
    const surfaceValues = {
      "card-background": "light-dark(#FFFFFF, #292929)",
      ...Object.fromEntries(
        surfaceTokens.map((token) => [`surface-${token.name}`, `light-dark(${token.light}, ${token.dark})`]),
      ),
    };
    for (const [mode, values] of Object.entries({ light, dark })) {
      expect(values).toMatchObject(surfaceValues);
      for (const token of shadowTokens) expect(values[`shadow-${token.name}`]).toBe(token[mode]);
    }
    expect(renderGlobalsBlock()).not.toMatch(/--(?:background|card):/);
    expect(renderGlobalsBlock()).toContain("--card-background: light-dark(#FFFFFF, #292929);");
  });

  it("sets the raised surface in both modes", () => {
    expect(tokenByName(surfaceTokens, "raised")).toMatchObject({
      light: "#F0F3F8",
      dark: "#292929",
    });
  });

  it("uses the classic neutral palette for default dark surfaces", () => {
    expect(Object.fromEntries(surfaceTokens.map(({ name, dark }) => [name, dark]))).toEqual({
      base: "#1B1B1B",
      raised: "#292929",
      floating: "#1F1F1F",
      popup: "#343434",
      overlay: "#393939",
      top: "#404040",
    });
  });

  it("uses theme-specific overlays for persistent selection", () => {
    expect(tokenByName(fillColorTokens, "selection")).toMatchObject({
      light: "rgb(234 238 245 / 0.4)",
      dark: "rgb(88 91 98 / 0.16)",
    });
  });

  it("uses a stronger neutral scrim in dark mode", () => {
    expect(tokenByName(fillColorTokens, "scrim")).toMatchObject({
      light: "rgb(0 0 0 / 0.4)",
      dark: "rgba(17, 17, 17, 0.60)",
    });
  });

  it("keeps retired colors out of the semantic API, allowing only the installer's base-layer mappings", () => {
    const retiredNames = [
      "background", "foreground", "card-foreground", "muted-foreground",
      "accent", "accent-hover", "accent-active", "accent-subtlest", "accent-subtle",
      "accent-foreground", "selected", "brand-foreground", "destructive-subtle",
      "destructive-light", "destructive-foreground",
    ];
    const generated = [
      renderGlobalsBlock(),
      JSON.stringify(registryCssVars()),
      renderDocumentation(),
    ].join("\n");

    expect(semanticTokens).not.toHaveProperty("compatibilityColors");
    for (const name of retiredNames) {
      expect(colorTokens.map((token) => token.name)).not.toContain(name);
      expect(generated).not.toContain(`--${name}:`);
      if (!["background", "foreground"].includes(name)) {
        expect(generated).not.toContain(`color-${name}`);
      }
    }
    expect(registryCssVars().theme).toMatchObject({
      "color-background": "var(--surface-base)",
      "color-foreground": "var(--fg-default)",
      "color-ring": "var(--focus-ring)",
    });
  });

  it("keeps readable foreground levels accessible on every surface", () => {
    for (const mode of ["light", "dark"]) {
      for (const name of [
        "fg-default",
        "fg-muted",
        "fg-subtle",
        "fg-brand",
        "fg-danger",
        "fg-warning",
        "fg-success",
        "fg-info",
        "fg-neutral-status",
      ]) {
        const foreground = tokenByName(foregroundColorTokens, name)[mode];
        for (const surface of surfaceTokens) {
          expect(
            contrastRatio(foreground, surface[mode]),
            `${name} must remain readable on surface-${surface.name} in ${mode}`
          ).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it("keeps filled actions paired with accessible on-colors", () => {
    const pairs = [
      ["fg-on-primary-action", ["primary-action", "primary-action-hover", "primary-action-active"]],
      ["fg-on-neutral-action", ["neutral-action", "neutral-action-hover", "neutral-action-active"]],
      ["fg-on-destructive-action", ["destructive-action", "destructive-action-hover", "destructive-action-active"]],
      ["fg-on-brand", ["brand", "brand-hover", "brand-active"]],
      ["fg-on-danger", ["destructive", "destructive-hover", "destructive-active"]],
      ["fg-default", ["secondary-action", "secondary-action-hover", "secondary-action-active"]],
      ["fg-on-inverse", ["inverse-background", "inverse-background-hover", "inverse-background-active"]],
    ];

    for (const mode of ["light", "dark"]) {
      for (const [foregroundName, fillNames] of pairs) {
        for (const fillName of fillNames) {
          const foreground = resolveColorValue(
            tokenByName(foregroundColorTokens, foregroundName)[mode],
            mode
          );
          const rawBackground = tokenByName(fillColorTokens, fillName)[mode];
          const background = resolveColorValue(rawBackground, mode);
          expect(
            contrastRatio(foreground, background),
            `${foregroundName} must remain readable on ${fillName} in ${mode}`
          ).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it("uses white foregrounds for default strong actions in both modes", () => {
    for (const mode of ["light", "dark"]) {
      for (const name of ["fg-on-primary-action", "fg-on-neutral-action", "fg-on-destructive-action"]) {
        expect(resolveColorValue(tokenByName(foregroundColorTokens, name)[mode], mode)).toBe("#FFFFFF");
      }
    }
  });

  it("keeps button action fills independent from generic semantic fills", () => {
    expect(tokenByName(fillColorTokens, "primary-action").dark)
      .not.toBe(tokenByName(fillColorTokens, "brand").dark);
    expect(tokenByName(fillColorTokens, "neutral-action").dark)
      .not.toBe(tokenByName(fillColorTokens, "inverse-background").dark);
    expect(tokenByName(fillColorTokens, "destructive-action").dark)
      .not.toBe(tokenByName(fillColorTokens, "destructive").dark);
  });

  it("keeps danger action ink independent from the brand theme", () => {
    const customBrand = {
      brand: { light: "#7C3AED", dark: "#FDE047" },
      "brand-hover": { light: "#6D28D9", dark: "#FACC15" },
      "brand-active": { light: "#5B21B6", dark: "#EAB308" },
      "fg-on-brand": { light: "#FFFFFF", dark: "#00040D" },
      "primary-action": { light: "#7C3AED", dark: "#7132D5" },
      "primary-action-hover": { light: "#6D28D9", dark: "#6127B7" },
      "primary-action-active": { light: "#5B21B6", dark: "#52219B" },
      "fg-on-primary-action": { light: "#FFFFFF", dark: "#FFFFFF" },
    };

    for (const mode of ["light", "dark"]) {
      expect(resolveColorValue("var(--fg-on-primary-action)", mode, customBrand))
        .toBe(customBrand["fg-on-primary-action"][mode]);
      expect(resolveColorValue("var(--fg-on-destructive-action)", mode, customBrand))
        .toBe("#FFFFFF");
      for (const name of ["destructive-action", "destructive-action-hover", "destructive-action-active"]) {
        expect(contrastRatio(
          resolveColorValue("var(--fg-on-destructive-action)", mode, customBrand),
          resolveColorValue(tokenByName(fillColorTokens, name)[mode], mode, customBrand),
        )).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("separates form borders from dividers and increases contrast on hover", () => {
    const border = tokenByName(boundaryColorTokens, "border");
    const input = tokenByName(boundaryColorTokens, "input");
    const hover = tokenByName(boundaryColorTokens, "input-hover");
    for (const mode of ["light", "dark"]) {
      expect(parseCssColor(input[mode]).a).toBe(0.16);
      expect(parseCssColor(hover[mode]).a).toBe(0.28);
      for (const surface of surfaceTokens) {
        const againstSurface = (color) => contrastRatio(color[mode], surface[mode]);
        expect(againstSurface(input)).toBeGreaterThan(againstSurface(border));
        expect(againstSurface(hover)).toBeGreaterThan(againstSurface(input));
        expect(againstSurface(input.moreContrast)).toBeGreaterThanOrEqual(3);
        expect(againstSurface(hover.moreContrast)).toBeGreaterThan(againstSurface(input.moreContrast));
      }
    }
  });

  it("keeps dark selection indicators distinguishable on every surface", () => {
    const { dark } = tokenByName(boundaryColorTokens, "selection-indicator");
    for (const surface of surfaceTokens) {
      expect(contrastRatio(dark, surface.dark), surface.name).toBeGreaterThanOrEqual(3);
    }
  });

  it("keeps essential chart marks distinguishable after compositing", () => {
    const { light, dark } = registryCssVars();
    const card = tokenByName(componentColorTokens, "card-background").dark;
    for (const token of opacityTokens) {
      for (const values of [light, dark]) {
        expect(values[`opacity-${token.name}-light`]).toBe(token.light);
        expect(values[`opacity-${token.name}-dark`]).toBe(token.dark);
      }
      for (const chartColor of componentColorTokens.filter(({ name }) => name.startsWith("chart-"))) {
        const { r, g, b } = parseCssColor(chartColor.dark);
        expect(contrastRatio(`rgb(${r} ${g} ${b} / ${token.dark})`, card)).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("keeps focus and status boundaries distinguishable from their surfaces", () => {
    const backgroundNames = {
      "focus-ring": surfaceTokens,
      "danger-border": [
        ...surfaceTokens,
        tokenByName(fillColorTokens, "danger-surface"),
      ],
      "warning-border": [
        ...surfaceTokens,
        tokenByName(fillColorTokens, "warning-surface"),
      ],
      "success-border": [
        ...surfaceTokens,
        tokenByName(fillColorTokens, "success-surface"),
      ],
    };

    for (const mode of ["light", "dark"]) {
      for (const [boundaryName, backgrounds] of Object.entries(backgroundNames)) {
        const boundary = tokenByName(boundaryColorTokens, boundaryName)[mode];
        for (const background of backgrounds) {
          expect(
            contrastRatio(boundary, background[mode]),
            `${boundaryName} must remain distinguishable from ${background.name} in ${mode}`
          ).toBeGreaterThanOrEqual(3);
        }
      }
    }
  });

  it("publishes complete danger, warning, success, info, and neutral status bundles", () => {
    const statusBundles = [
      ["danger-surface", "fg-danger", "danger-border"],
      ["warning-surface", "fg-warning", "warning-border"],
      ["success-surface", "fg-success", "success-border"],
      ["info-surface", "fg-info", "info-border"],
      ["neutral-status-surface", "fg-neutral-status", "neutral-status-border"],
    ];
    for (const [surface, foreground, boundary] of statusBundles) {
      expect(fillColorTokens.map((token) => token.name)).toContain(surface);
      expect(foregroundColorTokens.map((token) => token.name)).toContain(foreground);
      expect(boundaryColorTokens.map((token) => token.name)).toContain(boundary);
      for (const mode of ["light", "dark"]) {
        expect(contrastRatio(
          tokenByName(foregroundColorTokens, foreground)[mode],
          tokenByName(fillColorTokens, surface)[mode],
        )).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(
          tokenByName(boundaryColorTokens, boundary)[mode],
          tokenByName(fillColorTokens, surface)[mode],
        )).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("classifies every color token by one visual channel and semantic intent", () => {
    for (const token of [...colorTokens, ...supportColorTokens, ...componentColorTokens, ...surfaceTokens]) {
      expect(token.classification).toMatchObject({
        channel: expect.any(String),
        intent: expect.any(String),
      });
    }
    expect(semanticTokens).toHaveProperty("overlays");
    expect(semanticTokens).not.toHaveProperty("interactions");
  });

  it("publishes absolute semantic color values without CSS color mixing", () => {
    const generated = [
      renderGlobalsBlock(),
      JSON.stringify(registryCssVars()),
      renderDocumentation(),
    ].join("\n");
    expect(generated).not.toContain(["color", "mix("].join("-"));
  });

  it("publishes the foreground vocabulary without legacy content-color names", () => {
    expect(foregroundColorTokens.map(({ name }) => name)).toEqual([
      "fg-on-danger-strong",
      "fg-on-warning-strong",
      "fg-on-success-strong",
      "fg-on-info-strong",
      "fg-on-neutral-status-strong",
      "fg-default",
      "fg-muted",
      "fg-subtle",
      "fg-brand",
      "fg-danger",
      "fg-warning",
      "fg-success",
      "fg-info",
      "fg-neutral-status",
      "fg-on-primary-action",
      "fg-on-neutral-action",
      "fg-on-destructive-action",
      "fg-on-brand",
      "fg-on-danger",
      "fg-on-inverse",
    ]);

    expect(
      foregroundColorTokens.find(({ name }) => name === "fg-on-primary-action")
    ).toMatchObject({ light: "#FFFFFF", dark: "#FFFFFF" });

    const generated = [
      renderGlobalsBlock(),
      JSON.stringify(registryCssVars()),
      renderDocumentation(),
    ].join("\n");
    expect(generated).not.toMatch(/content-(?:primary|secondary|tertiary|disabled|brand|danger|on-)/);
  });

  it("keeps the scrollbar state colors semantic and mode-aware", () => {
    const { theme, light, dark } = registryCssVars();
    expect(supportColorTokens.map(({ name }) => name)).toEqual(expect.arrayContaining([
      "scrollbar-thumb",
      "scrollbar-thumb-hover",
      "scrollbar-thumb-active",
    ]));
    expect(theme["color-scrollbar-thumb"]).toBe("var(--scrollbar-thumb)");
    const value = "light-dark(rgb(0 0 0 / 0.08), rgb(255 255 255 / 0.08))";
    expect(light["scrollbar-thumb"]).toBe(value);
    expect(dark["scrollbar-thumb"]).toBe(value);
    expect(light).not.toHaveProperty("overlay");
    expect(dark).not.toHaveProperty("overlay");
  });

  it("does not generate numeric surface or shadow APIs", () => {
    const generated = [
      renderGlobalsBlock(),
      JSON.stringify(registryCssVars()),
      renderDocumentation(),
    ].join("\n");

    expect(generated).not.toMatch(/(?:surface|shadow)-(?:[1-8])\b/);
    expect(generated).not.toContain("shadow-surface-");
  });

  it("does not publish numeric reference color scales", () => {
    const generated = [
      renderGlobalsBlock(),
      JSON.stringify(registryCssVars()),
      renderDocumentation(),
    ].join("\n");

    expect(generated).not.toMatch(/(?:--|color-)(?:neutral|danger|warning)-\d/);
  });

  it("uses Tailwind native font weights instead of generated weight tokens", () => {
    const globals = renderGlobalsBlock();
    const cssVars = JSON.stringify(registryCssVars());
    const documentation = renderDocumentation();

    expect(globals).not.toContain("--type-weight-");
    expect(globals).not.toContain("--font-weight-medium");
    expect(cssVars).not.toContain("type-weight-");
    expect(cssVars).not.toContain("font-weight-medium");
    expect(documentation).not.toMatch(/^\| `typography\/font-weight\//m);
    expect(documentation).toContain("| `font-medium` | 500 |");
    expect(documentation).toContain("| `font-semibold` | 600 |");
  });

  it("uses Tailwind native layout spacing instead of generated spacing aliases", () => {
    const globals = renderGlobalsBlock();
    const cssVars = JSON.stringify(registryCssVars());
    const documentation = renderDocumentation();

    expect(semanticTokens).not.toHaveProperty("spacing");
    expect(globals).not.toMatch(/--space-(?:inline|stack|section|page-gutter|control-x)-/);
    expect(globals).not.toMatch(/--spacing-(?:inline|stack|section|page-gutter|control-x)-/);
    expect(cssVars).not.toMatch(/(?:space|spacing)-(?:inline|stack|section|page-gutter|control-x)-/);
    expect(documentation).not.toMatch(/`space\/(?:inline|stack|section|page\/gutter|control\/x)\//);
    expect(documentation).toContain("项目不发布普通间距设计令牌");
    expect(documentation).toContain("| `3` | 12px | `gap-3` / `px-3` |");
  });

  it("ships semantic tokens with every installable UI component", () => {
    for (const item of registry.items.filter((entry) => entry.type === "registry:ui")) {
      expect(item.registryDependencies, item.name).toContain("surfaces");
    }
  });

  it("uses Tailwind's native radius scale instead of generated shape tokens", () => {
    const globals = renderGlobalsBlock();
    const cssVars = JSON.stringify(registryCssVars());
    const documentation = renderDocumentation();

    expect(semanticTokens).not.toHaveProperty("radiusRoles");
    expect(semanticTokens).not.toHaveProperty("shapeModes");
    expect(globals).not.toMatch(/--(?:control|focus|selection|container|full)-radius/);
    expect(cssVars).not.toMatch(/radius-(?:control|focus|selection|container|full)/);
    expect(documentation).toContain("`rounded-lg`");
    expect(documentation).toContain("`rounded-xl`");
    expect(documentation).toContain("`rounded-concentric`");
    expect(globals).toContain(".rounded-concentric { border-radius: max(0px, calc(var(--concentric-outer, var(--radius-xl)) - var(--concentric-pad, var(--spacing)))); }");
    expect(renderTokenPackageCss()).toContain(".rounded-concentric {");
    expect(read("packages/ui/package.json")).not.toContain("shape-context");
    expect(read("packages/ui/package.json")).not.toContain("design-tokens");
    expect(JSON.stringify(registry)).not.toContain("shape-context");
    expect(read("app/app-providers.tsx")).not.toContain("ShapeProvider");
  });

  it("compiles the concentric radius utility for a child selector", async () => {
    const { build } = await compile(`${renderTokenPackageCss()}\n@tailwind utilities;`);
    const css = build(["[&>[data-slot=badge]]:rounded-concentric"]);

    expect(css).toContain("&>[data-slot=badge]");
    expect(css).toContain(`&>[data-slot=badge] {\n    border-radius: ${registryCssVars().theme["radius-concentric"]};`);
  });

  it("keeps the semantic token documentation in sync", () => {
    const documentationPath = join(ROOT, "SEMANTIC-TOKENS.md");
    if (existsSync(documentationPath)) {
      expect(read("SEMANTIC-TOKENS.md")).toBe(renderDocumentation());
    }
  });

  it("keeps the standalone token package in sync with the semantic source", () => {
    expect(read("packages/tokens/tokens.css")).toBe(renderTokenPackageCss());
    expect(read("packages/tokens/index.mjs")).toBe(renderTokenPackageModule());
    expect(read("packages/tokens/package.json")).toContain('"@zeron/tokens"');
    expect(read("packages/tokens/tokens.css")).not.toContain("@font-face");
  });
});

describe("component token adoption", () => {
  const componentSource = sourceFiles("packages/ui/src/components")
    .map(read)
    .join("\n");

  it("uses semantic font-size classes in components, blocks, and pages", () => {
    const files = [
      "packages/ui/src/components",
      "packages/blocks/src",
      "docs/pages",
      "docs/components",
      "app",
    ].flatMap(sourceFiles);

    for (const path of files) {
      expect(read(path), path).not.toMatch(/\btext-(?:xs|sm|base|lg|xl|[2-9]xl)\b/);
    }
  });

  it("does not use arbitrary pixel typography", () => {
    expect(componentSource).not.toMatch(/text-\[\d+px\]/);
  });

  it("does not use arbitrary typography utilities outside generated assets", () => {
    const source = ["packages/ui/src"]
      .flatMap((directory) => {
        const files = [];
        const visit = (current) => {
          for (const entry of readdirSync(join(ROOT, current), { withFileTypes: true })) {
            const path = `${current}/${entry.name}`;
            if (entry.isDirectory()) visit(path);
            else if (/\.(?:[cm]?[jt]sx?|md)$/.test(entry.name)) files.push(read(path));
          }
        };
        visit(directory);
        return files;
      })
      .join("\n");

    expect(source).not.toMatch(/text-\[[^\]]+\]/);
  });

  it("does not use arbitrary pixel margins, padding, or gaps", () => {
    expect(componentSource).not.toMatch(
      /(?:^|\s)-?(?:m[trblxy]?|p[trblxy]?|gap(?:-[xy])?)-\[-?\d+(?:\.\d+)?px\]/m
    );
  });

  it("uses standard font-weight utilities instead of the variable-font helper", () => {
    expect(componentSource).not.toContain("fontWeights");
    expect(componentSource).not.toContain("fontVariationSettings");
    expect(componentSource).not.toContain("@zeron/ui/system/font-weight");
    expect(componentSource).not.toContain("font-variation-settings");
  });

  it("does not use legacy numeric control-height utilities", () => {
    expect(componentSource).not.toMatch(/\bh-(?:7|8|9|10)\b/);
  });

  it("does not use numeric global z-index utilities", () => {
    expect(componentSource).not.toMatch(/(?:^|\s)-?z-(?:0|10|20|30|40|50|\[\d+\])/m);
  });

  it("uses semantic shadow roles instead of numeric overrides", () => {
    expect(componentSource).not.toMatch(/\bshadowLevel\s*=/);
    expect(componentSource).not.toMatch(/(?:bg-surface|shadow-surface)-[1-8]\b/);
  });
});
