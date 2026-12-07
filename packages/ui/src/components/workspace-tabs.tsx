"use client";

import {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type MouseEvent,
  type RefObject,
} from "react";
import { Button } from "#components/button";
import { DropdownContent, DropdownMenu, DropdownSeparator, DropdownTrigger } from "#components/dropdown";
import { Input } from "#components/input";
import { MenuItem } from "#components/menu-item";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "#components/popover";
import { TabItem, Tabs, TabsList, type TabsListProps } from "#components/tabs";
import { useComposedRefs } from "#system/compose-refs";
import { useIcons, type IconComponent } from "#system/icon-context";
import { PortalContainerProvider } from "#system/portal-container-context";
import { cn } from "#system/utils";
import {
  closeWorkspaceTabs,
  groupWorkspaceTabs,
  layoutWorkspaceTabs,
  moveWorkspaceTab,
  setWorkspaceTabPinned,
  type WorkspaceTab,
  type WorkspaceTabsChangeReason,
  type WorkspaceTabsState,
} from "./workspace-tabs/state";
import { useWorkspaceTabDrag } from "./workspace-tabs/use-tab-drag";

export type { WorkspaceTab, WorkspaceTabsChangeReason, WorkspaceTabsState } from "./workspace-tabs/state";

export interface WorkspaceTabsProps extends Omit<ComponentPropsWithoutRef<"div">, "defaultValue" | "onChange" | "onSelect"> {
  /** Tab IDs must be unique and non-empty. */
  state: WorkspaceTabsState;
  onChange: (next: WorkspaceTabsState, reason: WorkspaceTabsChangeReason) => void;
  onAdd?: () => void;
  onDuplicate?: (id: string) => void;
  onReload?: (id: string) => void;
}

export interface WorkspaceTabsLabels {
  tabList: string;
  search: string;
  searchPlaceholder: string;
  openTabs: string;
  noTabs: string;
  noMatches: string;
  overflow: (count: number) => string;
  add: string;
  actions: (label: string) => string;
  close: (label: string) => string;
  pinned: (label: string) => string;
  pin: string;
  unpin: string;
  moveEarlier: string;
  moveLater: string;
  duplicate: string;
  reload: string;
  closeTab: string;
  closeOthers: string;
  closeAll: string;
  moved: (label: string, position: number) => string;
}

const defaultLabels: WorkspaceTabsLabels = {
  tabList: "Workspace tabs",
  search: "Search tabs",
  searchPlaceholder: "Search by title or group",
  openTabs: "Open tabs",
  noTabs: "No open tabs",
  noMatches: "No matching tabs",
  overflow: (count) => `Search tabs, ${count} hidden`,
  add: "New tab",
  actions: (label) => `Actions for ${label}`,
  close: (label) => `Close ${label}`,
  pinned: (label) => `${label}, pinned`,
  pin: "Pin tab",
  unpin: "Unpin tab",
  moveEarlier: "Move earlier",
  moveLater: "Move later",
  duplicate: "Duplicate tab",
  reload: "Reload tab",
  closeTab: "Close tab",
  closeOthers: "Close other tabs",
  closeAll: "Close all tabs",
  moved: (label, position) => `${label} moved to position ${position}`,
};

type WorkspaceTabsContextValue = Pick<WorkspaceTabsProps, "state" | "onChange" | "onAdd" | "onDuplicate" | "onReload">;
const WorkspaceTabsContext = createContext<WorkspaceTabsContextValue | null>(null);

function useWorkspaceTabs() {
  const context = useContext(WorkspaceTabsContext);
  if (!context) throw new Error("WorkspaceTabsBar must be rendered inside WorkspaceTabs.");
  return context;
}

/** Controls the tab bar and any TabPanel children in the host layout. */
export const WorkspaceTabs = forwardRef<HTMLDivElement, WorkspaceTabsProps>(
  ({ state, onChange, onAdd, onDuplicate, onReload, children, className, ...props }, ref) => {
    const tabs = useMemo(() => groupWorkspaceTabs(state.tabs), [state.tabs]);
    const activeId = tabs.some((tab) => tab.id === state.activeId) ? state.activeId : null;
    const context = useMemo(() => ({
      state: { tabs, activeId }, onChange, onAdd, onDuplicate, onReload,
    }), [tabs, activeId, onChange, onAdd, onDuplicate, onReload]);
    const activate = useCallback((id: string) => {
      if (id !== activeId && tabs.some((tab) => tab.id === id)) onChange({ tabs, activeId: id }, "activate");
    }, [activeId, onChange, tabs]);

    return (
      <WorkspaceTabsContext.Provider value={context}>
        <Tabs {...props} ref={ref} data-slot="workspace-tabs" className={cn("min-w-0", className)}
          variant="segment" color="default" value={activeId} onValueChange={activate}>
          {children}
        </Tabs>
      </WorkspaceTabsContext.Provider>
    );
  },
);
WorkspaceTabs.displayName = "WorkspaceTabs";

export interface WorkspaceTabsBarProps extends ComponentPropsWithoutRef<"div"> {
  labels?: Partial<WorkspaceTabsLabels>;
}

type TabAction = "pin" | "earlier" | "later" | "duplicate" | "reload" | "close" | "close-others" | "close-all";
type RunTabAction = (action: TabAction, tab: WorkspaceTab, fromSearch?: boolean) => void;

function neighboringTab(tabs: readonly WorkspaceTab[], tab: WorkspaceTab, step: number) {
  const index = tabs.findIndex((candidate) => candidate.id === tab.id);
  const neighbor = tabs[index + step];
  return neighbor && Boolean(neighbor.pinned) === Boolean(tab.pinned) ? neighbor : undefined;
}

function TabMenuItems({ tab, labels, onAction }: {
  tab: WorkspaceTab;
  labels: WorkspaceTabsLabels;
  onAction: (action: TabAction) => void;
}) {
  const { state: { tabs }, onDuplicate, onReload } = useWorkspaceTabs();
  const icons = useIcons();
  const actions: { id: TabAction; label: string; icon: IconComponent; disabled?: boolean }[] = [
    { id: "pin", label: tab.pinned ? labels.unpin : labels.pin, icon: tab.pinned ? icons["pin-off"] : icons.pin },
    { id: "earlier", label: labels.moveEarlier, icon: icons["chevron-left"], disabled: !neighboringTab(tabs, tab, -1) },
    { id: "later", label: labels.moveLater, icon: icons["chevron-right"], disabled: !neighboringTab(tabs, tab, 1) },
  ];
  if (onDuplicate) actions.push({ id: "duplicate", label: labels.duplicate, icon: icons.copy });
  if (onReload) actions.push({ id: "reload", label: labels.reload, icon: icons["rotate-ccw"] });
  const closeActions: typeof actions = [
    { id: "close", label: labels.closeTab, icon: icons.x, disabled: tab.closable === false },
    {
      id: "close-others", label: labels.closeOthers, icon: icons.x,
      disabled: !tabs.some((other) => other.id !== tab.id && !other.pinned && other.closable !== false),
    },
    { id: "close-all", label: labels.closeAll, icon: icons.x, disabled: !tabs.some((other) => other.closable !== false) },
  ];

  function renderAction(action: (typeof actions)[number], index: number) {
    return <MenuItem key={action.id} index={index} label={action.label} icon={action.icon}
      disabled={action.disabled} onSelect={() => onAction(action.id)} />;
  }

  return <>
    {actions.map(renderAction)}
    <DropdownSeparator />
    {closeActions.map((action, index) => renderAction(action, actions.length + index))}
  </>;
}

function TabSearchRow({ tab, selected, labels, onSelect, onAction, inputRef }: {
  tab: WorkspaceTab;
  selected: boolean;
  labels: WorkspaceTabsLabels;
  onSelect: () => void;
  onAction: RunTabAction;
  inputRef: RefObject<HTMLInputElement | null>;
}) {
  const { check: Check, ellipsis: More, pin: Pin, x: Close } = useIcons();
  const trigger = useRef<HTMLButtonElement>(null);
  const focusTrigger = () => trigger.current?.focus({ preventScroll: true });
  const leading = tab.pinned ? <Pin size={16} className="text-fg-brand" /> : tab.leading;
  return (
    <li className="flex min-w-0 items-center rounded-lg hover:bg-hover focus-within:bg-hover">
      <button type="button" data-workspace-tab-result="" aria-current={selected || undefined}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-start focus-visible:ring-inset focus-visible:ring-1 focus-visible:ring-focus-ring"
        onClick={onSelect}>
        {leading && <span className="flex shrink-0" aria-hidden>{leading}</span>}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-body">{tab.label}</span>
          {tab.group && <span className="block truncate text-label text-fg-muted">{tab.group}</span>}
        </span>
        {tab.pinned && <span className="sr-only">{labels.pinned(tab.label)}</span>}
        {selected && <Check size={16} aria-hidden className="shrink-0" />}
      </button>
      <DropdownMenu onOpenChange={(open, details) => {
        // Move focus before an inner menu disappears so the outer popover does not repair it.
        if (!open && details.reason === "escape-key") focusTrigger();
      }}>
        <DropdownTrigger render={
          <Button ref={trigger} size="xs" variant="ghost" iconOnly aria-label={labels.actions(tab.label)}><More aria-hidden /></Button>
        } />
        <DropdownContent aria-label={labels.actions(tab.label)} side="right" sideOffset={4}
          finalFocus={() => trigger.current?.isConnected ? trigger.current : inputRef.current ?? false}>
          <TabMenuItems tab={tab} labels={labels} onAction={(action) => {
            focusTrigger();
            onAction(action, tab, true);
          }} />
        </DropdownContent>
      </DropdownMenu>
      {!tab.pinned && tab.closable !== false && (
        <Button size="xs" variant="ghost" iconOnly aria-label={labels.close(tab.label)}
          onClick={() => onAction("close", tab, true)}><Close aria-hidden /></Button>
      )}
    </li>
  );
}

type MenuAnchor = ComponentPropsWithoutRef<typeof DropdownContent>["anchor"];
type TabFocus = { before: WorkspaceTabsState; id: string | null; search: boolean; origin: Element | null; reason: WorkspaceTabsChangeReason };

export const WorkspaceTabsBar = forwardRef<HTMLDivElement, WorkspaceTabsBarProps>(
  ({ labels: labelOverrides, className, ...props }, forwardedRef) => {
    const { state, onChange, onAdd, onDuplicate, onReload } = useWorkspaceTabs();
    const { tabs, activeId } = state;
    const labels = { ...defaultLabels, ...labelOverrides };
    const moved = labels.moved;
    const { plus: Add, search: Search, pin: Pin } = useIcons();
    const bar = useRef<HTMLDivElement>(null);
    const barRef = useComposedRefs(forwardedRef, bar);
    const track = useRef<HTMLDivElement>(null);
    const searchTrigger = useRef<HTMLButtonElement>(null);
    const input = useRef<HTMLInputElement>(null);
    const pendingFocus = useRef<TabFocus | null>(null);
    const returnToTab = useRef(false);
    const [width, setWidth] = useState<number | null>(null);
    const [regularStart, setRegularStart] = useState(0);
    const [searchOpen, setSearchOpen] = useState(false);
    const [query, setQuery] = useState("");
    const [searchPanel, setSearchPanel] = useState<HTMLDivElement | null>(null);
    const [menu, setMenu] = useState<{ id: string; anchor: MenuAnchor } | null>(null);
    const [menuOpen, setMenuOpen] = useState(false);
    const [announcement, setAnnouncement] = useState("");
    const layout = layoutWorkspaceTabs(state, width, regularStart);
    const overflow = tabs.length - layout.visible.length;
    const menuTab = menu ? tabs.find((tab) => tab.id === menu.id) : undefined;
    const menuTabVisible = layout.visible.some((tab) => tab.id === menuTab?.id);
    const term = query.trim().toLocaleLowerCase();
    const matches = searchOpen ? tabs.filter((tab) => `${tab.label} ${tab.group ?? ""}`.toLocaleLowerCase().includes(term)) : [];

    useLayoutEffect(() => {
      const node = track.current;
      if (!node) return;
      const measure = () => setWidth(node.clientWidth);
      measure();
      if (typeof ResizeObserver === "undefined") return;
      const observer = new ResizeObserver(measure);
      observer.observe(node);
      return () => observer.disconnect();
    }, []);
    useLayoutEffect(() => setRegularStart(layout.regularStart), [layout.regularStart]);
    useLayoutEffect(() => {
      if (!menuTabVisible) setMenuOpen(false);
    }, [menuTabVisible]);

    const findTrigger = useCallback((id: string | null) =>
      Array.from(track.current?.querySelectorAll<HTMLButtonElement>("[data-workspace-tab-id]") ?? [])
        .find((button) => button.dataset.workspaceTabId === id), []);

    useLayoutEffect(() => {
      const request = pendingFocus.current;
      if (!request || request.before === state) return;
      pendingFocus.current = null;
      if (request.reason === "reorder") {
        const previousIndex = request.before.tabs.findIndex((tab) => tab.id === request.id);
        const index = tabs.findIndex((tab) => tab.id === request.id);
        if (index >= 0 && index !== previousIndex) setAnnouncement(moved(tabs[index].label, index + 1));
      }
      const doc = bar.current?.ownerDocument;
      const focused = doc?.activeElement;
      if (focused && focused !== request.origin && focused !== doc?.body &&
        !bar.current?.contains(focused) && !searchPanel?.contains(focused)) return;
      const target = request.search && searchOpen ? input.current
        : findTrigger(request.id) ?? findTrigger(activeId) ?? searchTrigger.current;
      target?.focus({ preventScroll: true });
    }, [activeId, findTrigger, moved, searchOpen, searchPanel, state, tabs]);

    function commit(next: WorkspaceTabsState, reason: WorkspaceTabsChangeReason, id = next.activeId, search = false) {
      if (next === state) return;
      pendingFocus.current = { before: state, id, search, reason, origin: bar.current?.ownerDocument.activeElement ?? null };
      onChange(next, reason);
    }

    function selectTab(id: string, fromSearch = false) {
      if (fromSearch) {
        returnToTab.current = true;
        setSearchOpen(false);
      }
      if (id !== activeId) commit({ tabs, activeId: id }, "activate");
    }

    function reorder(sourceId: string, targetId: string, fromSearch = false) {
      commit(moveWorkspaceTab(state, sourceId, targetId), "reorder", sourceId, fromSearch);
    }
    const dragHandlers = useWorkspaceTabDrag(reorder);

    function runAction(action: TabAction, tab: WorkspaceTab, fromSearch = false) {
      switch (action) {
        case "pin":
          commit(setWorkspaceTabPinned(state, tab), "pin", tab.id, fromSearch);
          break;
        case "earlier":
        case "later": {
          const target = neighboringTab(tabs, tab, action === "earlier" ? -1 : 1);
          if (target) reorder(tab.id, target.id, fromSearch);
          break;
        }
        case "duplicate":
          onDuplicate?.(tab.id);
          break;
        case "reload":
          onReload?.(tab.id);
          break;
        case "close":
          commit(closeWorkspaceTabs(state, [tab]), action, undefined, fromSearch);
          break;
        case "close-others":
          commit(closeWorkspaceTabs(state, tabs.filter((item) => item.id !== tab.id && !item.pinned), tab.id), action, undefined, fromSearch);
          break;
        case "close-all":
          commit(closeWorkspaceTabs(state, tabs), action, undefined, fromSearch);
          break;
      }
    }

    function openMenu(id: string, anchor: MenuAnchor) {
      setSearchOpen(false);
      setMenu({ id, anchor });
      setMenuOpen(true);
    }

    function openContextMenu(event: MouseEvent<HTMLButtonElement>, id: string) {
      event.preventDefault();
      const { currentTarget, clientX, clientY } = event;
      const anchor = clientX || clientY ? {
        getBoundingClientRect: () => DOMRect.fromRect({ x: clientX, y: clientY }),
        contextElement: currentTarget,
      } : currentTarget;
      openMenu(id, anchor);
    }

    const onTabKeyDown: NonNullable<TabsListProps["onKeyDown"]> = (event) => {
      if (event.defaultPrevented || event.nativeEvent.isComposing) return;
      const target = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-workspace-tab-id]");
      const tab = tabs.find((item) => item.id === target?.dataset.workspaceTabId);
      if (!target || !tab) return;
      if (event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey)) {
        event.preventDefault();
        event.preventBaseUIHandler();
        openMenu(tab.id, target);
        return;
      }
      if (event.key === "Delete" && !tab.pinned && tab.closable !== false) {
        event.preventDefault();
        runAction("close", tab);
        return;
      }
      if (event.ctrlKey || event.metaKey || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      const step = (event.key === "ArrowRight" ? 1 : -1) * (getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1);
      if (event.altKey && event.shiftKey && event.key.startsWith("Arrow")) {
        event.preventDefault();
        event.preventBaseUIHandler();
        runAction(step < 0 ? "earlier" : "later", tab);
        return;
      }
      if (event.altKey || event.shiftKey) return;
      event.preventDefault();
      event.preventBaseUIHandler();
      const index = tabs.indexOf(tab);
      const next = event.key === "Home" ? tabs[0] : event.key === "End" ? tabs.at(-1)
        : tabs[(index + step + tabs.length) % tabs.length];
      if (next?.id === activeId) findTrigger(activeId)?.focus({ preventScroll: true });
      else if (next) selectTab(next.id);
    };

    return (
      <div {...props} ref={barRef} data-slot="workspace-tabs-bar"
        className={cn("grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-1 px-1 py-1", className)}>
        <Popover open={searchOpen} onOpenChange={(open) => {
          if (open) {
            setQuery("");
            returnToTab.current = false;
            setMenuOpen(false);
          }
          setSearchOpen(open);
        }}>
          <PopoverTrigger render={
            <Button ref={searchTrigger} size="sm" variant="ghost" iconOnly className="relative"
              aria-label={overflow ? labels.overflow(overflow) : labels.search}>
              <Search aria-hidden />
              {overflow > 0 && <span aria-hidden
                className="pointer-events-none absolute end-0.5 top-0.5 size-1.5 rounded-full bg-brand" />}
            </Button>
          } />
          <PopoverContent ref={setSearchPanel} align="start" sideOffset={4} className="w-80 max-w-[calc(100vw-1.5rem)] p-2"
            initialFocus={(interaction) => interaction === "touch" ? false : input.current}
            finalFocus={() => (returnToTab.current ? findTrigger(activeId) : undefined) ?? searchTrigger.current}>
            <PopoverTitle className="sr-only">{labels.search}</PopoverTitle>
            <Input ref={input} aria-label={labels.search} placeholder={labels.searchPlaceholder} value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return;
                if (event.key === "Enter" && matches[0]) {
                  event.preventDefault();
                  selectTab(matches[0].id, true);
                }
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  searchPanel?.querySelector<HTMLButtonElement>("[data-workspace-tab-result]")?.focus();
                }
              }} />
            <PortalContainerProvider value={searchPanel}>
              {matches.length ? (
                <ul aria-label={labels.openTabs} className="mt-2 max-h-80 overflow-y-auto">
                  {matches.map((tab) => <TabSearchRow key={tab.id} tab={tab} selected={tab.id === activeId} labels={labels}
                    onSelect={() => selectTab(tab.id, true)} onAction={runAction} inputRef={input} />)}
                </ul>
              ) : <p role="status" className="p-2 text-body text-fg-muted">{tabs.length ? labels.noMatches : labels.noTabs}</p>}
            </PortalContainerProvider>
          </PopoverContent>
        </Popover>

        <div ref={track} data-slot="workspace-tabs-track" className="min-w-0 overflow-clip">
          <TabsList aria-label={labels.tabList} activationMode="manual" showFocusIndicator={false} onKeyDown={onTabKeyDown}
            className="isolate m-0 w-max max-w-none overflow-visible p-0" {...dragHandlers}>
            {layout.visible.map((tab) => (
              <TabItem key={tab.id} value={tab.id} label={tab.label} title={tab.label}
                leading={tab.pinned ? <Pin aria-hidden size={16} className="shrink-0" /> : tab.leading}
                data-workspace-tab-id={tab.id} data-pinned={tab.pinned || undefined}
                aria-label={tab.pinned ? labels.pinned(tab.label) : undefined}
                aria-haspopup="menu" aria-expanded={menuOpen && menuTab?.id === tab.id}
                aria-keyshortcuts="Shift+F10 Alt+Shift+ArrowLeft Alt+Shift+ArrowRight"
                closeLabel={labels.close(tab.label)}
                closeVisibility={tab.pinned || tab.closable === false ? "hidden" : "always"}
                onClose={() => runAction("close", tab)}
                onContextMenu={(event) => openContextMenu(event, tab.id)}
                wrapperClassName="shrink-0 max-w-none" wrapperStyle={{ width: layout.tabWidth }}
                className="touch-pan-y gap-1.5 px-2 data-[dragging]:opacity-60 data-[drop-target]:bg-active" />
            ))}
          </TabsList>
        </div>

        {onAdd && <Button size="sm" variant="ghost" iconOnly aria-label={labels.add}
          onClick={onAdd}><Add aria-hidden /></Button>}
        <span className="sr-only" role="status">{announcement}</span>

        <DropdownMenu open={menuOpen && menuTabVisible} onOpenChange={(open, details) => {
          // Keep explicitly opened menus available when the pointer leaves the popup.
          if (!open && details.reason === "trigger-hover") {
            details.cancel();
            return;
          }
          setMenuOpen(open);
        }}>
          <DropdownContent aria-label={menuTab ? labels.actions(menuTab.label) : labels.tabList}
            anchor={menu?.anchor} positionMethod="fixed" sideOffset={3}
            finalFocus={() => findTrigger(activeId) ?? searchTrigger.current}>
            {menuTab && <TabMenuItems tab={menuTab} labels={labels} onAction={(action) => runAction(action, menuTab)} />}
          </DropdownContent>
        </DropdownMenu>
      </div>
    );
  },
);
WorkspaceTabsBar.displayName = "WorkspaceTabsBar";
