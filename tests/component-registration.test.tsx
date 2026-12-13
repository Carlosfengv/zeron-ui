// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { BadgeOverflow } from "../packages/ui/src/components/badge-overflow";
import { ColorPicker, ColorSwatch } from "../packages/ui/src/components/color-picker";

const hover = vi.hoisted(() => ({ activeIndex: 0, registerItem: vi.fn() }));
vi.mock("#hooks/use-proximity-hover", async (original) => {
  const hooks = await original<typeof import("#hooks/use-proximity-hover")>();
  return {
    ...hooks,
    useProximityHover(...args: Parameters<typeof hooks.useProximityHover>) {
      return { ...hooks.useProximityHover(...args), ...hover };
    },
  };
});

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("keeps the color format menu registered when only the hover index changes", async () => {
  const menu = () => <ColorPicker formatOpen defaultValue="#ff0000" hideEyedropper />;
  const view = render(menu());
  await waitFor(() => expect(screen.getAllByRole("menuitemradio").length).toBeGreaterThan(1));
  const count = screen.getAllByRole("menuitemradio").length;
  expect(hover.registerItem.mock.calls.filter(([, el]) => el)).toHaveLength(count);
  hover.registerItem.mockClear();
  for (const index of [1, 2, 0]) {
    hover.activeIndex = index;
    view.rerender(menu());
  }
  expect.soft(hover.registerItem).not.toHaveBeenCalled();
  hover.registerItem.mockClear();
  view.unmount();
  expect(hover.registerItem.mock.calls.filter(([, el]) => !el)).toHaveLength(count);
});

it("exposes swatch selection independently of focus", () => {
  const view = render(<ColorSwatch color="#000000" selected />);
  expect(screen.getByRole("button").getAttribute("aria-pressed")).toBe("true");
  view.rerender(<ColorSwatch color="#000000" selected={false} />);
  expect(screen.getByRole("button").getAttribute("aria-pressed")).toBe("false");
});

function stubBadges(width: number) {
  const read = vi.fn();
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(width);
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
    if (this.parentElement?.hasAttribute("data-badge-overflow-measurement")) read();
    return this.textContent?.startsWith("+") ? 40 : 50;
  });
  return read;
}

it("preserves the overflow trigger across equivalent inline renderers, but measures changed labels", () => {
  const read = stubBadges(100);
  const badges = (last: string) => <BadgeOverflow items={["A", "B", last]}
    getBadgeLabel={(item) => item} renderBadge={(item) => <span>{item}</span>}
    renderOverflow={(n) => <span>+{n}</span>} />;
  const view = render(badges("C"));
  const trigger = screen.getByRole("button", { name: /Show all/ });
  expect(read).toHaveBeenCalledTimes(4);
  read.mockClear();
  view.rerender(badges("C"));
  expect.soft(read).not.toHaveBeenCalled();
  expect.soft(screen.getByRole("button", { name: /Show all/ })).toBe(trigger);
  read.mockClear();
  view.rerender(badges("D"));
  expect(read).toHaveBeenCalledTimes(4);
  expect(document.querySelector("[data-badge-overflow-measurement]")).toBeNull();
});

it.each([[104, 4, 1], [100, 0, 1], [104, 4, 2]])("fits exact rows at %d px with a %d px gap over %d lines", (width, gap, lineCount) => {
  stubBadges(width);
  if (gap === 0) vi.stubGlobal("ResizeObserver", undefined);
  const items = ["A", "B", "C", "D"].slice(0, lineCount * 2);
  render(<BadgeOverflow items={items} style={{ gap }} lineCount={lineCount} renderBadge={(item) => <span>{item}</span>} />);
  expect(screen.queryByRole("button")).toBeNull();
  expect(screen.getByText(items.at(-1)!)).toBeTruthy();
});
