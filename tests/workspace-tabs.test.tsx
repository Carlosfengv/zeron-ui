// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { TabPanel } from "../packages/ui/src/components/tabs";
import { WorkspaceTabs, WorkspaceTabsBar, type WorkspaceTabsState } from "../packages/ui/src/components/workspace-tabs";
import { closeWorkspaceTabs, layoutWorkspaceTabs, moveWorkspaceTab } from "../packages/ui/src/components/workspace-tabs/state";

const tabs = [
  { id: "home", label: "Home", pinned: true, closable: false },
  { id: "models", label: "Models", group: "Connect" },
  { id: "mcp", label: "MCP", group: "Connect" },
  { id: "traces", label: "Traces", group: "Eval" },
];

let width = 720;
beforeEach(() => {
  width = 720;
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(function (this: HTMLElement) {
    return this.dataset.slot === "workspace-tabs-track" ? width : 0;
  });
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: false, addEventListener() {}, removeEventListener() {} })));
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

function Demo({ initialId = "models" }: { initialId?: string | null }) {
  const [state, setState] = useState<WorkspaceTabsState>({ tabs, activeId: initialId });
  return <WorkspaceTabs state={state} onChange={setState}>
    <WorkspaceTabsBar />
    {state.tabs.map((tab) => (
      <TabPanel key={tab.id} value={tab.id} keepMounted>
        <input aria-label={`${tab.label} draft`} />
      </TabPanel>
    ))}
  </WorkspaceTabs>;
}

it("reserves room for the active regular tab when pinned tabs overflow", () => {
  const state = { tabs: [{ id: "start", label: "Start", pinned: true }, ...tabs], activeId: "traces" };
  const layout = layoutWorkspaceTabs(state, 246, 0);
  expect(layout.visible.map((tab) => tab.id)).toEqual(["start", "traces"]);
  expect(layout.tabWidth).toBe(122);
  const narrow = layoutWorkspaceTabs(state, 83, layout.regularStart);
  expect(narrow.visible.map((tab) => tab.id)).toEqual(["traces"]);
  expect(narrow.tabWidth).toBe(83);
});

it("reorders within a group and preserves protected tabs when closing all", () => {
  const state = { tabs, activeId: "models" };
  expect(moveWorkspaceTab(state, "models", "home")).toBe(state);
  expect(moveWorkspaceTab(state, "models", "traces").tabs.map((tab) => tab.id))
    .toEqual(["home", "mcp", "traces", "models"]);
  expect(closeWorkspaceTabs(state, [tabs[1]]).activeId).toBe("mcp");
  expect(closeWorkspaceTabs({ tabs, activeId: "traces" }, [tabs[3]]).activeId).toBe("mcp");
  expect(closeWorkspaceTabs(state, tabs)).toEqual({ tabs: [tabs[0]], activeId: "home" });
});

it("selects a hidden tab by group search and keeps the draft in its panel", async () => {
  width = 160;
  render(<Demo />);
  expect(screen.queryByRole("tab", { name: "Traces" })).toBeNull();
  fireEvent.change(screen.getByRole("textbox", { name: "Models draft" }), { target: { value: "saved draft" } });
  fireEvent.click(screen.getByRole("button", { name: /Search tabs/ }));
  const input = await screen.findByRole("textbox", { name: "Search tabs" });
  fireEvent.change(input, { target: { value: "eval" } });
  fireEvent.keyDown(input, { key: "Enter", isComposing: true });
  expect(screen.getByRole("tab", { name: "Models" }).getAttribute("aria-selected")).toBe("true");
  fireEvent.keyDown(input, { key: "Enter" });
  const selected = await screen.findByRole("tab", { name: "Traces", selected: true });
  await waitFor(() => expect(document.activeElement).toBe(selected));
  fireEvent.keyDown(selected, { key: "Home" });
  fireEvent.keyDown(await screen.findByRole("tab", { name: "Home, pinned", selected: true }), { key: "ArrowRight" });
  const draft = await screen.findByRole<HTMLInputElement>("textbox", { name: "Models draft" });
  expect(draft.value).toBe("saved draft");
});

it("sends close and reorder requests without silently updating a controlled host", () => {
  const onChange = vi.fn();
  const state = { tabs, activeId: "models" };
  render(<WorkspaceTabs state={state} onChange={onChange}><WorkspaceTabsBar /></WorkspaceTabs>);
  fireEvent.keyDown(screen.getByRole("tab", { name: "Models" }), { key: "ArrowRight", altKey: true, shiftKey: true });
  expect(onChange).toHaveBeenLastCalledWith({ tabs: [tabs[0], tabs[2], tabs[1], tabs[3]], activeId: "models" }, "reorder");
  fireEvent.click(screen.getByRole("button", { name: "Close Models" }));
  expect(onChange).toHaveBeenLastCalledWith({ tabs: [tabs[0], tabs[2], tabs[3]], activeId: "mcp" }, "close");
  expect(screen.getByRole("tab", { name: "Models", selected: true })).toBeTruthy();
});

it("dismisses only the nested actions menu on Escape", async () => {
  render(<Demo />);
  fireEvent.click(screen.getByRole("button", { name: /Search tabs/ }));
  const dialog = await screen.findByRole("dialog");
  const more = within(dialog).getByRole("button", { name: "Actions for Models" });
  fireEvent.click(more);
  const menu = await within(dialog).findByRole("menu", { name: "Actions for Models" });
  fireEvent.keyDown(menu, { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  expect(screen.getByRole("dialog")).toBe(dialog);
  await waitFor(() => expect(document.activeElement).toBe(more));
});

it("preserves a controlled null selection even when tabs are available", () => {
  render(<Demo initialId={null} />);
  expect(screen.getAllByRole("tab")).toHaveLength(tabs.length);
  expect(screen.queryByRole("tab", { selected: true })).toBeNull();
});
