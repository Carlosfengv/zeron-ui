// @vitest-environment jsdom
import * as React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { Stepper, StepperContent, StepperDescription, StepperItem, StepperList, StepperNext, StepperPrev, StepperTrigger, type StepperProps } from "../packages/ui/src/components/stepper";
import { SortableCollection } from "../packages/ui/src/components/sortable-collection";

beforeAll(() => {
  window.matchMedia = vi.fn().mockImplementation(() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
});
afterEach(cleanup);

function Steps({ disabledB = false, showB = true, ...props }: StepperProps & { disabledB?: boolean; showB?: boolean }) {
  return <Stepper defaultValue="a" {...props}>
    <StepperList>
      <StepperItem value="a"><StepperTrigger>A</StepperTrigger></StepperItem>
      {showB && <StepperItem value="b" disabled={disabledB}><StepperTrigger>B</StepperTrigger></StepperItem>}
      <StepperItem value="c"><StepperTrigger>C</StepperTrigger></StepperItem>
    </StepperList>
    <StepperContent value="a">Page A</StepperContent>
    <StepperContent value="b">Page B</StepperContent>
    <StepperContent value="c">Page C</StepperContent>
    <StepperPrev>Previous</StepperPrev><StepperNext>Next</StepperNext>
  </Stepper>;
}
function deferred() {
  let resolve!: (value: boolean) => void;
  const promise = new Promise<boolean>((r) => { resolve = r; });
  return { promise, resolve };
}

describe("Stepper interrupted navigation", () => {
  it("keeps registrations stable while focus moves and avoids per-trigger document listeners", () => {
    const listen = vi.spyOn(document, "addEventListener");
    const unregister = vi.spyOn(Map.prototype, "delete");
    try {
      render(<Steps activationMode="manual" />);
      const tabs = screen.getAllByRole("tab");
      const ids = new Set(tabs.map((tab) => tab.id));
      unregister.mockClear();
      act(() => tabs[1].focus());
      act(() => tabs[2].focus());
      expect(tabs[2].tabIndex).toBe(0);
      expect.soft(unregister.mock.calls.filter(([id]) => ids.has(id))).toHaveLength(0);
      expect.soft(listen.mock.calls.filter(([event]) => event === "keydown" || event === "keyup")).toHaveLength(0);
      expect(tabs[0].hasAttribute("aria-describedby")).toBe(false);
    } finally {
      listen.mockRestore();
      unregister.mockRestore();
    }
  });
  it("only commits the newest validation even when requests finish out of order", async () => {
    const b = deferred(); const c = deferred(); const changed = vi.fn();
    render(<Steps onValueChange={changed} onValidate={(value) => value === "b" ? b.promise : c.promise} />);
    fireEvent.click(screen.getByRole("tab", { name: "B" }));
    fireEvent.click(screen.getByRole("tab", { name: "C" }));
    await act(async () => { c.resolve(true); });
    await act(async () => { b.resolve(true); });
    expect(changed.mock.calls).toEqual([["c"]]);
    expect(screen.getByRole("tabpanel").textContent).toBe("Page C");
  });
  it("a newer rejected request still cancels older accepted requests", async () => {
    const b = deferred(); const c = deferred(); const changed = vi.fn();
    render(<Steps onValueChange={changed} onValidate={(value) => value === "b" ? b.promise : c.promise} />);
    fireEvent.click(screen.getByRole("tab", { name: "B" }));
    fireEvent.click(screen.getByRole("tab", { name: "C" }));
    await act(async () => { c.resolve(false); b.resolve(true); });
    expect(changed).not.toHaveBeenCalled();
  });
  it("honors a rejected backward validation from Previous", async () => {
    const validate = vi.fn(() => false);
    const changed = vi.fn();
    render(<Steps defaultValue="b" onValueChange={changed} onValidate={validate} />);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Previous" })); });
    expect(validate).toHaveBeenCalledWith("a", "prev");
    expect(changed).not.toHaveBeenCalled();
  });
  it("only links mounted descriptions and respects their explicit IDs", () => {
    const step = (show: boolean) => <Stepper defaultValue="a"><StepperList><StepperItem value="a">
      <StepperTrigger>A</StepperTrigger>
      {show && <StepperDescription id="first-step">Details</StepperDescription>}
    </StepperItem></StepperList></Stepper>;
    const view = render(step(true));
    expect(screen.getByRole("tab").getAttribute("aria-describedby")).toBe("first-step");
    view.rerender(step(false));
    expect(screen.getByRole("tab").hasAttribute("aria-describedby")).toBe(false);
  });
  it("Previous interrupts a pending Next validation", async () => {
    const pending = deferred(); const changed = vi.fn();
    render(<Steps defaultValue="b" onValueChange={changed} onValidate={() => pending.promise} />);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Previous" }));
    await act(async () => { pending.resolve(true); });
    expect(changed.mock.calls).toEqual([["a"]]);
  });
  it.each(["disabled", "removed", "rootDisabled", "controlled"])("ignores validation after the target becomes %s", async (change) => {
    const pending = deferred(); const changed = vi.fn();
    const props = { onValueChange: changed, onValidate: () => pending.promise };
    const view = render(<Steps {...props} />);
    fireEvent.click(screen.getByRole("tab", { name: "B" }));
    view.rerender(<Steps {...props} disabledB={change === "disabled"} showB={change !== "removed"} disabled={change === "rootDisabled"} value={change === "controlled" ? "c" : undefined} />);
    await act(async () => { pending.resolve(true); });
    expect(changed).not.toHaveBeenCalled();
  });
  it("does not revive a pending transition after its target is disabled and re-enabled", async () => {
    const pending = deferred(); const changed = vi.fn();
    const props = { onValueChange: changed, onValidate: () => pending.promise };
    const view = render(<Steps {...props} />);
    fireEvent.click(screen.getByRole("tab", { name: "B" }));
    view.rerender(<Steps {...props} disabledB />);
    view.rerender(<Steps {...props} />);
    await act(async () => { pending.resolve(true); });
    expect(changed).not.toHaveBeenCalled();
  });
  it("does not call the consumer after unmount", async () => {
    const pending = deferred(); const changed = vi.fn();
    const view = render(<Steps onValueChange={changed} onValidate={() => pending.promise} />);
    fireEvent.click(screen.getByRole("tab", { name: "B" }));
    view.unmount();
    await act(async () => { pending.resolve(true); });
    expect(changed).not.toHaveBeenCalled();
  });
  it("disables root navigation and skips disabled steps in both directions without changing registration order", () => {
    const changed = vi.fn(); const view = render(<Steps disabled onValueChange={changed} />);
    expect((screen.getByRole("button", { name: "Next" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(changed).not.toHaveBeenCalled();
    view.rerender(<Steps disabledB onValueChange={changed} />);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("tabpanel").textContent).toBe("Page C");
    fireEvent.click(screen.getByRole("button", { name: "Previous" }));
    expect(screen.getByRole("tabpanel").textContent).toBe("Page A");
    view.rerender(<Steps onValueChange={changed} />);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("tabpanel").textContent).toBe("Page B");
  });
  it("does not validate an accepted controlled keyboard transition twice", async () => {
    const validate = vi.fn(() => true); const changed = vi.fn();
    render(<Steps value="a" onValidate={validate} onValueChange={changed} />);
    const a = screen.getByRole("tab", { name: "A" });
    act(() => a.focus());
    fireEvent.keyDown(a, { key: "ArrowRight" });
    await act(async () => {});
    expect(validate.mock.calls).toHaveLength(1);
    expect(changed.mock.calls).toEqual([["b"]]);
    expect(document.activeElement).toBe(screen.getByRole("tab", { name: "B" }));
  });
  it("manual arrow navigation only moves focus even with validation installed", async () => {
    const validate = vi.fn(() => true); const changed = vi.fn();
    render(<Steps activationMode="manual" onValidate={validate} onValueChange={changed} />);
    const a = screen.getByRole("tab", { name: "A" });
    act(() => a.focus());
    fireEvent.keyDown(a, { key: "ArrowRight" });
    await act(async () => {});
    expect(document.activeElement).toBe(screen.getByRole("tab", { name: "B" }));
    expect(validate).not.toHaveBeenCalled();
    expect(changed).not.toHaveBeenCalled();
  });
});

describe("SortableCollection keyboard cancellation", () => {
  function Collection({ reordered = () => {} }: { reordered?: (items: { id: string; title: string }[]) => void }) {
    const [items, setItems] = React.useState([{ id: "a", title: "A" }, { id: "b", title: "B" }, { id: "c", title: "C" }]);
    return <><SortableCollection items={items} onItemsChange={setItems} onReorder={reordered} /><output>{items.map((item) => item.id).join(",")}</output><button>Outside</button></>;
  }
  it("keeps the moving row and focused handle visible and restores order on Escape", () => {
    render(<Collection />);
    const handle = screen.getByRole("button", { name: "Reorder A" });
    act(() => handle.focus());
    fireEvent.keyDown(handle, { key: " " });
    expect(handle.classList.contains("invisible")).toBe(false);
    expect(handle.closest("[data-sortable-item-id]")!.querySelector("[data-slot='sortable-collection-content']")!.classList.contains("invisible")).toBe(false);
    fireEvent.keyDown(handle, { key: "ArrowDown" });
    fireEvent.keyDown(handle, { key: "ArrowDown" });
    expect(screen.getByRole("status").textContent).toBe("b,c,a");
    fireEvent.keyDown(handle, { key: "Escape" });
    expect(screen.getByRole("status").textContent).toBe("a,b,c");
    expect(document.activeElement).toBe(handle);
    expect(handle.getAttribute("aria-pressed")).not.toBe("true");
  });
  it("starts each drag from the last committed order and cancels interrupted moves on blur", () => {
    render(<Collection />);
    const handle = screen.getByRole("button", { name: "Reorder A" });
    act(() => handle.focus());
    fireEvent.keyDown(handle, { key: "Enter" });
    fireEvent.keyDown(handle, { key: "ArrowDown" });
    fireEvent.keyDown(handle, { key: "Enter" });
    expect(screen.getByRole("status").textContent).toBe("b,a,c");
    fireEvent.keyDown(handle, { key: " " });
    fireEvent.keyDown(handle, { key: "ArrowDown" });
    act(() => screen.getByRole("button", { name: "Outside" }).focus());
    expect(screen.getByRole("status").textContent).toBe("b,a,c");
    fireEvent.keyDown(handle, { key: "ArrowDown" });
    expect(screen.getByRole("status").textContent).toBe("b,a,c");
  });
});


describe("SortableCollection externally interrupted moves", () => {
  it("uses product slots in an inert preview and rejects matching IDs from another list", () => {
    const items = [{ id: "a", title: "A" }, { id: "b", title: "B" }];
    const change = vi.fn();
    const find = vi.spyOn(items, "find");
    render(<>
      <SortableCollection items={items} onItemsChange={change} renderLeading={() => "Start"}
        renderContent={(item) => "Product " + item.title} renderActions={() => <button>End</button>} />
      <SortableCollection items={items} onItemsChange={change} />
    </>);
    const handle = screen.getAllByRole("button", { name: "Reorder A" })[0];
    Object.defineProperty(handle, "setPointerCapture", { value: vi.fn() });
    const original = Object.getOwnPropertyDescriptor(document, "elementFromPoint");
    const other = document.querySelectorAll('[data-sortable-item-id="b"]')[1];
    Object.defineProperty(document, "elementFromPoint", { configurable: true, value: () => other });
    try {
      const pointer = (type: string, pointerId = 7) => fireEvent(handle, new PointerEvent(type, { pointerId, bubbles: true, button: 0, clientX: 5, clientY: 60 }));
      pointer("pointerdown");
      const preview = document.querySelector('[data-slot="sortable-collection-drag-preview"]');
      expect.soft(preview?.textContent).toContain("StartProduct AEnd");
      expect.soft(preview?.hasAttribute("inert")).toBe(true);
      pointer("pointercancel", 8);
      pointer("pointerup", 8);
      expect(preview?.isConnected).toBe(true);
      find.mockClear();
      for (let i = 0; i < 5; i++) pointer("pointermove");
      expect.soft(find).not.toHaveBeenCalled();
      pointer("pointerup");
      expect(change).not.toHaveBeenCalled();
      expect(preview?.isConnected).toBe(false);
      pointer("pointerdown");
      pointer("lostpointercapture");
      expect(document.querySelector('[data-slot="sortable-collection-drag-preview"]')).toBeNull();
    } finally {
      find.mockRestore();
      if (original) Object.defineProperty(document, "elementFromPoint", original);
      else Reflect.deleteProperty(document, "elementFromPoint");
    }
  });
  function DynamicCollection({ mode }: { mode: "normal" | "removed" | "disabled" }) {
    const [items, setItems] = React.useState([{ id: "a", title: "A" }, { id: "b", title: "B" }, { id: "c", title: "C" }]);
    const visibleItems = items.filter((item) => mode !== "removed" || item.id !== "a").map((item) => ({ ...item, draggable: mode !== "disabled" || item.id !== "a" }));
    return <SortableCollection items={visibleItems} onItemsChange={setItems} showEditAction renderEditingContent={(_item, { close }) => <button onClick={close}>Finish</button>} />;
  }
  function startPointerOnB() {
    const b = screen.getByRole("button", { name: "Reorder B" });
    const capture = vi.fn();
    Object.defineProperty(b, "setPointerCapture", { configurable: true, value: capture });
    fireEvent.pointerDown(b, { pointerId: 1, button: 0, clientX: 5, clientY: 5 });
    expect(capture).toHaveBeenCalledTimes(1);
    expect(document.querySelector("[data-slot='sortable-collection-drag-preview']")).not.toBeNull();
    fireEvent.pointerCancel(b, { pointerId: 1 });
    expect(document.querySelector("[data-slot='sortable-collection-drag-preview']")).toBeNull();
  }
  it.each(["removed", "disabled"] as const)("releases keyboard drag ownership when the active item becomes %s", (mode) => {
    const view = render(<DynamicCollection mode="normal" />);
    const a = screen.getByRole("button", { name: "Reorder A" });
    act(() => a.focus());
    fireEvent.keyDown(a, { key: " " });
    fireEvent.keyDown(a, { key: "ArrowDown" });
    view.rerender(<DynamicCollection mode={mode} />);
    expect(document.querySelector("[aria-pressed='true']")).toBeNull();
    expect(Array.from(document.querySelectorAll("[data-sortable-item-id]")).map((item) => item.getAttribute("data-sortable-item-id"))).toEqual(mode === "removed" ? ["b", "c"] : ["a", "b", "c"]);
    startPointerOnB();
    view.rerender(<DynamicCollection mode="normal" />);
    startPointerOnB();
  });
  it("cancels a keyboard drag when editing disables sorting, then permits a new pointer drag", () => {
    render(<DynamicCollection mode="normal" />);
    const a = screen.getByRole("button", { name: "Reorder A" });
    fireEvent.keyDown(a, { key: " " });
    fireEvent.keyDown(a, { key: "ArrowDown" });
    // Programmatic click deliberately avoids blur, as can happen in a consumer action.
    fireEvent.click(screen.getByRole("button", { name: "Edit B" }));
    expect(document.querySelector("[aria-pressed='true']")).toBeNull();
    expect(Array.from(document.querySelectorAll("[data-sortable-item-id]")).map((item) => item.getAttribute("data-sortable-item-id"))).toEqual(["a", "b", "c"]);
    fireEvent.click(screen.getByRole("button", { name: "Finish editing B" }));
    startPointerOnB();
  });
});
