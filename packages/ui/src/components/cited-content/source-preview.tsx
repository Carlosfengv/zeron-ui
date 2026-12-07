"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Badge } from "#components/badge";
import { Button } from "#components/button";
import { useIcon } from "#system/icon-context";
import { cn } from "#system/utils";
import { CitationSourceAvatar as SourceAvatar } from "./source-avatar";
import { citationEnLabels } from "./labels";
import type { CitationSource, SourcePreviewProps } from "./types";

type CopyResult = { sourceId: string; text: string; state: "copied" | "failed" };

export function SourcePreview<TSource extends CitationSource>({ source, number, open, onClose, onOpenSource,
  labels: overrides, locale = "en-US", id: suppliedId, className, onKeyDown, ...props }: SourcePreviewProps<TSource>) {
  const generatedId = useId();
  const id = suppliedId ?? `source-preview-${generatedId}`;
  const labels = { ...citationEnLabels, ...overrides };
  const quoteText = source?.quote?.map((part) => part.text).join("") ?? "";
  const [copyResult, setCopyResult] = useState<CopyResult | null>(null);
  const copyRequest = useRef(0);
  const sourceId = source?.id;
  useEffect(() => {
    copyRequest.current += 1;
    setCopyResult(null);
    return () => { copyRequest.current += 1; };
  }, [sourceId, quoteText, open]);
  const copyState = open && copyResult?.sourceId === sourceId && copyResult?.text === quoteText ? copyResult.state : null;
  const copied = copyState === "copied";
  const copyFailed = copyState === "failed";
  const dateFormatter = useMemo(() => {
    const options = { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" } as const;
    try { return new Intl.DateTimeFormat(locale, options); }
    catch { return new Intl.DateTimeFormat("en-US", options); }
  }, [locale]);
  const publishedAt = source?.publishedAt ?? "";
  const publishedDate = new Date(`${publishedAt}T00:00:00Z`);
  const dateText = Number.isFinite(publishedDate.getTime()) && publishedDate.toISOString().slice(0, 10) === publishedAt
    ? dateFormatter.format(publishedDate) : null;
  const href = source?.href;
  const canOpen = href && /^https?:\/\//i.test(href);
  const Close = useIcon("x");
  const Copy = useIcon("copy");
  const Check = useIcon("check");
  const Link = useIcon("link");

  async function copyQuote() {
    if (!source || !open || !source.quote) return;
    const request = ++copyRequest.current;
    const copiedSourceId = source.id;
    let state: CopyResult["state"] = "copied";
    try {
      await navigator.clipboard.writeText(quoteText);
    } catch {
      state = "failed";
    }
    if (request === copyRequest.current) setCopyResult({ sourceId: copiedSourceId, text: quoteText, state });
  }

  return <div {...props} id={id} data-slot="source-preview" aria-hidden={!open} inert={!open}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (!event.defaultPrevented && event.key === "Escape" && open) { event.preventDefault(); event.stopPropagation(); onClose(); }
        }}
        className={cn("grid transition-all ease-out motion-reduce:transition-none", className,
          open ? "grid-rows-[1fr] opacity-100 duration-moderate" : "grid-rows-[0fr] opacity-0 duration-moderate-exit")}>
        <div className="min-h-0 overflow-hidden">
          {source && <section aria-labelledby={`${id}-quote-title`} className="mt-4 rounded-xl bg-surface-base p-3">
            <header className="mb-2 flex min-w-0 items-center gap-2">
              <SourceAvatar source={source} />
              <p className="min-w-0 flex-1 break-words text-label text-fg-muted">{source.domain}
                {dateText && <span className="text-fg-subtle">{source.domain ? " · " : ""}<time dateTime={publishedAt}>{dateText}</time></span>}
              </p>
              {number != null && <Badge size="sm">{number}</Badge>}
              <Button type="button" variant="ghost" size="xs" iconOnly aria-label={labels.close} onClick={onClose}><Close /></Button>
            </header>
            <h3 id={`${id}-quote-title`} className="mb-2 break-words text-body font-semibold text-fg-default">{source.title ?? source.name}</h3>
            <blockquote className="border-l-2 border-border pl-3 text-body text-fg-muted">
              {source.quote?.map((part, index) => part.highlighted
                ? <mark key={index} className="box-decoration-clone rounded-sm bg-info-surface-raised py-0.5 text-fg-default">{part.text}</mark>
                : <span key={index}>{part.text}</span>)}
            </blockquote>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {onOpenSource ? <Button type="button" variant="secondary" size="sm" trailingIcon={Link} onClick={() => onOpenSource(source)}>{labels.openSource}</Button>
                : canOpen ? <Button asChild variant="secondary" size="sm" trailingIcon={Link}><a href={href} target="_blank" rel="noopener noreferrer">{labels.openSource}</a></Button>
                : <Button type="button" variant="secondary" size="sm" trailingIcon={Link} disabled>{labels.openSource}</Button>}
              <Button type="button" variant="ghost" size="sm" leadingIcon={copied ? Check : Copy} disabled={!source.quote} onClick={copyQuote}>
                <span className="inline-grid">
                  <span className={cn("col-start-1 row-start-1", copied && "invisible")} aria-hidden={copied}>{labels.copyQuote}</span>
                  <span className={cn("col-start-1 row-start-1", !copied && "invisible")} aria-hidden={!copied}>{labels.copied}</span>
                </span>
              </Button>
            </div>
            <p role="status" aria-live="polite" className={copyFailed ? "mt-2 text-label text-fg-muted" : "sr-only"}>{copyFailed ? labels.copyFailed : copied ? labels.copied : ""}</p>
          </section>}
        </div>
      </div>;
}
