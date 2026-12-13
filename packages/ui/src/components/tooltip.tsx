"use client";

import {
  cloneElement,
  createContext,
  useContext,
  useId,
  useState,
  type ReactNode,
} from "react";
import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip";
import { cn } from "#system/utils";
import { usePortalContainer } from "#system/portal-container-context";
import TooltipMotionPopup from "./tooltip-motion-popup";

// ---------------------------------------------------------------------------
// Portal container context
// ---------------------------------------------------------------------------

const TooltipPortalContainerContext = createContext<HTMLElement | null>(null);

export interface TooltipPortalContainerProps {
  value: HTMLElement | null;
  children: ReactNode;
}

function TooltipPortalContainer({ value, children }: TooltipPortalContainerProps) {
  return (
    <TooltipPortalContainerContext.Provider value={value}>
      {children}
    </TooltipPortalContainerContext.Provider>
  );
}

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

const DEFAULT_DELAY = 200;

// Tracks whether an app-level <TooltipProvider> is above us. Each Tooltip
// only wraps itself in a local primitive Provider when there isn't one —
// a per-instance Provider would defeat cross-tooltip skip-delay grouping
// (moving between adjacent tooltips would re-wait the full delay).
const TooltipGroupContext = createContext(false);

interface TooltipProviderProps {
  children: ReactNode;
  /** Hover delay before tooltips open, in ms. Defaults to 200. */
  delayDuration?: number;
  /** After a tooltip closes, adjacent tooltips opened within this window
   *  skip the hover delay, in ms. Defaults to 300. */
  skipDelayDuration?: number;
}

/** Groups descendant Tooltips so that once one opens, moving to an adjacent
 *  trigger shows its tooltip instantly instead of re-waiting the full delay.
 *  Wrap once at the app (or section) level; bare Tooltips still work without
 *  it via a per-instance fallback. */
function TooltipProvider({
  children,
  delayDuration = DEFAULT_DELAY,
  skipDelayDuration = 300,
}: TooltipProviderProps) {
  return (
    <TooltipGroupContext.Provider value={true}>
      <TooltipPrimitive.Provider
        delay={delayDuration}
        timeout={skipDelayDuration}
      >
        {children}
      </TooltipPrimitive.Provider>
    </TooltipGroupContext.Provider>
  );
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type TooltipSide = "top" | "right" | "bottom" | "left";

interface TooltipProps {
  content: ReactNode;
  children: React.ReactElement;
  side?: TooltipSide;
  sideOffset?: number;
  /** Hover delay before this tooltip opens, in ms. Defaults to 200, or to the
   *  ambient TooltipProvider's delayDuration when one is present. */
  delayDuration?: number;
  className?: string;
  /** Controlled visibility. */
  open?: boolean;
  /** Initial visibility when uncontrolled. */
  defaultOpen?: boolean;
  /** Compatibility override. Takes precedence over open when provided. */
  forceOpen?: boolean;
  /** Called for visibility changes requested by hover, focus or dismissal. */
  onOpenChange?: (open: boolean) => void;
}

// ---------------------------------------------------------------------------
// Tooltip
// ---------------------------------------------------------------------------

function Tooltip({
  content,
  children,
  side = "top",
  sideOffset = 8,
  delayDuration,
  className,
  open: openProp,
  defaultOpen = false,
  forceOpen,
  onOpenChange: onOpenChangeProp,
}: TooltipProps) {
  const generatedId = useId();
  const trigger = children as React.ReactElement<{ id?: string; "aria-describedby"?: string }>;
  const childProps = trigger.props;
  const triggerId = childProps.id ?? generatedId;
  const contentId = `${triggerId}-tooltip`;
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const controlled = forceOpen ?? openProp;
  const open = controlled ?? internalOpen;
  const description = childProps["aria-describedby"];
  const describedBy = open
    ? [...new Set([...(description?.trim().split(/\s+/) ?? []), contentId])].filter(Boolean).join(" ")
    : description;
  const portalContainer = useContext(TooltipPortalContainerContext);
  const fullscreenPortal = usePortalContainer();
  const hasAmbientProvider = useContext(TooltipGroupContext);

  const tooltip = (
    <TooltipPrimitive.Root
      open={open}
      triggerId={controlled !== undefined ? triggerId : undefined}
      defaultTriggerId={defaultOpen ? triggerId : undefined}
      onOpenChange={(v) => {
        if (openProp === undefined) setInternalOpen(v);
        onOpenChangeProp?.(v);
      }}
    >
      {/* An explicit delayDuration overrides the ambient provider's delay;
          left undefined, the trigger inherits it from the provider. */}
      <TooltipPrimitive.Trigger
        id={triggerId}
        aria-describedby={describedBy}
        render={description ? cloneElement(trigger, { "aria-describedby": describedBy }) : trigger}
        delay={delayDuration}
      />
      <TooltipPrimitive.Portal
        container={portalContainer ?? fullscreenPortal ?? undefined}
      >
        <TooltipPrimitive.Positioner
          side={side}
          sideOffset={sideOffset}
          className="z-tooltip"
        >
          <TooltipPrimitive.Popup
            role="tooltip"
            id={contentId}
            render={(props, state) => {
              const popupProps = {
                ...props,
                className: cn(
                  "border border-tooltip-border bg-tooltip-background text-tooltip-foreground shadow-floating max-w-xs text-label px-2 py-1",
                  "rounded-md font-medium",
                  className,
                ),
              };
              return (
                <TooltipMotionPopup
                  {...popupProps}
                  resolvedSide={state.side}
                  starting={state.transitionStatus === "starting"}
                  exiting={state.transitionStatus === "ending"}
                />
              );
            }}
          >
            {content}
          </TooltipPrimitive.Popup>
        </TooltipPrimitive.Positioner>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );

  // Fallback: without an ambient TooltipProvider, give this instance its own
  // so a bare <Tooltip> keeps the library's default delay. Grouped skip-delay
  // needs the shared app-level TooltipProvider.
  if (hasAmbientProvider) return tooltip;

  return (
    <TooltipPrimitive.Provider delay={delayDuration ?? DEFAULT_DELAY}>
      {tooltip}
    </TooltipPrimitive.Provider>
  );
}

export { Tooltip, TooltipPortalContainer, TooltipProvider };
export type { TooltipProps, TooltipProviderProps, TooltipSide };
