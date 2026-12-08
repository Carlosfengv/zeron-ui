"use client";

import {
  InlineNotice,
  InlineNoticeAction,
  InlineNoticeContent,
  type InlineNoticeTone,
} from "@zeron/ui/inline-notice";
import { Badge } from "@zeron/ui/badge";
import { ComponentPreview } from "@docs/components/content/ComponentPreview";
import { DocPage, DocSection } from "@docs/components/content/DocPage";
import { PropsTable, type PropDef } from "@docs/components/content/PropsTable";
import { VariantPlayground } from "@docs/components/playground/variant-playground";
import { useTranslations } from "next-intl";
import { useIcon } from "@zeron/icons/context";

const basicCode = `import {
  InlineNotice, InlineNoticeContent,
} from "./components/inline-notice";

<InlineNotice>
  <InlineNoticeContent>
    This feature is available in the new editor.
  </InlineNoticeContent>
</InlineNotice>`;

const badgeCompositionCode = `<InlineNotice>
  <Badge size="sm" color="violet">Pro</Badge>
  <InlineNoticeContent>Available on paid plans.</InlineNoticeContent>
</InlineNotice>

<InlineNotice variant="emphasized" tone="warning" badge="Expiring">
  <InlineNoticeContent>Credentials expire in 3 days.</InlineNoticeContent>
</InlineNotice>`;

const compositionCode = `<InlineNotice variant="emphasized" tone="danger">
  <InlineNoticeContent>
    Payment could not be completed for <code>INV-2048</code>.
  </InlineNoticeContent>
  <InlineNoticeAction>
    <button type="button">Review</button>
  </InlineNoticeAction>
</InlineNotice>`;

const inlineCode = `<p>
  Deployment is ready. {" "}
  <InlineNotice>
    <InlineNoticeContent>Only team members can open this URL.</InlineNoticeContent>
  </InlineNotice>{" "}
  Share it after access is configured.
</p>`;

const activityCode = `import { useIcon } from "@zeron/icons/context";
import { InlineNotice, InlineNoticeContent } from "./components/inline-notice";

function RefreshNotice() {
  const Refresh = useIcon("rotate-ccw");

  return (
    <InlineNotice variant="emphasized" tone="info">
      <span aria-hidden="true" className="inline-flex h-5 shrink-0 items-center">
        <span className="inline-flex animate-spin motion-reduce:animate-none">
          <Refresh className="size-4" />
        </span>
      </span>
      <InlineNoticeContent>
        Refreshing the previous results. The current page will update when the request completes.
      </InlineNoticeContent>
    </InlineNotice>
  );
}`;

export default function InlineNoticeDoc() {
  const Refresh = useIcon("rotate-ccw");
  const t = useTranslations("inlineNotice");
  const toneExamples: Array<{ tone: InlineNoticeTone; message: string }> = [
    { tone: "neutral", message: t("neutralMessage") },
    { tone: "info", message: t("infoMessage") },
    { tone: "success", message: t("successMessage") },
    { tone: "warning", message: t("warningMessage") },
    { tone: "danger", message: t("dangerMessage") },
  ];
  const basicNotice = (
    <InlineNotice>
      <InlineNoticeContent>{t("basicMessage")}</InlineNoticeContent>
    </InlineNotice>
  );
  const emphasizedVariants = toneExamples.map(({ tone, message }) => ({
    value: `emphasized-${tone}`,
    label: `${t("emphasized")} · ${tone}`,
    code: `<InlineNotice variant="emphasized" tone="${tone}">\n  <InlineNoticeContent>${message}</InlineNoticeContent>\n</InlineNotice>`,
    preview: (
      <InlineNotice key={tone} variant="emphasized" tone={tone}>
        <InlineNoticeContent>{message}</InlineNoticeContent>
      </InlineNotice>
    ),
  }));

  const rootProps: PropDef[] = [
    {
      name: "variant",
      type: '"subtle" | "emphasized"',
      default: '"subtle"',
      description: t("variantProp"),
    },
    {
      name: "tone",
      type: '"neutral" | "info" | "success" | "warning" | "danger"',
      description: t("toneProp"),
    },
    { name: "badge", type: "ReactNode", description: t("badgeProp") },
    { name: "role", type: '"status" | "alert" | ...', description: t("roleProp") },
    { name: "children", type: "ReactNode", description: t("childrenProp") },
    { name: "className", type: "string", description: t("classNameProp") },
  ];

  const partProps: PropDef[] = [
    { name: "InlineNoticeContent", type: "span", description: t("contentPart") },
    { name: "InlineNoticeAction", type: "span", description: t("actionPart") },
  ];

  return (
    <DocPage
      title="InlineNotice"
      slug="inline-notice"
      description={t("description")}
    >
      <DocSection title={t("playground")}>
        <VariantPlayground
          variants={[
            {
              value: "subtle",
              label: t("subtle"),
              code: basicCode,
              preview: basicNotice,
            },
            ...emphasizedVariants,
          ]}
        />
      </DocSection>

      <DocSection title={t("basic")}>
        <ComponentPreview code={basicCode}>{basicNotice}</ComponentPreview>
      </DocSection>

      <DocSection title={t("badgeComposition")}>
        <ComponentPreview code={badgeCompositionCode}>
          <div className="flex w-full max-w-xl flex-col items-start gap-3">
            <InlineNotice>
              <Badge size="sm" color="violet">{t("categoryBadge")}</Badge>
              <InlineNoticeContent>{t("categoryMessage")}</InlineNoticeContent>
            </InlineNotice>
            <InlineNotice variant="emphasized" tone="warning" badge={t("statusBadge")}>
              <InlineNoticeContent>{t("statusMessage")}</InlineNoticeContent>
            </InlineNotice>
          </div>
        </ComponentPreview>
      </DocSection>

      <DocSection title={t("emphasizedVariants")}>
        <ComponentPreview code={emphasizedVariants.map(({ code }) => code).join("\n\n")}>
          <div className="flex w-full max-w-xl flex-col items-start gap-3">
            {emphasizedVariants.map(({ preview }) => preview)}
          </div>
        </ComponentPreview>
      </DocSection>

      <DocSection title={t("composition")}>
        <ComponentPreview code={compositionCode}>
          <InlineNotice variant="emphasized" tone="danger">
            <InlineNoticeContent>
              {t("compositionPrefix")} <code className="font-mono">INV-2048</code>.
            </InlineNoticeContent>
            <InlineNoticeAction>
              <button type="button">{t("compositionAction")}</button>
            </InlineNoticeAction>
          </InlineNotice>
        </ComponentPreview>
      </DocSection>

      <DocSection title={t("inlineContext")}>
        <ComponentPreview code={inlineCode}>
          <p className="max-w-xl text-body text-fg-default">
            {t("inlineBefore")}{" "}
            <InlineNotice>
              <InlineNoticeContent>{t("inlineMessage")}</InlineNoticeContent>
            </InlineNotice>{" "}
            {t("inlineAfter")}
          </p>
        </ComponentPreview>
      </DocSection>

      <DocSection title={t("usageGuidance")}>
        <div className="flex max-w-2xl flex-col gap-3 text-body text-fg-muted">
          <p>{t("usageBody")}</p>
          <p>{t("emphasizedBody")}</p>
          <p>{t("alertBody")}</p>
        </div>
      </DocSection>

      <DocSection title={t("accessibility")}>
        <div className="flex max-w-2xl flex-col gap-3 text-body text-fg-muted">
          <p>{t("accessibilityBody")}</p>
          <p>{t("liveRegionBody")}</p>
        </div>
      </DocSection>

      <DocSection title={t("activity")}>
        <ComponentPreview code={activityCode}>
          <InlineNotice variant="emphasized" tone="info">
            <span aria-hidden="true" className="inline-flex h-5 shrink-0 items-center">
              <span className="inline-flex animate-spin motion-reduce:animate-none">
                <Refresh className="size-4" />
              </span>
            </span>
            <InlineNoticeContent>{t("activityMessage")}</InlineNoticeContent>
          </InlineNotice>
        </ComponentPreview>
        <p className="mt-3 max-w-2xl text-body text-fg-muted">{t("activityGuidance")}</p>
      </DocSection>

      <DocSection title={t("apiReference")}>
        <div className="flex flex-col gap-8">
          <div className="flex flex-col gap-3">
            <h3 className="text-body font-medium text-fg-default">InlineNotice</h3>
            <PropsTable props={rootProps} />
          </div>
          <div className="flex flex-col gap-3">
            <h3 className="text-body font-medium text-fg-default">{t("parts")}</h3>
            <PropsTable props={partProps} />
          </div>
        </div>
      </DocSection>
    </DocPage>
  );
}
