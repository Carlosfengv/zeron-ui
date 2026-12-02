"use client";

import {
  forwardRef,
  type CSSProperties,
  type ReactNode,
  type HTMLAttributes,
} from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { motion, type Transition } from "motion/react";
import { cn } from "#system/utils";
import { useIcon } from "#system/icon-context";
import { spring } from "#system/springs";
import {
  resolveSurface,
  SurfaceProvider,
  useSurface,
} from "#system/surface-context";
import { surfaceClasses } from "#system/surface-classes";
import { Button } from "#components/button";
import { usePortalContainer } from "#system/portal-container-context";

export type DialogChangeEventDetails = DialogPrimitive.Root.ChangeEventDetails;
export type DialogChangeEventReason = DialogPrimitive.Root.ChangeEventReason;

interface DialogProps {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean, eventDetails: DialogChangeEventDetails) => void;
  disablePointerDismissal?: boolean;
  modal?: boolean;
  children?: ReactNode;
}

function Dialog({
  children,
  open,
  defaultOpen,
  onOpenChange,
  disablePointerDismissal = false,
  modal,
}: DialogProps) {
  return (
    <DialogPrimitive.Root
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      disablePointerDismissal={disablePointerDismissal}
      modal={modal}
    >
      {children}
    </DialogPrimitive.Root>
  );
}

const DialogTrigger = DialogPrimitive.Trigger;
const DialogClose = DialogPrimitive.Close;

export type DialogPlacement = "center" | "left" | "right" | "top" | "bottom";

export interface DialogContentProps extends HTMLAttributes<HTMLDivElement> {
  size?: "sm" | "md" | "lg" | "xl";
  /** Where the panel is positioned in the viewport or provided container. */
  placement?: DialogPlacement;
  /** Override the opening transition of the popup and backdrop. */
  enterTransition?: Transition;
  /** Control where focus moves on opening. */
  initialFocus?: DialogPrimitive.Popup.Props["initialFocus"];
  /** Classes applied to the backdrop surface. */
  backdropClassName?: string;
  /** Inline styles applied to the backdrop surface. */
  backdropStyle?: CSSProperties;
  /** Render a backdrop for a nested dialog too. Defaults to false. */
  nestedBackdrop?: boolean;
  /** Whether to render the built-in close button. Defaults to true. */
  showCloseButton?: boolean;
  /** Accessible name for the built-in close button. Defaults to "Close". */
  closeButtonLabel?: string;
  /** Whether the built-in close button is disabled. Defaults to false. */
  closeButtonDisabled?: boolean;
  /** Portal target. When set, the overlay and panel render inside this element
   *  (positioned `absolute`) instead of covering the viewport (`fixed`). Pair
   *  with a `position: relative; overflow: hidden` container — and usually
   *  `<Dialog modal={false}>` — to scope a dialog to a bounded region, e.g. a
   *  docs preview. Defaults to the document body / full-viewport behaviour. */
  container?: HTMLElement | null;
}

const edgePlacementClasses = {
  left: "inset-y-0 left-0 rounded-l-none rounded-r-xl",
  right: "inset-y-0 right-0 rounded-l-xl rounded-r-none",
  top: "inset-x-0 top-0 w-full max-w-none rounded-t-none rounded-b-xl",
  bottom: "inset-x-0 bottom-0 w-full max-w-none rounded-t-xl rounded-b-none",
} satisfies Record<Exclude<DialogPlacement, "center">, string>;

const edgePlacementOffset = {
  left: { x: "-100%" },
  right: { x: "100%" },
  top: { y: "-100%" },
  bottom: { y: "100%" },
} satisfies Record<Exclude<DialogPlacement, "center">, { x?: string; y?: string }>;

const edgePlacementRest = {
  left: { x: 0 },
  right: { x: 0 },
  top: { y: 0 },
  bottom: { y: 0 },
} satisfies Record<Exclude<DialogPlacement, "center">, { x?: number; y?: number }>;

const DialogContent = forwardRef<HTMLDivElement, DialogContentProps>(
  (
    {
      className,
      children,
      size = "sm",
      placement = "center",
      enterTransition,
      initialFocus,
      backdropClassName,
      backdropStyle,
      nestedBackdrop = false,
      container,
      showCloseButton = true,
      closeButtonLabel = "Close",
      closeButtonDisabled = false,
      ...props
    },
    ref
  ) => {
    const XIcon = useIcon("x");
    const substrate = useSurface();
    const dialogSurface = resolveSurface(substrate, "overlay");
    const ambientPortal = usePortalContainer();

    // No `if (!open) return null` here — Base UI's `<DialogPrimitive.Popup>`
    // handles mount/unmount itself, and waits for the Motion opacity
    // tween below to finish (via `element.getAnimations()`) before unmounting.
    // Returning null early would short-circuit the closing animation.
    return (
      <DialogPrimitive.Portal
        container={container ?? ambientPortal ?? undefined}
      >
        <DialogPrimitive.Backdrop
          forceRender={nestedBackdrop}
          render={(backdropProps, state) => {
            const exiting = state.transitionStatus === "ending";
            const {
              style: _style,
              onDrag: _onDrag,
              onDragStart: _onDragStart,
              onDragEnd: _onDragEnd,
              onAnimationStart: _onAnimationStart,
              onAnimationEnd: _onAnimationEnd,
              onAnimationIteration: _onAnimationIteration,
              ...rest
            } = backdropProps as React.HTMLAttributes<HTMLDivElement>;
            return (
              <motion.div
                {...rest}
                data-slot="dialog-backdrop"
                className={cn(
                  container ? "absolute" : "fixed",
                  "inset-0 z-overlay bg-scrim backdrop-blur-[2px]",
                  backdropClassName
                )}
                style={backdropStyle}
                initial={{ opacity: 0 }}
                animate={{ opacity: exiting ? 0 : 1 }}
                transition={exiting ? spring.slow.exit : enterTransition ?? spring.slow}
              />
            );
          }}
        />
        <DialogPrimitive.Popup
          ref={ref}
          initialFocus={initialFocus}
          render={(popupProps, state) => {
            const exiting = state.transitionStatus === "ending";
            const {
              style: baseStyle,
              onDrag: _onDrag,
              onDragStart: _onDragStart,
              onDragEnd: _onDragEnd,
              onAnimationStart: _onAnimationStart,
              onAnimationEnd: _onAnimationEnd,
              onAnimationIteration: _onAnimationIteration,
              ...rest
            } = popupProps as React.HTMLAttributes<HTMLDivElement>;
            return (
              <motion.div
                // Base UI's props first (data attrs, refs, role, etc.)…
                {...rest}
                // …then the consumer's `<DialogContent>` props (className,
                // event handlers, data-*, etc.) land on the visible motion.div.
                {...(props as Omit<
                  React.HTMLAttributes<HTMLDivElement>,
                  | "onDrag"
                  | "onDragStart"
                  | "onDragEnd"
                  | "onAnimationStart"
                  | "onAnimationEnd"
                  | "onAnimationIteration"
                >)}
                className={cn(
                  container ? "absolute" : "fixed",
                  placement === "center" && "left-1/2 top-1/2",
                  "z-popover w-[calc(100%-2rem)]",
                  surfaceClasses(dialogSurface, "overlay"),
                  "p-6 focus:outline-none",
                  size === "sm" && "max-w-[400px]",
                  size === "md" && "max-w-[480px]",
                  size === "lg" && "max-w-[540px]",
                  size === "xl" && "max-w-[640px]",
                  "rounded-xl",
                  placement === "center" &&
                    (container ? "max-h-[calc(100%-2rem)]" : "max-h-[calc(100dvh-2rem)]"),
                  placement !== "center" && edgePlacementClasses[placement],
                  placement === "left" || placement === "right"
                    ? container
                      ? "h-full max-h-full"
                      : "h-dvh max-h-dvh"
                    : placement === "top" || placement === "bottom"
                      ? container
                        ? "max-h-full"
                        : "max-h-dvh"
                      : undefined,
                  "overflow-y-auto overscroll-contain",
                  className
                )}
                data-placement={placement}
                style={{
                  ...(baseStyle as React.CSSProperties | undefined),
                  ...(props.style as React.CSSProperties | undefined),
                }}
                initial={
                  placement === "center"
                    ? { opacity: 0, scale: 0.97, x: "-50%", y: "-50%" }
                    : { opacity: 0, ...edgePlacementOffset[placement] }
                }
                animate={
                  placement === "center"
                    ? {
                        opacity: exiting ? 0 : 1,
                        scale: exiting ? 0.97 : 1,
                        x: "-50%",
                        y: "-50%",
                      }
                    : {
                        opacity: exiting ? 0 : 1,
                        ...(exiting
                          ? edgePlacementOffset[placement]
                          : edgePlacementRest[placement]),
                      }
                }
                transition={exiting ? spring.slow.exit : enterTransition ?? spring.slow}
              >
                <SurfaceProvider role={dialogSurface}>
                  {showCloseButton && placement !== "center" && (
                    <div className="sticky top-0 z-popover -mb-8 flex justify-end">
                      <DialogPrimitive.Close
                        aria-label={closeButtonLabel}
                        disabled={closeButtonDisabled}
                        render={
                          <Button variant="ghost" iconOnly size="sm">
                            <XIcon />
                            <span className="sr-only">{closeButtonLabel}</span>
                          </Button>
                        }
                      />
                    </div>
                  )}
                  {children}
                  {showCloseButton && placement === "center" && (
                    <DialogPrimitive.Close
                      aria-label={closeButtonLabel}
                      disabled={closeButtonDisabled}
                      render={
                        <Button
                          variant="ghost"
                          iconOnly
                          size="sm"
                          className="absolute right-3 top-3"
                        >
                          <XIcon />
                          <span className="sr-only">{closeButtonLabel}</span>
                        </Button>
                      }
                    />
                  )}
                </SurfaceProvider>
              </motion.div>
            );
          }}
        />
      </DialogPrimitive.Portal>
    );
  }
);
DialogContent.displayName = "DialogContent";

function DialogHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("flex flex-col gap-1.5 mb-4 pr-8", className)}
      {...props}
    />
  );
}

function DialogFooter({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("flex justify-end gap-2 mt-6", className)}
      {...props}
    />
  );
}

const DialogTitle = forwardRef<
  HTMLHeadingElement,
  HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn("text-subtitle font-semibold tracking-tight text-fg-default", className)}
    {...props}
  />
));
DialogTitle.displayName = "DialogTitle";

const DialogDescription = forwardRef<
  HTMLParagraphElement,
  HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn("text-body text-fg-muted", className)}
    {...props}
  />
));
DialogDescription.displayName = "DialogDescription";

export {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
  DialogClose,
};
