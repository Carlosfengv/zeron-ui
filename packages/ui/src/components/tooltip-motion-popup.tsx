"use client";

import type { ComponentPropsWithRef } from "react";
import type { Tooltip } from "@base-ui/react/tooltip";
import { cn } from "#system/utils";

// This popup also ships with read-only CodeBlock. CSS keeps its first render
// synchronous without pulling the Motion runtime into that entry.
function slideFrom(side: Tooltip.Popup.State["side"]) {
  switch (side) {
    case "top": return "motion-safe:translate-y-1";
    case "bottom": return "motion-safe:-translate-y-1";
    case "left": return "motion-safe:translate-x-1";
    case "right": return "motion-safe:-translate-x-1";
  }
}

export default function TooltipMotionPopup({
  resolvedSide,
  starting,
  exiting,
  className,
  ...props
}: ComponentPropsWithRef<"div"> & {
  resolvedSide: Tooltip.Popup.State["side"];
  starting: boolean;
  exiting: boolean;
}) {
  return (
    <div
      {...props}
      className={cn(
        "motion-safe:transition-[opacity,translate] motion-safe:ease-out",
        exiting ? "motion-safe:duration-fast-exit" : "motion-safe:duration-fast",
        (starting || exiting) && ["motion-safe:opacity-0", slideFrom(resolvedSide)],
        className,
      )}
    />
  );
}
