import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium } from "playwright";
import { mkdtemp, readFile, rm, symlink } from "node:fs/promises";
import { createServer } from "node:http";
import { execFile } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { build } from "esbuild";
import postcss from "postcss";
import tailwindcss from "@tailwindcss/postcss";
import { inspectRenderedControls, parseControlCheckArgs } from "../.agents/skills/zeron-page-builder/scripts/check-rendered-controls.mjs";

let browser;
// Browser process startup/shutdown needs a separate budget from the UI assertions.
beforeAll(async () => {
  browser = await chromium.launch({ headless: true, ignoreDefaultArgs: ["--hide-scrollbars"] });
}, 30000);
afterAll(async () => { await browser?.close(); }, 30000);
const svg = '<svg width="14" height="14" viewBox="0 0 24 24"><path d="M12 4v16M4 12h16" /></svg>';
const css = '<style>button{display:inline-flex;align-items:center;gap:8px;padding:8px;font:14px/20px Arial;white-space:nowrap}svg{display:block;flex-shrink:0}button>span{display:flex;align-items:center;gap:8px}</style>';
async function measure(html) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try { await page.setContent(css + html); return await page.evaluate(inspectRenderedControls); }
  finally { await page.close(); }
}

async function renderFixture(page, fixture) {
  const stylesheet = fileURLToPath(new URL("../app/globals.css", import.meta.url));
  const [style, script] = await Promise.all([
    readFile(stylesheet, "utf8").then(css => postcss([tailwindcss()]).process(css, { from: stylesheet })),
    build({
      entryPoints: [fileURLToPath(new URL(`./fixtures/${fixture}.tsx`, import.meta.url))],
      bundle: true,
      jsx: "automatic",
      define: { "process.env.NODE_ENV": '"production"' },
      write: false,
    }),
  ]);
  await page.setContent('<!doctype html><div id="root"></div>');
  await page.addStyleTag({ content: style.css });
  await page.addScriptTag({ content: script.outputFiles[0].text });
}

it("renders fixed, content-sized and link controls at their intended heights", async () => {
  const page = await browser.newPage();
  try {
    await renderFixture(page, "control-heights");
    async function measureControl(role, name) {
      return page.getByRole(role, { name }).evaluate(element => ({
        height: element.getBoundingClientRect().height,
        minHeight: getComputedStyle(element).minHeight,
      }));
    }
    expect(await measureControl("button", "Fixed button")).toMatchObject({ height: 32 });
    expect(await measureControl("combobox", "Fixed select")).toMatchObject({ height: 32 });
    const richButton = await measureControl("button", "Content button");
    expect(richButton.minHeight).toBe("28px");
    expect(richButton.height).toBeGreaterThan(32);
    expect(await measureControl("button", "Short button")).toEqual({ height: 24, minHeight: "0px" });
    const richSelect = await measureControl("combobox", "Content select");
    expect(richSelect.minHeight).toBe("0px");
    expect(richSelect.height).toBeGreaterThan(32);
    const linkButton = await measureControl("link", "Link button");
    expect(linkButton.minHeight).toBe("0px");
    expect(linkButton.height).toBeGreaterThan(0);
    expect(linkButton.height).toBeLessThan(32);
  } finally {
    await page.close();
  }
}, 30000);

it("keeps table scroll bounds stable when the hover highlight moves", async () => {
  const page = await browser.newPage();
  try {
    await renderFixture(page, "table-hover-overflow");
    await page.addStyleTag({
      content: `
        html { font-size: 18px; }
        [data-slot="table-container"] { scrollbar-width: auto; scrollbar-color: auto; }
        [data-slot="table-container"]::-webkit-scrollbar { width: 15px; height: 15px; }
        .test-constrained-table { max-height: 140px; }
      `,
    });
    const highlightSelector = '[data-slot="table-hover-highlight"]';
    const readBounds = locator => locator.evaluate(element => ({
      clientWidth: element.clientWidth,
      clientHeight: element.clientHeight,
      scrollWidth: element.scrollWidth,
      scrollHeight: element.scrollHeight,
    }));
    const expectHighlight = async (container, row) => {
      const highlight = container.locator(highlightSelector);
      await highlight.waitFor({ state: "visible" });
      await expectIndicator(highlight, row);
      await expect.poll(() => highlight.evaluate(element => getComputedStyle(element).opacity)).toBe("1");
    };

    const naturalTable = page.getByRole("table", { name: "Natural-height table" });
    const naturalContainer = naturalTable.locator("..");
    const naturalBounds = await readBounds(naturalContainer);
    expect(naturalBounds.clientWidth).toBe(478);
    expect(naturalBounds.scrollHeight).toBe(naturalBounds.clientHeight);
    const naturalRow = naturalTable.getByRole("row", { name: "Last row" });
    await naturalRow.hover();
    await naturalTable.locator("tr.is-active").waitFor({ state: "attached" });
    expect(await readBounds(naturalContainer)).toEqual(naturalBounds);
    await expectHighlight(naturalContainer, naturalRow);
    expect(await readBounds(naturalContainer)).toEqual(naturalBounds);
    await page.mouse.move(0, 0);
    await naturalContainer.locator(highlightSelector).waitFor({ state: "detached" });
    expect(await readBounds(naturalContainer)).toEqual(naturalBounds);

    const constrainedTable = page.getByRole("table", { name: "Constrained table" });
    const constrainedContainer = constrainedTable.locator("..");
    const constrainedBounds = await readBounds(constrainedContainer);
    expect(constrainedBounds.scrollHeight).toBeGreaterThan(constrainedBounds.clientHeight);
    expect(constrainedBounds.scrollWidth).toBeGreaterThan(constrainedBounds.clientWidth);
    const scrollPosition = await constrainedContainer.evaluate(element => {
      element.scrollTop = element.scrollHeight;
      element.scrollLeft = element.scrollWidth;
      return { top: element.scrollTop, left: element.scrollLeft };
    });
    expect(scrollPosition.top).toBe(constrainedBounds.scrollHeight - constrainedBounds.clientHeight);
    expect(scrollPosition.left).toBe(constrainedBounds.scrollWidth - constrainedBounds.clientWidth);
    const fourthRow = constrainedTable.getByRole("row", { name: "Row 4 Value 4" });
    const fifthRow = constrainedTable.getByRole("row", { name: "Row 5 Value 5" });
    await fourthRow.getByRole("cell", { name: "Value 4" }).hover();
    await expectHighlight(constrainedContainer, fourthRow);
    expect(await readBounds(constrainedContainer)).toEqual(constrainedBounds);
    await fifthRow.getByRole("cell", { name: "Value 5" }).hover();
    await expectHighlight(constrainedContainer, fifthRow);
    expect(await readBounds(constrainedContainer)).toEqual(constrainedBounds);
  } finally {
    await page.close();
  }
}, 30000);

async function expectIndicator(indicator, item) {
  await expect.poll(async () => {
    if (!(await indicator.count()) || !(await item.count())) return false;
    const [marker, target] = await Promise.all([indicator.boundingBox(), item.boundingBox()]);
    return Boolean(marker && target && ["x", "y", "height", "width"].every(
      key => Math.abs(marker[key] - target[key]) < 2,
    ));
  }).toBe(true);
}

it("renders the same Tooltip colors in explicit and system dark mode", async () => {
  const page = await browser.newPage({ colorScheme: "dark" });
  try {
    await renderFixture(page, "tooltip-theme");
    const popup = page.getByRole("tooltip", { name: "Theme sample" });
    const colors = () => popup.evaluate(element => {
      const style = getComputedStyle(element);
      return { background: style.backgroundColor, foreground: style.color };
    });
    const dark = { background: "rgb(64, 64, 64)", foreground: "rgb(249, 249, 249)" };
    await expect.poll(colors).toEqual(dark);
    await page.locator("html").evaluate(element => { element.className = "dark"; });
    await page.emulateMedia({ colorScheme: "light" });
    await expect.poll(colors).toEqual(dark);
    await page.locator("html").evaluate(element => { element.className = "light"; });
    await expect.poll(colors).toEqual({ background: "rgb(0, 3, 10)", foreground: "rgb(255, 255, 255)" });
  } finally {
    await page.close();
  }
}, 30000);

it("uses the chart container's scheme for Sankey link and Treemap outline opacity", async () => {
  const page = await browser.newPage({ colorScheme: "light" });
  try {
    await renderFixture(page, "mini-chart-color-scheme");
    const region = page.locator("section");
    const link = region.locator("[data-mini-sankey-link]");
    const outline = region.locator("[data-mini-treemap-tile]").first();
    async function strokeAlpha(mark) {
      return mark.evaluate((element) => {
        const context = document.createElement("canvas").getContext("2d");
        const style = getComputedStyle(element);
        context.fillStyle = style.stroke;
        context.globalAlpha = Number(style.strokeOpacity);
        context.fillRect(0, 0, 1, 1);
        return context.getImageData(0, 0, 1, 1).data[3] / 255;
      });
    }

    expect(await strokeAlpha(link)).toBeCloseTo(0.32);
    expect(await strokeAlpha(outline)).toBeCloseTo(0.42);
    await region.evaluate((element) => { element.style.colorScheme = "dark"; });
    expect(await strokeAlpha(link)).toBeCloseTo(0.94);
    expect(await strokeAlpha(outline)).toBeCloseTo(0.94);

    await page.emulateMedia({ colorScheme: "dark" });
    await region.evaluate((element) => { element.style.colorScheme = "light"; });
    expect(await strokeAlpha(link)).toBeCloseTo(0.32);
    expect(await strokeAlpha(outline)).toBeCloseTo(0.42);
  } finally {
    await page.close();
  }
}, 30000);

it("keeps wrapped Tabs keyboard order, selection and indicators aligned through keyed changes", async () => {
  const page = await browser.newPage();
  try {
    await renderFixture(page, "compound-controls");
    const indexed = page.getByRole("region", { name: "index tabs" });
    const indexedA = indexed.getByRole("tab", { name: "A", exact: true });
    const indexedC = indexed.getByRole("tab", { name: "C", exact: true });
    await expectIndicator(indexed.locator('[data-slot="tabs-selection-indicator"]'), indexedA);
    await indexedA.evaluate(node => { node.dataset.original = "true"; });
    await indexed.getByRole("button", { name: "Reorder" }).click();
    await expect.poll(() => indexedC.getAttribute("aria-selected")).toBe("true");
    expect(await indexedA.getAttribute("data-original")).toBe("true");
    await expectIndicator(indexed.locator('[data-slot="tabs-selection-indicator"]'), indexedC);
    await indexedA.click();
    await expect.poll(() => indexed.getByLabel("Requested tab").textContent()).toBe("A:1");
    await indexedC.focus();
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => indexedA.evaluate(node => document.activeElement === node)).toBe(true);
    await expectIndicator(indexed.locator('[data-slot="tabs-focus-indicator"]'), indexedA);
    await expectIndicator(indexed.locator('[data-slot="tabs-selection-indicator"]'), indexedC);
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => indexed.getByLabel("Requested tab").textContent()).toBe("B:2");
    await indexed.getByRole("button", { name: "Remove first" }).click();
    await expect.poll(() => indexedA.getAttribute("aria-selected")).toBe("true");
    await indexed.getByRole("button", { name: "Insert D" }).click();
    await expect.poll(() => indexed.getByRole("tab", { name: "D" }).getAttribute("aria-selected")).toBe("true");

    const valued = page.getByRole("region", { name: "value tabs" });
    const valuedA = valued.getByRole("tab", { name: "A", exact: true });
    const valuedB = valued.getByRole("tab", { name: /B, longer/ });
    const valuedC = valued.getByRole("tab", { name: "C" });
    await valued.getByRole("button", { name: "Reorder" }).click();
    await expectIndicator(valued.locator('[data-slot="tabs-selection-indicator"]'), valuedA);
    await valuedA.focus();
    await page.keyboard.press("ArrowLeft");
    await expect.poll(() => valuedC.evaluate(node => document.activeElement === node)).toBe(true);
    await expectIndicator(valued.locator('[data-slot="tabs-focus-indicator"]'), valuedC);
    expect(await valued.getByLabel("Requested tab").textContent()).toBe(":");
    await page.keyboard.press("Enter");
    await expect.poll(() => valued.getByLabel("Requested tab").textContent()).toBe("C:0");
    expect(await valuedA.getAttribute("aria-selected")).toBe("true");
    await valuedB.hover();
    await expectIndicator(valued.locator('[data-slot="tabs-hover-indicator"]'), valuedB);
    await expectIndicator(valued.locator('[data-slot="tabs-selection-indicator"]'), valuedA);

    const free = page.getByRole("region", { name: "uncontrolled tabs" });
    await free.getByRole("button", { name: "Reorder" }).click();
    const freeA = free.getByRole("tab", { name: "A", exact: true });
    await expect.poll(() => freeA.getAttribute("aria-selected")).toBe("true");
    await free.getByRole("tab", { name: "C" }).click();
    await free.getByRole("button", { name: "Remove first" }).click();
    await expect.poll(() => freeA.getAttribute("aria-selected")).toBe("true");
    await free.getByRole("button", { name: "Restore" }).click();
    await expectIndicator(free.locator('[data-slot="tabs-selection-indicator"]'), freeA);
  } finally {
    await page.close();
  }
}, 30000);

it("uses the explicit Select collection for wrapped rich labels, dynamic indexes and keyboard typeahead", async () => {
  const page = await browser.newPage();
  try {
    await renderFixture(page, "compound-controls");
    const trigger = page.getByRole("combobox", { name: "Wrapped options" });
    const popup = page.getByRole("listbox");
    const alpha = popup.getByRole("option", { name: "Alpha rich" });
    const beta = popup.getByRole("option", { name: "Beta disabled" });
    const gamma = popup.getByRole("option", { name: "Gamma rich" });
    const delta = popup.getByRole("option", { name: "Delta rich" });
    const selection = popup.locator('[data-slot="select-selection-indicator"]');
    const hover = popup.locator('[data-slot="select-hover-indicator"]');
    expect(await trigger.locator("strong").textContent()).toBe("Alpha rich");
    await trigger.focus();
    await page.keyboard.press("ArrowDown");
    await expectIndicator(selection, alpha);
    expect(await beta.getAttribute("aria-disabled")).toBe("true");
    expect(await beta.getAttribute("data-proximity-index")).toBe("1");
    await gamma.hover();
    await expectIndicator(hover, gamma);
    await alpha.focus();
    await page.keyboard.press("x");
    await expect.poll(() => gamma.evaluate(node => document.activeElement === node)).toBe(true);
    await page.keyboard.press("Enter");
    await expect.poll(() => trigger.locator("strong").textContent()).toBe("Gamma rich");
    await popup.waitFor({ state: "hidden" });
    await page.getByRole("button", { name: "Filter and reorder" }).click();
    await expect.poll(() => trigger.locator("strong").textContent()).toBe("Gamma rich");
    await trigger.focus();
    await page.keyboard.press("ArrowDown");
    await expectIndicator(selection, gamma);
    expect(await gamma.getAttribute("data-proximity-index")).toBe("0");
    expect(await beta.getAttribute("data-proximity-index")).toBe("2");
    expect(await alpha.count()).toBe(0);
    await delta.hover();
    await expectIndicator(hover, delta);
    await delta.focus();
    await page.keyboard.press("x");
    await expect.poll(() => gamma.evaluate(node => document.activeElement === node)).toBe(true);
    await page.keyboard.press("Escape");
    await popup.waitFor({ state: "hidden" });

    const plain = page.getByRole("combobox", { name: "Default collection" });
    expect(await plain.textContent()).toContain("Plain option");
    await plain.focus();
    await page.keyboard.press("ArrowDown");
    await expectIndicator(selection, popup.getByRole("option", { name: "Plain option" }));
    await page.keyboard.press("o");
    await page.keyboard.press("Enter");
    await expect.poll(() => plain.textContent()).toContain("Other option");
  } finally {
    await page.close();
  }
}, 30000);

describe("portable current-state control observations (actual Chromium)", () => {
  it("executes through a symlink and writes an unchecked report when a route is unavailable", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "zeron-control-cli-"));
    const server = createServer((_request, response) => response.writeHead(404).end());
    try {
      await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
      const script = path.join(directory, "check.mjs"), output = path.join(directory, "report.json");
      await symlink(fileURLToPath(new URL("../.agents/skills/zeron-page-builder/scripts/check-rendered-controls.mjs", import.meta.url)), script);
      await expect(promisify(execFile)(process.execPath, [script, "--url", `http://127.0.0.1:${server.address().port}`, "--output", output], { cwd: process.cwd() })).rejects.toMatchObject({ code: 2 });
      const report = JSON.parse(await readFile(output, "utf8"));
      expect(report.checks[0]).toMatchObject({ status: "unchecked", actual: "Page HTTP 404" });
    } finally { await new Promise(resolve => server.close(resolve)); await rm(directory, { recursive: true, force: true }); }
  }, 30000); // This integration case starts and closes a separate Chromium CLI process.
  it("detects the original icon-in-label wrong-row composition and offers a public-slot fix", async () => {
    const report = await measure(`<button data-slot="button"><span><span data-slot="button-label">${svg}新增资源</span></span></button>`);
    const check = report.checks.find(check => check.check === "icon-label-row");
    expect(check.status).toBe("failed"); expect(check.suggestion).toContain("leadingIcon/trailingIcon");
    expect(check.actual.centerDelta).toBeGreaterThan(2);
  });
  it("accepts slot composition and detects missing icon names and page overflow", async () => {
    const report = await measure(`<button data-slot="button"><span>${svg.replace("<svg", '<svg data-slot="button-leading-icon"')}<span data-slot="button-label">新增资源</span></span></button><button data-slot="button"><span data-slot="button-icon">${svg}</span></button><div style="width:600px">wide content</div>`);
    expect(report.checks.find(check => check.check === "icon-label-row").status).toBe("passed");
    expect(report.checks.find(check => check.check === "icon-accessible-name").status).toBe("failed");
    expect(report.checks.find(check => check.check === "page-horizontal-overflow").status).toBe("failed");
  });
  it("measures a standard dynamic label split across adjacent text nodes", async () => {
    const report = await measure(`<button data-slot="button"><span>${svg.replace("<svg", '<svg data-slot="button-leading-icon"')}<span data-slot="button-label">新增资源 <span>md</span></span></span></button>`);
    expect(report.checks.find(check => check.check === "icon-label-row").status).toBe("passed");
  });
  it("keeps hidden, rich and absent controls distinct from passing measurements", async () => {
    const absent = await measure("<p>No controls on this route</p>");
    expect(absent.checks[0].status).toBe("unchecked");
    const report = await measure(`<button data-slot="button" style="display:none">Hidden</button><button data-slot="button"><span style="opacity:0"><span data-slot="button-label">Loading</span></span></button><button data-slot="button">Custom content</button>`);
    expect(report.checks.map(check => check.status)).toEqual(["unchecked", "unchecked", "not-applicable", "passed"]);
  });
  it("does not count whitespace or unresolved label references as an icon name", async () => {
    const report = await measure(`<button data-slot="button" aria-label="  " aria-labelledby="missing-a missing-b"><span data-slot="button-icon">${svg}</span></button>`);
    expect(report.checks.find(check => check.check === "icon-accessible-name").status).toBe("failed");
  });
  it("detects rendered Zeron layout contract violations in consumer DOM without @zeron/lint", async () => {
    const broken = await measure(`
      <div data-slot="app-shell" style="min-height:100px">
        <div data-slot="app-shell" style="min-height:80px">
          <div data-slot="page-layout" style="min-height:60px">
            <div data-slot="page-header"><div data-slot="page-header-content"><h1 data-slot="page-title">Orders</h1><p data-slot="page-description">All orders</p></div></div>
            <div class="bad-wrapper"><div data-slot="page-content" style="min-height:40px"><div data-slot="card"><div data-slot="data-table" style="height:20px">table</div></div></div></div>
          </div>
        </div>
      </div>
    `);
    expect(broken.checks.find(c => c.check === "nested-app-shell")?.status).toBe("failed");
    expect(broken.checks.find(c => c.check === "direct-layout-slot")?.status).toBe("failed");
    expect(broken.checks.find(c => c.check === "header-text-group")?.status).toBe("failed");
    expect(broken.checks.find(c => c.check === "datatable-surface-frame")?.status).toBe("failed");

    const valid = await measure(`
      <div data-slot="app-shell" style="min-height:100px">
        <main data-slot="app-shell-main" style="min-height:80px">
          <div data-slot="page-layout" style="min-height:60px">
            <header data-slot="page-header"><div data-slot="page-header-content"><div><h1 data-slot="page-title">Orders</h1><p data-slot="page-description">All orders</p></div></div></header>
            <div data-slot="page-content" style="min-height:40px"><div data-slot="page-body"><div data-slot="data-table" style="height:20px">table</div></div></div>
          </div>
        </main>
      </div>
    `);
    expect(valid.checks.some(c => ["nested-app-shell", "direct-layout-slot", "header-text-group", "datatable-surface-frame"].includes(c.check))).toBe(false);
  });
  it("validates required arguments without accepting non-page URLs or duplicate options", () => {
    expect(parseControlCheckArgs(["--url", "http://127.0.0.1:3000/orders", "--output", "output.json", "--viewport", "390x844"]).viewport).toEqual({ width: 390, height: 844 });
    for (const args of [["--url", "file:///etc/passwd", "--output", "out.json"], ["--url", "https://example.test", "--output", "out", "--viewport", "0x900"], ["--url", "https://example.test", "--url", "https://other.test", "--output", "out"]]) expect(() => parseControlCheckArgs(args)).toThrow();
  });
});
