"use client";

import type { ReactNode } from "react";
import { cn } from "#system/utils";
import { useLegend, useLegendItem } from "./legend-context";

export interface LegendItemProps {
  /** Container class name */
  className?: string;
  /** Children components (LegendMarker, LegendLabel, LegendValue, LegendProgress) */
  children: ReactNode;
}

export function LegendItem({ className = "", children }: LegendItemProps) {
  const { setHoveredIndex, layout } = useLegend();
  const { index, isHovered } = useLegendItem();

  return (
    <div
      className={cn(
        "cursor-pointer rounded-lg px-2 py-1.5 outline-none transition-colors duration-fast focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring",
        layout === "inline" && "flex min-w-0 items-center gap-3",
        isHovered && "bg-muted",
        className
      )}
      data-hovered={isHovered ? "" : undefined}
      tabIndex={0}
      onFocus={() => setHoveredIndex(index)}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setHoveredIndex(null);
      }}
      onMouseEnter={() => setHoveredIndex(index)}
      onMouseLeave={event => {
        if (!event.currentTarget.matches(":focus-visible")) setHoveredIndex(null);
      }}
    >
      {children}
    </div>
  );
}

LegendItem.displayName = "LegendItem";
