"use client";

import { useState } from "react";
import { ResourceDetailLayout } from "@zeron/ui/resource-detail-layout";
import { Tabs, TabsList, TabItem } from "@zeron/ui/tabs";
import { ComponentPreview } from "@docs/components/content/ComponentPreview";
import { SlotChromePill, SlotPlaceholder } from "@docs/components/content/SlotPlaceholder";
import { VariantPlayground } from "@docs/components/playground/variant-playground";
import { DocPage, DocSection } from "@docs/components/content/DocPage";
import { PropsTable, type PropDef } from "@docs/components/content/PropsTable";

const bodyScrollCode = `import { ResourceDetailLayout } from "@zeron/ui/resource-detail-layout";

<ResourceDetailLayout
  title="Resource Title"
  description="Concise resource summary"
  navigation={/* Breadcrumb navigation */}
  leading={/* Resource icon or logo */}
  status={/* Status badge */}
  actions={/* Primary resource actions */}
  tabs={/* Optional route or view tabs */}
  aside={/* Auxiliary metadata panel */}
  asideLabel="Resource metadata"
  asideWidth="20rem"
  columnsAt="xl"
  scrollMode="body"
>
  {/* Primary detail content */}
</ResourceDetailLayout>`;

const columnsScrollCode = `import { ResourceDetailLayout } from "@zeron/ui/resource-detail-layout";

<ResourceDetailLayout
  title="Resource Title"
  description="Independent desktop column scrolling"
  navigation={/* Breadcrumb navigation */}
  recordNavigation={/* Close / Previous / Next record bar */}
  actions={/* Primary resource actions */}
  aside={/* Independently scrolling metadata sidebar */}
  asideLabel="Resource metadata"
  asideWidth="20rem"
  columnsAt="lg"
  scrollMode="columns"
  className="h-full"
>
  {/* Independently scrolling primary column */}
</ResourceDetailLayout>`;

const props: PropDef[] = [
  {
    name: "title",
    type: "string",
    description: "Non-empty page title rendered as the layout's single h1 inside the summary header.",
  },
  {
    name: "description",
    type: "ReactNode",
    description: "Optional concise subtitle rendered directly below the title.",
  },
  {
    name: "navigation",
    type: "ReactNode",
    description: "Breadcrumbs or route-level context rendered inside PageHeader above the content surface.",
  },
  {
    name: "recordNavigation",
    type: "ReactNode",
    description: "Optional top strip inside PageContent for closing the detail or stepping between adjacent records.",
  },
  {
    name: "leading",
    type: "ReactNode",
    description: "Optional 40px icon or avatar frame rendered before the title.",
  },
  {
    name: "status",
    type: "ReactNode",
    description: "Status indicator placed beside the title and outside the h1.",
  },
  {
    name: "actions",
    type: "ReactNode",
    description: "Right-aligned page-level actions in the summary header.",
  },
  {
    name: "tabs",
    type: "ReactNode",
    description: "Optional TabsList or route tabs pinned beneath the summary header.",
  },
  {
    name: "aside",
    type: "ReactNode",
    description: "Auxiliary fact column rendered via PageAside beside the primary children column.",
  },
  {
    name: "asideLabel",
    type: "string",
    description: "Accessible name for the PageAside landmark when aside is provided.",
  },
  {
    name: "asideWidth / asideSide / columnsAt",
    type: 'CSSProperties["width"] / "left" | "right" / "lg" | "xl"',
    default: '"20rem" / "right" / "xl"',
    description: "Controls the auxiliary column width, side placement, and responsive breakpoint.",
  },
  {
    name: "scrollMode",
    type: '"body" | "columns"',
    default: '"body"',
    description: "Choose body for one shared scroller, or columns for independent primary and aside desktop scrollers.",
  },
];

function ResourceDetailBlueprint({
  scrollMode = "body",
  withRecordNavigation = false,
}: {
  scrollMode?: "body" | "columns";
  withRecordNavigation?: boolean;
}) {
  const [tab, setTab] = useState("overview");

  return (
    <div className="h-[34rem] w-full bg-surface-base group-data-[fullscreen=true]/preview-content:h-full">
      <ResourceDetailLayout
        title="Resource Title"
        description="Single-line description slot beneath PageTitle"
        scrollMode={scrollMode}
        columnsAt="lg"
        asideWidth="16rem"
        asideLabel="Auxiliary blueprint slot"
        className="h-full"
        navigation={<SlotChromePill>navigation · Breadcrumb</SlotChromePill>}
        recordNavigation={
          withRecordNavigation ? (
            <div className="flex w-full items-center justify-between px-3 py-2">
              <SlotChromePill>recordNavigation · Close / Back</SlotChromePill>
              <SlotChromePill>Prev / Next</SlotChromePill>
            </div>
          ) : undefined
        }
        leading={<span className="font-mono text-label text-fg-muted">40</span>}
        status={<SlotChromePill>status</SlotChromePill>}
        actions={<SlotChromePill>actions slot</SlotChromePill>}
        tabs={
          <Tabs value={tab} onValueChange={setTab} variant="underline">
            <TabsList>
              <TabItem value="overview" label="Tab A" />
              <TabItem value="config" label="Tab B" />
              <TabItem value="logs" label="Tab C" />
            </TabsList>
          </Tabs>
        }
        aside={
          <SlotPlaceholder
            slot="aside (PageAside)"
            label="Auxiliary facts"
            description="Collapses beneath children below columnsAt breakpoint."
            specs={[
              "w: 20rem default",
              "gap: 12px (gap-3)",
              scrollMode === "columns" ? "↕ independent scroll" : "shared body scroll",
            ]}
            scrollable={scrollMode === "columns"}
            className="min-h-[14rem]"
          />
        }
      >
        <SlotPlaceholder
          slot={`children (PagePrimary · ${tab})`}
          label="Primary detail surface"
          description="Fills remaining horizontal space beside aside; header and tabs remain pinned above."
          specs={[
            "1fr track",
            "p: 12px (p-3)",
            scrollMode === "columns" ? "↕ independent scroll" : "↕ shared PageBody scroll",
          ]}
          scrollable
          className="min-h-[16rem]"
        />
      </ResourceDetailLayout>
    </div>
  );
}

export default function ResourceDetailLayoutDoc() {
  return (
    <DocPage
      title="ResourceDetailLayout"
      slug="resource-detail-layout"
      description="A full-width detail-page layout preset with fixed navigation, summary header, optional tabs, and body or independent column scrolling."
    >
      <DocSection title="Playground">
        <VariantPlayground
          padding="none"
          minHeightClass="min-h-[544px]"
          variants={[
            {
              value: "body",
              label: "Shared body scroll",
              code: bodyScrollCode,
              preview: <ResourceDetailBlueprint scrollMode="body" />,
            },
            {
              value: "columns",
              label: "Independent column scroll",
              code: columnsScrollCode,
              preview: <ResourceDetailBlueprint scrollMode="columns" withRecordNavigation />,
            },
          ]}
        />
      </DocSection>

      <DocSection title="Standard detail skeleton">
        <ComponentPreview
          code={bodyScrollCode}
          padding="none"
          minHeightClass="min-h-[544px]"
          fullScreenable
          coverSource
        >
          <ResourceDetailBlueprint scrollMode="body" />
        </ComponentPreview>
      </DocSection>

      <DocSection title="Independent column scrolling">
        <ComponentPreview
          code={columnsScrollCode}
          padding="none"
          minHeightClass="min-h-[544px]"
          fullScreenable
        >
          <ResourceDetailBlueprint scrollMode="columns" withRecordNavigation />
        </ComponentPreview>
      </DocSection>

      <DocSection title="API Reference">
        <PropsTable props={props} />
      </DocSection>
    </DocPage>
  );
}
