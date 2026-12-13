// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  Accordion,
  AccordionContent,
  AccordionGroup,
  AccordionItem,
  AccordionTrigger,
} from "../packages/ui/src/components/accordion";
import {
  CheckboxGroup,
  CheckboxItem,
} from "../packages/ui/src/components/checkbox-group";

class TestResizeObserver {
  constructor(private readonly callback: ResizeObserverCallback) {}

  observe(target: Element) {
    this.callback(
      [{ contentRect: { height: (target as HTMLElement).offsetHeight, width: 240 } } as ResizeObserverEntry],
      this as unknown as ResizeObserver
    );
  }

  unobserve() {}
  disconnect() {}
}

Object.defineProperty(globalThis, "ResizeObserver", {
  configurable: true,
  value: TestResizeObserver,
  writable: true,
});
Object.defineProperty(Element.prototype, "getAnimations", {
  configurable: true,
  value: vi.fn(() => []),
  writable: true,
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function mockLayout(element: HTMLElement, top: number, height = 40) {
  Object.defineProperties(element, {
    offsetHeight: { configurable: true, value: height },
    offsetLeft: { configurable: true, value: 0 },
    offsetTop: { configurable: true, value: top },
    offsetWidth: { configurable: true, value: 240 },
  });
}

function mockKeyboardFocus(element: HTMLElement) {
  const nativeMatches = element.matches.bind(element);
  vi.spyOn(element, "matches").mockImplementation((selector) =>
    selector === ":focus-visible" ? document.activeElement === element : nativeMatches(selector)
  );
}

for (const Root of [Accordion, AccordionGroup]) {
  describe(Root.displayName ?? "Accordion", () => {
    const rows = <>
      <AccordionItem index={0} value="a"><AccordionTrigger>First</AccordionTrigger><AccordionContent>A</AccordionContent></AccordionItem>
      <AccordionItem index={1} value="b"><AccordionTrigger>Second</AccordionTrigger><AccordionContent>B</AccordionContent></AccordionItem>
    </>;

    it("updates a non-collapsible single selection while notifying observers", () => {
      const changed = vi.fn();
      render(<Root type="single" defaultValue="a" onValueChange={changed} collapsible={false}>{rows}</Root>);
      const second = screen.getByRole("button", { name: "Second" });
      fireEvent.click(second);
      expect(second.getAttribute("aria-expanded")).toBe("true");
      fireEvent.click(second);
      expect(second.getAttribute("aria-expanded")).toBe("true");
      expect(changed).toHaveBeenCalledExactlyOnceWith("b");
    });

    it("keeps both panels open in multiple mode with an observer", () => {
      const changed = vi.fn();
      render(<Root type="multiple" defaultValue={["a"]} onValueChange={changed}>{rows}</Root>);
      fireEvent.click(screen.getByRole("button", { name: "Second" }));
      expect(screen.getAllByRole("button", { expanded: true })).toHaveLength(2);
      expect(changed).toHaveBeenCalledExactlyOnceWith(["a", "b"]);
    });

    it("respects a parent declining a change", () => {
      const changed = vi.fn();
      render(<Root type="single" value="a" onValueChange={changed}>{rows}</Root>);
      fireEvent.click(screen.getByRole("button", { name: "Second" }));
      expect(screen.getByRole("button", { expanded: true }).textContent).toContain("First");
      expect(changed).toHaveBeenCalledExactlyOnceWith("b");
    });
  });
}

describe("AccordionGroup nested focus", () => {
  it("removes the accordion ring when focus moves into a nested checkbox group", async () => {
    render(
      <AccordionGroup defaultValue={["outcome"]} type="multiple">
        <AccordionItem index={0} value="outcome">
          <AccordionTrigger>Outcome</AccordionTrigger>
          <AccordionContent>
            <CheckboxGroup aria-label="Outcome" checkedIndices={new Set([0, 1])}>
              <CheckboxItem checked index={0} label="success" onToggle={() => {}} />
              <CheckboxItem checked index={1} label="warning" onToggle={() => {}} />
            </CheckboxGroup>
          </AccordionContent>
        </AccordionItem>
      </AccordionGroup>
    );

    const outcomeTrigger = screen.getByRole("button", { name: "Outcome" });
    const warningOption = screen.getByRole("checkbox", { name: "warning" });
    const triggerLayout = outcomeTrigger.parentElement?.parentElement;
    expect(triggerLayout).toBeTruthy();

    mockLayout(triggerLayout as HTMLElement, 0);
    mockLayout(screen.getByRole("checkbox", { name: "success" }), 0);
    mockLayout(warningOption, 40);
    mockKeyboardFocus(outcomeTrigger);
    mockKeyboardFocus(warningOption);

    outcomeTrigger.focus();
    await waitFor(() => {
      expect(document.querySelectorAll(".outline-focus-ring")).toHaveLength(1);
    });

    warningOption.focus();
    await waitFor(() => {
      expect(document.activeElement).toBe(warningOption);
      expect(document.querySelectorAll(".outline-focus-ring")).toHaveLength(1);
    });
  });
});
