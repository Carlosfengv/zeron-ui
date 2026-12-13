"use client";

import {
  createContext,
  useContext,
  useId,
  useRef,
  useEffect,
  useLayoutEffect,
  forwardRef,
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
} from "react";
import type { IconComponent } from "#system/icon-context";
import { useComposedRefs } from "#system/compose-refs";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { cn } from "#system/utils";
import { spring } from "#system/springs";

// ---------------------------------------------------------------------------
// Dropdown context — the single shared context for every Dropdown build.
//
// It lives here rather than in the dropdown module so that (a) MenuItem stays
// primitive-free and self-contained. The dropdown module re-exports
// useDropdown from here, keeping its public API unchanged.
// ---------------------------------------------------------------------------

/** What MenuItem hands to the popup's primitive wrapper. `element` is the
 *  styled row div (visuals + proximity registration, no children); `children`
 *  is the row content (icon, label, check). The dropdown wraps them in its
 *  own Item / RadioItem primitive, so MenuItem itself stays primitive-free. */
export interface MenuItemRenderOptions {
  /** Radio-style option (boolean `checked` on MenuItem) vs plain action item. */
  radio: boolean;
  /** The item's index — doubles as the radio value. */
  value: number;
  disabled?: boolean;
  label: string;
  closeOnClick: boolean;
  onClick?: React.MouseEventHandler<HTMLDivElement>;
  element: ReactElement;
  children: ReactNode;
}

export interface DropdownContextValue {
  registerItem: (index: number, element: HTMLElement | null) => void;
  activeIndex: number | null;
  checkedIndex?: number;
  autoIndices?: ReadonlyMap<string, number>;
  tabStopIndex?: number | null;
  /** True when items render inside a Menu popup (DropdownContent), where the
   *  primitive's Item / RadioItem own roles, roving highlight, typeahead,
   *  and activation. MenuItem switches its rendering accordingly. */
  inMenu?: boolean;
  /** Popup-only: wraps a MenuItem's styled div in the dropdown's menu-item
   *  primitive. Absent in the inline Dropdown panel, where MenuItem renders
   *  its own ARIA menuitem div. */
  renderMenuItem?: (opts: MenuItemRenderOptions) => ReactElement;
}

export const DropdownContext = createContext<DropdownContextValue | null>(null);

export function useDropdown() {
  const ctx = useContext(DropdownContext);
  if (!ctx) throw new Error("useDropdown must be used within a Dropdown");
  return ctx;
}

/** Null-safe context read for callers that render outside a provider. */
export function useDropdownMaybe() {
  return useContext(DropdownContext);
}

export interface MenuItemProps extends HTMLAttributes<HTMLDivElement> {
  /** Optional leading icon. When omitted, the row renders text-only with no
   *  reserved icon column. */
  icon?: IconComponent;
  /** Custom leading content, useful when an application supplies a branded
   *  asset instead of an icon from the shared catalog. */
  leading?: ReactNode;
  /** Optional trailing content, such as a disclosure indicator. */
  trailing?: ReactNode;
  label: string;
  /** Defaults to the next unreserved index in DOM order. */
  index?: number;
  /** When a boolean, the item is a radio-style option (role="menuitemradio"
   *  with aria-checked). When undefined, it is a plain action item
   *  (role="menuitem", no checked state announced). */
  checked?: boolean;
  onSelect?: () => void;
  disabled?: boolean;
  /** Popup-only (inside DropdownContent): whether activating the item closes
   *  the menu. Ignored in the inline Dropdown panel. @default true */
  closeOnClick?: boolean;
}

const MenuItem = forwardRef<HTMLDivElement, MenuItemProps>(
  (
    {
      icon: Icon,
      leading,
      trailing,
      label,
      index: explicitIndex,
      checked,
      onSelect,
      disabled,
      closeOnClick,
      className,
      onClick,
      onKeyDown,
      hidden,
      ...props
    },
    ref
  ) => {
    const internalRef = useRef<HTMLDivElement>(null);
    const hasMounted = useRef(false);
    const { registerItem, activeIndex, checkedIndex, renderMenuItem, autoIndices, tabStopIndex } = useDropdown();
    const autoId = useId();
    const index = explicitIndex ?? autoIndices?.get(autoId);
    const reduceMotion = useReducedMotion();
    const mergeRef = useComposedRefs(ref, internalRef);
    const unavailable = disabled || !!hidden;

    useLayoutEffect(() => {
      if (index == null || hidden) return;
      registerItem(index, internalRef.current);
      return () => registerItem(index, null);
    }, [index, registerItem, hidden]);

    useEffect(() => {
      hasMounted.current = true;
    }, []);

    const isActive = !unavailable && activeIndex === index;
    const skipAnimation = !hasMounted.current || reduceMotion;

    const handlePopupKeyDown = (event: React.KeyboardEvent<HTMLDivElement> & { preventBaseUIHandler?: () => void }) => {
      onKeyDown?.(event);
      if (event.defaultPrevented || event.nativeEvent.isComposing || event.keyCode === 229) {
        event.preventBaseUIHandler?.();
      }
    };

    const handleActivate = unavailable
      ? undefined
      : (event: React.MouseEvent<HTMLDivElement>) => {
          // Base UI passes Enter/Space through onClick after preventing the
          // key's browser default. Only treat new prevention as cancellation.
          const alreadyPrevented = event.defaultPrevented;
          onClick?.(event);
          if (!alreadyPrevented && event.defaultPrevented) {
            // A cancelled action must not close the primitive's menu either.
            (event as React.MouseEvent & { preventBaseUIHandler?: () => void }).preventBaseUIHandler?.();
            return;
          }
          onSelect?.();
        };

    const itemClassName = cn(
      // Keep rows at 32px and prevent max-height popup columns from
      // compressing a long list instead of scrolling it.
      `relative z-content flex h-control-md shrink-0 items-center gap-2 rounded-concentric px-2 cursor-pointer outline-none`,
      disabled && "opacity-50 pointer-events-none",
      className
    );

    const content = (
      <>
        {leading ?? (Icon && (
          <Icon
            aria-hidden
            size={16}
            strokeWidth={isActive || checked ? 2 : 1.5}
            className={cn(
              "shrink-0 transition-[color,stroke-width] duration-fast",
              isActive || checked ? "text-fg-default" : "text-fg-muted"
            )}
          />
        ))}
        <span
          data-label={label}
          className="inline-grid flex-1 text-body after:pointer-events-none after:col-start-1 after:row-start-1 after:invisible after:font-semibold after:content-[attr(data-label)]"
        >
          <span
            className={cn(
              "col-start-1 row-start-1 transition-[color,font-weight] duration-fast motion-reduce:transition-none",
              isActive || checked
                ? "text-fg-default"
                : "text-fg-muted",
              checked ? "font-semibold" : "font-normal"
            )}
          >
            {label}
          </span>
        </span>
        {trailing != null && <>{" "}{trailing}</>}
        <AnimatePresence>
          {checked && (
            <motion.svg
              key="check"
              aria-hidden="true"
              width={16}
              height={16}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-fg-default shrink-0"
              initial={{ opacity: 1 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 1 }}
            >
              <motion.path
                d="M4 12L9 17L20 6"
                initial={{ pathLength: skipAnimation ? 1 : 0 }}
                animate={{
                  pathLength: 1,
                  transition: { duration: reduceMotion ? 0 : spring.fast.duration, ease: "easeOut" },
                }}
                exit={{
                  pathLength: 0,
                  transition: { duration: reduceMotion ? 0 : spring.fast.exit.duration, ease: "easeIn" },
                }}
              />
            </motion.svg>
          )}
        </AnimatePresence>
      </>
    );

    const rowProps = {
      ...props,
      ref: mergeRef,
      hidden,
      "data-menu-auto": explicitIndex == null ? autoId : undefined,
      "data-proximity-index": index,
      className: itemClassName,
    };

    // Keep the same DOM node when a pending action disables and re-enables
    // its row. An empty search label excludes disabled rows from typeahead.
    if (renderMenuItem && !hidden) {
      return renderMenuItem({
        radio: typeof checked === "boolean",
        value: index ?? -1,
        disabled,
        label: disabled ? "" : label,
        closeOnClick: closeOnClick ?? true,
        onClick: handleActivate,
        element: <div {...rowProps} onKeyDown={handlePopupKeyDown} />,
        children: content,
      });
    }

    const tabStop = tabStopIndex === undefined ? checkedIndex ?? 0 : tabStopIndex;
    return (
      <div
        {...rowProps}
        tabIndex={unavailable ? -1 : props.tabIndex ?? (index === tabStop ? 0 : -1)}
        role={typeof checked === "boolean" ? "menuitemradio" : "menuitem"}
        aria-checked={checked}
        aria-disabled={disabled || undefined}
        onClick={handleActivate}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (unavailable || event.defaultPrevented || event.nativeEvent.isComposing || event.keyCode === 229) return;
          if (event.key === " " || event.key === "Enter") {
            event.preventDefault();
            event.currentTarget.click();
          }
        }}
      >
        {content}
      </div>
    );
  }
);

MenuItem.displayName = "MenuItem";

export { MenuItem };
export default MenuItem;
