import type { ReactNode } from "react";

export interface WorkspaceTab {
  id: string;
  label: string;
  group?: string;
  leading?: ReactNode;
  pinned?: boolean;
  closable?: boolean;
}

export interface WorkspaceTabsState {
  tabs: readonly WorkspaceTab[];
  activeId: string | null;
}

export type WorkspaceTabsChangeReason = "activate" | "pin" | "reorder" | "close" | "close-others" | "close-all";

const minimumWidth = 120;
const preferredWidth = 232;
const gap = 2;

export function groupWorkspaceTabs(tabs: readonly WorkspaceTab[]) {
  return [...tabs.filter((tab) => tab.pinned), ...tabs.filter((tab) => !tab.pinned)];
}

/** Keep the active tab in view while changing the visible window as little as possible. */
export function layoutWorkspaceTabs(state: WorkspaceTabsState, width: number | null, previousStart: number) {
  const { tabs, activeId } = state;
  const capacity = width === null
    ? tabs.length
    : width > 0 ? Math.min(tabs.length, Math.max(1, Math.floor((width + gap) / (minimumWidth + gap)))) : 0;
  const pinnedCount = tabs.filter((tab) => tab.pinned).length;
  const activeIndex = tabs.findIndex((tab) => tab.id === activeId);
  const activeIsRegular = activeIndex >= pinnedCount;
  const visiblePinnedCount = Math.min(pinnedCount, Math.max(0, capacity - Number(activeIsRegular)));
  const pinnedStart = activeIsRegular ? 0 : Math.max(0, activeIndex - visiblePinnedCount + 1);
  const regularCount = capacity - visiblePinnedCount;
  const regularIndex = activeIndex - pinnedCount;
  let regularStart = Math.min(previousStart, tabs.length - pinnedCount - regularCount);
  if (activeIsRegular && regularCount > 0) {
    regularStart = Math.max(regularIndex - regularCount + 1, Math.min(regularStart, regularIndex));
  }
  const visible = [
    ...tabs.slice(pinnedStart, pinnedStart + visiblePinnedCount),
    ...tabs.slice(pinnedCount + regularStart, pinnedCount + regularStart + regularCount),
  ];
  const available = width === null ? capacity * (preferredWidth + gap) : Math.floor(width) - (capacity - 1) * gap;
  return { visible, regularStart, tabWidth: capacity ? Math.min(preferredWidth, Math.floor(available / capacity)) : 0 };
}

export function setWorkspaceTabPinned(state: WorkspaceTabsState, target: WorkspaceTab) {
  const tabs = state.tabs.filter((tab) => tab.id !== target.id);
  const boundary = tabs.filter((tab) => tab.pinned).length;
  tabs.splice(boundary, 0, { ...target, pinned: !target.pinned });
  return { ...state, tabs };
}

export function moveWorkspaceTab(state: WorkspaceTabsState, sourceId: string, targetId: string) {
  const source = state.tabs.findIndex((tab) => tab.id === sourceId);
  const target = state.tabs.findIndex((tab) => tab.id === targetId);
  if (source < 0 || target < 0 || source === target ||
    Boolean(state.tabs[source].pinned) !== Boolean(state.tabs[target].pinned)) return state;
  const tabs = [...state.tabs];
  const [moved] = tabs.splice(source, 1);
  tabs.splice(target, 0, moved);
  return { ...state, tabs };
}

export function closeWorkspaceTabs(
  state: WorkspaceTabsState,
  candidates: readonly WorkspaceTab[],
  preferredId?: string,
) {
  const ids = new Set(candidates.filter((tab) => tab.closable !== false).map((tab) => tab.id));
  if (!ids.size) return state;
  const tabs = state.tabs.filter((tab) => !ids.has(tab.id));
  if (state.activeId === null || !ids.has(state.activeId)) return { ...state, tabs };
  const index = state.tabs.findIndex((tab) => tab.id === state.activeId);
  const next = tabs.find((tab) => tab.id === preferredId)
    ?? state.tabs.slice(index + 1).find((tab) => !ids.has(tab.id))
    ?? state.tabs.slice(0, index).reverse().find((tab) => !ids.has(tab.id));
  return { tabs, activeId: next?.id ?? null };
}
