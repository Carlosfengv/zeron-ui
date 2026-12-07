"use client";

import type { HTMLAttributes, MouseEvent } from "react";
import { Button } from "#components/button";
import { cn } from "#system/utils";
import { citationEnLabels } from "./labels";
import { CitationSourceAvatar as SourceAvatar } from "./source-avatar";
import type { CitationLabels, CitationSource } from "./types";

export interface SourcesProps<TSource extends CitationSource = CitationSource> extends Omit<HTMLAttributes<HTMLElement>, "children" | "onSelect"> {
  sources: readonly TSource[];
  activeId?: string | null;
  expandedId?: string | null;
  dimInactive?: boolean;
  previewId?: string;
  labels?: Partial<Pick<CitationLabels, "sources" | "citation">>;
  onSelect: (source: TSource, event: MouseEvent<HTMLButtonElement>) => void;
  onHoverChange?: (id: string | null) => void;
  onFocusChange?: (id: string | null) => void;
}

/** Hover, focus and selection are independent host-owned intents. */
export function Sources<TSource extends CitationSource>({ sources, activeId, expandedId, dimInactive = false,
  previewId, labels: overrides, onSelect, onHoverChange, onFocusChange, className, ...props }: SourcesProps<TSource>) {
  const labels = { ...citationEnLabels, ...overrides };
  if (!sources.length) return null;
  return <nav {...props} data-slot="sources" aria-label={labels.sources} className={cn("flex min-w-0 flex-wrap items-center gap-1 px-1", className)}>
      {sources.map((source, index) => <Button key={source.id} type="button" variant={activeId === source.id ? "tertiary" : "ghost"} size="lg" contentSized
        className={cn("min-w-0 max-w-full", dimInactive && activeId !== source.id && "opacity-40")}
        aria-label={labels.citation(index + 1, source.name)} aria-expanded={expandedId === source.id} aria-controls={previewId}
        onMouseEnter={() => onHoverChange?.(source.id)} onMouseLeave={() => onHoverChange?.(null)}
        onFocus={() => onFocusChange?.(source.id)} onBlur={() => onFocusChange?.(null)} onClick={(event) => onSelect(source, event)}>
        <span className="flex min-w-0 items-center gap-1.5 text-label"><SourceAvatar source={source} /><span className="max-w-40 truncate" title={source.name}>{source.name}</span><span className="text-fg-subtle">{index + 1}</span></span>
      </Button>)}
    </nav>;
}
