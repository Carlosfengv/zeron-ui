"use client";

import { forwardRef, type ReactNode } from "react";
import NotificationOff01Icon from "@hugeicons/core-free-icons/NotificationOff01Icon";
import { createHugeIcon } from "#system/huge-icon";
import { useIcon } from "#system/icon-context";
import type { SurfaceRole } from "#system/surface-classes";
import { useSurface } from "#system/surface-context";
import { cn } from "#system/utils";
import type { BadgeStatus } from "./badge-colors";
import { Button, type ButtonProps } from "./button";
import { Counter } from "./counter";

const MutedBellIcon = createHugeIcon(NotificationOff01Icon);

export type NotificationBellIndicator = "count" | "dot" | "auto";
export type NotificationBellSize = "sm" | "md" | "lg";
export type NotificationBellVariant = "ghost" | "tertiary" | "secondary";

const cutoutRingClasses: Record<SurfaceRole, string> = {
  base: "ring-surface-base",
  raised: "ring-surface-raised",
  floating: "ring-surface-floating",
  overlay: "ring-surface-overlay",
  top: "ring-surface-top",
};

const dotStatusColors: Record<BadgeStatus, string> = {
  danger: "var(--danger-strong)",
  // Uses warning-border so dot-only markers keep >=3:1 contrast in both light and dark themes.
  warning: "var(--warning-border)",
  success: "var(--success-strong)",
  info: "var(--info-strong)",
  neutral: "var(--neutral-status-strong)",
};

const dotPositionClasses: Record<NotificationBellSize, string> = {
  sm: "top-1 end-1 size-2",
  md: "top-1 end-1 size-2",
  lg: "top-1.5 end-1.5 size-2.5",
};

const countPositionClasses: Record<NotificationBellSize, string> = {
  sm: "-top-1 start-1/2",
  md: "-top-1 start-1/2",
  lg: "-top-0.5 start-1/2",
};

export interface NotificationBellProps
  extends Omit<
    ButtonProps,
    "children" | "iconOnly" | "leadingIcon" | "trailingIcon" | "tone" | "size" | "variant"
  > {
  /** Active alert or unread notification count. Values `<= 0` hide the indicator unless `hasUnread` is true. */
  count?: number;
  /** Highest severity mapped to a semantic status (`danger > warning > info > neutral`). Defaults to `"danger"`. */
  status?: BadgeStatus;
  /** Indicator presentation: numeric pill, compact semantic dot, or automatic fallback to dot when only `hasUnread` is set. */
  indicator?: NotificationBellIndicator;
  /** Marks unread or anomalous state when an exact count is unavailable. */
  hasUnread?: boolean;
  /** Upper bound for numeric clamping (`${max}+`). Defaults to `99`. */
  max?: number;
  /** Switches to a muted bell icon and downgrades indicator emphasis to `neutral`. */
  muted?: boolean;
  /** Optional attention pulse ring (recommended only for newly arrived `danger` alerts). Respects `prefers-reduced-motion`. */
  pulse?: boolean;
  /** Surface color used for the 2px cutout ring around the indicator. Defaults to the nearest `SurfaceProvider` (or `floating` for `tertiary` buttons). */
  cutoutSurface?: SurfaceRole;
  /** Button hierarchy. Defaults to `"ghost"`. */
  variant?: NotificationBellVariant;
  /** Control size. Defaults to `"md"`. */
  size?: NotificationBellSize;
  /** Custom icon replacing the default bell. */
  icon?: ReactNode;
  /** Required accessible label combining entry name, count, and highest severity (e.g. `"监控告警，3 条严重告警"`). */
  "aria-label": string;
}

const NotificationBell = forwardRef<HTMLButtonElement, NotificationBellProps>(
  (
    {
      count,
      status = "danger",
      indicator = "auto",
      hasUnread = false,
      max = 99,
      muted = false,
      pulse = false,
      cutoutSurface,
      variant = "ghost",
      size = "md",
      icon,
      type = "button",
      className,
      contentClassName,
      ...props
    },
    ref
  ) => {
    const BellIcon = useIcon("bell");
    const inheritedSurface = useSurface();
    const resolvedSurface =
      cutoutSurface ?? (variant === "tertiary" ? "floating" : inheritedSurface);
    const ringClass = cutoutRingClasses[resolvedSurface];

    const normalizedCount =
      count != null && Number.isFinite(count) ? Math.max(0, Math.trunc(count)) : 0;
    const effectiveStatus: BadgeStatus = muted ? "neutral" : status;
    const showCount = indicator !== "dot" && normalizedCount > 0;
    const showDot =
      !showCount &&
      ((indicator === "dot" && (normalizedCount > 0 || hasUnread)) ||
        (indicator === "auto" && hasUnread));
    const showPulse = pulse && !muted && (showCount || showDot);

    return (
      <Button
        ref={ref}
        type={type}
        variant={variant}
        size={size}
        iconOnly
        data-slot="notification-bell"
        data-status={showCount || showDot ? effectiveStatus : undefined}
        data-muted={muted ? "true" : undefined}
        data-indicator={showCount ? "count" : showDot ? "dot" : "none"}
        className={cn("overflow-visible", className)}
        contentClassName={cn("static", contentClassName)}
        {...props}
      >
        {icon ??
          (muted ? (
            <MutedBellIcon aria-hidden="true" />
          ) : (
            <BellIcon aria-hidden="true" />
          ))}

        {showCount && (
          <span
            aria-hidden="true"
            data-slot="notification-bell-indicator"
            className={cn(
              "pointer-events-none absolute z-indicator inline-flex",
              countPositionClasses[size]
            )}
          >
            {showPulse && (
              <span
                className="absolute inset-0 rounded-full opacity-60 animate-ping motion-reduce:animate-none"
                style={{ backgroundColor: dotStatusColors[effectiveStatus] }}
              />
            )}
            <Counter
              value={normalizedCount}
              max={max}
              size="xs"
              variant="strong"
              status={effectiveStatus}
              className={cn("relative ring-2", ringClass)}
            />
          </span>
        )}

        {showDot && (
          <span
            aria-hidden="true"
            data-slot="notification-bell-indicator"
            className={cn(
              "pointer-events-none absolute z-indicator inline-flex rounded-full ring-2",
              dotPositionClasses[size],
              ringClass
            )}
            style={{ backgroundColor: dotStatusColors[effectiveStatus] }}
          >
            {showPulse && (
              <span
                className="absolute inset-0 rounded-full opacity-60 animate-ping motion-reduce:animate-none"
                style={{ backgroundColor: dotStatusColors[effectiveStatus] }}
              />
            )}
          </span>
        )}
      </Button>
    );
  }
);

NotificationBell.displayName = "NotificationBell";

export { NotificationBell };
