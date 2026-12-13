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

async function renderFixture(page, fixture, { asModule = false } = {}) {
  const stylesheet = fileURLToPath(new URL("../app/globals.css", import.meta.url));
  const [style, script] = await Promise.all([
    readFile(stylesheet, "utf8").then(css => postcss([tailwindcss()]).process(css, { from: stylesheet })),
    build({
      entryPoints: [fileURLToPath(new URL(`./fixtures/${fixture}.tsx`, import.meta.url))],
      bundle: true,
      format: asModule ? "esm" : "iife",
      jsx: "automatic",
      define: { "process.env.NODE_ENV": '"production"' },
      write: false,
    }),
  ]);
  await page.setContent('<!doctype html><div id="root"></div>');
  await page.addStyleTag({ content: style.css });
  await page.addScriptTag({ content: script.outputFiles[0].text, type: asModule ? "module" : "text/javascript" });
}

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
  it("validates required arguments without accepting non-page URLs or duplicate options", () => {
    expect(parseControlCheckArgs(["--url", "http://127.0.0.1:3000/orders", "--output", "output.json", "--viewport", "390x844"]).viewport).toEqual({ width: 390, height: 844 });
    for (const args of [["--url", "file:///etc/passwd", "--output", "out.json"], ["--url", "https://example.test", "--output", "out", "--viewport", "0x900"], ["--url", "https://example.test", "--url", "https://other.test", "--output", "out"]]) expect(() => parseControlCheckArgs(args)).toThrow();
  });
});
