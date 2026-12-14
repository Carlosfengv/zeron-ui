"use client";

import { useTranslations } from "next-intl";
import { TopNavAppShell } from "@zeron/blocks/top-nav-app-shell-01";
import { BlockDetailPage, BlockDetailSection } from "@docs/components/blocks/BlockDetailPage";
import { SlotChromePill, SlotPlaceholder } from "@docs/components/content/SlotPlaceholder";

const code = `import { TopNavAppShell } from "@/components/blocks/top-nav-app-shell-01";

<TopNavAppShell
  brand="Product"
  context="Workspace"
  activeHref="#section-b"
  navigation={[
    { label: "Section A", href: "#section-a" },
    { label: "Section B", href: "#section-b" },
    { label: "Section C", href: "#section-c" },
  ]}
  actions={/* Header actions */}
>
  {/* Primary page content */}
</TopNavAppShell>`;

export default function TopNavAppShellBlockDoc() {
  const t = useTranslations("topNavAppShellBlock");
  return (
    <BlockDetailPage
      code={code}
      description={t("description")}
      slug="top-nav-app-shell-01"
      title={t("title")}
      preview={
        <TopNavAppShell
          className="border-0"
          brand="Product"
          context="Section"
          activeHref="#section-b"
          actions={<SlotChromePill>actions slot</SlotChromePill>}
          navigation={[
            { label: "Section A", href: "#section-a" },
            { label: "Section B", href: "#section-b" },
            { label: "Section C", href: "#section-c" },
          ]}
        >
          <div className="h-full w-full p-3">
            <SlotPlaceholder
              slot="children (PageBody)"
              label="Full-width application content surface"
              description="Stacked AppShell with a sticky centered TopNav above a full-width PageBody scroll region."
              specs={["AppShell: stacked", "TopNav: min-h 48px", "PageBody: full width (max-w-none)", "↕ scroll owner"]}
              className="h-full min-h-full w-full"
            />
          </div>
        </TopNavAppShell>
      }
    >
      <BlockDetailSection title={t("guidance")}>
        <p className="text-body text-fg-muted">{t("guidanceBody")}</p>
      </BlockDetailSection>
    </BlockDetailPage>
  );
}
