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
import { checkLayoutStates, resourceDetailTabs } from "../.agents/skills/zeron-page-builder/scripts/check-layout-states.mjs";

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

// These examples are compiled from Markdown, outside the application's Tailwind scan.
const skillSources = '@source "../.agents/skills/zeron-page-builder/references/{layout-starters,page-templates}.md";';
async function renderFixture(page, fixture, { asModule = false, extraSources = "" } = {}) {
  const stylesheet = fileURLToPath(new URL("../app/globals.css", import.meta.url));
  const [style, script] = await Promise.all([
    readFile(stylesheet, "utf8").then(css => postcss([tailwindcss()]).process(css + "\n" + extraSources, { from: stylesheet })),
    build({
      ...(typeof fixture === "string" ? { entryPoints: [fileURLToPath(new URL(`./fixtures/${fixture}.tsx`, import.meta.url))] } : fixture),
      bundle: true,
      format: asModule ? "esm" : "iife",
      jsx: "automatic",
      define: { "process.env.NODE_ENV": '"production"', ...(typeof fixture === "object" ? fixture.define : {}) },
      write: false,
    }),
  ]);
  await page.setContent('<!doctype html><div id="root"></div>');
  await page.addStyleTag({ content: style.css });
  await page.addScriptTag({ content: script.outputFiles[0].text, type: asModule ? "module" : "text/javascript" });
}

it("keeps documentation and assistant prose at 14/22 without changing embedded controls or table cells", async () => {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  try {
    await renderFixture(page, {
      entryPoints: [fileURLToPath(new URL("./fixtures/reading-typography.tsx", import.meta.url))],
      // The inline fixture has no module URL for Markdown's optional code worker.
      define: { "import.meta.url": "location.href" },
    });
    const typography = locator => locator.evaluate(el => {
      const style = getComputedStyle(el);
      return [style.fontSize, style.lineHeight];
    });
    for (const text of [
      "Documentation paragraph", "Nested documentation", "Plain reply", "String children",
      "Streaming reply", "Partial reply", "Interrupted reply", "Review complete",
      "Processed 3 tasks", "Draft", "ready for review", "Reviewed 2 drafts", "this phrase",
    ]) {
      expect(await typography(page.getByText(text, { exact: true }))).toEqual(["14px", "22px"]);
    }
    for (const root of ['[data-slot="chat-message-body"]', '[data-block="cited-answer"]']) {
      expect(await typography(page.locator(`${root} [data-sentence]`).first())).toEqual(["14px", "22px"]);
      expect(await page.locator(`${root} [data-citation-group] button`).first().evaluate(el => el.offsetHeight)).toBe(24);
    }
    expect(await typography(page.locator("#standalone [data-sentence]").first())).toEqual(["14px", "20px"]);
    for (const text of ["Embedded preview", "Question", "Connection lost", "Saved locally", "No content yet."]) {
      expect(await typography(page.getByText(text, { exact: true }))).toEqual(["14px", "20px"]);
    }
    expect(await typography(page.getByText("Action label", { exact: true }))).toEqual(["12px", "16px"]);
    expect(await page.getByRole("button", { name: "Open draft" }).evaluate(el => el.offsetHeight)).toBe(32);
    expect(await typography(page.getByRole("cell", { name: "Value" }))).toEqual(["14px", "20px"]);
    expect(await page.getByRole("button", { name: "Action" }).evaluate(el => el.offsetHeight)).toBe(32);
  } finally {
    await page.close();
  }
}, 30000);

it.each(["Initial page size", "Restored page size", "Restore while open"])("keeps the chosen page size after removing a temporary option (%s)", async (scenario) => {
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  try {
    await renderFixture(page, "table-resource-switcher");
    const restoreWhileOpen = scenario === "Restore while open";
    const region = page.getByRole("region", { name: restoreWhileOpen ? "Restored page size" : scenario });
    const size = region.getByRole("combobox", { name: "Rows per page" });
    const rows = region.locator("tbody tr");
    if (scenario !== "Initial page size") {
      expect(await size.textContent()).toBe("10");
      const restore = region.getByRole("button", { name: "Restore saved page size" });
      if (restoreWhileOpen) {
        await size.click();
        await page.getByRole("listbox").waitFor();
        // Simulate a saved preference arriving without moving focus out of the popup.
        await restore.evaluate((button) => button.click());
      } else {
        await restore.click();
      }
    }
    expect(await size.textContent()).toBe("5");
    expect(await rows.count()).toBe(5);
    if (!restoreWhileOpen) await size.click();
    const temporaryOption = page.getByRole("option", { name: "5", exact: true });
    await temporaryOption.waitFor();
    await page.getByRole("option", { name: "20", exact: true }).click();
    await page.getByRole("listbox").waitFor({ state: "hidden" });
    expect(await size.textContent()).toBe("20");
    expect(await rows.count()).toBe(12);
    await size.click();
    await page.getByRole("option", { name: "20", exact: true, selected: true }).waitFor();
    expect(await temporaryOption.count()).toBe(0);
    if (scenario !== "Initial page size") {
      const updates = region.getByLabel("Pagination updates");
      expect(await updates.textContent()).toBe("1");
      await page.getByRole("option", { name: "10", exact: true }).click();
      await page.getByRole("listbox").waitFor({ state: "hidden" });
      expect(await updates.textContent()).toBe("2");
      expect(await size.textContent()).toBe("10");
      expect(await rows.count()).toBe(10);
    }
  } finally {
    await page.close();
  }
}, 30000);

it("keeps a hover-open breadcrumb switcher usable after a mouse click", async () => {
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  try {
    await renderFixture(page, "table-resource-switcher");
    const trigger = page.getByRole("button", { name: "Project A" });
    const menu = page.getByRole("menu");
    await trigger.hover();
    await menu.waitFor();
    await trigger.click();
    expect(await trigger.getAttribute("aria-expanded")).toBe("true");
    await page.getByRole("menuitemradio", { name: "Project B" }).click();
    await menu.waitFor({ state: "hidden" });
    const selected = page.getByRole("button", { name: "Project B" });
    await selected.hover();
    await menu.waitFor();
    await selected.click();
    await selected.click();
    await menu.waitFor({ state: "hidden" });
    await selected.press("Enter");
    await menu.waitFor();
    await page.keyboard.press("Escape");
    await menu.waitFor({ state: "hidden" });
  } finally {
    await page.close();
  }
}, 30000);

it("keeps the inline caret and cancels a pending save across a real grid reopen", async () => {
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  try {
    await renderFixture(page, "component-regressions");
    const grid = page.getByRole("grid", { name: "Data grid" });
    await grid.getByText("abcd", { exact: true }).dblclick();
    await page.keyboard.press("End");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.type("XY");
    expect(await grid.getByRole("textbox").textContent()).toBe("abXYcd");
    await page.keyboard.press("Enter");

    const notes = grid.getByText("original", { exact: true });
    const editor = page.getByPlaceholder("Enter text...");
    await notes.dblclick();
    await editor.fill("discard this");
    await editor.press("Escape");
    await editor.waitFor({ state: "hidden" });
    expect(await notes.count()).toBe(1);
    await notes.dblclick();
    await editor.waitFor({ state: "visible" });
    // Advance past the old 300 ms save with the same record mounted.
    await page.waitForTimeout(400);
    expect(await editor.inputValue()).toBe("original");
    expect(await page.locator("output").textContent()).toBe("original");
    await editor.fill("saved");
    await editor.press("Control+Enter");
    await expect.poll(() => page.locator("output").textContent()).toBe("saved");
  } finally {
    await page.close();
  }
}, 30000);

it("keeps keyboard focus on a single compound frame and restores a refused drag", async () => {
  const page = await browser.newPage();
  try {
    await renderFixture(page, "component-regressions");
    const readRings = (input) => input.evaluate(element => {
      const group = element.closest('[data-slot="combobox-input"]');
      const ring = node => getComputedStyle(node).boxShadow.includes("0px 0px 0px 2px");
      return { focused: element.matches(":focus-visible"), outer: ring(group), inner: ring(element) };
    });
    await page.getByRole("button", { name: "Before", exact: true }).focus();
    for (const name of ["Search", "Invalid search"]) {
      const input = page.getByRole("combobox", { name, exact: true });
      await page.keyboard.press("Tab");
      await expect.poll(() => readRings(input)).toEqual({ focused: true, outer: true, inner: false });
    }
    const control = page.getByRole("switch", { name: "Controlled switch" });
    const thumb = control.locator('[data-slot="switch-thumb"]');
    const start = await thumb.boundingBox();
    await page.mouse.move(start.x + 6, start.y + 6);
    await page.mouse.down();
    await page.mouse.move(start.x + 30, start.y + 6, { steps: 5 });
    await expect.poll(async () => (await thumb.boundingBox()).x).toBeGreaterThan(start.x + 4);
    await page.mouse.up();
    await expect.poll(async () => (await thumb.boundingBox()).x).toBeCloseTo(start.x, 0);
    expect(await control.getAttribute("aria-checked")).toBe("false");
    const background = page.locator(".rdp-button_next [data-slot=button-background]");
    expect(await background.evaluate(element => getComputedStyle(element).backgroundColor)).not.toBe("rgba(0, 0, 0, 0)");
  } finally {
    await page.close();
  }
}, 30000);

it("moves focus out of a hidden sidebar and keeps the icon rail reachable", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(4500);
  try {
    await renderFixture(page, "navigation-regressions");
    const trigger = page.getByRole("button", { name: "Navigation toggle" });
    const focused = () => page.evaluate(() => document.activeElement?.textContent);
    await trigger.focus();
    await page.keyboard.press("Tab");
    expect(await focused()).toBe("Inside");
    await page.keyboard.press("Control+b");
    await expect.poll(() => trigger.evaluate(node => node === document.activeElement)).toBe(true);
    await page.keyboard.press("Tab");
    expect(await focused()).toBe("After panel");
    await page.keyboard.press("Tab");
    expect(await focused()).toBe("Rail");
    await trigger.press("Enter");
    await page.keyboard.press("Tab");
    expect(await focused()).toBe("Inside");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await expect.poll(() => trigger.evaluate(node => node === document.activeElement)).toBe(true);
    await page.setViewportSize({ width: 720, height: 900 });
    await page.locator('[data-mobile="false"][data-slot="sidebar"]').first().waitFor({ state: "detached" });
    await trigger.press("Enter");
    await page.getByRole("dialog").getByRole("button", { name: "Inside", exact: true }).waitFor();
    await page.keyboard.press("Escape");
    await expect.poll(() => trigger.evaluate(node => node === document.activeElement)).toBe(true);
  } finally {
    await page.close();
  }
}, 30000);

it("raises keyboard-focused dividers, rotates their grips and confines tree focus to one row", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(4500);
  try {
    await renderFixture(page, "navigation-regressions");
    await page.getByRole("button", { name: "Before panels" }).focus();
    for (const horizontal of [true, false]) {
      await page.keyboard.press("Tab");
      const separator = page.getByRole("separator").nth(horizontal ? 0 : 1);
      expect(await separator.getAttribute("aria-orientation")).toBe(horizontal ? "horizontal" : "vertical");
      expect(await separator.evaluate(node => {
        const style = getComputedStyle(node);
        const hit = getComputedStyle(node, "::after");
        return {
          focus: node.matches(":focus-visible"),
          raised: Number(style.zIndex) > Number(style.getPropertyValue("--layer-raised")),
          rotate: getComputedStyle(node.firstElementChild).rotate,
          hit: node.getAttribute("aria-orientation") === "horizontal" ? hit.height : hit.width,
        };
      })).toEqual({ focus: true, raised: true, rotate: horizontal ? "90deg" : "none", hit: "12px" });
      const previous = await separator.getAttribute("aria-valuenow");
      await page.keyboard.press(horizontal ? "ArrowDown" : "ArrowRight");
      await expect.poll(() => separator.getAttribute("aria-valuenow")).not.toBe(previous);
    }
    await page.keyboard.press("Tab");
    await page.keyboard.press("ArrowDown");
    const tree = page.getByRole("tree");
    expect(await tree.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
    expect(await tree.locator("[data-slot=tree-row]").evaluateAll(rows =>
      rows.map(row => getComputedStyle(row).boxShadow.includes("0px 0px 0px 2px"))
    )).toEqual([false, true]);
  } finally {
    await page.close();
  }
}, 30000);

it("releases grid focus to the surrounding buttons in both directions after Escape", async () => {
  const page = await browser.newPage();
  page.setDefaultTimeout(4500);
  try {
    await renderFixture(page, "component-regressions");
    const grid = page.getByRole("grid", { name: "Data grid" });
    for (const [text, key, destination] of [["original", "Tab", "After grid"], ["abcd", "Shift+Tab", "Before grid"]]) {
      await grid.getByText(text, { exact: true }).click();
      await page.keyboard.press("Escape");
      // Reverse traversal can include the header controls and the grid itself.
      const visited = new Set();
      for (let i = 0; i < 6; i++) {
        await page.keyboard.press(key);
        const stop = await page.evaluate(() => {
          const element = document.activeElement;
          if (!element.closest('[role="grid"]')) return element.textContent;
          const all = Array.from(document.querySelectorAll('[role="grid"], [role="grid"] *'));
          return all.indexOf(element);
        });
        expect(visited.has(stop)).toBe(false);
        visited.add(stop);
        if (typeof stop === "string") break;
      }
      expect(await page.evaluate(() => document.activeElement?.textContent)).toBe(destination);
    }
  } finally {
    await page.close();
  }
}, 30000);

it("removes a middle toast from layout during exit and preserves the neighboring focus", async () => {
  const page = await browser.newPage();
  page.setDefaultTimeout(4500);
  try {
    await renderFixture(page, "overlay-regressions");
    await page.getByRole("button", { name: "Notify" }).click();
    const list = page.getByRole("list", { name: "Notifications" });
    const items = list.locator("li");
    await items.nth(2).waitFor();
    const middle = items.nth(1);
    const lastButton = items.last().getByRole("button");
    await lastButton.focus();
    const position = await middle.evaluate(async node => {
      node.querySelector("button").click();
      await new Promise(requestAnimationFrame);
      return getComputedStyle(node).position;
    });
    expect(position).toBe("absolute");
    await expect.poll(() => list.getByRole("listitem").count()).toBe(2);
    expect(await lastButton.evaluate(node => node === document.activeElement)).toBe(true);
    expect(await list.getByRole("status").textContent()).toContain("First");
    expect(await list.getByRole("alert").textContent()).toContain("Third");
    expect(await list.getByRole("alert").evaluate(node => getComputedStyle(node).boxShadow)).not.toBe("none");
  } finally {
    await page.close();
  }
}, 30000);

it("closes only the active overlay and returns focus through nested triggers", async () => {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  page.setDefaultTimeout(4500);
  try {
    await renderFixture(page, "overlay-regressions");
    const button = name => page.getByRole("button", { name, exact: true });
    const focused = name => button(name).evaluate(node => document.activeElement === node);
    await button("Open outer").click();
    const outer = page.getByRole("dialog", { name: "Outer", exact: true });
    await outer.waitFor();
    // The stable scrollbar gutter occupies layout space on some platforms.
    // The drawer must stay flush with the full-screen backdrop at both widths.
    const backdrop = page.locator('[data-slot="dialog-backdrop"]');
    const rightEdge = locator => locator.evaluate(node => node.getBoundingClientRect().right);
    expect(await rightEdge(outer)).toBe(await rightEdge(backdrop));
    await page.setViewportSize({ width: 1024, height: 720 });
    expect(await rightEdge(outer)).toBe(await rightEdge(backdrop));
    for (const [trigger, label] of [["Popover trigger", "Popover body"], ["Inner trigger", "Inner title"]]) {
      await button(trigger).click();
      await page.getByText(label, { exact: true }).waitFor();
      await page.keyboard.press("Escape");
      await page.getByText(label, { exact: true }).waitFor({ state: "hidden" });
      await expect.poll(() => focused(trigger)).toBe(true);
      expect(await outer.count()).toBe(1);
    }
    await page.mouse.click(10, 10);
    await outer.waitFor({ state: "hidden" });
    await expect.poll(() => focused("Open outer")).toBe(true);
  } finally {
    await page.close();
  }
}, 30000);

it("uses the popup surface for chart details and a menu inside an embedded dark panel", async () => {
  const page = await browser.newPage({ colorScheme: "dark" });
  page.setDefaultTimeout(4500);
  try {
    await renderFixture(page, "overlay-regressions");
    await page.evaluate(() => { document.documentElement.style.colorScheme = "dark"; });
    const background = node => getComputedStyle(node).backgroundColor;
    const popup = await page.evaluate(() => {
      const probe = document.createElement("div");
      probe.style.backgroundColor = "var(--surface-popup)";
      document.body.append(probe);
      const color = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return color;
    });
    expect(popup).not.toBe(await page.locator("[data-slot=container-body]").evaluate(background));
    expect(await page.getByText("Chart details", { exact: true }).evaluate(background)).toBe(popup);
    await page.getByRole("button", { name: "Show menu" }).click();
    await page.getByText("Menu actions", { exact: true }).waitFor();
    expect(await page.locator(".menu-background").evaluate(background)).toBe(popup);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Show commands" }).click();
    const command = page.locator("[data-slot=command]");
    const outer = page.getByRole("dialog", { name: "Command Palette" });
    expect(await outer.evaluate(background)).not.toBe(popup);
    expect(await command.evaluate(background)).toBe("rgba(0, 0, 0, 0)");
  } finally {
    await page.close();
  }
}, 30000);

it("honors a short upward wheel step, resumes and anchors prepended chat history", async () => {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  page.setDefaultTimeout(5000);
  try {
    await renderFixture(page, "chat-regressions", { asModule: true });
    const viewport = page.getByRole("region", { name: "Conversation" });
    const append = page.getByRole("button", { name: "Append" });
    const latest = page.getByRole("button", { name: "Scroll to latest" });
    const gap = () => viewport.evaluate(el => el.scrollHeight - el.scrollTop - el.clientHeight);
    const position = () => viewport.evaluate(el => el.scrollTop);
    expect(await position()).toBeGreaterThan(0);
    await append.click();
    await expect.poll(gap).toBeLessThan(1);
    await viewport.hover();
    await page.mouse.wheel(0, -8);
    await latest.waitFor();
    const paused = await position();
    expect(await gap()).toBeGreaterThan(0);
    expect(await gap()).toBeLessThan(24);
    await append.click();
    await expect.poll(gap).toBeGreaterThan(24);
    expect(await position()).toBe(paused);
    await latest.click();
    await append.click();
    await expect.poll(gap).toBeLessThan(1);
    await viewport.evaluate(el => { el.scrollTop = 0; });
    await latest.waitFor();
    const offset = () => page.locator("[data-thread-message=q]").evaluate(el => el.getBoundingClientRect().top);
    const before = await offset();
    await page.getByRole("button", { name: "Load earlier messages" }).click();
    await page.locator("[data-thread-message=older]").waitFor();
    await expect.poll(offset).toBeCloseTo(before, 0);
    expect(await position()).toBeGreaterThan(0);
  } finally { await page.close(); }
}, 30000);

it("preserves code toolbar state and positions the streaming cursor beside the last word", async () => {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  page.setDefaultTimeout(5000);
  try {
    await renderFixture(page, "chat-regressions", { asModule: true });
    await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { async writeText(text) { document.body.dataset.copied = text; } },
    }));
    await page.getByRole("button", { name: "Wrap lines" }).click();
    await page.getByRole("button", { name: "Copy snippet" }).click();
    await page.getByRole("button", { name: "Copied" }).waitFor();
    await page.getByRole("button", { name: "Append" }).click();
    await page.getByText("Reply 1", { exact: true }).waitFor();
    expect(await page.locator("body").getAttribute("data-copied")).toBe("const answer = 42");
    expect(await page.getByRole("button", { name: "Copied" }).count()).toBe(1);
    expect(await page.getByRole("button", { name: "Scroll lines" }).getAttribute("aria-pressed")).toBe("true");
    const inline = await page.locator("[data-slot=markdown-cursor]").evaluate(el => {
      const word = el.previousElementSibling.getBoundingClientRect();
      const caret = el.getBoundingClientRect();
      return caret.width > 0 && caret.left >= word.right && caret.top < word.bottom && caret.bottom > word.top;
    });
    expect(inline).toBe(true);

    const line = page.locator("zeron-code-container [data-line]").first();
    const selected = await line.evaluate(el => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      return selection.toString();
    });
    expect(selected).toContain("const answer = 42");
    // Appending a token should not perform a pointer press that clears the selection.
    await page.getByRole("button", { name: "Append" }).evaluate(button => button.click());
    await page.getByText("Reply 2", { exact: true }).waitFor();
    expect(await page.evaluate(() => window.getSelection().toString())).toBe(selected);
  } finally { await page.close(); }
}, 30000);

it("navigates a legend and clustered markers without a pointer", async () => {
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  try {
    await renderFixture(page, "interaction-regressions", { asModule: true });
    await page.locator("output").waitFor();
    await page.keyboard.press("Tab");
    expect(await page.locator("output").textContent()).toBe("0/0/1");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    expect(await page.locator("output").textContent()).toBe("none/1/1");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Space");
    const focused = () => page.locator(":focus").getAttribute("aria-label");
    await page.waitForSelector("button[aria-label=Expand]:focus");
    await page.keyboard.press("Enter");
    expect(await page.locator("output").textContent()).toBe("none/2/1");
    await page.keyboard.press("Tab");
    expect(await focused()).toBe("Details");
    await page.keyboard.press("Escape");
    expect(await focused()).toBe("Expand, Details");
    await page.keyboard.press("Tab");
    expect(await focused()).not.toBe("Expand");
  } finally { await page.close(); }
}, 30000);

it("centers complete localized dates in the animated chart ticker", async () => {
  const page = await browser.newPage({ reducedMotion: "no-preference" });
  page.setDefaultTimeout(5000);
  try {
    await renderFixture(page, "interaction-regressions", { asModule: true });
    const release = page.getByRole("button", { name: "Release" });
    for (const [index, label] of ["13 déc. 2026", "2026年12月14日", "Tue, December 15, 2026"].entries()) {
      if (index) await release.click();
      await page.waitForFunction(text => {
        const ticker = document.querySelector("[data-testid=ticker]");
        if (!ticker) return false;
        const target = [...ticker.querySelectorAll("[aria-hidden=true] span")].find(node => node.textContent === text);
        if (!target) return false;
        const box = target.getBoundingClientRect();
        const frame = ticker.getBoundingClientRect();
        return box.height > 0 && Math.abs(box.top + box.bottom - frame.top - frame.bottom) < 1;
      }, label);
    }
  } finally { await page.close(); }
}, 30000);

it("shows the attachment removal action without hover on touch devices", async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  page.setDefaultTimeout(5000);
  try {
    await renderFixture(page, "interaction-regressions", { asModule: true });
    const remove = page.getByRole("button", { name: "Remove draft.txt" });
    await remove.waitFor();
    await page.waitForFunction(() => {
      const button = document.querySelector("button[aria-label='Remove draft.txt']");
      return button && getComputedStyle(button).opacity === "1" && button.offsetWidth >= 24;
    });
    await remove.tap();
    await page.getByText("none/0/0", { exact: true }).waitFor();
    await remove.waitFor({ state: "detached" });
  } finally { await page.close(); }
}, 30000);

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

const formBorderCases = [
  ["light", "no-preference", "rgba(52, 57, 71, 0.16)", "rgba(52, 57, 71, 0.28)"],
  ["dark", "no-preference", "rgba(255, 255, 255, 0.16)", "rgba(255, 255, 255, 0.28)"],
  ["light", "more", "rgb(115, 115, 115)", "rgb(82, 82, 82)"],
  ["dark", "more", "rgb(140, 140, 140)", "rgb(163, 163, 163)"],
];

it("matches form borders at rest and on hover across themes and contrast preferences", async () => {
  const page = await browser.newPage();
  try {
    await renderFixture(page, "form-borders");
    // Read the final border immediately, including when an invalid control must stay red.
    await page.addStyleTag({ content: "form * { transition: none !important; }" });
    const controls = [
      page.getByRole("textbox", { name: "Project name" }),
      page.getByRole("group", { name: "Search" }),
      page.getByRole("combobox", { name: "Visibility" }),
      page.getByRole("combobox", { name: "Width" }),
      page.getByRole("checkbox", { name: "Notify me" }),
      page.getByRole("checkbox", { name: "Archive" }).locator('[data-slot="checkbox"]'),
      page.getByRole("radio", { name: "Email" }),
    ];
    const invalidControls = [
      page.getByRole("checkbox", { name: "Accept terms" }),
      page.getByRole("radio", { name: "SMS" }),
    ];
    const border = control => control.evaluate(element => getComputedStyle(element).borderColor);
    for (const [colorScheme, contrast, resting, hovered] of formBorderCases) {
      await page.mouse.move(0, 0);
      await page.emulateMedia({ colorScheme, contrast });
      for (const control of controls) {
        expect(await border(control)).toBe(resting);
        await control.hover();
        expect(await border(control)).toBe(hovered);
      }
      const zoom = page.getByRole("combobox", { name: "Zoom" });
      expect(await border(zoom)).toBe("rgba(0, 0, 0, 0)");
      await zoom.hover();
      expect(await border(zoom)).toBe("rgba(0, 0, 0, 0)");
      const error = colorScheme === "dark" ? "rgb(252, 165, 165)" : "rgb(185, 28, 28)";
      for (const control of invalidControls) {
        expect(await border(control)).toBe(error);
        await control.hover();
        expect(await border(control)).toBe(error);
      }
    }
  } finally {
    await page.close();
  }
}, 30000);

it("uses form borders for DataTable controls and structural borders for its frame and action bar", async () => {
  const page = await browser.newPage();
  try {
    await renderFixture(page, "data-table-hover");
    const borderColor = locator => locator.evaluate(el => getComputedStyle(el).borderColor);
    const frame = page.locator('[data-slot="data-table-scroll-area"]').locator("..");
    const header = page.getByRole("checkbox", { name: "Select all rows on this page" });
    const atlas = page.getByRole("checkbox", { name: "Select Atlas" });
    const toolbar = page.getByRole("toolbar");

    const search = page.getByPlaceholder("Filter projects…");
    const pageSize = page.getByRole("combobox", { name: "Rows per page" });
    for (const [colorScheme, contrast, resting, hovered] of formBorderCases) {
      await page.mouse.move(0, 0);
      await page.emulateMedia({ colorScheme, contrast });
      const matchesForm = control => expect.poll(() => borderColor(control)).toBe(resting);
      for (const control of [search, pageSize, header, atlas]) {
        await matchesForm(control);
        await control.hover();
        await expect.poll(() => borderColor(control)).toBe(hovered);
      }

      await atlas.click();
      await page.mouse.move(0, 0);
      expect(await borderColor(page.getByText(/^1 projects? selected$/))).toBe(await borderColor(frame));
      expect(await header.getAttribute("aria-checked")).toBe("mixed");
      for (const control of [header, atlas]) {
        await expect.poll(() => control.evaluate(el => {
          const style = getComputedStyle(el);
          return style.borderColor === style.backgroundColor;
        })).toBe(true);
        expect(await borderColor(control)).not.toBe(resting);
      }
      await atlas.click();
      await toolbar.getByRole("button", { name: "Status" }).click();
      await matchesForm(page.getByRole("checkbox", { name: "Paused" }).locator('[data-slot="checkbox"]'));
      await page.keyboard.press("Escape");

      await toolbar.getByRole("button", { name: "Customize columns" }).click();
      const owner = page.getByRole("checkbox", { name: "Show Owner column" });
      await owner.click();
      await page.mouse.move(0, 0);
      await matchesForm(owner);
      await owner.click();
      await page.keyboard.press("Escape");
    }
  } finally {
    await page.close();
  }
}, 30000);

it("layers DataTable selection over hover on both pinned edges", async () => {
  const page = await browser.newPage();
  try {
    await renderFixture(page, "data-table-hover");
    const row = page.locator("tbody tr").first();
    await row.getByRole("checkbox").click();
    await row.getByRole("cell", { name: "Maya Chen" }).hover();
    const highlight = page.locator('[data-slot="table-hover-highlight"]');
    await expectIndicator(highlight, row);

    for (const scheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme: scheme });
      const hover = await highlight.evaluate(el => getComputedStyle(el).fill);
      const selection = await row.evaluate(el => getComputedStyle(el).backgroundColor);
      const edges = await row.evaluate(el => [el.cells[0], el.cells[el.cells.length - 1]].map(cell => ({
        image: getComputedStyle(cell).backgroundImage,
        marker: getComputedStyle(cell, "::before").content,
      })));
      for (const { image, marker } of edges) {
        expect(marker).toBe("none");
        expect(image).toContain(selection);
        expect(image.indexOf(hover)).toBeGreaterThan(image.indexOf(selection));
      }
    }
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

it("isolates sortable collections with identical IDs during pointer capture and search", async () => {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  page.setDefaultTimeout(5000);
  try {
    await renderFixture(page, "collection-regressions");
    const first = page.getByRole("region", { name: "First" });
    const second = page.getByRole("region", { name: "Second" });
    const handle = first.getByRole("button", { name: "Reorder A" });
    const preview = page.locator('[data-slot="sortable-collection-drag-preview"]');
    const dragTo = async (list) => {
      const target = await list.locator('[data-sortable-item-id="b"]').boundingBox();
      await handle.hover();
      await page.mouse.down();
      await preview.waitFor({ state: "visible" });
      expect(await preview.innerText()).toContain("First A");
      expect(await preview.evaluate(node => node.inert)).toBe(true);
      const x = target.x + target.width / 2;
      const y = target.y + target.height * 0.8;
      await page.mouse.move(x, y, { steps: 6 });
      const bounds = await preview.boundingBox();
      expect(bounds.x).toBeLessThan(x);
      expect(bounds.x + bounds.width).toBeGreaterThan(x);
      await page.mouse.up();
      await preview.waitFor({ state: "detached" });
    };
    await dragTo(second);
    expect(await first.locator("output").innerText()).toBe("a,b");
    expect(await second.locator("output").innerText()).toBe("a,b");
    await dragTo(first);
    await expect.poll(() => first.locator("output").innerText()).toBe("b,a");

    const ids = [];
    for (const name of ["First", "Second"]) {
      await page.getByRole("button", { name: `Add to ${name}` }).click();
      const input = page.getByRole("searchbox", { name: "Search items to add" });
      ids.push(await input.getAttribute("id"));
      expect(await input.evaluate(node => node.labels[0].control === node)).toBe(true);
      await input.press("Escape");
      await input.waitFor({ state: "hidden" });
    }
    expect(new Set(ids).size).toBe(2);
  } finally {
    await page.close();
  }
}, 30000);

it("keeps badge overflow open across equivalent renders and tracks visible badge size changes", async () => {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  page.setDefaultTimeout(5000);
  try {
    await renderFixture(page, "collection-regressions");
    const trigger = page.getByRole("button", { name: "共 4 项，隐藏 2 项" });
    await trigger.hover();
    const list = page.getByRole("list", { name: "全部标签" });
    await list.waitFor({ state: "visible" });
    const popup = await list.elementHandle();
    for (let i = 1; i <= 3; i++) {
      await page.keyboard.press("r");
      await expect.poll(() => page.getByLabel("Revision").textContent()).toBe(String(i));
      expect(await popup.evaluate(node => node.isConnected)).toBe(true);
      expect(await list.isVisible()).toBe(true);
    }
    await page.keyboard.press("w");
    await page.getByRole("button", { name: "共 4 项，隐藏 3 项" }).waitFor({ state: "visible" });
    expect(await page.locator("[data-badge-overflow-measurement]").count()).toBe(0);
    await page.getByRole("button", { name: "Before swatch" }).focus();
    await page.keyboard.press("Tab");
    const swatch = page.getByRole("button", { name: "Select color #123456" });
    expect(await swatch.evaluate(node => node.matches(":focus-visible") && getComputedStyle(node).outlineWidth)).toBe("2px");
    expect(await swatch.getAttribute("aria-pressed")).toBe("true");
  } finally {
    await page.close();
  }
}, 30000);

it("tracks an explicitly indexed row through a reorder without resizing the panel", async () => {
  const page = await browser.newPage({ viewport: { width: 720, height: 540 } });
  page.setDefaultTimeout(5000);
  try {
    await renderFixture(page, "menu-overlays");
    const panel = page.getByRole("group", { name: "Reordered" });
    const matches = () => panel.evaluate(node => {
      const highlight = node.querySelector('[data-slot="dropdown-checked"]');
      const row = node.querySelector('[data-proximity-index="4"]');
      return !!highlight && !!row && Math.abs(highlight.getBoundingClientRect().top - row.getBoundingClientRect().top) < 1;
    });
    await expect.poll(matches).toBe(true);
    await page.getByRole("button", { name: "Reorder" }).click();
    await expect.poll(() => panel.getByRole("menuitem").first().textContent()).toBe("Row 5");
    await expect.poll(matches).toBe(true);
  } finally { await page.close(); }
}, 30000);

it("skips disabled rows, follows popup flips and returns keyboard focus to the trigger", async () => {
  const page = await browser.newPage({ viewport: { width: 720, height: 540 } });
  page.setDefaultTimeout(5000);
  try {
    await renderFixture(page, "menu-overlays");
    const host = page.locator("#portal-host");
    const focused = () => page.locator(":focus").innerText();
    await page.getByRole("button", { name: "Before panel" }).focus();
    for (const [key, name] of [["Tab", "Start"], ["ArrowDown", "Finish"], ["Home", "Start"], ["End", "Finish"], ["Tab", "After panel"]]) {
      await page.keyboard.press(key);
      await expect.poll(focused).toBe(name);
    }
    const trigger = page.getByRole("button", { name: "Options" });
    await trigger.press("ArrowDown");
    const menu = host.getByRole("menu");
    await menu.waitFor();
    await expect.poll(() => menu.getAttribute("data-side")).toBe("top");
    await expect.poll(focused).toBe("First");
    const origin = await menu.evaluate(node => {
      const wrapper = node.parentElement;
      return [parseFloat(getComputedStyle(wrapper).transformOrigin.split(" ")[1]), wrapper.offsetHeight];
    });
    expect(origin[0]).toBeGreaterThanOrEqual(origin[1] - 1);
    for (const [key, name] of [["ArrowDown", "Second"], ["ArrowDown", "First"], ["End", "Second"], ["Home", "First"]]) {
      await page.keyboard.press(key);
      await expect.poll(focused).toBe(name);
    }
    const checked = menu.getByRole("menuitemradio", { name: "Second" });
    expect(await checked.getAttribute("aria-checked")).toBe("true");
    await expect.poll(() => checked.evaluate(item => {
      const highlight = item.closest('[role="menu"]').querySelector('[data-slot="dropdown-checked"]');
      if (!highlight) return false;
      const actual = highlight.getBoundingClientRect();
      const row = item.getBoundingClientRect();
      return Math.abs(actual.top - row.top) < 1 && Math.abs(actual.height - row.height) < 1;
    })).toBe(true);
    await page.keyboard.press("Escape");
    await menu.waitFor({ state: "detached" });
    await expect.poll(focused).toBe("Options");
    await trigger.press("ArrowUp");
    await expect.poll(focused).toBe("Second");
    await page.keyboard.press("Enter");
    await menu.waitFor({ state: "detached" });
    expect(await page.getByLabel("Changes").textContent()).toBe("1");
    await expect.poll(focused).toBe("Options");

    await page.getByRole("button", { name: "Tip", exact: true }).hover();
    const tip = host.getByRole("tooltip");
    await expect.poll(() => tip.getAttribute("data-side")).toBe("bottom");
    await expect.poll(() => tip.evaluate(node => {
      const style = getComputedStyle(node);
      return style.transitionProperty.includes("translate") && parseFloat(style.transitionDuration) > 0;
    })).toBe(true);
    await page.mouse.move(680, 220);
    await tip.waitFor({ state: "detached" });
  } finally { await page.close(); }
}, 30000);

it("keeps flipped hints, popovers and account submenus inside the portal without motion", async () => {
  const page = await browser.newPage({ viewport: { width: 720, height: 540 }, reducedMotion: "reduce" });
  page.setDefaultTimeout(5000);
  try {
    await renderFixture(page, "menu-overlays");
    const host = page.locator("#portal-host");
    const tip = host.getByRole("tooltip");
    await page.getByRole("button", { name: "Tip", exact: true }).hover();
    await tip.waitFor();
    await expect.poll(() => tip.getAttribute("data-side")).toBe("bottom");
    expect(await tip.evaluate(node => {
      const style = getComputedStyle(node);
      return [style.transform, style.translate, style.transitionDuration];
    })).toEqual(["none", "none", "0s"]);
    await page.mouse.move(680, 220);
    await tip.waitFor({ state: "detached" });
    const details = page.getByRole("button", { name: "Details" });
    await details.press("Enter");
    const popup = host.locator('[data-slot="popover-content"]');
    await popup.waitFor();
    await expect.poll(() => popup.getAttribute("data-side")).toBe("top");
    expect(await popup.evaluate(node => getComputedStyle(node).transform)).toBe("none");
    await page.keyboard.press("Escape");
    await popup.waitFor({ state: "detached" });
    await expect.poll(() => details.evaluate(node => node === document.activeElement)).toBe(true);

    const account = page.getByRole("button", { name: /Workspace/ });
    await account.press("ArrowDown");
    const theme = host.getByRole("menuitem", { name: "Theme" });
    await theme.waitFor();
    await expect.poll(() => theme.evaluate(node => node === document.activeElement)).toBe(true);
    expect(await host.getByRole("menu").evaluate(node => getComputedStyle(node.parentElement).transform)).toBe("none");
    await page.keyboard.press("ArrowRight");
    await host.getByRole("menuitemradio", { name: "Day" }).waitFor();
    expect(await host.getByRole("menu").count()).toBe(2);
    await page.keyboard.press("Escape");
    await expect.poll(() => host.getByRole("menu").count()).toBe(1);
    await expect.poll(() => theme.evaluate(node => node === document.activeElement)).toBe(true);
    await page.keyboard.press("Escape");
    await expect.poll(() => account.evaluate(node => node === document.activeElement)).toBe(true);
    const command = page.getByPlaceholder("Find command");
    expect(await command.evaluate(node => node.offsetHeight === node.parentElement.clientHeight)).toBe(true);
  } finally { await page.close(); }
}, 30000);

const stressPdf = process.env.ZERON_PDF_STRESS === "1";
it("releases real PDF thumbnail workers and preserves a host worker across same-name replacements", async () => {
  const [small, large, worker] = await Promise.all([
    readFile(new URL("../public/design-notes.pdf", import.meta.url)),
    readFile(new URL("../public/Receipt-2581-4039-8265.pdf", import.meta.url)),
    readFile(new URL("../node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url)),
  ]);
  const server = createServer((request, response) => {
    if (request.url === "/pdf.worker.min.mjs") response.writeHead(200, { "Content-Type": "text/javascript" }).end(worker);
    else if (request.url === "/") response.writeHead(200, { "Content-Type": "text/html" }).end("<!doctype html>");
    else response.writeHead(404).end();
  });
  const page = await browser.newPage();
  page.setDefaultTimeout(6000);
  try {
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    const origin = `http://127.0.0.1:${server.address().port}`;
    await page.route("**/*", route => route.request().url().startsWith(origin + "/") ? route.continue() : route.abort());
    await page.goto(origin);
    await renderFixture(page, "pdf-thumbnail", { asModule: true });
    const input = page.getByLabel("PDF", { exact: true });
    const thumbnail = page.locator("[data-slot=file-thumbnail]");
    const unmount = async () => {
      await page.getByText("Unmount", { exact: true }).click();
      await thumbnail.waitFor({ state: "detached" });
    };
    const choose = buffer => input.setInputFiles({ name: "same.pdf", mimeType: "application/pdf", buffer });
    const readPreview = async buffer => {
      await choose(buffer);
      const image = thumbnail.locator("img");
      await image.waitFor({ state: "visible" });
      return image.evaluate(async node => {
        await node.decode();
        return { width: node.naturalWidth, src: node.src };
      });
    };
    const replace = async () => {
      const first = await readPreview(small);
      const second = await readPreview(large);
      expect(first.width).toBe(192);
      expect(second.width).toBe(192);
      expect(first.src === second.src).toBe(false);
      await unmount();
    };
    let started = 0;
    page.on("worker", () => { started++; });
    const session = stressPdf ? await page.context().newCDPSession(page) : null;
    for (let i = 1; i <= (stressPdf ? 60 : 2); i++) {
      await replace();
      await expect.poll(() => page.workers().length).toBe(0);
      expect(started).toBe(i * 2);
      if (session && (i === 1 || i % 10 === 0)) {
        await session.send("HeapProfiler.collectGarbage");
        const { usedSize } = await session.send("Runtime.getHeapUsage");
        const { nodes } = await session.send("Memory.getDOMCounters");
        console.log("PDF thumbnail sample", { cycles: i, started, workers: page.workers().length, usedSize, nodes });
      }
    }
    await choose(Buffer.from("invalid"));
    await thumbnail.locator('[role="img"]').waitFor();
    await expect.poll(() => page.workers().length).toBe(0);
    await unmount();
    const hostStarted = page.waitForEvent("worker");
    await page.getByText("Start host worker").click();
    const host = await hostStarted;
    expect(host.url()).toBe(origin + "/pdf.worker.min.mjs");
    const before = started;
    await replace();
    expect(started).toBe(before);
    expect(page.workers()[0]).toBe(host);
    await page.getByText("Stop host worker").click();
    await expect.poll(() => page.workers().length).toBe(0);
  } finally {
    await page.close();
    await new Promise(resolve => server.close(resolve));
  }
}, stressPdf ? 180000 : 30000);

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
  async function renderSkillPages(page) {
    const sources = new Map();
    for (const ref of ["layout-starters", "page-templates"]) {
      const markdown = await readFile(`.agents/skills/zeron-page-builder/references/${ref}.md`, "utf8");
      for (const [, name, code] of markdown.matchAll(/^## ([\w-]+)\n[\s\S]+?^```tsx\n([\s\S]*?)^```/gm)) {
        sources.set(name, code.replaceAll("@/components/ui/", "@zeron/ui/").replaceAll("@/components/blocks/", "@zeron/blocks/"));
      }
    }
    await renderFixture(page, {
      plugins: [{ name: "skill-pages", setup(builder) {
        builder.onResolve({ filter: /^sample:/ }, args => ({ path: args.path.slice(7), namespace: "template" }));
        builder.onLoad({ filter: /.*/, namespace: "template" }, args => ({
          contents: sources.get(args.path), resolveDir: process.cwd(), loader: "tsx",
        }));
      } }],
      loader: { ".svg": "dataurl", ".png": "dataurl" },
      define: { "process.env": "{}" },
      stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
        import { useState } from "react";
        import { createRoot } from "react-dom/client";
        import { IconProvider } from "@zeron/icons/context";
        import { UserAccount } from "@zeron/blocks/user-account-01";
        import { ResourceWorkspaceShell, ResourceWorkspaceTrigger } from "@zeron/blocks/resource-workspace-shell-01";
        import { defaultResourceListItems } from "@zeron/blocks/resource-list-table-01";
        import { defaultResourceDetailPageData, ResourceDetailPage } from "@zeron/blocks/resource-detail-page-01";
        import { defaultMcpDetail } from "@zeron/blocks/mcp-detail-01";
        import { ThemeProvider, useThemeContext } from "@zeron/ui/system/theme-context";
        import { TopNavShellSkeleton } from "sample:top-nav-app-shell-01";
        import { ResourceListSkeleton } from "sample:sidebar-resource-list";
        import { ResourceListTable } from "@zeron/blocks/resource-list-table-01";
        import { ProductScopeSwitcher } from "./app/(internal)/zentrix-workspace/_components/product-scope-switcher";
        import { accessibleTenants } from "./app/(internal)/zentrix-workspace/_components/workspace-scope";
        import { Input } from "@zeron/ui/input";
        import { Button } from "@zeron/ui/button";
        const tenants = accessibleTenants("connect");
        import { Inventory } from "sample:resource-list";
        import { ManagedDetail } from "sample:resource-detail";
        import { Catalog } from "sample:catalog";
        import { CatalogDetail } from "sample:catalog-detail";
        import { Settings } from "sample:settings";
        const workspaces = [{id:"design", name:"设计协作"}, {id:"core",name:"平台工程"}];
        const navigation = [{value:"resources",label:"资源管理",iconName:"home",href:"#list"}];
        const sections = [{id:"profile",name:"基本信息"},{id:"members",name:"成员管理"}];
        const service = {...defaultMcpDetail, id:"demo", name:"数据服务", agents:[],
          description:"查询项目中的数据表和视图，将结果用于报表与分析。"};
        const items = [service, {...service,id:"example",name:"事件订阅",description:"订阅数据变更，及时将更新发送到团队频道。"}]
          .map(item => ({...item,href:"#catalog-detail/"+item.id,icon:item.logo}));
        function App({view}) {
          const {theme, setTheme} = useThemeContext();
          const account = {user:{name:"林晓",email:"lin@example.com"},theme,onThemeChange:setTheme};
          const [workspaceId, onWorkspaceChange] = useState("design");
          const [active, onSelect] = useState("profile");
          const [query, onQuery] = useState("");
          const shell = {account,workspaces,workspaceId,onWorkspaceChange,navigation,activeNavigation:"resources"};
          const [scope, onScopeChange] = useState({tenantId:tenants[0].id,workspaceId:tenants[0].workspaces[0].id});
          const [name, setName] = useState("设计协作");
          if (view === "starter") return <ResourceListSkeleton title="资源列表" path="管理后台"
            projectContext={compact=><div data-scope-switcher="workspace"><ProductScopeSwitcher scope={scope}
              variant={compact?"avatar":"sidebar"} tenants={tenants} onScopeChange={onScopeChange} /></div>}
            account={compact=><UserAccount {...account} compact={compact} />}
            navigation={<nav><a href="#list" aria-label="资源管理">库</a></nav>}>
            <ResourceListTable resources={defaultResourceListItems} surface="plain" />
          </ResourceListSkeleton>;
          if (view === "tenant") return <Inventory title="租户资源"
            shell={{...shell, scopeKind:"tenant",workspaces:[
              {id:"design",name:"恒星科技",avatar:<span>HX</span>},
              {id:"core",name:"云图科技",avatar:<span>YT</span>}]}}
            table={{resources:defaultResourceListItems,onRowActivate:item=>location.hash="detail/"+item.id}} />;
          const data = view === "counts" ? { ...defaultResourceDetailPageData, sectionCounts: { scope: 0, audit: 12 },
            markdown: "## 样本简介\\n\\n本册包含图案和色样。",
          } : view === "reversed" ? { ...defaultResourceDetailPageData,
            sectionDetails: { tools: [{ title: "附加信息", fields: [{ label: "样例值", value: 0 }] }] },
          } : defaultResourceDetailPageData;
          const detail = {data,onClose:()=>location.hash="list"};
          if (view === "resource-list") return <Inventory shell={shell} title="资源列表"
            table={{resources:defaultResourceListItems, onRowActivate:item=>location.hash="detail/"+item.id}} />;
          if (view === "block" || view === "counts") return <ResourceDetailPage {...detail} {...shell} />;
          if (view === "resource-detail" || view === "reversed") return <ResourceWorkspaceShell {...shell} pageHasSidebarTrigger>
            <ManagedDetail path={<><ResourceWorkspaceTrigger />资源管理</>} recordKey={workspaceId} detail={detail}
              editForm={close=><Button onClick={close}>取消</Button>} />
          </ResourceWorkspaceShell>;
          if (view === "settings") return <ResourceWorkspaceShell {...shell}>
            <Settings active={active} onSelect={onSelect} sections={sections}>
              <h1 className="text-title font-semibold">{sections.find(x=>x.id===active).name}</h1>
              {active==="profile" ? <form className="mt-5 max-w-lg space-y-4" onSubmit={e=>{
                e.preventDefault(); setName(new FormData(e.currentTarget).get("project"));
              }}>
                <label className="grid gap-2 text-label">项目名称<Input name="project" defaultValue={name} required /></label>
                <div className="flex gap-2"><Button type="submit">保存更改</Button><Button variant="tertiary" type="reset">取消</Button></div>
              </form> : <p className="mt-4">林晓 · 管理员</p>}
            </Settings>
          </ResourceWorkspaceShell>;
          return <TopNavShellSkeleton brand="Connect" navigation="应用广场" account={<UserAccount {...account} compact menuSide="bottom" />}
            page={view==="catalog" ? <Catalog results={items.filter(i=>i.name.includes(query))} query={query} onQuery={onQuery} />
              : <CatalogDetail service={service} onNavigate={href=>location.hash=href}
                onRequestConnection={()=>({jsonConfig:"{}"})} onRunTool={()=>({})} />} />;
        }
        const root = createRoot(document.getElementById("root"));
        window.renderPage = view => root.render(
          <IconProvider><ThemeProvider><div style={{height:"100dvh"}}><App key={view} view={view} /></div></ThemeProvider></IconProvider>
        );
      ` },
    }, { extraSources: skillSources });
  }
  it("renders the five distributed page templates with real shells and checks state changes", async () => {
    const page = await browser.newPage({ reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });
    page.setDefaultTimeout(5000);
    try {
      await renderSkillPages(page);
      const workspace = { account: "sidebar", context: "workspace" };
      const discovery = { layout: "top-nav-app-shell-01", account: "topnav", context: "none" };
      const specs = {
        "resource-list": { ...workspace, layout: "sidebar-resource-list" },
        "resource-detail": { ...workspace, layout: "resource-detail-skeleton" },
        "catalog": { ...discovery, catalogDetailPrefix: "#catalog-detail/" },
        "catalog-detail": { ...discovery, variant: "mcp" },
        "settings": { ...workspace, layout: "page-sidebar-workspace" },
      };
      const button = name => page.getByRole("button", { name, exact: true });
      const verify = async (view, pending = [], overrides = {}) => {
        const spec = { pattern: view, ...specs[view], ...overrides };
        const report = await page.evaluate(inspectRenderedControls, spec);
        expect(report.checks.filter(c => c.status === "failed"), view).toEqual([]);
        expect(report.checks.filter(c => c.status === "unchecked").map(c => c.check), view).toEqual(pending);
        expect(report.coverage).toMatchObject({ geometry:"passed", interaction:"unchecked", visual:"unchecked" });
      };
      const show = async view => {
        await page.evaluate(view => window.renderPage(view), view);
        await page.waitForFunction(() => document.querySelector('[data-slot="page-body"]'));
        await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true)))));
      };
      for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 900 });
        for (const view of Object.keys(specs)) {
          await show(view);
          const mobile = width === 390 && specs[view].account === "sidebar";
          await verify(view, mobile ? ["identity-drawer"] : []);
          if (mobile) {
            await button("打开管理后台导航").click();
            await page.waitForFunction(() => document.querySelector('[data-slot="sidebar-panel"]')?.getBoundingClientRect().left >= -1);
            const drawer = await page.evaluate(inspectRenderedControls, { pattern: view, ...specs[view] });
            expect(drawer.checks.filter(c => c.status === "failed")).toEqual([]);
            if (view === "settings") {
              expect(drawer.checks.find(c => c.check === "layout-settings-navigation")?.status).toBe("not-applicable");
            }
            const identity = drawer.checks.filter(c => c.check.startsWith("identity-") || c.check === "layout-sidebar-bounds");
            expect(identity.map(c => c.check)).toEqual(expect.arrayContaining(["identity-sidebar-header", "identity-account-bottom"]));
            expect(identity.filter(c => c.status !== "passed")).toEqual([]);
            await page.keyboard.press("Escape");
            await page.locator('[data-slot="sidebar-panel"]').waitFor({ state: "hidden" });
          }
          if (view === "resource-detail") {
            await page.getByRole("tab", { name: /工具/ }).click();
            await page.getByRole("list", { name: "工具列表" }).waitFor();
            await verify(view, mobile ? ["identity-drawer"] : [], { panel: "list", scroll: "body" });
            await page.getByRole("tab", { name: "可用范围" }).click();
            await page.getByRole("list", { name: "可用资源" }).waitFor();
            await verify(view, mobile ? ["identity-drawer"] : []);
            await button("编辑配置").click();
            await page.getByRole("dialog", { name: "编辑配置" }).waitFor();
            await button("取消").click();
            await page.getByRole("dialog").waitFor({ state: "hidden" });
          }
          if (view === "catalog") {
            await page.getByRole("searchbox").fill("数据");
            expect(await page.locator('[data-slot="card"]').count()).toBe(1);
            const link = page.getByRole("link", {name:"查看 数据服务"});
            await page.keyboard.press("Tab");
            await link.focus();
            await verify(view);
            const clip = await page.addStyleTag({ content: '[data-slot="card"] {overflow:hidden !important}' });
            const clipped = await page.evaluate(inspectRenderedControls, { ...specs.catalog, pattern: view });
            expect(clipped.checks).toContainEqual(expect.objectContaining({
              check: "layout-catalog-focus-clip", status: "unchecked",
            }));
            await clip.evaluate(node => node.remove());
            await page.keyboard.press("Enter");
            await page.waitForFunction(() => location.hash === "#catalog-detail/demo");
          }
          if (view === "settings") {
            await page.getByRole("textbox",{name:"项目名称"}).fill("产品研发");
            await button("保存更改").click();
            await page.locator('[data-slot="page-sidebar"]').getByText("成员管理", { exact:true }).filter({visible:true}).click();
            await page.getByRole("heading", {name:"成员管理"}).waitFor();
            await page.locator('[data-slot="page-sidebar"]').getByText("基本信息", { exact:true }).filter({visible:true}).click();
            expect(await page.getByRole("textbox",{name:"项目名称"}).inputValue()).toBe("产品研发");
          }
        }
      }
      await page.setViewportSize({ width: 1440, height: 900 });
      await show("starter");
      await verify("resource-list");
      await button("切换侧栏").click();
      await page.waitForFunction(() => document.querySelector('[data-slot=sidebar]')?.clientWidth === 56);
      await verify("resource-list");
      await page.locator("[data-scope-switcher] button").click();
      await page.getByRole("menuitemradio", { name: /设计协作/ }).click();
      expect(await page.locator("[data-scope-switcher] button").innerText()).toBe("设");
      await verify("resource-list");

      for (const view of ["resource-list", "block", "tenant"]) {
        await show(view);
        await button("收起管理后台导航").click();
        const picker = page.locator('[data-scope-switcher] button');
        await page.waitForFunction(() => document.querySelector('[data-slot=sidebar]')?.clientWidth === 56);
        const tenant = view === "tenant";
        const chosen = tenant ? "云图科技" : "平台工程";
        if (tenant) {
          const report = await page.evaluate(inspectRenderedControls, { ...specs["resource-list"], pattern:"resource-list", context:"tenant" });
          expect(report.checks.filter(c => c.status !== "passed")).toEqual([]);
        } else await verify(view === "block" ? "resource-detail" : view);
        expect(await picker.innerText()).toBe(tenant ? "HX" : "设");
        await picker.click();
        const next = page.getByRole("menuitemradio", {name:chosen});
        await next.click();
        expect(await picker.innerText()).toBe(tenant ? "YT" : "平");
        expect(await picker.getAttribute("aria-label")).toContain(chosen);
        await picker.click();
        expect(await next.getAttribute("aria-checked")).toBe("true");
        await page.keyboard.press("Escape");
        await button("展开管理后台导航").click();
        expect(await picker.innerText()).toContain(chosen);
      }
    } finally { await page.close(); }
  }, 60000);

  it("pairs a modal sidebar with its own closed and restored page without ignoring hidden navigation", async () => {
    const page = await browser.newPage({ reducedMotion: "reduce", viewport: { width: 390, height: 844 } });
    page.setDefaultTimeout(4000);
    try {
      await renderSkillPages(page);
      await page.evaluate(() => window.renderPage("settings"));
      const trigger = page.getByRole("button", { name: "打开管理后台导航" });
      await trigger.waitFor();
      const expectation = { layout: "page-sidebar-workspace", pattern: "settings", account: "sidebar", context: "workspace" };
      const plan = [{ name: "settings", expectation }];
      expect((await checkLayoutStates(page, plan)).status).toBe("unchecked");
      const result = await checkLayoutStates(page, plan, { drawerTrigger: trigger });
      expect(result.status).toBe("passed");
      const phases = result.states[0].snapshots;
      expect(phases.map(r => r.phase)).toEqual(["page", "drawer", "restored"]);
      expect(phases.map(r => r.checks.find(c => c.check === "layout-settings-navigation").status))
        .toEqual(["passed", "not-applicable", "passed"]);
      expect(phases[1].deferredChecks).toContain("layout-settings-navigation");
      expect(phases[1].coverage.structure).toBe("unchecked");
      expect(phases[0].checks).toContainEqual(expect.objectContaining({ check: "identity-drawer", status: "unchecked" }));
      expect(phases[1].checks.find(c => c.check === "identity-account-bottom").actual.gap).toBe(12);
      const rail = page.locator('[data-slot="page-sidebar"]');
      const changedRoute = await checkLayoutStates(page, plan, {
        drawerTrigger: trigger,
        capture: async (p, _, phase) => {
          if (phase === "drawer") await p.evaluate(() => { location.hash = "unrelated"; });
        },
      });
      expect(changedRoute.status).toBe("failed");
      expect(changedRoute.states[0].error).toContain("same route");
      await rail.getByText("成员管理", { exact: true }).filter({ visible: true }).click();
      await page.getByRole("heading", { name: "成员管理" }).waitFor();
      await rail.evaluate(node => node.setAttribute("aria-hidden", "true"));
      const blocked = await checkLayoutStates(page, plan);
      expect(blocked.status).toBe("failed");
      expect(blocked.states[0].snapshots[0].checks).toContainEqual(
        expect.objectContaining({ check: "layout-settings-navigation", status: "failed" }));
      await rail.evaluate(node => node.removeAttribute("aria-hidden"));
      await page.addStyleTag({ content: '[data-slot="sidebar-footer"] {padding-bottom:64px !important}' });
      const broken = await checkLayoutStates(page, plan, { drawerTrigger: trigger });
      expect(broken.status).toBe("failed");
      expect(broken.states[0].snapshots[1].checks.find(c => c.check === "identity-account-bottom").status).toBe("failed");
    } finally { await page.close(); }
  }, 30000);

  it("checks the visible overview copy, label order and per-section counts against the declared input", async () => {
    const page = await browser.newPage({ reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });
    page.setDefaultTimeout(3500);
    try {
      await renderSkillPages(page);
      await page.evaluate(() => window.renderPage("counts"));
      const detail = { layout: "resource-detail-skeleton", pattern: "resource-detail", account: "sidebar", context: "workspace" };
      const parts = [
        { content: "overview", label: "基本信息", overviewText: ["图案", "色样"] },
        { content: "list", label: "工具" },
        { content: "list", fields: true, label: "可用范围", count: 0 },
        { content: "body", count: null },
        { content: "body", count: 12 },
      ];
      const tabs = resourceDetailTabs(detail, parts);
      const all = await checkLayoutStates(page, tabs);
      expect(all.states.map(s => s.error ?? s.status)).toEqual(Array(5).fill("passed"));
      expect(JSON.stringify(all)).not.toContain("图案");
      const wrong = resourceDetailTabs(detail, [
        { ...parts[0], overviewText: ["另一份资源"] }, { ...parts[1], label: "另一个页签" },
        { ...parts[2], count: null }, { ...parts[3], count: 0 }, { ...parts[4], count: 13 },
      ]);
      const bad = await checkLayoutStates(page, wrong);
      expect(bad.states.map(s => s.status)).toEqual(Array(5).fill("failed"));
      expect(bad.states[0].error).toContain("resource information");
      expect(bad.states[1].error).toContain("planned order");
      expect(bad.states.slice(2).every(s => s.error?.includes("count"))).toBe(true);
      for (const markup of ["", "<h2>图案</h2>", "<button>图案</button>", "<p hidden>图案</p>", "<p> </p>"]) {
        const result = await checkLayoutStates(page, [tabs[0]], {
          ready: () => page.locator('[role="tabpanel"]:visible article').evaluate((node, html) => { node.innerHTML = html; }, markup),
        });
        expect(result.states[0].snapshots[0].checks).toContainEqual(
          expect.objectContaining({ check: "layout-detail-overview", status: "failed" }));
      }
      expect(() => resourceDetailTabs(detail, parts.map((t, i) => i === 1 ? { ...t, count: -1 } : t))).toThrow("count");
      expect(() => resourceDetailTabs(detail, [{ content: "overview", overviewText: [] }, ...parts.slice(1)])).toThrow("overviewText");
    } finally { await page.close(); }
  }, 30000);

  it("verifies unchanged tab labels with their field groups moved to the other list", async () => {
    const page = await browser.newPage({ reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });
    try {
      await renderSkillPages(page);
      await page.evaluate(() => window.renderPage("reversed"));
      const detail = { layout: "resource-detail-skeleton", pattern: "resource-detail", account: "sidebar", context: "workspace" };
      const tabs = resourceDetailTabs(detail, [
        { content: "overview" }, { content: "list", fields: { "样例值": 0 } },
        { content: "list" }, { content: "body" }, { content: "body" },
      ]);
      const result = await checkLayoutStates(page, tabs);
      expect(result.states.map(s => s.status)).toEqual(Array(5).fill("passed"));
      const wrong = await checkLayoutStates(page, resourceDetailTabs(detail).slice(1, 3));
      expect(wrong.states.map(s => s.status)).toEqual(["failed", "failed"]);
    } finally { await page.close(); }
  }, 30000);

  it("measures every detail tab, retains an overflow on a later tab, and stops on an invalid transition", async () => {
    const page = await browser.newPage({ reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });
    page.setDefaultTimeout(4000);
    try {
      await renderConnect(page);
      await page.evaluate(() => { location.hash = "detail/figma"; });
      await page.getByRole("button", { name: "编辑配置" }).waitFor();
      const detail = { layout: "resource-detail-skeleton", pattern: "resource-detail", account: "sidebar", context: "workspace" };
      const tabs = resourceDetailTabs(detail);
      const panel = page.locator('[data-slot="page-primary"] [role="tabpanel"]:visible');
      const reports = await checkLayoutStates(page, tabs, {
        ready: async (_, name) => {
          if (name === "detail-tab-3") await panel.evaluate(node => {
            const chart = document.createElement("div");
            chart.style.cssText = "width:calc(100% + 40px);height:1px";
            node.append(chart);
          });
        },
      });
      expect(reports.status).toBe("failed");
      expect(reports.states.map(s => s.status)).toEqual(["passed", "passed", "passed", "failed", "passed"]);
      expect(reports.states.map(s => s.snapshots[0].checks.find(c => c.check === "layout-detail-tabs").actual.activeIndex))
        .toEqual([0, 1, 2, 3, 4]);
      expect(reports.states[3].snapshots[0].checks).toContainEqual(
        expect.objectContaining({ check: "layout-pane-overflow", status: "failed" }));
      expect(reports.states[2].snapshots[0].checks).toContainEqual(
        expect.objectContaining({ check: "layout-detail-list", status: "passed", actual: { hasRows: true, empty: false } }));
      expect(reports.states[1].snapshots[0].checks).toContainEqual(
        expect.objectContaining({ check: "layout-detail-list", status: "passed", actual: { hasRows: true, empty: false } }));
      const mismatched = resourceDetailTabs(detail, [
        { content: "overview" }, { content: "list" }, { content: "list", fields: { "资源数量": -1 } },
        { content: "body" }, { content: "body" },
      ]);
      const stale = await checkLayoutStates(page, [mismatched[2]]);
      expect(stale.status).toBe("failed");
      expect(stale.states[0].error).toContain("expected data");
      const side = page.locator('[data-slot="page-aside"]');
      let overviewLabels;
      const copied = await checkLayoutStates(page, [tabs[0], tabs[2]], {
        ready: async (_, name) => {
          const labels = side.locator('[data-slot="detail-list-label"]');
          if (name === "detail-tab-0") overviewLabels = await labels.allInnerTexts();
          else await labels.evaluateAll((nodes, values) => {
            nodes.forEach((node, i) => { node.textContent = values[i % values.length]; });
          }, overviewLabels);
        },
      });
      expect(copied.status).toBe("failed");
      expect(copied.states[1].error).toContain("own key/value fields");
      const failure = { name: "retry", expectation: detail, enter() { throw new Error("draft lost"); } };
      const interrupted = await checkLayoutStates(page, [failure, tabs[0]]);
      expect(interrupted.states.map(s => s.status)).toEqual(["failed", "unchecked"]);
      expect(interrupted.states[0].error).toBe("draft lost");
      await expect(checkLayoutStates(page, [tabs[0], tabs[0]])).rejects.toThrow("unique name");
      await expect(checkLayoutStates(page, [])).rejects.toThrow("expected page states");
      expect(() => resourceDetailTabs({ ...detail, mode: "embedded" })).toThrow("full resource-detail");
    } finally { await page.close(); }
  }, 30000);

  it("starts each tab at the top after changing the scroll owner", async () => {
    const page = await browser.newPage({ reducedMotion: "reduce", viewport: { width: 1440, height: 440 } });
    try {
      await renderConnect(page);
      await page.evaluate(() => { location.hash = "detail/gitlab"; });
      const tabs = page.locator('[data-slot="resource-detail-tabs"]').getByRole("tab");
      const pane = slot => page.locator(`[data-slot="page-${slot}"]`);
      const scrollDown = async slot => expect(await pane(slot).evaluate(node => {
        node.scrollTop = 80;
        return node.scrollTop;
      })).toBeGreaterThan(0);
      const position = slot => pane(slot).evaluate(node => node.scrollTop);
      await tabs.first().waitFor();
      await scrollDown("aside");
      await tabs.nth(1).click();
      expect(await pane("aside").count()).toBe(0);
      await scrollDown("body");
      await tabs.nth(2).click();
      expect(await position("aside")).toBe(0);
      expect(await position("primary")).toBe(0);
      await page.setViewportSize({ width: 390, height: 700 });
      await scrollDown("body");
      await tabs.nth(1).click();
      expect(await position("body")).toBe(0);
    } finally { await page.close(); }
  });

  it("renders all six bundled layout starters at desktop and phone widths", async () => {
    const markdown = await readFile(".agents/skills/zeron-page-builder/references/layout-starters.md", "utf8");
    const starters = [...markdown.matchAll(/^## ([\w-]+)\n[\s\S]+?^```tsx\n([\s\S]*?)^```/gm)];
    expect(starters).toHaveLength(6);
    const examples = Object.fromEntries(starters.map(([, id, code]) => [id, code.replaceAll("@/components/ui/", "@zeron/ui/")]));
    const page = await browser.newPage();
    try {
      await renderFixture(page, {
        stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
          import { createRoot } from "react-dom/client";
          import { DataTable, useDataTable } from "@zeron/ui/data-table";
          ${Object.keys(examples).map((id, i) => `import * as Sample${i} from "sample:${id}";`).join("\n")}
          const modules = [${starters.map((_, i) => "Sample" + i).join(",")}];
          const data = [{name:"Orders"}], columns = [{accessorKey:"name",header:"Name"}];
          function Rows() {
            const {table} = useDataTable({data,columns});
            return <DataTable table={table} showPagination={false}/>;
          }
          const root = createRoot(document.getElementById("root"));
          window.showStarter = (index, id) => {
            const View = Object.values(modules[index])[0];
            root.render(<div id={id} style={{height:"100dvh"}}>
              <View title="Orders" path="Overview" navigation="Home" aside="Metadata" brand="Zeron">
                {id === "sidebar-resource-list" ? <Rows/> : "Content"}
              </View>
            </div>);
          };
        ` },
        plugins: [{ name: "skill-starters", setup(builder) {
          builder.onResolve({ filter: /^sample:/ }, args => ({ path: args.path.slice(7), namespace: "starter" }));
          builder.onLoad({ filter: /.*/, namespace: "starter" }, args => ({
            loader: "tsx", contents: examples[args.path], resolveDir: process.cwd(),
          }));
        } }],
      }, { extraSources: skillSources });
      for (const [index, id] of Object.keys(examples).entries()) {
        const { expectation } = parseControlCheckArgs(["--url", "https://example.test", "--output", "out", "--layout", id]);
        await page.evaluate(args => window.showStarter(...args), [index, id]);
        await page.locator("#" + id).waitFor({ timeout: 3000 });
        for (const viewport of [{ width: 1920, height: 1000 }, { width: 390, height: 844 }]) {
          await page.setViewportSize(viewport);
          const report = await page.evaluate(inspectRenderedControls, expectation);
          expect(report.layout).toEqual(expectation);
          expect(report.checks.filter(check => check.status !== "passed"), id + " at " + viewport.width).toEqual([]);
        }
      }
    } finally { await page.close(); }
  }, 30000);
  it("rejects missing layout, duplicate titles, capped lists and competing scrollers", async () => {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1000 } });
    try {
      const expectation = { layout: "sidebar-resource-list", mode: "page" };
      const inspect = async html => {
        await page.setContent(html);
        const result = await page.evaluate(inspectRenderedControls, expectation);
        return result.checks.filter(c => c.status === "failed").map(c => c.check);
      };
      const table = '<div data-slot="data-table">Orders</div>';
      expect(await inspect('<main><h1>Orders</h1>' + table + '</main>')).toContain("layout-page-layout");
      const list = (content, style = "") => `<div data-slot="page-layout">
        <header data-slot="page-header"><div data-slot="page-header-content"><h1 data-slot="page-title">Orders</h1></div></header>
        <div data-slot="page-content"><div data-slot="page-body" style="height:120px;overflow-y:auto;${style}">${content}</div></div></div>`;
      expect(await inspect(list(table))).toEqual([]);
      expect(await inspect(list(table, "max-width:1280px"))).toContain("layout-full-width");
      expect(await inspect(list(table).replace('data-slot="page-layout"', 'data-slot="page-layout" style="max-width:75rem"'))).toContain("layout-page-width");
      expect(await inspect(list('<div style="height:1500px">' + table + "</div>", "height:auto"))).toContain("layout-document-scroll");
      expect(await inspect(list("<h1>Duplicate</h1>" + table))).toContain("layout-title");
      expect(await inspect(list('<div style="height:5px;overflow:auto">' + table + "</div>"))).toContain("layout-extra-scroll");
      expect(await inspect(list('<div data-slot="card"><div>' + table + "</div></div>"))).toContain("layout-table-frame");
    } finally { await page.close(); }
  });
  it("respects existing host regions and only checks a single visible embedded target", async () => {
    const page = await browser.newPage();
    const inspect = scope => page.evaluate(inspectRenderedControls, { layout: "sidebar-resource-list", mode: "embedded", scope });
    try {
      await page.setContent(`<div data-slot="app-shell"><h1>Host</h1><div data-slot="page-layout">
        <div data-slot="page-content"><div data-slot="page-body">
          <div class="view" hidden><h1>Inactive</h1></div>
          <div class="view"><div data-slot="data-table">Orders</div></div>
          <div class="other">Other</div>
        </div></div></div></div>`);
      expect((await inspect(".view")).checks.every(c => c.status === "passed")).toBe(true);
      await expect(inspect(undefined)).rejects.toThrow("--scope");
      await expect(page.evaluate(inspectRenderedControls, { layout: "typo" })).rejects.toThrow("--layout");
      for (const scope of [".missing", ".view, .other", ".other", "[data-slot=page-layout]"]) {
        expect((await inspect(scope)).checks.some(c => c.status === "failed"), scope).toBe(true);
      }
    } finally { await page.close(); }
  });
  it("accepts the real ResourceListPage category view with separate surfaces and a named detail section", async () => {
    const page = await browser.newPage({ reducedMotion: "reduce" });
    try {
      await renderFixture(page, {
        stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
          import { createRoot } from "react-dom/client";
          import { ResourceListPage } from "./packages/blocks/src/application/resource-list-page-01";
          createRoot(document.getElementById("root")).render(
            <div style={{height:"100dvh"}}><ResourceListPage dataMode="demo" defaultSection="categories" /></div>
          );
        ` },
      });
      await page.locator('[data-slot="page-aside"] section[aria-label]').waitFor({ timeout: 4000 });
      for (const viewport of [{ width: 1920, height: 1000 }, { width: 390, height: 844 }]) {
        await page.setViewportSize(viewport);
        const toggle = viewport.width === 390 ? "打开管理后台导航" : "收起管理后台导航";
        await page.getByRole("button", { name: toggle, exact: true }).waitFor({ timeout: 4000 });
        // Wait for the responsive shell to apply its width before measuring the table.
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))));
        const report = await page.evaluate(inspectRenderedControls, { layout: "two-column-primary-aside", variant: "category" });
        expect(report.layout.mode).toBe("page");
        expect(report.checks.filter(c => c.status === "failed"), String(viewport.width)).toEqual([]);
      }
    } finally { await page.close(); }
  }, 30000);
  it("checks tab placement and independent pane scrolling for category management", async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    try {
      const tabs = '<div data-slot="page-content-header"><div role="tablist">Categories</div></div>';
      const check = async (inside, scroll = "auto") => {
        await page.setContent(`<div id="active">${inside ? "" : tabs}
          <div data-slot="page-columns" style="display:flex">
            <div data-slot="page-primary">
              <div data-slot="page-content">${inside ? tabs : ""}<div data-slot="page-body" style="overflow:auto"><div data-slot="data-table">Rows</div></div></div>
            </div>
            <aside aria-label="Selection" data-slot="page-aside"><div data-slot="page-content"><div style="overflow-y:${scroll}">Detail</div></div></aside>
          </div></div>`);
        const report = await page.evaluate(inspectRenderedControls, {
          layout: "two-column-primary-aside", mode: "embedded", scope: "#active", variant: "category",
        });
        return report.checks.filter(c => c.status === "failed").map(c => c.check);
      };
      expect(await check(true)).toEqual([]);
      expect(await check(false)).toContain("layout-page-content-header");
      expect(await check(true, "visible")).toContain("layout-aside-scroll");
    } finally { await page.close(); }
  });
  async function renderConnect(page) {
    await renderFixture(page, {
      stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
        import { createRoot } from "react-dom/client";
        import { IconProvider } from "@zeron/icons/context";
        import { ThemeProvider } from "@zeron/ui/system/theme-context";
        import { ConnectDemo } from "./app/(internal)/concepts/zeron-layouts/connect-demo";
        createRoot(document.getElementById("root")).render(
          <IconProvider><ThemeProvider><ConnectDemo /></ThemeProvider></IconProvider>
        );
      ` },
      loader: { ".svg": "dataurl", ".png": "dataurl" },
      define: { "process.env": "{}" },
    });
  }

  it("checks the managed record layout and rejects clipped or misplaced Connect panels", async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    page.setDefaultTimeout(5000);
    try {
      await renderConnect(page);
      const project = { account: "sidebar", context: "workspace" };
      const detail = { ...project, layout: "resource-detail-skeleton", pattern: "resource-detail" };
      const groups = { ...project, layout: "two-column-primary-aside", pattern: "category" };
      const catalog = { layout: "top-nav-app-shell-01", pattern: "catalog", account: "topnav", context: "none" };
      const failures = async spec => (await page.evaluate(inspectRenderedControls, spec)).checks
        .filter(c => c.status === "failed").map(c => c.check);
      const button = name => page.getByRole("button", { name, exact: true });
      const go = async hash => page.evaluate(hash => { location.hash = hash; }, hash);
      const slot = name => page.locator('[data-slot="' + name + '"]');
      const distort = async (spec, target, style, expected) => {
        const original = await target.getAttribute("style");
        await target.evaluate((n, style) => Object.assign(n.style, style), style);
        expect(await failures(spec)).toContain(expected);
        await target.evaluate((n, attr) => attr === null ? n.removeAttribute("style") : n.setAttribute("style", attr), original);
      };
      const list = { ...project, layout: "sidebar-resource-list", pattern: "resource-list" };
      await distort(list, slot("sidebar-panel"), { height: "calc(100% - 80px)", flex: "none" }, "identity-account-bottom");
      await distort(list, slot("sidebar-footer"), { paddingBlock: "60px" }, "identity-account-bottom");
      await distort(list, slot("sidebar-header"), { paddingTop: "64px" }, "identity-sidebar-header");
      await distort(list, slot("sidebar-content"), { display: "none" }, "layout-sidebar-navigation");
      await distort(list, slot("page-content-header"), { display: "none" }, "layout-list-tabs");
      await slot("page-body").evaluate(body => {
        const wrapper = document.createElement("div");
        wrapper.style.cssText = "width:720px;height:100%";
        body.replaceWith(wrapper);
        wrapper.append(body);
      });
      expect(await failures(list)).toContain("layout-full-width");
      await slot("page-body").evaluate(body => body.parentElement.replaceWith(body));
      const area = slot("data-table-scroll-area");
      const first = area.locator("tbody tr:first-child td:first-child").first();
      const pin = () => first.evaluate(n => getComputedStyle(n).position);
      expect(await pin()).toBe("sticky");
      for (const width of [320, 390]) {
        await page.setViewportSize({ width, height: 760 });
        await page.waitForFunction(() => getComputedStyle(document.querySelector("tbody td")).position !== "sticky");
        expect(await failures(list)).toEqual([]);
        await distort(list, area.locator("thead th").first(), { position: "sticky", left: "0px" }, "layout-table-pin-space");
        await area.evaluate(n => { n.scrollLeft = n.scrollWidth; });
        const last = area.locator("tbody tr:first-child td:last-child").first();
        expect(await last.evaluate(n => {
          const rect = n.getBoundingClientRect();
          return n.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
        })).toBe(true);
        await area.evaluate(n => { n.scrollLeft = 0; });
      }
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.waitForFunction(() => getComputedStyle(document.querySelector("tbody td")).position === "sticky");
      await page.getByPlaceholder("搜索名称或描述").fill("Figma");
      await page.locator("tbody tr").filter({ hasText: "Figma" }).first().click();
      await button("关闭详情").waitFor();
      expect(await slot("resource-detail-navigation").innerText()).toContain("1 / 1");
      expect(await button("下一个连接器").isDisabled()).toBe(true);
      await button("关闭详情").click();
      await page.getByPlaceholder("搜索名称或描述").waitFor();
      await go("detail/figma");
      await button("编辑配置").waitFor();
      expect(await button("上一个连接器").isDisabled()).toBe(true);
      expect(await failures(detail)).toEqual([]);
      await distort(detail, slot("page-columns"), { gridTemplateColumns: "20rem minmax(0,1fr)" }, "layout-reference-aside");
      await distort(detail, slot("page-aside"), { gridColumn: "2" }, "layout-reference-aside");
      await distort(detail, slot("resource-detail-navigation"), { display: "none" }, "layout-detail-records");
      await distort(detail, slot("resource-detail-tabs"), { transform: "translateY(-25px)" }, "layout-detail-order");
      await distort(detail, slot("page-primary"), { maxWidth: "30rem" }, "layout-detail-width");
      const sections = slot("resource-detail-tabs").getByRole("tab");
      expect(await sections.count()).toBe(5);
      for (const index of [1, 2, 3, 4]) {
        await sections.nth(index).click();
        if (index === 1 || index === 2) {
          await page.getByRole("list", { name: index === 1 ? "工具列表" : "可用资源" }).waitFor();
          const plan = { ...detail, panel: "list", scroll: index === 1 ? "body" : "columns" };
          expect(await failures(plan)).toEqual([]);
          expect(await failures({ ...plan, scroll: index === 1 ? "columns" : "body" })).toContain("layout-page-aside");
          if (index === 1) expect(await slot("page-aside").count()).toBe(0);
          else {
            expect(await slot("page-aside").innerText()).toContain("可见范围");
            expect(await slot("page-aside").innerText()).not.toContain("认证配置");
            await distort(plan, slot("detail-list-value").first(), { display: "none" }, "layout-detail-fields");
            await distort(plan, slot("page-aside"), { display: "none" }, "layout-page-aside");
          }
          await distort(plan, slot("info-item-group"), { display: "none" }, "layout-detail-list");
          continue;
        }
        await slot("page-aside").waitFor({ state: "detached" });
        expect(await failures({ ...detail, scroll: "body" })).toEqual([]);
        expect(await failures(detail)).toContain("layout-detail-tabs");
      }
      await sections.first().click();
      const enabled = page.getByRole("switch", { name: "启用连接器", exact: true });
      await enabled.click();
      await button("下一个连接器").click();
      await page.getByRole("heading", { name: "Slack", exact: true }).waitFor();
      await button("上一个连接器").click();
      await page.getByRole("heading", { name: "Figma", exact: true }).waitFor();
      expect(await enabled.isChecked()).toBe(false);
      await enabled.click();
      for (const width of [1280, 1279, 390, 320]) {
        await page.setViewportSize({ width, height: 760 });
        expect(await failures(detail)).toEqual([]);
        await sections.nth(1).click();
        await page.getByRole("list", { name: "工具列表" }).waitFor();
        expect(await failures({ ...detail, panel: "list", scroll: "body" })).toEqual([]);
        await sections.nth(2).click();
        await page.getByRole("list", { name: "可用资源" }).waitFor();
        expect(await failures(detail)).toEqual([]);
        await sections.first().click();
      }
      await button("切换布局").click();
      await page.getByRole("menuitemradio").filter({ hasText: "双栏编辑" }).click();
      await page.getByPlaceholder("例如 Linear").fill("W".repeat(36));
      await page.locator("textarea").fill("A".repeat(160));
      expect(await page.locator("textarea").evaluate(n => n.scrollHeight > n.clientHeight)).toBe(true);
      expect(await failures({ ...groups, pattern: "editor" })).toEqual([]);
      await button("保存更改").click();
      await button("关闭详情").waitFor();
      expect(await failures(detail)).toEqual([]);
      expect(await slot("page-description").evaluate(n => n.clientHeight <= parseFloat(getComputedStyle(n).lineHeight) + 1)).toBe(true);
      await go("settings");
      await slot("page-body").locator("input").first().fill("W".repeat(28));
      const settings = { ...project, layout: "page-sidebar-workspace", pattern: "settings" };
      expect(await failures(settings)).toEqual([]);
      await slot("page-sidebar").evaluate(el => { el.inert = true; });
      expect(await failures(settings)).toContain("layout-settings-navigation");
      await slot("page-sidebar").evaluate(el => { el.inert = false; });
      await distort(settings, slot("page-content"), { borderLeftWidth: "0px" }, "layout-sidebar-join");
      await distort(settings, slot("page-body").locator("h2").first(), { whiteSpace: "nowrap" }, "layout-pane-overflow");
      await go("groups");
      await button("查看分组详情").click();
      const drawer = page.getByRole("dialog", { name: "分组详情" });
      await drawer.waitFor();
      await page.setViewportSize({ width: 1440, height: 900 });
      await drawer.waitFor({ state: "hidden" });
      expect(await failures(groups)).toEqual([]);
      await page.evaluate(() => {
        const duplicate = document.createElement("div");
        duplicate.setAttribute("role", "dialog");
        duplicate.setAttribute("aria-label", "分组详情");
        duplicate.textContent = "Duplicate mobile panel";
        document.body.appendChild(duplicate);
      });
      expect(await failures(groups)).toContain("layout-category-drawer");
      await drawer.evaluate(d => d.remove());
      await go("market");
      await slot("card-group").waitFor();
      expect(await failures(catalog)).toEqual([]);
      const routes = { ...catalog, catalogDetailPrefix: "#market-detail/" };
      expect(await failures(routes)).toEqual([]);
      const card = slot("card-group").locator("a[href]").first();
      const destination = await card.getAttribute("href");
      await card.evaluate(a => a.setAttribute("href", "#market-detail/"));
      expect(await failures(routes)).toContain("layout-catalog-links");
      await card.evaluate(a => a.setAttribute("href", "#detail/notion"));
      expect(await failures(routes)).toContain("layout-catalog-links");
      await card.evaluate((a, href) => a.setAttribute("href", href), destination);
      await distort(catalog, slot("card-group"), { gridTemplateColumns: "repeat(4,minmax(0,1fr))" }, "layout-catalog-cards");
      await page.setViewportSize({ width: 320, height: 680 });
      expect(await failures(catalog)).toEqual([]);
      await distort(catalog, slot("top-nav-actions"), { transform: "translateX(40px)" }, "identity-account");
      const filters = slot("page-sidebar").locator('[data-slot="select-trigger"]:visible');
      await distort(catalog, filters.first(), { minWidth: "160px" }, "layout-catalog-filters");
      const hideFilters = await page.addStyleTag({ content: '[data-slot="page-sidebar"] > * { display:none !important }' });
      expect(await failures(catalog)).toContain("layout-catalog-filters");
      await hideFilters.evaluate(node => node.remove());
      await distort(catalog, filters.last(), { minWidth: "160px" }, "layout-pane-overflow");
      const figma = page.getByRole("link", { name: "查看 Figma", exact: true });
      await page.keyboard.press("Tab");
      await figma.focus();
      expect(await figma.evaluate(el => el.matches(":focus-visible"))).toBe(true);
      expect(await figma.evaluate(el => getComputedStyle(el.closest('[data-slot="card"]')).overflow)).toBe("visible");
      const visit = await checkLayoutStates(page, [
        { name: "catalog", expectation: routes },
        { name: "detail", expectation: { ...catalog, pattern: "catalog-detail", variant: "mcp" },
          async enter() {
            await page.keyboard.press("Enter");
            await button("获取连接信息").waitFor();
          } },
        { name: "back", expectation: routes, async enter() {
          await page.getByText("应用市场", { exact: true }).first().click();
          await figma.waitFor();
        } },
      ], { ready: async (_, name) => {
        if (name === "back") await filters.first().evaluate(el => { el.style.minWidth = "160px"; });
      } });
      expect(visit.states.map(s => s.status)).toEqual(["passed", "passed", "failed"]);
      expect(visit.states[2].snapshots[0].checks).toContainEqual(
        expect.objectContaining({ check: "layout-catalog-filters", status: "failed" }));
      await filters.first().evaluate(el => { el.style.minWidth = ""; });
      expect(await failures(routes)).toEqual([]);
    } finally { await page.close(); }
  }, 60000);

  it("edits configuration in a dialog without leaving the current record or tab", async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    page.setDefaultTimeout(5000);
    try {
      await renderConnect(page);
      await page.evaluate(() => { location.hash = "detail/notion"; });
      const action = page.locator('[data-slot="resource-detail-summary"]').getByRole("button", { name: "编辑配置" });
      const dialog = page.getByRole("dialog", { name: "编辑配置", exact: true });
      const name = dialog.getByRole("textbox", { name: "连接器名称" });
      const save = dialog.getByRole("button", { name: "保存更改" });
      const history = page.getByRole("tab", { name: "操作审计" });
      await history.click();
      const url = page.url();
      const checkContext = async () => {
        await dialog.waitFor({ state: "hidden" });
        expect(page.url()).toBe(url);
        expect(await history.getAttribute("aria-selected")).toBe("true");
        await page.waitForFunction(() => document.activeElement?.textContent === "编辑配置");
        expect(await action.evaluate(n => n === document.activeElement)).toBe(true);
      };
      for (const [width, height, dismiss] of [[1440, 900, "取消"], [390, 844, "Escape"], [844, 390, "关闭编辑配置"]]) {
        await page.setViewportSize({ width, height });
        await action.click();
        await name.waitFor();
        expect(page.url()).toBe(url);
        expect(await name.inputValue()).toBe("Notion");
        expect(await page.locator('[data-slot="resource-detail-summary"]').count()).toBe(1);
        expect(await dialog.evaluate(n => n.scrollWidth <= n.clientWidth + 1)).toBe(true);
        await name.fill("   ");
        expect(await save.isDisabled()).toBe(true);
        await name.fill("Discard this change");
        if (dismiss === "Escape") await page.keyboard.press("Escape");
        else await dialog.getByRole("button", { name: dismiss, exact: true }).click();
        await checkContext();
      }
      await page.setViewportSize({ width: 320, height: 568 });
      await action.click();
      expect(await name.inputValue()).toBe("Notion");
      await name.fill("Notion Studio");
      await dialog.getByLabel("启用连接器").click();
      await save.click();
      await checkContext();
      await page.getByRole("heading", { name: "Notion Studio", exact: true }).waitFor();
      await page.getByRole("tab", { name: /调用情况/ }).click();
      const draftAction = page.getByRole("tabpanel").getByRole("button", { name: "编辑配置" });
      await draftAction.click();
      expect(await name.inputValue()).toBe("Notion Studio");
      expect(await dialog.getByLabel("启用连接器").isChecked()).toBe(false);
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
      expect(page.url()).toBe(url);
      expect(await draftAction.evaluate(n => n === document.activeElement)).toBe(true);
    } finally { await page.close(); }
  }, 30000);

  it("switches the collapsed tenant avatar independently of the current workspace", async () => {
    const page = await browser.newPage({ reducedMotion: "reduce" });
    page.setDefaultTimeout(4500);
    try {
      await renderFixture(page, {
        stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
          import { useState } from "react";
          import { createRoot } from "react-dom/client";
          import { IconProvider } from "@zeron/icons/context";
          import { ProductScopeSwitcher } from "./app/(internal)/zentrix-workspace/_components/product-scope-switcher";
          import { tenants } from "./app/(internal)/concepts/zeron-layouts/session";
          const organizations = tenants.map(t => t.id === "demo-lab" ? { ...t, workspaces: [] } : t);
          function TenantMenu() {
            const [scope, setScope] = useState({ tenantId: "stellar", workspaceId: "design" });
            return <ProductScopeSwitcher mode="tenant" variant="avatar" tenants={organizations}
              scope={scope} onScopeChange={setScope} />;
          }
          createRoot(document.getElementById("root")).render(<IconProvider><TenantMenu /></IconProvider>);
        ` },
        loader: { ".svg": "dataurl", ".png": "dataurl" },
        define: { "process.env": "{}" },
      });
      const picker = page.getByRole("button", { name: /^切换租户/ });
      const avatar = picker.locator('[data-slot="sidebar-identity-avatar"]');
      expect(await avatar.textContent()).toBe("恒");
      await picker.press("Enter");
      const target = page.getByRole("menuitemradio").filter({ hasText: "北辰实验室" });
      await target.press("Enter");
      await page.getByRole("menu").waitFor({ state: "hidden" });
      expect(await avatar.textContent()).toBe("北");
      expect(await picker.getAttribute("aria-label")).toContain("北辰实验室");
      await picker.click();
      expect(await target.getAttribute("aria-checked")).toBe("true");
    } finally { await page.close(); }
  }, 30000);

  it("keeps project context, account preferences and catalog routes separate in Connect", async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    page.setDefaultTimeout(4500);
    try {
      await renderConnect(page);
      const list = { layout: "sidebar-resource-list", pattern: "resource-list", account: "sidebar", context: "workspace" };
      const catalog = { layout: "top-nav-app-shell-01", pattern: "catalog", account: "topnav", context: "none" };
      const button = name => page.getByRole("button", { name, exact: true });
      const picker = page.locator("[data-scope-switcher] button");
      const account = page.locator("[data-account-menu] button");
      const checks = async spec => (await page.evaluate(inspectRenderedControls, spec)).checks;
      const verify = async spec => expect((await checks(spec)).filter(c => ["unchecked", "failed"].includes(c.status))).toEqual([]);
      const choose = async name => {
        await picker.click();
        await page.getByRole("menuitemradio").filter({ hasText: name }).click();
        await page.locator('[role="menu"]').waitFor({ state: "hidden" });
      };
      const selectTheme = async (name, spec) => {
        await account.click();
        await page.getByRole("menuitem", { name: "主题", exact: true }).click();
        const choice = page.getByRole("menuitemradio", { name, exact: true });
        await choice.waitFor();
        const result = await checks({ ...spec, themeLabels: ["浅色", "深色", "跟随系统"] });
        expect(result.find(c => c.check === "identity-theme-menu")?.status).toBe("passed");
        await choice.click();
        await page.locator('[role="menu"]').first().waitFor({ state: "hidden" });
      };
      await picker.waitFor();
      await verify(list);
      const bottomCheck = async () => (await checks(list)).find(c => c.check === "identity-account-bottom");
      expect(await bottomCheck()).toMatchObject({ status: "passed", actual: { gap: 12 } });
      const footer = page.locator('[data-slot="sidebar-footer"]');
      await footer.evaluate(el => { el.style.paddingBottom = "56px"; });
      expect(await bottomCheck()).toMatchObject({ status: "failed", actual: { gap: 56 } });
      await footer.evaluate(el => el.style.removeProperty("padding-bottom"));
      expect(await account.innerText()).toContain("lin@example.com");
      await selectTheme("深色", list);
      await page.locator("html.dark").waitFor();
      await button("切换侧栏").click();
      await page.locator('[data-slot="sidebar"][data-state="collapsed"]').waitFor();
      const header = page.locator('[data-slot="sidebar-header"]');
      const avatar = picker.locator('[data-slot="sidebar-identity-avatar"]');
      const headerCheck = async () => (await checks(list)).find(c => c.check === "identity-sidebar-header");
      expect(await avatar.textContent()).toBe("平");
      expect(await page.locator('[data-slot="page-header"] [data-scope-switcher]').count()).toBe(0);
      expect(await headerCheck()).toMatchObject({ status: "passed", actual: { collapsed: true, gap: 8, hasAvatar: true } });
      const center = async node => {
        const { x, y, width, height } = await node.boundingBox();
        return { x: x + width / 2, y: y + height / 2 };
      };
      const position = await center(avatar);
      expect(position.y).toBe((await center(button("切换侧栏"))).y);
      expect(position.x).toBe((await center(account)).x);
      await avatar.evaluate(el => { el.style.visibility = "hidden"; });
      expect((await headerCheck()).status).toBe("failed");
      await avatar.evaluate(el => el.style.removeProperty("visibility"));
      await avatar.evaluate(el => { el.textContent = ""; });
      expect((await headerCheck()).status).toBe("failed");
      await avatar.evaluate(el => { el.textContent = "平"; });
      await header.evaluate(el => el.insertAdjacentHTML("beforeend", "<span>Zentrix Connect</span>"));
      expect(await headerCheck()).toMatchObject({ status: "failed", actual: { extraBrand: true } });
      await header.locator(":scope > span").evaluate(el => el.remove());
      await header.evaluate(el => el.insertAdjacentHTML("afterbegin", '<span role="img" aria-label="产品 Logo">Z</span>'));
      expect(await headerCheck()).toMatchObject({ status: "failed", actual: { extraBrand: true } });
      await header.locator('[aria-label="产品 Logo"]').evaluate(el => el.remove());
      await header.evaluate(el => { el.style.marginTop = "16px"; });
      expect((await headerCheck()).status).toBe("failed");
      await header.evaluate(el => el.style.removeProperty("margin-top"));
      await choose("设计协作");
      expect(await avatar.textContent()).toBe("设");
      expect(await picker.getAttribute("aria-label")).toContain("设计协作");
      await choose("平台工程");
      expect(await avatar.textContent()).toBe("平");
      await verify(list);
      expect(await bottomCheck()).toMatchObject({ status: "passed", actual: { gap: 12 } });
      await button("切换侧栏").click();
      await page.locator('[data-slot="sidebar"][data-state="expanded"]').waitFor();
      const search = page.getByPlaceholder("搜索名称或描述");
      await search.fill("Figma");
      await page.locator("tbody tr").filter({ hasText: "Figma" }).first().click();
      await button("编辑配置").click();
      await page.getByRole("dialog", { name: "编辑配置" }).getByPlaceholder("例如 Linear").fill("Private Figma");
      await button("保存更改").click();
      await page.getByRole("heading", { name: "Private Figma", exact: true }).waitFor();
      await choose("研发沙盒");
      await search.waitFor();
      expect(await search.inputValue()).toBe("");
      expect(await page.locator("tbody").innerText()).not.toContain("Private Figma");
      await choose("平台工程");
      expect(await page.locator("tbody").innerText()).toContain("Private Figma");
      await choose("审计项目");
      expect(await button("添加连接器").count()).toBe(0);
      expect(await page.getByText("工作区设置", { exact: true }).count()).toBe(0);
      await page.evaluate(() => { location.hash = "edit/slack"; });
      await page.waitForFunction(() => location.hash === "#list");
      expect(await page.locator("#connector-form").count()).toBe(0);
      await page.getByText("应用市场", { exact: true }).click();
      const catalogSearch = page.getByPlaceholder("搜索应用、工具或能力");
      await catalogSearch.waitFor();
      await verify(catalog);
      await selectTheme("浅色", catalog);
      await page.locator("html.light").waitFor();
      await catalogSearch.fill("Figma");
      await page.getByRole("link", { name: "查看 Figma", exact: true }).click();
      await button("获取连接信息").waitFor();
      await verify({ ...catalog, pattern: "catalog-detail", variant: "mcp" });
      expect(await button("编辑配置").count()).toBe(0);
      await page.getByRole("link", { name: "MCP 广场" }).click();
      expect(await catalogSearch.inputValue()).toBe("Figma");
      await page.getByText("工作台", { exact: true }).click();
      await search.waitFor();
      await page.setViewportSize({ width: 390, height: 844 });
      await account.waitFor({ state: "hidden" });
      expect((await checks(list)).find(c => c.check === "identity-drawer")?.status).toBe("unchecked");
      await button("切换侧栏").click();
      // A mounted mobile drawer can still be sliding into the viewport.
      await page.waitForFunction(() => document.querySelector('[data-slot="sidebar-panel"]')?.getBoundingClientRect().left >= -1);
      expect(await headerCheck()).toMatchObject({ status: "passed", actual: { collapsed: false, extraBrand: false } });
      expect(await picker.innerText()).toContain("审计项目");
      expect((await bottomCheck()).status).toBe("passed");
      await selectTheme("跟随系统", list);
      await page.waitForFunction(() => !document.documentElement.matches(".light, .dark"));
      await choose("平台工程");
      await button("添加连接器").waitFor();
    } finally { await page.close(); }
  }, 60000);

  it("validates the model catalog's left section navigation and content-owned scroll", async () => {
    const page = await browser.newPage({ viewport: { width: 1620, height: 920 } });
    try {
      await renderFixture(page, {
        stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
          import { createRoot } from "react-dom/client";
          import { ModelDetail02 } from "@zeron/blocks/model-detail-02";
          import { IconProvider } from "@zeron/icons/context";
          import { ThemeProvider } from "@zeron/ui/system/theme-context";
          createRoot(document.getElementById("root")).render(
            <IconProvider><ThemeProvider><div style={{height:"100dvh"}}><ModelDetail02 className="relative" /></div></ThemeProvider></IconProvider>
          );
        ` },
        loader: { ".svg": "dataurl", ".png": "dataurl" },
      });
      await page.locator('[data-slot="page-primary"]').waitFor({ timeout: 4000 });
      for (const width of [1620, 390]) {
        await page.setViewportSize({ width, height: 900 });
        const report = await page.evaluate(inspectRenderedControls, {
          layout: "top-nav-app-shell-01", pattern: "catalog-detail", variant: "model", account: "none", context: "none",
        });
        expect(report.checks.filter(c => c.check.startsWith("layout-") && c.status !== "passed")).toEqual([]);
      }
    } finally { await page.close(); }
  }, 30000);

  it("rejects misplaced accounts, static pickers, standalone theme buttons and management pages posing as catalogs", async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    try {
      await page.setContent(`<div data-slot="page-layout"><div data-slot="page-content">
        <div data-slot="page-body" style="overflow:auto"><div data-slot="data-table">Private inventory</div>
          <button data-account-menu aria-haspopup="menu">User</button>
          <button data-scope-switcher="tenant">Project</button>
          <button aria-label="切换明暗主题">Theme</button>
        </div></div></div>`);
      const inspect = async spec => (await page.evaluate(inspectRenderedControls, spec)).checks.filter(c => c.status === "failed").map(c => c.check);
      const settings = { layout: "page", account: "sidebar", context: "workspace" };
      expect(await inspect({ ...settings, themeLabels: ["system", "light", "dark"] })).toEqual(expect.arrayContaining([
        "identity-account", "identity-context", "identity-theme-shortcut", "identity-theme-menu",
      ]));
      expect(await inspect({ ...settings, pattern: "catalog" })).toEqual(expect.arrayContaining([
        "layout-card-group", "layout-page-sidebar", "layout-data-table", "layout-catalog-width",
      ]));
      expect(await inspect({ ...settings, scope: "[data-slot=page-layout]", account: "inherit", context: "inherit" }))
        .toEqual(expect.arrayContaining(["identity-account", "identity-context"]));
    } finally { await page.close(); }
  });
  it("rejects invalid or incomplete layout expectations", () => {
    const args = ["--url", "https://example.test", "--output", "out.json", "--catalog-detail-prefix", "#market-detail/"];
    expect(parseControlCheckArgs([...args, "--layout", "page", "--pattern", "catalog", "--account", "none", "--context", "none"]).expectation.catalogDetailPrefix).toBe("#market-detail/");
    expect(() => parseControlCheckArgs([...args, "--layout", "page"])).toThrow("--catalog-detail-prefix");
    for (const flags of [["--layout", "typo"], ["--mode", "embedded"], ["--layout", "sidebar-resource-list", "--mode", "embedded"],
      ["--layout", "centered-auth-flow", "--mode", "page"], ["--layout", "page", "--scroll", "columns"],
      ["--layout", "page", "--variant", "category"], ["--layout", "page", "--pattern", "catalog"],
      ["--layout", "page", "--pattern", "catalog-detail", "--account", "topnav", "--context", "none"],
      ["--layout", "page", "--pattern", "resource-list", "--account", "sidebar", "--context", "workspace"],
      ["--layout", "page", "--account", "inherit", "--context", "inherit"],
      ["--layout", "centered-auth-flow", "--account", "sidebar", "--context", "workspace"]]) {
      expect(() => parseControlCheckArgs(["--url", "https://example.test", "--output", "out", ...flags])).toThrow();
    }
  });
  it("validates required arguments without accepting non-page URLs or duplicate options", () => {
    expect(parseControlCheckArgs(["--url", "http://127.0.0.1:3000/orders", "--output", "output.json", "--viewport", "390x844"]).viewport).toEqual({ width: 390, height: 844 });
    for (const args of [["--url", "file:///etc/passwd", "--output", "out.json"], ["--url", "https://example.test", "--output", "out", "--viewport", "0x900"], ["--url", "https://example.test", "--url", "https://other.test", "--output", "out"]]) expect(() => parseControlCheckArgs(args)).toThrow();
  });
});
