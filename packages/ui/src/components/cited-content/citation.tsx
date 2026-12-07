"use client";

import { forwardRef } from "react";
import { Button } from "#components/button";
import type { CitationProps } from "./types";

/** Controlled inline reference; the host connects selection to its source preview. */
export const Citation = forwardRef<HTMLButtonElement, CitationProps>(function Citation({ number, label, active = false, ...props }, ref) {
  return <Button {...props} ref={ref} type="button" size="xs" variant={active ? "neutral" : "secondary"} aria-label={label}>
    <span className="inline-block min-w-2 text-center tabular-nums">{number}</span>
  </Button>;
});
