"use client";

import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import { cn } from "@zeron/ui/system/utils";

const blueprintPatternStyle: CSSProperties = {
  backgroundImage:
    "repeating-linear-gradient(-45deg, color-mix(in oklch, var(--border) 34%, transparent) 0 1px, transparent 1px 10px)",
};

export interface SlotPlaceholderProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Semantic slot or prop name rendered as a monospace tag, e.g. "<PagePrimary>" or "aside". */
  slot: string;
  /** Concise UX role description of what fills this region. */
  label?: string;
  /** Optional responsive or behavioral guidance (e.g. collapse breakpoint or alignment). */
  description?: string;
  /** Space, width, gutter, gap, or scroll-ownership specs shown as quiet chips. */
  specs?: readonly string[];
  /** Adds subtle wireframe rhythm bars so scrolling behavior can be verified interactively. */
  scrollable?: boolean;
  /** Compact mode for narrow regions like headers, footers, or slim toolbars. */
  density?: "default" | "compact";
  /** Optional interactive or auxiliary content rendered below the blueprint summary. */
  children?: ReactNode;
}

/**
 * Pure UX blueprint placeholder for layout documentation and layout starters.
 * Always render this INSIDE a semantic layout slot (never wrap or replace the slot itself)
 * so direct-child layout contracts and InspectOverlay data-slot measurements remain intact.
 */
export function SlotPlaceholder({
  slot,
  label,
  description,
  specs,
  scrollable = false,
  density = "default",
  className,
  style,
  children,
  ...props
}: SlotPlaceholderProps) {
  const isCompact = density === "compact";

  return (
    <div
      data-slot="blueprint-slot"
      style={{ ...blueprintPatternStyle, ...style }}
      className={cn(
        "flex min-h-0 min-w-0 flex-col rounded-lg border border-dashed border-border bg-muted/45 text-fg-muted",
        isCompact
          ? "justify-center gap-1.5 px-3 py-2"
          : scrollable
            ? "justify-start gap-3 p-4"
            : "items-center justify-center gap-2 p-4 text-center",
        className,
      )}
      {...props}
    >
      <div
        className={cn(
          "flex min-w-0 flex-wrap items-center gap-1.5",
          !isCompact && !scrollable && "justify-center",
        )}
      >
        <span className="inline-flex items-center rounded-md border border-border-subtle bg-surface-floating px-2 py-0.5 font-mono text-label font-medium text-fg-default">
          {slot}
        </span>
        {label && (
          <span className="text-body font-medium text-fg-default">
            {label}
          </span>
        )}
      </div>

      {description && (
        <p
          className={cn(
            "text-label text-fg-muted",
            !isCompact && !scrollable && "max-w-sm",
          )}
        >
          {description}
        </p>
      )}

      {specs && specs.length > 0 && (
        <div
          className={cn(
            "flex flex-wrap items-center gap-1.5",
            !isCompact && !scrollable && "justify-center",
          )}
        >
          {specs.map((spec) => (
            <span
              key={spec}
              className="inline-flex items-center rounded border border-border-subtle bg-surface-base/90 px-1.5 py-0.5 font-mono text-label text-fg-muted"
            >
              {spec}
            </span>
          ))}
        </div>
      )}

      {scrollable && (
        <div aria-hidden="true" className="mt-1 flex w-full flex-col gap-2">
          {Array.from({ length: 7 }, (_, index) => (
            <div
              key={index}
              className="flex items-center justify-between rounded-md border border-dashed border-border-subtle bg-surface-floating/70 px-3 py-2.5 font-mono text-label text-fg-subtle"
            >
              <span>slot row {String(index + 1).padStart(2, "0")}</span>
              <span>scroll check</span>
            </div>
          ))}
        </div>
      )}

      {children}
    </div>
  );
}

/** Neutral pill used inside narrow chrome slots (breadcrumbs, status, actions) without business copy. */
export function SlotChromePill({
  children,
  className,
  ...props
}: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        "inline-flex h-control-sm items-center rounded-md border border-dashed border-border bg-muted/60 px-2.5 font-mono text-label text-fg-muted",
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}
