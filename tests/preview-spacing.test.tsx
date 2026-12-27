// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ComponentPreview } from "../docs/components/content/ComponentPreview";
import { applySpacingScale, measureSpacing, observeSpacing, spacingTargets } from "../docs/components/playground/preview-spacing";
import { snapSpacing, spacingLabel } from "../docs/components/playground/spacing-scale";
import english from "../docs/content/en/common-slim.json";

vi.mock("@zeron/ui/code-block", () => ({ CodeBlock: () => <pre>Source</pre> }));

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  document.documentElement.style.fontSize = "16px";
  document.documentElement.style.setProperty("--spacing", "0.25rem");
});

afterEach(() => {
  cleanup();
  document.documentElement.style.removeProperty("--spacing");
  document.documentElement.style.removeProperty("font-size");
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it.each([
  [2, 1.5, 3],
  [3, 2, 4],
  [4, 3, 5],
  [6, 4, 8],
])("maps step %s to compact and relaxed layout stops", (step, compact, relaxed) => {
  expect(snapSpacing(step, 75)).toBe(compact);
  expect(snapSpacing(step, 100)).toBe(step);
  expect(snapSpacing(step, 125)).toBe(relaxed);
});

it("keeps small and fractional spacings monotone across the full slider", () => {
  for (const step of [0.25, 0.5, 1.5, 2.5, 3.5, 4, 6, 7, 10, 16]) {
    const results = Array.from({ length: 21 }, (_, i) => snapSpacing(step, 50 + i * 5));
    expect(results[10]).toBe(step);
    expect(results).toEqual([...results].sort((a, b) => a - b));
  }
});

function bounds(element: Element, x: number, y: number, width: number, height: number) {
  vi.spyOn(element, "getBoundingClientRect").mockReturnValue(new DOMRect(x, y, width, height));
}

it("scales only layout spacing and restores inline declarations without losing other edits", () => {
  const { container, getByTestId } = render(
    <section data-testid="group" style={{ display: "flex", columnGap: 16, padding: "12px 24px", margin: 8, width: 500 }}>
      <button style={{ padding: 10 }}><div style={{ padding: 8 }}><span>Save</span></div></button>
      <div data-slot="input-group" style={{ padding: 4 }}><input /></div>
    </section>,
  );
  const group = getByTestId("group");
  const targets = spacingTargets(container);
  expect([...targets.keys()]).toEqual([group]);
  const restore = applySpacingScale(container, targets, 75, true);
  expect(group.style.columnGap).toBe("calc(var(--spacing) * 3)");
  expect(group.style.paddingLeft).toBe("calc(var(--spacing) * 4)");
  expect(group.style.paddingBottom).toBe("calc(var(--spacing) * 2)");
  expect(group.style.width).toBe("500px");
  expect(group.style.margin).toBe("8px");
  group.style.columnGap = "22px";
  group.style.color = "red";
  restore();
  expect(group.style.columnGap).toBe("22px");
  expect(group.style.paddingLeft).toBe("24px");
  expect(group.style.getPropertyPriority("padding-left")).toBe("");
  expect(group.style.color).toBe("red");
  expect(container.style.getPropertyValue("--preview-spacing-scale")).toBe("");
});

it("scales layout grids and cards but stops at the roots of widgets, including nested layouts", () => {
  const { container, getByTestId } = render(
    <main data-slot="page-body" data-testid="page" style={{ display: "grid", rowGap: 16 }}>
      <section data-slot="card" data-testid="card" style={{ padding: 12 }}>
        <div role="grid" style={{ padding: 16 }}>
          <div role="row"><div style={{ padding: 12 }}><span>Latency</span></div></div>
        </div>
        {["grid-wrapper", "status-overview", "area-chart", "custom-control"].map((slot) => (
          <div key={slot} data-slot={slot} style={{ padding: 8 }}>
            <div data-slot="container" style={{ display: "flex", columnGap: 8 }}><div /><div /></div>
          </div>
        ))}
      </section>
      <aside data-slot="sidebar-content-inner" data-testid="sidebar" style={{ padding: 4 }}><span>Home</span></aside>
    </main>,
  );
  const targets = spacingTargets(container);
  expect([...targets.keys()]).toEqual([getByTestId("page"), getByTestId("card"), getByTestId("sidebar")]);
  const restore = applySpacingScale(container, targets, 150, true);
  expect(getByTestId("page").style.rowGap).toBe("calc(var(--spacing) * 6)");
  expect(container.querySelector('div[style*="--spacing"]')).toBeNull();
  restore();
  expect(container.hasAttribute("style")).toBe(false);
});

it("restores variable shorthands even if the demo edits another property", () => {
  const { container, getByTestId } = render(
    <section data-testid="layout" style={{ display: "flex", padding: 12, rowGap: 12, columnGap: 12 }}>
      <span /><span />
    </section>,
  );
  // jsdom doesn't resolve CSS variables in getComputedStyle. Measure the resolved sizes first.
  const layout = getByTestId("layout");
  const targets = spacingTargets(container);
  layout.style.cssText = "display: flex; --u: 12px; padding: var(--u); gap: var(--u)";
  const restore = applySpacingScale(container, targets, 125, true);
  expect(layout.style.padding).toContain("var(--spacing)");
  expect(layout.style.gap).toContain("var(--spacing)");
  layout.style.color = "red";
  restore();
  expect(layout.style.padding).toBe("var(--u)");
  expect(layout.style.getPropertyPriority("padding")).toBe("");
  expect(layout.style.gap).toBe("var(--u)");
  expect(layout.style.getPropertyPriority("gap")).toBe("");
  expect(layout.style.color).toBe("red");
});

it("ignores widget hover changes and updates only the affected layout subtree", async () => {
  const { container, getByTestId } = render(
    <main>
      <aside data-testid="sidebar" style={{ padding: 12 }}>
        <button><span data-testid="hover">Overview</span></button>
      </aside>
      <div role="grid"><div data-testid="cell" style={{ padding: 8 }}><span>Latency</span></div></div>
      <div data-testid="content" />
    </main>,
  );
  const observer = observeSpacing(container, null, null, vi.fn());
  try {
    observer.setScale(125, true);
    const sidebar = getByTestId("sidebar");
    const writes = vi.spyOn(sidebar.style, "setProperty");
    getByTestId("hover").className = "hover";
    getByTestId("cell").setAttribute("data-state", "active");
    const added = document.createElement("section");
    added.style.padding = "8px";
    added.append(document.createElement("span"));
    getByTestId("content").append(added);
    await waitFor(() => expect(added.style.paddingTop).toBe("calc(var(--spacing) * 3)"));
    expect(getByTestId("cell").style.paddingTop).toBe("8px");
    expect(sidebar.style.paddingTop).toBe("calc(var(--spacing) * 4)");
    expect(writes).not.toHaveBeenCalled();
  } finally {
    observer.disconnect();
  }
});

it("uses the host rem and scoped spacing unit for scale and utility labels", () => {
  document.documentElement.style.fontSize = "20px";
  const { container, getByTestId } = render(
    <section data-testid="outer" style={{ padding: "15px 20px", border: 0 }}>
      <div data-testid="inner" style={{ padding: 18, border: 0 }}><span>Content</span></div>
    </section>,
  );
  const outer = getByTestId("outer");
  const inner = getByTestId("inner");
  inner.style.setProperty("--spacing", "6px");
  bounds(container, 0, 0, 500, 400);
  bounds(outer, 30, 30, 400, 300);
  bounds(inner, 80, 80, 300, 200);
  const targets = spacingTargets(container);
  const bands = measureSpacing(container, targets);
  expect(bands).toContainEqual(expect.objectContaining({ utility: "py-3", text: "3 · 15px" }));
  expect(bands).toContainEqual(expect.objectContaining({ utility: "px-4", text: "4 · 20px" }));
  expect(bands).toContainEqual(expect.objectContaining({ utility: "p-3", text: "3 · 18px" }));
  const restore = applySpacingScale(container, targets, 75, true);
  expect(outer.style.paddingTop).toBe("calc(var(--spacing) * 2)");
  expect(inner.style.paddingLeft).toBe("calc(var(--spacing) * 2)");
  expect(inner.style.getPropertyValue("--spacing")).toBe("6px");
  restore();
  expect(inner.style.paddingTop).toBe("18px");
});

it("keeps fractional values in free mode without changing the Tailwind base variable", () => {
  const { container, getByTestId } = render(
    <section data-testid="card" style={{ padding: 12 }}><span>Content</span></section>,
  );
  const card = getByTestId("card");
  container.style.setProperty("--preview-spacing-scale", "0.9");
  const restore = applySpacingScale(container, spacingTargets(container), 80, false);
  expect(card.style.paddingTop).toBe("calc(var(--spacing) * 3 * var(--preview-spacing-scale))");
  expect(container.style.getPropertyValue("--preview-spacing-scale")).toBe("0.8");
  expect(container.style.getPropertyValue("--spacing")).toBe("");
  expect(spacingLabel("p", 9.6, 4)).toEqual({ utility: "p-2.4", text: "2.4 · 9.6px" });
  restore();
  expect(container.style.getPropertyValue("--preview-spacing-scale")).toBe("0.9");
  expect(card.style.paddingTop).toBe("12px");
});

it("does not compound animated sidebar gaps or label padding when hover triggers a rescan", () => {
  const { container, getByTestId } = render(
    <aside data-testid="sidebar" style={{ display: "flex", flexDirection: "column", rowGap: 6 }}>
      <div data-testid="label" style={{ paddingBottom: 8, paddingLeft: 16 }}><span>Overview</span></div>
      <div>Settings</div>
    </aside>,
  );
  const sidebar = getByTestId("sidebar");
  const label = getByTestId("label");
  // CSSOM still exposes the previous frame while the sidebar transitions
  // back to its restored styles. Only the final keyframes are unscaled.
  function transition(target: Element, transitionProperty: string, end: Record<string, string>) {
    return { transitionProperty, effect: { target, getKeyframes: () => [{}, end] } };
  }
  const animations = [
    transition(sidebar, "row-gap", { rowGap: "4px" }),
    transition(label, "padding-bottom", { paddingBottom: "6px" }),
    transition(label, "padding-left", { paddingLeft: "12px" }),
    transition(label, "opacity", { opacity: "0.5" }),
  ];
  Object.defineProperty(container, "getAnimations", { value: () => animations });
  for (let i = 0; i < 4; i++) {
    const restore = applySpacingScale(container, spacingTargets(container), 125, true);
    expect(sidebar.style.rowGap).toBe("calc(var(--spacing) * 1.5)");
    expect(label.style.paddingBottom).toBe("calc(var(--spacing) * 2)");
    expect(label.style.paddingLeft).toBe("calc(var(--spacing) * 4)");
    restore();
  }
  // An intentional collapse to zero must not fall back to the animated value.
  animations[0] = transition(sidebar, "row-gap", { rowGap: "0px" });
  expect(spacingTargets(container).has(sidebar)).toBe(false);
});

it("measures visible grid neighbors in both axes without labeling distributed whitespace", () => {
  const { container, getByTestId } = render(
    <div data-testid="grid" style={{ display: "grid", rowGap: 20, columnGap: 12 }}>
      <div /><div /><div /><div />
    </div>,
  );
  const grid = getByTestId("grid");
  bounds(container, 50, 100, 400, 200);
  bounds(grid, 50, 100, 400, 200);
  bounds(grid.children[0], 50, 100, 100, 60);
  bounds(grid.children[1], 162, 100, 100, 60);
  bounds(grid.children[2], 50, 180, 100, 60);
  bounds(grid.children[3], 302, 180, 100, 60);
  const bands = measureSpacing(container, spacingTargets(container));
  expect(bands).toHaveLength(2);
  expect(bands).toContainEqual(expect.objectContaining({ kind: "gap", utility: "gap-x-3", left: 100, top: 0, width: 12, height: 60 }));
  expect(bands).toContainEqual(expect.objectContaining({ kind: "gap", utility: "gap-y-5", left: 0, top: 60, width: 100, height: 20 }));
});

it("keeps padding attached to scrollable content, including the end of the scroll range", () => {
  const { container, getByTestId } = render(
    <div style={{ padding: "16px 0", border: 0, overflowY: "auto" }} data-testid="panel"><div /></div>,
  );
  const panel = getByTestId("panel");
  bounds(container, 0, 0, 400, 200);
  bounds(panel, 0, 0, 400, 200);
  Object.defineProperties(panel, { clientHeight: { value: 200 }, scrollHeight: { value: 500 } });
  const targets = spacingTargets(container);
  expect(measureSpacing(container, targets).map((b) => b.top)).toEqual([0]);
  panel.scrollTop = 150;
  expect(measureSpacing(container, targets)).toEqual([]);
  panel.scrollTop = 300;
  expect(measureSpacing(container, targets).map((b) => b.top)).toEqual([184]);
});

function preview(browserFrame = true) {
  return (
    <NextIntlClientProvider locale="en" messages={english}>
      <ComponentPreview code="demo" browserFrame={browserFrame} preservePreview inspectable={false} fill>
        <div style={{ display: "grid", columnGap: 16 }} data-testid="layout">
          <section style={{ padding: 16 }}><span>First</span></section>
          <section style={{ padding: 16 }}><span>Second</span></section>
        </div>
      </ComponentPreview>
    </NextIntlClientProvider>
  );
}

it("keeps the tool out of regular component previews", () => {
  render(preview(false));
  expect(screen.queryByRole("button", { name: "Spacing" })).toBeNull();
});

it("hides ineffective controls until adjustable content arrives and releases removed layouts", async () => {
  const { container } = render(
    <NextIntlClientProvider locale="en" messages={english}>
      <ComponentPreview code="demo" browserFrame inspectable={false}>
        <div data-testid="content"><button style={{ padding: 12 }}>Account</button></div>
      </ComponentPreview>
    </NextIntlClientProvider>,
  );
  const root = container.querySelector<HTMLElement>('[data-slot="component-preview-content"]')!;
  fireEvent.click(screen.getByRole("button", { name: "Spacing" }));
  await screen.findByText(english.preview.spacing.noLayout);
  expect(screen.queryByRole("slider", { name: "Scale spacing" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Relaxed" })).toBeNull();
  const section = document.createElement("section");
  section.style.padding = "12px";
  section.append(document.createElement("span"));
  screen.getByTestId("content").append(section);
  fireEvent.click(await screen.findByRole("button", { name: "Relaxed" }));
  expect(section.style.paddingTop).toBe("calc(var(--spacing) * 4)");
  section.remove();
  await screen.findByText(english.preview.spacing.noLayout);
  expect(root.style.getPropertyValue("--preview-spacing-scale")).toBe("");
  expect(section.style.paddingTop).toBe("12px");
});

it("reveals a reusable class on hover without capturing pointer events on guides", async () => {
  const { container } = render(preview());
  const root = container.querySelector('[data-slot="component-preview-content"]')!;
  const layout = screen.getByTestId("layout");
  layout.style.rowGap = "16px";
  bounds(root, 10, 20, 416, 120);
  bounds(layout, 10, 20, 416, 120);
  bounds(layout.children[0], 10, 20, 200, 120);
  bounds(layout.children[1], 226, 20, 200, 120);
  fireEvent.click(screen.getByRole("button", { name: "Spacing" }));
  fireEvent.click(await screen.findByRole("switch", { name: "Show spacing" }));
  const guide = container.querySelector('[data-utility="gap-4"]');
  expect(guide?.textContent).toBe("4 · 16px");
  fireEvent(root, new MouseEvent("pointermove", { clientX: 218, clientY: 80 }));
  expect(guide?.textContent).toBe("gap-4");
  fireEvent(root, new MouseEvent("pointerleave"));
  expect(guide?.textContent).toBe("4 · 16px");
});

it("keeps guides independent of scale, handles late content and resets cleanly", async () => {
  const { container } = render(preview());
  const layout = screen.getByTestId("layout");
  const overlay = () => container.querySelector('[data-slot="spacing-overlay"]');
  const button = (name: string) => screen.getByRole("button", { name });
  fireEvent.click(button("Spacing"));
  const toggle = await screen.findByRole("switch", { name: "Show spacing" });
  const snap = screen.getByRole("switch", { name: "Snap to Tailwind" });
  expect(snap.getAttribute("aria-checked")).toBe("true");
  fireEvent.click(toggle);
  expect(overlay()).toBeTruthy();
  fireEvent.click(button("Compact"));
  expect(layout.style.columnGap).toBe("calc(var(--spacing) * 3)");
  fireEvent.click(toggle);
  expect(overlay()).toBeNull();
  expect(layout.style.columnGap).toBe("calc(var(--spacing) * 3)");
  fireEvent.click(button("Relaxed"));
  expect(layout.style.columnGap).toBe("calc(var(--spacing) * 5)");
  const added = document.createElement("section");
  added.append(document.createElement("span"));
  added.style.padding = "8px";
  layout.append(added);
  await waitFor(() => expect(added.style.paddingLeft).toBe("calc(var(--spacing) * 3)"));
  fireEvent.click(snap);
  expect(added.style.paddingLeft).toBe("calc(var(--spacing) * 2 * var(--preview-spacing-scale))");
  fireEvent.click(button("Reset spacing"));
  expect(snap.getAttribute("aria-checked")).toBe("true");
  expect(layout.style.columnGap).toBe("16px");
  expect(added.style.paddingLeft).toBe("8px");
  expect(screen.getByRole("slider", { name: "Scale spacing" }).getAttribute("aria-valuenow")).toBe("100");
});

it("suspends spacing in Code and reapplies it once on return to Preview", async () => {
  const { container, unmount } = render(preview());
  const layout = screen.getByTestId("layout");
  fireEvent.click(screen.getByRole("button", { name: "Spacing" }));
  fireEvent.click(await screen.findByRole("switch", { name: "Show spacing" }));
  fireEvent.click(screen.getByRole("button", { name: "Relaxed" }));
  expect(layout.style.columnGap).toBe("calc(var(--spacing) * 5)");
  fireEvent.click(screen.getByRole("tab", { name: "Code" }));
  await screen.findByText("Source");
  expect(screen.queryByRole("button", { name: "Spacing" })).toBeNull();
  expect(container.querySelector('[data-slot="spacing-overlay"]')).toBeNull();
  expect(layout.style.columnGap).toBe("16px");
  fireEvent.click(screen.getByRole("tab", { name: "Preview" }));
  expect(container.querySelector('[data-slot="spacing-overlay"]')).toBeTruthy();
  expect(layout.style.columnGap).toBe("calc(var(--spacing) * 5)");
  unmount();
  expect(layout.style.columnGap).toBe("16px");
});

it("restricts keyboard-selected changes to the picked region and releases removed scopes", async () => {
  const { container } = render(preview());
  const first = screen.getByText("First").parentElement!;
  const second = screen.getByText("Second").parentElement!;
  bounds(container.querySelector('[data-slot="component-preview-content"]')!, 0, 0, 440, 200);
  bounds(first, 0, 0, 200, 120);
  bounds(second, 216, 0, 200, 120);
  fireEvent.click(screen.getByRole("button", { name: "Spacing" }));
  fireEvent.click(await screen.findByRole("button", { name: "Select area" }));
  const picker = await screen.findByRole("button", { name: /Click an area/ });
  fireEvent.keyDown(picker, { key: "ArrowRight" });
  fireEvent.click(picker);
  fireEvent.click(await screen.findByRole("button", { name: "Relaxed" }));
  expect(first.style.paddingLeft).toBe("calc(var(--spacing) * 5)");
  expect(first.style.getPropertyValue("--preview-spacing-scale")).toBe("1.25");
  expect(second.style.getPropertyValue("--preview-spacing-scale")).toBe("");
  expect(second.style.paddingLeft).toBe("16px");
  expect(screen.getByTestId("layout").style.columnGap).toBe("16px");
  first.remove();
  await screen.findByRole("button", { name: "Select area" });
  expect(first.style.paddingLeft).toBe("16px");
  expect(second.style.paddingLeft).toBe("16px");
  expect(screen.getByRole("button", { name: "Default" }).getAttribute("aria-pressed")).toBe("true");
});
