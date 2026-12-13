// @vitest-environment jsdom
import { createRef } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Command, CommandInput, CommandList, CommandEmpty } from "@zeron/ui/command";
import { Popover, PopoverContent, PopoverFooter, PopoverHeader, PopoverTrigger } from "@zeron/ui/popover";
import { Tooltip, TooltipPortalContainer } from "@zeron/ui/tooltip";

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} unobserve() {} });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("anchors a controlled tooltip inside the explicit portal and retains other descriptions", async () => {
  const portal = document.createElement("div");
  document.body.append(portal);
  const changed = vi.fn();
  const demo = (open: boolean) => <TooltipPortalContainer value={portal}>
    <Tooltip open={open} onOpenChange={changed} content="Tip">
      <button aria-describedby="hint">Trigger</button>
    </Tooltip>
    <span id="hint">Hint</span>
  </TooltipPortalContainer>;
  try {
    const view = render(demo(true));
    const tip = await screen.findByRole("tooltip");
    const button = screen.getByRole("button");
    expect(portal.contains(tip)).toBe(true);
    expect(button.getAttribute("aria-describedby")?.split(" ")).toEqual(["hint", tip.id]);
    fireEvent.keyDown(button, { key: "Escape" });
    await waitFor(() => expect(changed).toHaveBeenCalledWith(false));
    expect(screen.getByRole("tooltip")).toBe(tip);
    view.rerender(demo(false));
    await waitFor(() => expect(screen.queryByRole("tooltip")).toBeNull());
    expect(button.getAttribute("aria-describedby")).toBe("hint");
  } finally {
    portal.remove();
  }
});

it("closes an initially open tooltip and keeps forceOpen precedence", async () => {
  const view = render(<Tooltip defaultOpen content="Tip"><button>Trigger</button></Tooltip>);
  await screen.findByRole("tooltip");
  fireEvent.keyDown(screen.getByRole("button"), { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("tooltip")).toBeNull());
  view.rerender(<Tooltip open={false} forceOpen content="Tip"><button>Trigger</button></Tooltip>);
  await screen.findByRole("tooltip");
  view.rerender(<Tooltip open forceOpen={false} content="Tip"><button>Trigger</button></Tooltip>);
  await waitFor(() => expect(screen.queryByRole("tooltip")).toBeNull());
});

it("applies shadow once outside the liquid filter and forwards both structural refs", async () => {
  const header = createRef<HTMLDivElement>(), footer = createRef<HTMLDivElement>();
  render(<Popover defaultOpen liquid>
    <PopoverTrigger>Open</PopoverTrigger>
    <PopoverContent>
      <PopoverHeader ref={header}>Header</PopoverHeader>
      <PopoverFooter ref={footer}>Footer</PopoverFooter>
    </PopoverContent>
  </Popover>);
  await screen.findByText("Header");
  expect(header.current).toBe(screen.getByText("Header"));
  expect(footer.current).toBe(screen.getByText("Footer"));
  const popup = document.querySelector('[data-slot="popover-content"]')!;
  expect(popup.querySelector('[style*="filter:"] .shadow-floating')).toBeNull();
  expect(popup.querySelectorAll(".shadow-floating")).toHaveLength(1);
});

it("preserves command empty defaults while accepting class overrides", async () => {
  render(<Command><CommandInput /><CommandList>
    <CommandEmpty className="py-2 text-fg-muted">No results</CommandEmpty>
  </CommandList></Command>);
  const empty = await screen.findByText("No results");
  expect(empty.classList.contains("py-2")).toBe(true);
  expect(empty.classList.contains("py-6")).toBe(false);
  expect(empty.classList.contains("text-center")).toBe(true);
});
