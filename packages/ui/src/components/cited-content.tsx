"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { useRender } from "@base-ui/react/use-render";
import { cn } from "#system/utils";
import { Citation } from "./cited-content/citation";
import { citationEnLabels, citationZhLabels } from "./cited-content/labels";
import { SourcePreview } from "./cited-content/source-preview";
import { Sources } from "./cited-content/sources";
import type { CitationSource, CitedContentProps } from "./cited-content/types";

type QuoteSelection = { sourceId: string; open: boolean };

/** Links cited passages with source navigation and quote previews. */
export function CitedContent<TSource extends CitationSource>({
  sources,
  paragraphs,
  defaultSelectedId,
  onOpenSource,
  labels: overrides,
  locale = "en-US",
  children,
  render,
  ref,
  className,
  onKeyDown,
  ...props
}: CitedContentProps<TSource>) {
  const zh = locale.startsWith("zh");
  const labels = { ...(zh ? citationZhLabels : citationEnLabels), empty: zh ? "暂无内容。" : "No content yet.", ...overrides };
  const previewId = useId() + "-quote";
  // Keep the source ID during the closing animation.
  const [selection, setSelection] = useState<QuoteSelection | null>(() =>
    defaultSelectedId == null ? null : { sourceId: defaultSelectedId, open: true },
  );
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const sourceMap = new Map(sources.map((source, index) => [source.id, { source, number: index + 1 }]));
  const quote = selection ? sourceMap.get(selection.sourceId) : undefined;
  const selected = selection?.open ? quote : undefined;
  const hovered = hoveredId === null ? undefined : sourceMap.get(hoveredId);
  const focused = focusedId === null ? undefined : sourceMap.get(focusedId);
  const highlighted = hovered ?? focused;
  const active = highlighted ?? selected;
  const activeId = active?.source.id;
  const highlighting = highlighted !== undefined;
  const hasSentences = paragraphs.some(({ sentences }) => sentences.length > 0);

  function selectSource(sourceId: string, opener: HTMLButtonElement) {
    openerRef.current = opener;
    setHoveredId(null);
    setFocusedId(null);
    setSelection((current) => ({
      sourceId,
      open: !(current?.open && current.sourceId === sourceId),
    }));
  }

  function closeQuote() {
    setSelection((current) => current?.open ? { ...current, open: false } : current);
    setHoveredId(null);
    setFocusedId(null);
    const root = rootRef.current;
    const opener = openerRef.current;
    const trigger = root?.contains(opener) && opener?.getAttribute("aria-controls") === previewId
      ? opener
      : Array.from(root?.querySelectorAll<HTMLButtonElement>("button[aria-controls]") ?? [])
        .find((button) => button.getAttribute("aria-controls") === previewId);
    trigger?.focus({ preventScroll: true });
  }

  const body = (
    <div className="space-y-3 break-words text-body text-fg-muted [[data-ai-response]_&]:text-reading">
      {hasSentences ? paragraphs.map((paragraph) => (
        <p key={paragraph.id}>
          {paragraph.sentences.map((sentence, index) => {
            const citations = Array.from(new Set(sentence.sourceIds), (sourceId) => sourceMap.get(sourceId))
              .filter((entry) => entry !== undefined);
            const isHighlighted = activeId !== undefined && sentence.sourceIds.includes(activeId);

            return (
              <span key={sentence.id}>
                {index > 0 && " "}
                <span
                  data-sentence={sentence.id}
                  data-highlighted={isHighlighted || undefined}
                  className={cn(
                    "box-decoration-clone rounded-sm py-0.5 transition-colors duration-fast",
                    isHighlighted ? "bg-info-surface text-fg-default" : highlighting && "text-fg-subtle opacity-50",
                  )}
                >
                  {sentence.text}
                  {citations.length > 0 && (
                    <span
                      data-citation-group
                      className={cn(
                        "ml-0.5 inline-flex max-w-full flex-wrap items-center gap-1 rounded-lg p-0.5 align-middle",
                        isHighlighted && "bg-info-surface",
                      )}
                    >
                      {citations.map(({ source, number }) => (
                        <Citation
                          key={source.id}
                          number={number}
                          label={labels.citation(number, source.name)}
                          active={activeId === source.id}
                          aria-expanded={selected?.source.id === source.id}
                          aria-controls={previewId}
                          onClick={(event) => selectSource(source.id, event.currentTarget)}
                        />
                      ))}
                    </span>
                  )}
                </span>
              </span>
            );
          })}
        </p>
      )) : <p className="text-body">{labels.empty}</p>}
    </div>
  );
  const preview = (
    <SourcePreview
      id={previewId}
      source={quote?.source ?? null}
      number={quote?.number}
      open={selected !== undefined}
      onClose={closeQuote}
      onOpenSource={onOpenSource}
      labels={labels}
      locale={locale}
    />
  );
  const sourceList = (
    <Sources
      sources={sources}
      activeId={activeId}
      expandedId={selected?.source.id}
      dimInactive={highlighting}
      previewId={previewId}
      labels={labels}
      onHoverChange={setHoveredId}
      onFocusChange={setFocusedId}
      onSelect={(source, event) => selectSource(source.id, event.currentTarget)}
    />
  );
  const state = {
    body,
    preview,
    sourceList,
    selectedSource: selected?.source ?? null,
    activeSource: active?.source ?? null,
    highlighting,
  };
  return useRender({
    defaultTagName: "div",
    render,
    ref: [rootRef, ref ?? null],
    props: {
      ...props,
      ...(!render && { "data-slot": "cited-content" }),
      "data-cited-content": "",
      className: cn(!render && "w-full min-w-0", className),
      onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => {
        onKeyDown?.(event);
        if (event.defaultPrevented || event.key !== "Escape" || !selected) return;
        event.preventDefault();
        event.stopPropagation();
        closeQuote();
      },
      children: children ? children(state) : <>{body}{preview}<div className="mt-3">{sourceList}</div></>,
    },
  });
}

export { Citation, Sources, SourcePreview, citationEnLabels, citationZhLabels };
export { CitationSourceAvatar } from "./cited-content/source-avatar";
export type { SourcesProps } from "./cited-content/sources";
export type {
  CitationLabels, CitationProps, CitationQuotePart, CitationSource, SourcePreviewProps,
  CitedContentSentence, CitedContentParagraph, CitedContentLabels, CitedContentRenderState, CitedContentProps,
} from "./cited-content/types";
