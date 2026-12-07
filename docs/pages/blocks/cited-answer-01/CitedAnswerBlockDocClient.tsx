"use client";

import { useTranslations } from "next-intl";
import type { PreviewCode } from "@docs/lib/preview-source";
import { BlockDetailPage, BlockDetailSection } from "@docs/components/blocks/BlockDetailPage";
import { CitedAnswerDemo } from "@docs/components/blocks/CitedAnswerDemo";

export function CitedAnswerBlockDocClient({ code }: { code: PreviewCode }) {
  const t = useTranslations("citedAnswerBlock");
  return <BlockDetailPage code={code} slug="cited-answer-01" title={t("title")} description={t("description")} preview={<CitedAnswerDemo />}>
    <BlockDetailSection title={t("composition")}><p className="text-body text-fg-muted">{t("compositionBody")}</p></BlockDetailSection>
    <BlockDetailSection title={t("dataContract")}><p className="text-body text-fg-muted">{t("dataContractBody")}</p></BlockDetailSection>
    <BlockDetailSection title={t("behavior")}><p className="text-body text-fg-muted">{t("behaviorBody")}</p></BlockDetailSection>
  </BlockDetailPage>;
}
