// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StrictMode } from "react";
import { SidebarProvider, useSidebar } from "../packages/ui/src/components/sidebar";

function SidebarState() {
  const { state, toggle } = useSidebar();
  return <button onClick={toggle} type="button">{state === "collapsed" ? "Expand navigation" : "Collapse navigation"}</button>;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("SidebarProvider compact collapse", () => {
  it("loads a preference before writing, including StrictMode replays and key changes", () => {
    vi.stubGlobal("matchMedia", () => ({
      matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn(),
    }));
    const preferences = new Map([["first", "closed"], ["second", "open"]]);
    const setItem = vi.fn((key: string, value: string) => preferences.set(key, value));
    vi.stubGlobal("localStorage", { getItem: (key: string) => preferences.get(key), setItem });
    const view = (key: string) => (
      <StrictMode><SidebarProvider persistenceKey={key}><SidebarState /></SidebarProvider></StrictMode>
    );
    const { rerender } = render(view("first"));
    expect(setItem).not.toHaveBeenCalledWith("first", "open");
    expect(screen.getByRole("button", { name: "Expand navigation" })).toBeTruthy();
    rerender(view("second"));
    expect(setItem).not.toHaveBeenCalledWith("second", "closed");
    fireEvent.click(screen.getByRole("button", { name: "Collapse navigation" }));
    expect(preferences.get("second")).toBe("closed");
  });

  it("uses the same collapsed state at the breakpoint and lets the user expand temporarily", () => {
    let compact = false;
    const listeners = new Set<() => void>();
    vi.stubGlobal("matchMedia", () => ({
      get matches() { return compact; },
      addEventListener: (_: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    }));
    const setCompact = (next: boolean) => act(() => {
      compact = next;
      listeners.forEach((listener) => listener());
    });

    render(<SidebarProvider breakpointBehavior="collapse" defaultOpen><SidebarState /></SidebarProvider>);
    expect(screen.getByRole("button", { name: "Collapse navigation" })).toBeTruthy();

    setCompact(true);
    fireEvent.click(screen.getByRole("button", { name: "Expand navigation" }));
    expect(screen.getByRole("button", { name: "Collapse navigation" })).toBeTruthy();

    setCompact(false);
    expect(screen.getByRole("button", { name: "Collapse navigation" })).toBeTruthy();
    setCompact(true);
    expect(screen.getByRole("button", { name: "Expand navigation" })).toBeTruthy();

    setCompact(false);
    fireEvent.click(screen.getByRole("button", { name: "Collapse navigation" }));
    setCompact(true);
    fireEvent.click(screen.getByRole("button", { name: "Expand navigation" }));
    setCompact(false);
    expect(screen.getByRole("button", { name: "Expand navigation" })).toBeTruthy();
  });
});
