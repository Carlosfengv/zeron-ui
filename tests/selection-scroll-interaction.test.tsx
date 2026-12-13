// @vitest-environment jsdom

import { createRef, useEffect } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { RadioGroup, RadioGroupItem, RadioItem } from "@zeron/ui/radio-group";
import { ScrollArea } from "@zeron/ui/scroll-area";

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const rows = [
  <RadioItem key="a" index={0} label="Alpha" value="a" />,
  <RadioItem key="b" index={1} label="Beta" value="b" />,
];

it("keeps enhanced radio rows, keyboard focus and submitted values in sync", () => {
  const changed = vi.fn();
  const { container } = render(<form><RadioGroup name="plan" defaultValue="a" onValueChange={changed}>{rows}</RadioGroup></form>);
  const first = screen.getByRole("radio", { name: "Alpha" });
  const second = screen.getByRole("radio", { name: "Beta" });
  const submitted = () => new FormData(container.querySelector("form")!).get("plan");
  expect(first.getAttribute("aria-checked")).toBe("true");
  expect(submitted()).toBe("a");
  fireEvent.click(second);
  expect(first.tabIndex).toBe(-1);
  expect(second.tabIndex).toBe(0);
  expect(second.getAttribute("aria-checked")).toBe("true");
  expect(submitted()).toBe("b");
  fireEvent.keyDown(second, { key: "ArrowUp" });
  expect(document.activeElement).toBe(first);
  expect(submitted()).toBe("a");
  expect(changed.mock.calls).toEqual([["b"], ["a"]]);
});

it("preserves the controlled and index-based selection contracts", () => {
  const changed = vi.fn();
  const { rerender } = render(<RadioGroup value="a" onValueChange={changed}>{rows}</RadioGroup>);
  fireEvent.click(screen.getByText("Beta"));
  expect(changed).toHaveBeenCalledExactlyOnceWith("b");
  expect(screen.getByRole("radio", { name: "Alpha", checked: true })).toBeTruthy();
  rerender(<RadioGroup selectedIndex={1}>{rows}</RadioGroup>);
  expect(screen.getByRole("radio", { name: "Beta", checked: true })).toBeTruthy();
});

it("leaves simple RadioGroupItem selection to the primitive", () => {
  const changed = vi.fn();
  render(<RadioGroup defaultValue="a" onValueChange={changed}>
    <RadioGroupItem aria-label="Alpha" value="a" />
    <RadioGroupItem aria-label="Beta" value="b" />
  </RadioGroup>);
  fireEvent.click(screen.getByRole("radio", { name: "Beta" }));
  expect(screen.getByRole("radio", { name: "Beta", checked: true })).toBeTruthy();
  expect(changed).toHaveBeenCalledExactlyOnceWith("b");
});

it("preserves children, the viewport, focus, and scroll position on pointer changes", () => {
  let coarse = false;
  vi.stubGlobal("ontouchstart", null);
  vi.stubGlobal("matchMedia", () => ({ matches: coarse, addEventListener() {}, removeEventListener() {} }));
  const viewport = createRef<HTMLDivElement>();
  const mount = vi.fn();
  function Content() {
    useEffect(() => { mount(); }, []);
    return <input defaultValue="saved" />;
  }
  render(<ScrollArea viewportRef={viewport} viewportProps={{ "aria-label": "Messages" }}><Content /></ScrollArea>);
  const input = screen.getByRole("textbox");
  const original = viewport.current!;
  original.scrollTop = 45;
  act(() => input.focus());
  fireEvent.change(input, { target: { value: "draft" } });
  for (coarse of [true, false]) {
    fireEvent.pointerDown(window);
    expect(viewport.current).toBe(original);
    expect(viewport.current?.style.overflowX).toBe(coarse ? "hidden" : "");
    expect(viewport.current?.getAttribute("aria-label")).toBe("Messages");
    expect(viewport.current?.scrollTop).toBe(45);
    expect(document.activeElement).toBe(input);
    expect(screen.getByDisplayValue("draft")).toBe(input);
  }
  expect(mount).toHaveBeenCalledTimes(1);
});
