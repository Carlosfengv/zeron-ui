"use client";

import { forwardRef, type CSSProperties, type HTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "#system/utils";
import { badgeStatusTokens, type BadgeStatus } from "./badge-colors";

const counterVariants = cva(
  "inline-flex shrink-0 items-center justify-center rounded-full tabular-nums leading-none whitespace-nowrap select-none transition-colors duration-fast",
  {
    variants: {
      variant: {
        soft: "",
        strong: "",
        plain: "h-auto min-w-0 rounded-none bg-transparent px-0 py-0",
      },
      size: {
        xs: "h-4 min-w-4 px-1 text-micro font-semibold",
        sm: "h-badge-sm min-w-5 px-1.5 text-label font-medium",
        md: "h-badge-md min-w-6 px-2 text-label font-medium",
      },
    },
    compoundVariants: [
      { variant: "plain", size: "xs", className: "h-auto min-w-0 px-0" },
      { variant: "plain", size: "sm", className: "h-auto min-w-0 px-0" },
      { variant: "plain", size: "md", className: "h-auto min-w-0 px-0" },
    ],
    defaultVariants: {
      variant: "soft",
      size: "sm",
    },
  }
);

export type CounterVariant = "soft" | "strong" | "plain";
export type CounterSize = "xs" | "sm" | "md";
export type CounterTone = "muted" | "inherit" | "brand";

export interface CounterProps
  extends Omit<HTMLAttributes<HTMLSpanElement>, "children">,
    Omit<VariantProps<typeof counterVariants>, "variant" | "size"> {
  /** Numeric count to display. Non-finite or negative values clamp to 0. */
  value: number;
  /** Upper bound before clamping to `${max}+`. Pass `null` to disable clamping. */
  max?: number | null;
  /** Render when `value <= 0`. Defaults to `false` (renders `null`). */
  showZero?: boolean;
  /** Semantic status; takes precedence over `tone` and shares `Badge` status tokens. */
  status?: BadgeStatus;
  /** Non-semantic visual treatment used when `status` is omitted. */
  tone?: CounterTone;
  /** Visual emphasis: `soft` for inline counts, `strong` for high-priority badges/overlays, `plain` for unboxed numbers. */
  variant?: CounterVariant;
  /** Compact `xs` (16px) for icon overlays, `sm` (20px) for inline tabs/controls, `md` (24px) for headers. */
  size?: CounterSize;
  /** Custom formatter for the normalized count. */
  formatValue?: (value: number, max: number | null) => string;
}

export function formatCounterValue(value: number, max: number | null = 99): string {
  const safe = Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
  if (max != null && max >= 0 && safe > max) return `${max}+`;
  return String(safe);
}

const Counter = forwardRef<HTMLSpanElement, CounterProps>(
  (
    {
      value,
      max = 99,
      showZero = false,
      status,
      tone = "muted",
      variant = "soft",
      size = "sm",
      formatValue,
      className,
      style,
      ...props
    },
    ref
  ) => {
    const normalized = Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
    if (normalized === 0 && !showZero) return null;

    const displayValue = formatValue
      ? formatValue(normalized, max)
      : formatCounterValue(normalized, max);

    const statusKey = status === "neutral" ? "neutral-status" : status;
    const statusTokens = status ? badgeStatusTokens[status] : null;

    let toneClass: string | undefined;
    let colorStyle: CSSProperties | undefined;

    if (statusTokens && statusKey) {
      if (variant === "plain") {
        colorStyle = { color: statusTokens.foreground };
      } else if (variant === "strong") {
        colorStyle = {
          color: `var(--fg-on-${statusKey}-strong)`,
          backgroundColor: `var(--${statusKey}-strong)`,
          boxShadow:
            status === "warning"
              ? "inset 0 0 0 0.5px color-mix(in oklab, var(--warning-border) 55%, transparent)"
              : undefined,
        };
      } else {
        toneClass = "border";
        colorStyle = {
          color: statusTokens.foreground,
          backgroundColor: statusTokens.background,
          borderColor: `color-mix(in oklab, ${statusTokens.border} 28%, transparent)`,
        };
      }
    } else if (variant === "plain") {
      toneClass =
        tone === "brand"
          ? "text-fg-brand"
          : tone === "inherit"
            ? "text-current"
            : "text-fg-muted";
    } else if (variant === "strong") {
      if (tone === "brand") {
        toneClass = "bg-primary-action text-fg-on-primary-action";
      } else if (tone === "inherit") {
        colorStyle = {
          color: "currentColor",
          backgroundColor: "color-mix(in oklab, currentColor 18%, transparent)",
        };
      } else {
        toneClass = "bg-neutral-status-strong text-fg-on-neutral-status-strong";
      }
    } else if (tone === "brand") {
      colorStyle = {
        color: "var(--fg-brand)",
        backgroundColor: "var(--info-surface)",
      };
    } else if (tone === "inherit") {
      colorStyle = {
        color: "currentColor",
        backgroundColor: "color-mix(in oklab, currentColor 14%, transparent)",
      };
    } else {
      toneClass = "bg-fg-default/8 text-fg-muted";
    }

    return (
      <span
        ref={ref}
        data-slot="counter"
        data-variant={variant}
        data-size={size}
        data-status={status}
        data-tone={status ? undefined : tone}
        data-value={normalized}
        className={cn(counterVariants({ variant, size }), toneClass, className)}
        style={{ ...colorStyle, ...style }}
        {...props}
      >
        {displayValue}
      </span>
    );
  }
);

Counter.displayName = "Counter";

export { Counter, counterVariants };
