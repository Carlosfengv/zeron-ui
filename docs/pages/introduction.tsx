"use client";

import { docOrder } from "@docs/lib/components";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { Button } from "@zeron/ui/button";
import { InstallCommand } from "@docs/components/content/InstallCommand";
import { IntroPager } from "@docs/components/navigation/IntroPager";
import { SkillInstall } from "@docs/components/content/SkillInstall";

export default function DocsIndex() {
  const t = useTranslations("introduction");
  const common = useTranslations("common");
  const locale = useLocale();
  const firstComponent = docOrder[0];

  return (
    <div className="flex flex-col gap-8 px-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1
            className="text-heading text-fg-default mb-2 font-bold wrap-anywhere"
          >
            {t("title")}
          </h1>
          <p className="doc-prose text-fg-muted">
            {t("description")}
          </p>
        </div>
        {firstComponent && <IntroPager nextSlug={firstComponent.slug} nextName={firstComponent.name} />}
      </div>

      <section className="flex flex-col gap-6 text-body text-fg-default/90">
        <div className="flex flex-col gap-2">
          <h3
            className="text-title text-fg-default font-semibold"
          >
            {t("motionTitle")}
          </h3>
          <p className="doc-prose">
            {t("motionBody")}
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <h3
            className="text-title text-fg-default font-semibold"
          >
            {t("hoverTitle")}
          </h3>
          <p className="doc-prose">
            {t("hoverBody")}
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <h3
            className="text-title text-fg-default font-semibold"
          >
            {t("springTitle")}
          </h3>
          <p className="doc-prose">
            {t.rich("springBody", {
              code: (content) => <code className="rounded bg-surface-raised px-1 font-mono text-fg-default">{content}</code>,
            })}
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <h3
            className="text-title text-fg-default font-semibold"
          >
            {t("compatibilityTitle")}
          </h3>
          <p className="doc-prose">
            {t("compatibilityBody")}
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <h3
            className="text-title text-fg-default font-semibold"
          >
            {t("customizeTitle")}
          </h3>
          <p className="doc-prose">
            {t("customizeBody")}
          </p>
        </div>
      </section>

      <hr className="border-border-subtle my-8" />
      <Button asChild variant="secondary"><Link href={locale === "en" ? "/en/docs/ai" : "/docs/ai"}>{locale === "en" ? "AI usage guide" : "AI 使用指南"}</Link></Button>
        <Button asChild variant="ghost"><Link href={locale === "en" ? "/en/docs/components/surfaces" : "/docs/components/surfaces"}>{locale === "en" ? "Surfaces & Elevation" : "五层光影表面"}</Link></Button>
        <Button asChild variant="ghost"><Link href={locale === "en" ? "/en/docs/components/semantic-tokens" : "/docs/components/semantic-tokens"}>{locale === "en" ? "Semantic Tokens" : "语义色彩令牌"}</Link></Button>
        <Button asChild variant="ghost"><Link href={locale === "en" ? "/en/docs/components/motion" : "/docs/components/motion"}>{locale === "en" ? "Tactile Motion" : "物理弹簧动效"}</Link></Button>
        <Button asChild variant="ghost"><Link href={locale === "en" ? "/en/docs/icons/catalog" : "/docs/icons/catalog"}>{locale === "en" ? "Icon Catalog" : "多风格图标库"}</Link></Button>
      <SkillInstall />

      <hr className="border-border-subtle my-8" />
      <div className="flex flex-col gap-3 mb-4">
        <h2
          className="text-title text-fg-default font-semibold"
        >
            {common("installation")}
        </h2>
        <div className="flex flex-col gap-2 mt-2">
          <p className="doc-prose text-fg-muted flex items-center gap-2 ml-1">
            <span className="inline-flex items-center justify-center size-[18px] rounded-full bg-muted text-fg-muted text-label shrink-0 font-medium">1</span>
            {t("initialize")}
          </p>
          <InstallCommand value="npx zeron-ui init" compact />
        </div>
        <div className="flex flex-col gap-2 mt-2">
          <p className="doc-prose text-fg-muted flex items-center gap-2 ml-1">
            <span className="inline-flex items-center justify-center size-[18px] rounded-full bg-muted text-fg-muted text-label shrink-0 font-medium">2</span>
            {t("installAny")}
          </p>
          <InstallCommand value="npx zeron-ui add button" compact />
        </div>
        <hr className="border-border-subtle mt-4" />
        <p className="doc-prose text-fg-muted">
          {t("registry")}
        </p>
        <div className="max-w-full overflow-x-auto">
          <InstallCommand value="npx shadcn@latest add https://zeron-ui.vercel.app/r/button.json" compact />
        </div>
        <p className="doc-prose text-fg-muted">
          {t("dependencies")}
        </p>
      </div>

      <hr className="border-border-subtle my-8" />
      <div className="flex flex-col gap-3 mb-4">
        <h2
          className="text-title text-fg-default font-semibold"
        >
          {t("iconsTitle")}
        </h2>
        <p className="doc-prose text-fg-muted">
          {t("iconsBody")}
        </p>
      </div>
    </div>
  );
}
