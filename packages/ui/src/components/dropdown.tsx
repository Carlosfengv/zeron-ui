"use client";

import {
  useRef,
  useState,
  useEffect,
  useLayoutEffect,
  useCallback,
  useMemo,
  createContext,
  useContext,
  forwardRef,
  type ReactNode,
  type HTMLAttributes,
  type ComponentProps,
} from "react";
import { motion, AnimatePresence, MotionConfigContext, useReducedMotion } from "motion/react";
import { Menu } from "@base-ui/react/menu";
import type { MenuTriggerProps } from "@base-ui/react/menu";
import {
  DropdownContext,
  useDropdown,
  useDropdownMaybe,
  type DropdownContextValue,
  type MenuItemRenderOptions,
} from "#components/menu-item";
import { cn } from "#system/utils";
import { spring, exitFallbackMs } from "#system/springs";
import { useProximityHover, type ItemRect } from "#hooks/use-proximity-hover";
import { Elevated } from "#system/elevated";
import { usePortalContainer } from "#system/portal-container-context";
import { useComposedRefs } from "#system/compose-refs";

// ---------------------------------------------------------------------------
// Panel context — shared by the inline Dropdown and the popup DropdownContent.
//
// The context object itself lives in menu-item.tsx so MenuItem resolves
// whichever dropdown provider actually wraps it, even when dropdowns built
// on different primitives render side by side. Re-exported here so the
// public dropdown API is unchanged.
// ---------------------------------------------------------------------------

export { useDropdown, useDropdownMaybe };
export type { DropdownContextValue, MenuItemRenderOptions };

// ---------------------------------------------------------------------------
// Dropdown (inline panel)
//
// An always-rendered panel — no trigger, positioning, or dismissal. Because it
// sits statically in the page it does NOT claim popup menu semantics: the
// container is a plain role="group" (pass `aria-label` to name it). The real
// role="menu" lives on the popup DropdownContent below, which Base UI wires to
// a trigger. Consumers who hand-roll a trigger around the inline panel get
// grouping semantics rather than a falsely-announced popup menu.
// ---------------------------------------------------------------------------

interface DropdownProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  checkedIndex?: number;
}

function useDropdownReducedMotion() {
  const preference = useReducedMotion();
  return useContext(MotionConfigContext).reducedMotion === "always" || preference;
}

const rowSelector = "[data-menu-auto], [data-proximity-index][role^=menuitem]";

function getPanelItems(panel: HTMLElement) {
  return Array.from(panel.querySelectorAll<HTMLElement>(rowSelector))
    .filter(item => item.closest("[data-menu-panel]") === panel);
}

function isEnabled(item: HTMLElement) {
  return item.getAttribute("aria-disabled") !== "true" && !item.closest("[hidden], [inert]");
}

// Read committed DOM order so fragments, wrappers and conditional rows work
// without walking or cloning the consumer's React children.
function useMenuOrder(panel: HTMLDivElement | null, children: ReactNode, remeasure: () => void) {
  const previousRows = useRef<HTMLElement[]>([]);
  const [order, setOrder] = useState(() => ({
    autoIndices: new Map<string, number>(),
    enabled: [] as number[],
  }));

  useLayoutEffect(() => {
    if (!panel) {
      previousRows.current = [];
      return;
    }

    const sync = () => {
      const items = getPanelItems(panel);
      // Keyed moves can keep both row refs and the panel size unchanged.
      if (items.length !== previousRows.current.length || items.some((item, i) => item !== previousRows.current[i])) {
        previousRows.current = items;
        remeasure();
      }
      const reserved = new Set(items.filter(item => !item.dataset.menuAuto)
        .map(item => Number(item.dataset.proximityIndex)));
      const autoIndices = new Map<string, number>();
      const enabled: number[] = [];
      let next = 0;
      for (const item of items) {
        const id = item.dataset.menuAuto;
        let index = Number(item.dataset.proximityIndex);
        if (id) {
          while (reserved.has(next)) next++;
          index = next++;
          autoIndices.set(id, index);
        }
        if (isEnabled(item)) enabled.push(index);
      }
      setOrder(previous => {
        if (previous.enabled.length === enabled.length &&
            previous.enabled.every((value, i) => value === enabled[i]) &&
            previous.autoIndices.size === autoIndices.size &&
            [...autoIndices].every(([id, index]) => previous.autoIndices.get(id) === index)) {
          return previous;
        }
        return { autoIndices, enabled };
      });
    };
    sync();
    const observer = new MutationObserver(records => {
      // Ignore animation layers and changes to text or icons inside a row.
      if (records.some(record => record.type === "attributes" ||
        [...record.addedNodes, ...record.removedNodes].some(node =>
          node instanceof Element && (node.matches(rowSelector) || node.querySelector(rowSelector))
        )
      )) sync();
    });
    observer.observe(panel, {
      subtree: true, childList: true,
      attributeFilter: ["hidden", "inert", "aria-disabled", "data-proximity-index", "data-menu-auto"],
    });
    return () => observer.disconnect();
  }, [panel, children, remeasure]);
  return order;
}

function navigatePanel(event: React.KeyboardEvent<HTMLDivElement> & { preventBaseUIHandler?: () => void }, popup = false) {
  if (event.defaultPrevented || event.nativeEvent.isComposing || event.keyCode === 229) return;
  if (!["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
  const panel = event.currentTarget;
  // Leave submenu arrows and ordinary popup navigation to Base UI. Its
  // default roving list includes disabled rows, even while an action is busy.
  if (popup && (event.key === "ArrowLeft" || event.key === "ArrowRight")) return;
  const rows = getPanelItems(panel);
  const items = rows.filter(isEnabled);
  if (popup && rows.length === items.length) return;
  const current = items.indexOf(event.target as HTMLElement);
  if (current < 0) return;
  event.preventDefault();
  event.preventBaseUIHandler?.();
  const forward = event.key === "ArrowDown" || event.key === "ArrowRight";
  const next = event.key === "Home" ? 0
    : event.key === "End" ? items.length - 1
    : (current + (forward ? 1 : -1) + items.length) % items.length;
  items[next]?.focus();
}

type HoverState = ReturnType<typeof useProximityHover>;

function MenuHighlights({
  hover, activeIndex, focusedIndex, checkedIndex, reduceMotion,
}: {
  hover: HoverState;
  activeIndex: number | null;
  focusedIndex: number | null;
  checkedIndex?: number;
  reduceMotion: boolean | null;
}) {
  const { isMeasured, itemRects, sessionRef } = hover;
  if (!isMeasured) return null;
  const checked = checkedIndex == null ? undefined : itemRects[checkedIndex];
  const active = activeIndex == null ? undefined : itemRects[activeIndex];
  const focus = focusedIndex == null ? undefined : itemRects[focusedIndex];

  // Size comes from the new row immediately. Animate only transform and opacity.
  const layer = (kind: "checked" | "active" | "focus", rect: ItemRect | undefined, className: string) => {
    const start = kind === "active" ? checked ?? rect : rect;
    const transition = kind === "checked" ? spring.moderate : spring.fast;
    return (
      <AnimatePresence>
        {rect && start && (
          <motion.div
            key={kind === "active" ? sessionRef.current : kind}
            data-slot={`dropdown-${kind}`}
            aria-hidden="true"
            className={cn("pointer-events-none absolute left-0 top-0 rounded-concentric", className)}
            style={{ width: rect.width, height: rect.height }}
            initial={reduceMotion || kind !== "active" ? false : { opacity: 0, x: start.left, y: start.top }}
            animate={{ opacity: 1, x: rect.left, y: rect.top }}
            exit={{ opacity: 0, transition: reduceMotion ? { duration: 0 } : transition.exit }}
            transition={reduceMotion ? { duration: 0 } : transition}
          />
        )}
      </AnimatePresence>
    );
  };
  return (
    <>
      {layer("checked", checked, "bg-selection")}
      {layer("active", active, "bg-hover")}
      {layer("focus", focus, "z-raised outline outline-2 outline-focus-ring outline-offset-2")}
    </>
  );
}

const Dropdown = forwardRef<HTMLDivElement, DropdownProps>(
  ({
    children, checkedIndex, className, onMouseEnter, onMouseMove, onMouseLeave,
    onFocus, onBlur, onKeyDown, ...props
  }, ref) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const [panel, setPanel] = useState<HTMLDivElement | null>(null);
    const panelRef = useComposedRefs(ref, containerRef, setPanel);
    const reduceMotion = useDropdownReducedMotion();
    const hover = useProximityHover(containerRef);
    const { autoIndices, enabled } = useMenuOrder(panel, children, hover.remeasure);
    const { handlers, registerItem, setActiveIndex } = hover;
    const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
    const [currentIndex, setCurrentIndex] = useState<number | null>(null);
    const tabStopIndex = !panel ? undefined : currentIndex !== null && enabled.includes(currentIndex)
      ? currentIndex
      : checkedIndex != null && enabled.includes(checkedIndex) ? checkedIndex : enabled[0] ?? null;
    const activeIndex = hover.activeIndex !== null && enabled.includes(hover.activeIndex) ? hover.activeIndex : null;

    return (
      <DropdownContext.Provider value={{ registerItem, activeIndex, checkedIndex, tabStopIndex, autoIndices }}>
        <Elevated
          role="group"
          {...props}
          data-menu-panel=""
          surface="floating"
          shadow="floating"
          ref={panelRef}
          onMouseEnter={(e) => {
            onMouseEnter?.(e);
            if (!e.defaultPrevented) handlers.onMouseEnter();
          }}
          onMouseMove={(e) => {
            onMouseMove?.(e);
            if (!e.defaultPrevented && e.currentTarget.contains(e.target as Node)) handlers.onMouseMove(e);
          }}
          onMouseLeave={(e) => {
            onMouseLeave?.(e);
            handlers.onMouseLeave();
          }}
          onFocus={(e) => {
            onFocus?.(e);
            if (e.defaultPrevented || e.target.closest("[data-menu-panel]") !== e.currentTarget) return;
            const index = e.target.closest<HTMLElement>("[data-proximity-index]")?.dataset.proximityIndex;
            if (index == null) return;
            setCurrentIndex(Number(index));
            setActiveIndex(Number(index));
            setFocusedIndex(e.target.matches(":focus-visible") ? Number(index) : null);
          }}
          onBlur={(e) => {
            onBlur?.(e);
            if (e.currentTarget.contains(e.relatedTarget as Node)) return;
            setCurrentIndex(null);
            setFocusedIndex(null);
            setActiveIndex(null);
          }}
          onKeyDown={(e) => {
            onKeyDown?.(e);
            navigatePanel(e);
          }}
          className={cn(
            "concentric-xl relative flex flex-col gap-0.5 w-72 max-w-full rounded-xl p-1 select-none",
            className
          )}
        >
          <MenuHighlights hover={hover} activeIndex={activeIndex} focusedIndex={focusedIndex} checkedIndex={checkedIndex} reduceMotion={reduceMotion} />
          {children}
        </Elevated>
      </DropdownContext.Provider>
    );
  }
);

Dropdown.displayName = "Dropdown";

// ---------------------------------------------------------------------------
// DropdownMenu (popup root)
//
// Built on Base UI's Menu primitive, which owns the trigger wiring,
// positioning (collision flipping, anchor tracking), dismissal (outside
// press, focus-out, Escape), roving highlight, typeahead, and close-on-select.
// This layer keeps the proximity-hover overlays and the
// spring open/close animation (via actionsRef deferred unmount) — the same
// verified pattern as select.tsx.
// ---------------------------------------------------------------------------

interface DropdownMenuActions {
  unmount: () => void;
  close: () => void;
}

interface DropdownMenuContextValue {
  open: boolean;
  actionsRef: React.RefObject<DropdownMenuActions | null>;
}

const DropdownMenuContext = createContext<DropdownMenuContextValue | null>(null);

function useDropdownMenuContext() {
  const ctx = useContext(DropdownMenuContext);
  if (!ctx)
    throw new Error(
      "DropdownMenu compound components must be inside <DropdownMenu>"
    );
  return ctx;
}

interface DropdownMenuProps {
  children: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean, details: Menu.Root.ChangeEventDetails) => void;
  disabled?: boolean;
}

function DropdownMenu({
  children,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  disabled = false,
}: DropdownMenuProps) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const open = openProp !== undefined ? openProp : internalOpen;
  const actionsRef = useRef<DropdownMenuActions | null>(null);

  const handleOpenChange = useCallback(
    (next: boolean, details: Menu.Root.ChangeEventDetails) => {
      onOpenChange?.(next, details);
      if (openProp === undefined && !details.isCanceled) setInternalOpen(next);
    },
    [openProp, onOpenChange]
  );

  const ctx = useMemo(() => ({ open, actionsRef }), [open]);

  return (
    <DropdownMenuContext.Provider value={ctx}>
      <Menu.Root
        open={open}
        onOpenChange={handleOpenChange}
        actionsRef={actionsRef}
        disabled={disabled}
        // Non-modal: the page keeps scrolling and the Positioner tracks the
        // anchor, so the popup follows its trigger instead of detaching.
        modal={false}
      >
        {children}
      </Menu.Root>
    </DropdownMenuContext.Provider>
  );
}

DropdownMenu.displayName = "DropdownMenu";

// ---------------------------------------------------------------------------
// DropdownTrigger
//
// Base UI's Menu.Trigger, re-exported under the library name. Composes via
// the `render` prop, so any element can be the trigger:
//
//   <DropdownTrigger render={<Button variant="secondary">Open</Button>} />
// ---------------------------------------------------------------------------

type DropdownTriggerProps = MenuTriggerProps;

const DropdownTrigger = Menu.Trigger;

// ---------------------------------------------------------------------------
// DropdownContent (popup panel)
//
// Portal > Positioner > Popup carrying the exact inline-panel visuals:
// Elevated surface, proximity-hover overlays, animated selected background,
// and animated focus ring. Children are wrapped in a Menu.RadioGroup so
// radio-style MenuItems (boolean `checked`) get correct aria-checked from
// `checkedIndex`.
// ---------------------------------------------------------------------------

type MenuPositionerProps = ComponentProps<typeof Menu.Positioner>;

interface DropdownContentProps
  extends Omit<
    ComponentProps<typeof Menu.Popup>,
    "children" | "className" | "render"
  > {
  children: ReactNode;
  className?: string;
  /** Index of the checked item. Drives the animated selected background and
   *  the radio-group value announced to assistive tech. */
  checkedIndex?: number;
  side?: MenuPositionerProps["side"];
  align?: MenuPositionerProps["align"];
  anchor?: MenuPositionerProps["anchor"];
  positionMethod?: MenuPositionerProps["positionMethod"];
  sideOffset?: number;
  alignOffset?: number;
}

const DropdownContent = forwardRef<HTMLDivElement, DropdownContentProps>(
  (
    {
      className,
      children,
      checkedIndex,
      side = "bottom",
      align = "start",
      anchor,
      positionMethod,
      sideOffset = 6,
      alignOffset = 0,
      onMouseEnter, onMouseMove, onMouseLeave, onFocus, onBlur, onKeyDown,
      ...popupProps
    },
    ref
  ) => {
    const { open, actionsRef } = useDropdownMenuContext();
    const portalContainer = usePortalContainer();
    const containerRef = useRef<HTMLDivElement>(null);
    const [panel, setPanel] = useState<HTMLDivElement | null>(null);
    const popupRef = useComposedRefs(ref, containerRef, setPanel);
    const reduceMotion = useDropdownReducedMotion();
    const openRef = useRef(open);
    openRef.current = open;

    const hover = useProximityHover(containerRef);
    const { setActiveIndex, handlers, registerItem, remeasure } = hover;
    const { autoIndices, enabled } = useMenuOrder(panel, children, remeasure);
    const activeIndex = hover.activeIndex !== null && enabled.includes(hover.activeIndex) ? hover.activeIndex : null;

    const [focusedIndex, setFocusedIndex] = useState<number | null>(null);

    // Release Base UI's deferred unmount once the exit tween has played.
    // onAnimationComplete on the motion.div is the primary signal; this
    // timeout is a fallback for throttled/background tabs where rAF-driven
    // animation callbacks can stall. The popup exits with spring.moderate, so the
    // fallback tracks that tier's exit duration plus a safety buffer.
    useEffect(() => {
      if (open || !panel) return;
      if (reduceMotion) {
        actionsRef.current?.unmount();
        return;
      }
      const id = setTimeout(
        () => actionsRef.current?.unmount(),
        exitFallbackMs(spring.moderate)
      );
      return () => clearTimeout(id);
    }, [open, panel, actionsRef, reduceMotion]);

    // Registration and opening share the hook's coalesced measurement pass.
    // It retries boxless items, so a second, independent double-rAF pass is
    // unnecessary and would compete with the first visible animation frames.
    useEffect(() => {
      if (!open) return;
      remeasure();
    }, [open, remeasure]);

    const renderPopup = useCallback(
      (renderProps: React.ComponentPropsWithRef<"div">, state: Menu.Popup.State) => {
        const horizontal = state.side === "left" || state.side === "right" || state.side.startsWith("inline-");
        const offset = state.side === "top" || state.side === "left" || state.side === "inline-start" ? 4 : -4;
        const axis = horizontal ? "X" : "Y";
        const closed = { opacity: 0, transform: `translate${axis}(${offset}px) scale${axis}(0.96)` };
        const shown = { opacity: 1, transform: `translate${axis}(0px) scale${axis}(1)` };
        return (
          <motion.div
            initial={reduceMotion ? false : closed}
            animate={reduceMotion ? { opacity: state.open ? 1 : 0 } :
              state.open && state.transitionStatus !== "starting" ? shown : closed}
            transition={reduceMotion ? { duration: 0 } : state.open ? spring.moderate : spring.moderate.exit}
            style={{ transformOrigin: "var(--transform-origin)" }}
            onAnimationComplete={() => {
              if (!openRef.current) actionsRef.current?.unmount();
            }}
          >
            <Elevated {...renderProps} surface="floating" shadow="floating" />
          </motion.div>
        );
      },
      [actionsRef, reduceMotion]
    );

    // Inside the popup, Base UI's Menu.Item / Menu.RadioItem own the role,
    // aria-checked, tabIndex, roving highlight, typeahead, and Enter/Space/
    // click activation (activation synthesizes a click, so the row div's
    // onClick also fires for keyboard). The render div carries the Fluid
    // Functionalism visuals and the proximity-hover registration.
    const renderMenuItem = useCallback(
      ({
        radio,
        value,
        disabled,
        label,
        closeOnClick,
        onClick,
        element,
        children,
      }: MenuItemRenderOptions) =>
        radio ? (
          <Menu.RadioItem
            value={value}
            disabled={disabled}
            label={label}
            closeOnClick={closeOnClick}
            onClick={onClick}
            render={element}
          >
            {children}
          </Menu.RadioItem>
        ) : (
          <Menu.Item
            disabled={disabled}
            label={label}
            closeOnClick={closeOnClick}
            onClick={onClick}
            render={element}
          >
            {children}
          </Menu.Item>
        ),
      []
    );

    const contentCtx = useMemo(
      () => ({
        registerItem,
        activeIndex,
        checkedIndex,
        autoIndices,
        inMenu: true,
        renderMenuItem,
      }),
      [registerItem, activeIndex, checkedIndex, autoIndices, renderMenuItem]
    );

    return (
      <Menu.Portal container={portalContainer ?? undefined}>
        <Menu.Positioner
          anchor={anchor}
          positionMethod={positionMethod}
          side={side}
          align={align}
          sideOffset={sideOffset}
          alignOffset={alignOffset}
          className="z-popover outline-none"
        >
            <DropdownContext.Provider value={contentCtx}>
              <Menu.Popup
                {...popupProps}
                data-menu-panel=""
                ref={popupRef}
                render={renderPopup}
                onKeyDown={(e) => {
                  onKeyDown?.(e);
                  if (e.defaultPrevented || e.nativeEvent.isComposing || e.keyCode === 229) {
                    e.preventBaseUIHandler();
                    return;
                  }
                  navigatePanel(e, true);
                }}
                onMouseEnter={(e) => {
                  onMouseEnter?.(e);
                  if (e.defaultPrevented) return;
                  handlers.onMouseEnter();
                  setFocusedIndex(null);
                }}
                onMouseMove={(e) => {
                  onMouseMove?.(e);
                  if (e.defaultPrevented) return;
                  // React events from a submenu portal bubble through the
                  // parent menu's component tree even though the pointer is
                  // no longer inside this popup in the DOM. Do not resolve a
                  // parent-menu proximity target from that child popup's
                  // coordinates, otherwise its rows can highlight the
                  // nearest unrelated parent item.
                  if (!containerRef.current?.contains(e.target as Node)) {
                    handlers.onMouseLeave();
                    return;
                  }
                  handlers.onMouseMove(e);
                }}
                onMouseLeave={(e) => {
                  onMouseLeave?.(e);
                  handlers.onMouseLeave();
                }}
                onFocus={(e) => {
                  // Opening with ArrowDown or ArrowUp may target a disabled
                  // first or last row before the popup receives any keydown.
                  if (e.target.matches('[aria-disabled="true"]') && e.currentTarget.contains(e.target)) {
                    const rows = getPanelItems(e.currentTarget);
                    const next = rows.at(-1) === e.target ? rows.reverse().find(isEnabled) : rows.find(isEnabled);
                    (next ?? e.currentTarget).focus();
                    return;
                  }
                  onFocus?.(e);
                  if (e.defaultPrevented || !containerRef.current?.contains(e.target as Node)) return;
                  const indexAttr = (e.target as HTMLElement)
                    .closest("[data-proximity-index]")
                    ?.getAttribute("data-proximity-index");
                  if (indexAttr != null) {
                    const idx = Number(indexAttr);
                    setActiveIndex(idx);
                    setFocusedIndex(
                      (e.target as HTMLElement).matches(":focus-visible")
                        ? idx
                        : null
                    );
                  }
                }}
                onBlur={(e) => {
                  onBlur?.(e);
                  if (containerRef.current?.contains(e.relatedTarget as Node))
                    return;
                  setFocusedIndex(null);
                  setActiveIndex(null);
                }}
                className={cn(
                  // Match shadcn's compact menu sizing: content determines
                  // the width, with a 128px minimum and viewport-bound height.
                  `concentric-xl relative flex flex-col gap-0.5 min-w-32 max-h-[var(--available-height)] overflow-y-auto rounded-xl p-1 select-none outline-none`,
                  className
                )}
              >
                <MenuHighlights hover={hover} activeIndex={activeIndex} focusedIndex={focusedIndex} checkedIndex={checkedIndex} reduceMotion={reduceMotion} />

                {/* display: contents keeps items direct flex children of the
                    popup so proximity measurement and gap layout still work,
                    while the group provides the radio value context. */}
                <Menu.RadioGroup
                  value={checkedIndex ?? null}
                  className="contents"
                >
                  {children}
                </Menu.RadioGroup>
              </Menu.Popup>
            </DropdownContext.Provider>
        </Menu.Positioner>
      </Menu.Portal>
    );
  }
);

DropdownContent.displayName = "DropdownContent";

// ---------------------------------------------------------------------------
// DropdownLabel
// ---------------------------------------------------------------------------

const DropdownLabel = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        "px-2 py-1.5 shrink-0 text-label text-fg-muted",
        className
      )}
      {...props}
    />
  )
);

DropdownLabel.displayName = "DropdownLabel";

// ---------------------------------------------------------------------------
// DropdownSeparator
// ---------------------------------------------------------------------------

const DropdownSeparator = forwardRef<
  HTMLDivElement,
  HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    role="separator"
    className={cn("my-1 -mx-1 h-px shrink-0 bg-border-subtle", className)}
    {...props}
  />
));

DropdownSeparator.displayName = "DropdownSeparator";

export {
  Dropdown,
  DropdownLabel,
  DropdownSeparator,
  DropdownMenu,
  DropdownTrigger,
  DropdownContent,
};
// DropdownContextValue and MenuItemRenderOptions are already re-exported
// above next to their import — repeating them here is a duplicate-export
// build error.
export type {
  DropdownProps,
  DropdownMenuProps,
  DropdownTriggerProps,
  DropdownContentProps,
};
export default Dropdown;
