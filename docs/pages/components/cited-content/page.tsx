"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/app/_i18n/navigation";
import { ComponentPreview } from "@docs/components/content/ComponentPreview";
import { DocPage, DocSection } from "@docs/components/content/DocPage";
import { PropsTable } from "@docs/components/content/PropsTable";
import { CitedContentExample, CitedContentMessageExample, CitationPartsExample } from "./example";

const code = `import { CitedContent } from "@/components/ui/cited-content";

<CitedContent
  sources={[{ id: "guide", name: "Guide", quote: [{ text: "Keep a stable prefix." }] }]}
  paragraphs={[{ id: "answer", sentences: [
    { id: "one", text: "Reuse stable prefixes.", sourceIds: ["guide"] },
  ] }]}
  onOpenSource={(source) => openSource(source)}
/>`;

const partsCode = `import { Citation, Sources, SourcePreview } from "@/components/ui/cited-content";

<Citation number={1} label={citationLabel} active={expandedId === source.id}
  aria-expanded={expandedId === source.id} aria-controls={previewId}
  onClick={(event) => selectSource(source, event.currentTarget)} />
<Sources sources={sources} activeId={activeId} expandedId={expandedId} previewId={previewId}
  onSelect={(source, event) => selectSource(source, event.currentTarget)} />
<SourcePreview source={selectedSource} id={previewId} open={expandedId != null}
  onClose={closeQuote} />`;

export default function CitedContentDoc() {
  const t = useTranslations("cited-content");
  return <DocPage title="CitedContent" slug="cited-content" description={t("description")}>
    <DocSection title={t("basic")}>
      <p className="mb-4 text-body text-fg-muted">{t("basicBody")}</p>
      <ComponentPreview code={code} padding="responsive" coverSource><CitedContentExample /></ComponentPreview>
    </DocSection>
    <DocSection title={t("composition")}>
      <p className="mb-4 text-body text-fg-muted">{t("compositionBody")}</p>
      <ComponentPreview code={'<ChatMessage from="assistant"><CitedContent sources={sources} paragraphs={paragraphs}>\n  {({ body, sourceList, preview }) => <div>{body}{sourceList}{preview}</div>}\n</CitedContent></ChatMessage>'}><CitedContentMessageExample /></ComponentPreview>
    </DocSection>
    <section id="citation-parts" className="scroll-mt-6">
      <DocSection title={t("parts")}>
        <p className="text-body text-fg-muted">{t("partsBody")}</p>
        <ComponentPreview code={partsCode} padding="responsive"><CitationPartsExample /></ComponentPreview>
        <PropsTable props={[
          { name: "Citation", type: "CitationProps", description: t("citationPart") },
          { name: "Sources", type: "SourcesProps<TSource>", description: t("sourcesPart") },
          { name: "SourcePreview", type: "SourcePreviewProps<TSource>", description: t("previewPart") },
        ]} />
      </DocSection>
    </section>
    <DocSection title={t("ownership")}>
      <p className="text-body text-fg-muted">{t("ownershipBody")}</p>
      <Link href="/docs/blocks/cited-answer-01" className="mt-3 inline-block text-body text-fg-default underline underline-offset-4">{t("blockLink")}</Link>
    </DocSection>
    <DocSection title={t("api")}><PropsTable props={[
      { name: "sources", type: "readonly TSource[] (TSource extends CitationSource)", description: t("sourcesProp") },
      { name: "paragraphs", type: "readonly CitedContentParagraph[]", description: t("paragraphsProp") },
      { name: "defaultSelectedId", type: "string", description: t("selectionProp") },
      { name: "onOpenSource", type: "(source: TSource) => void", description: t("openProp") },
      { name: "render / children", type: "useRender root / (state: CitedContentRenderState<TSource>) => ReactNode", description: t("renderProp") },
      { name: "labels / locale / HTML attributes", type: "Partial<CitedContentLabels> / string / HTMLAttributes<HTMLDivElement>", description: t("labelsProp") },
    ]} /></DocSection>
  </DocPage>;
}
