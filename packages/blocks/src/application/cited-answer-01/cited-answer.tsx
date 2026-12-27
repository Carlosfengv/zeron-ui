"use client";

import { CitedContent, CitationSourceAvatar as SourceAvatar } from "@zeron/ui/cited-content";
import { Button } from "@zeron/ui/button";
import { Container, ContainerBody, ContainerFooter } from "@zeron/ui/container";
import { useIcon } from "@zeron/ui/system/icon-context";
import { cn } from "@zeron/ui/system/utils";
import { citedAnswerEnglishLabels } from "./cited-answer-labels";
import type { CitedAnswerData, CitedAnswerProps } from "./cited-answer-types";

function summarizeAnswer({ sources, paragraphs }: CitedAnswerData) {
  const countsBySourceId = new Map(sources.map(({ id }) => [id, 0]));
  const pagesRead = sources.reduce((total, { pagesRead: pages }) =>
    total + (Number.isFinite(pages) ? Math.max(0, Math.floor(pages)) : 0), 0);
  let sentenceCount = 0;
  let citedCount = 0;

  for (const { sentences } of paragraphs) {
    sentenceCount += sentences.length;
    for (const { sourceIds } of sentences) {
      let cited = false;
      for (const id of new Set(sourceIds)) {
        const count = countsBySourceId.get(id);
        if (count === undefined) continue;
        countsBySourceId.set(id, count + 1);
        cited = true;
      }
      if (cited) citedCount += 1;
    }
  }

  return { countsBySourceId, pagesRead, sentenceCount, citedCount };
}

export function CitedAnswer({
  data,
  locale = "en-US",
  labels: suppliedLabels,
  onOpenSource,
  onFollowUp,
  className,
}: CitedAnswerProps) {
  const labels = { ...citedAnswerEnglishLabels, ...suppliedLabels };
  const Arrow = useIcon("arrow-right");
  const { countsBySourceId, pagesRead, sentenceCount, citedCount } = summarizeAnswer(data);
  const sourceAvatars = data.sources.slice(0, 3);

  return (
    <CitedContent
      sources={data.sources}
      paragraphs={data.paragraphs}
      locale={locale}
      labels={labels}
      onOpenSource={onOpenSource}
      render={<Container data-block="cited-answer" data-ai-response="" role="region" aria-label={labels.title} className={cn("w-full", className)} />}
    >
      {({ body, preview, sourceList, selectedSource, activeSource, highlighting }) => {
        const footerText = activeSource
          ? highlighting
            ? labels.citedIn(activeSource.name, countsBySourceId.get(activeSource.id) ?? 0)
            : labels.quoteFrom(activeSource.name)
          : labels.coverage(citedCount, sentenceCount);

        return (
          <>
            <ContainerBody>
              <header className="mb-3 flex min-w-0 items-center gap-2 text-body text-fg-subtle">
                {sourceAvatars.length > 0 && (
                  <div className="flex shrink-0 -space-x-2" aria-hidden="true">
                    {sourceAvatars.map((source) => (
                      <div key={source.id} className="rounded-md ring-2 ring-surface-floating">
                        <SourceAvatar source={source} />
                      </div>
                    ))}
                  </div>
                )}
                <span>{labels.summary(data.sources.length, pagesRead)}</span>
              </header>
              {body}
              {preview}
            </ContainerBody>
            {sourceList}
            <ContainerFooter className="justify-between gap-x-3">
              <p className="min-w-0 flex-1 break-words text-label text-fg-subtle" aria-live="polite">{footerText}</p>
              {onFollowUp && (
                <Button type="button" variant="ghost" size="sm" trailingIcon={Arrow} onClick={() => onFollowUp(selectedSource)}>
                  {labels.followUp}
                </Button>
              )}
            </ContainerFooter>
          </>
        );
      }}
    </CitedContent>
  );
}
