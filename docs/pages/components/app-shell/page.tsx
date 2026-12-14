"use client";

import { AppShell, AppShellHeader, AppShellMain, AppShellSidebar } from "@zeron/ui/app-shell";
import { ComponentPreview } from "@docs/components/content/ComponentPreview";
import { SlotPlaceholder } from "@docs/components/content/SlotPlaceholder";
import { VariantPlayground } from "@docs/components/playground/variant-playground";
import { DocPage, DocSection } from "@docs/components/content/DocPage";
import { PropsTable, type PropDef } from "@docs/components/content/PropsTable";

const sidebarCode = `import {
  AppShell,
  AppShellHeader,
  AppShellMain,
  AppShellSidebar,
} from "@zeron/ui/app-shell";

<AppShell layout="sidebar">
  <AppShellSidebar>{/* Persistent Sidebar navigation */}</AppShellSidebar>
  <AppShellHeader>{/* Optional sticky header */}</AppShellHeader>
  <AppShellMain>{/* Primary page layout */}</AppShellMain>
</AppShell>`;

const stackedCode = `import {
  AppShell,
  AppShellHeader,
  AppShellMain,
} from "@zeron/ui/app-shell";

<AppShell layout="stacked">
  <AppShellHeader>{/* Sticky TopNav header */}</AppShellHeader>
  <AppShellMain>{/* Primary page layout */}</AppShellMain>
</AppShell>`;

const sidebarWithoutHeaderCode = `import {
  AppShell,
  AppShellMain,
  AppShellSidebar,
} from "@zeron/ui/app-shell";

<AppShell layout="sidebar">
  <AppShellSidebar>{/* Persistent Sidebar navigation */}</AppShellSidebar>
  <AppShellMain>{/* Full-height main region */}</AppShellMain>
</AppShell>`;

const props: PropDef[] = [
  {
    name: "AppShell",
    type: 'div props & { layout?: "sidebar" | "stacked" }',
    default: '"sidebar"',
    description:
      "Application frame. Use sidebar for a side region and stacked for a header-over-content flow.",
  },
  {
    name: "AppShellSidebar",
    type: 'div props & { side?: "left" | "right"; width?: CSSProperties["width"] }',
    default: 'side: "left"; width: 260px without a Sidebar child',
    description:
      "Optional persistent navigation column. When its direct child is a Sidebar, omit width so the main column follows the Sidebar width animation. Set width to keep an explicit track width.",
  },
  {
    name: "AppShellHeader",
    type: "header props",
    description: "Optional sticky header in the main column.",
  },
  {
    name: "AppShellMain",
    type: "main props & { landmark?: boolean }",
    default: "landmark: true",
    description:
      "The single primary content landmark. Set landmark to false only inside an embedded preview or nested shell.",
  },
];

function SidebarShellBlueprint({ withHeader = true }: { withHeader?: boolean }) {
  return (
    <div className="w-full p-4 group-data-[fullscreen=true]/preview-content:h-full">
      <AppShell
        layout="sidebar"
        className="min-h-[260px] w-full overflow-hidden rounded-xl border border-border group-data-[fullscreen=true]/preview-content:h-full group-data-[fullscreen=true]/preview-content:min-h-0"
      >
        <AppShellSidebar width="210px" className="border-r border-border p-2">
          <SlotPlaceholder
            slot="AppShellSidebar"
            label="Navigation rail"
            description="Persistent side track; collapses to drawer below xl."
            specs={["w: 260px default", "row-span-2", "max-xl: w-0"]}
            className="h-full"
          />
        </AppShellSidebar>

        {withHeader && (
          <AppShellHeader className="border-b border-border bg-surface-base p-2">
            <SlotPlaceholder
              slot="AppShellHeader"
              label="Sticky header"
              specs={["sticky top-0", "z-raised"]}
              density="compact"
            />
          </AppShellHeader>
        )}

        <AppShellMain landmark={false} className="p-2">
          <SlotPlaceholder
            slot="AppShellMain"
            label="Primary content landmark"
            description={
              withHeader
                ? "Fills the remaining width and height beside the sidebar."
                : "Spans both grid rows when AppShellHeader is omitted."
            }
            specs={
              withHeader
                ? ["1fr × 1fr", "min-w-0", "hosts PageLayout"]
                : ["1fr × row-span-2", "min-w-0", "hosts PageLayout"]
            }
            className="h-full min-h-[172px]"
          />
        </AppShellMain>
      </AppShell>
    </div>
  );
}

function StackedShellBlueprint() {
  return (
    <div className="w-full p-4 group-data-[fullscreen=true]/preview-content:h-full">
      <AppShell
        layout="stacked"
        className="min-h-[240px] w-full overflow-hidden rounded-xl border border-border group-data-[fullscreen=true]/preview-content:h-full group-data-[fullscreen=true]/preview-content:min-h-0"
      >
        <AppShellHeader className="border-b border-border bg-surface-base p-2">
          <SlotPlaceholder
            slot="AppShellHeader"
            label="Top navigation bar"
            specs={["sticky top-0", "min-h: 48px", "z-raised"]}
            density="compact"
          />
        </AppShellHeader>

        <AppShellMain landmark={false} className="p-2">
          <SlotPlaceholder
            slot="AppShellMain"
            label="Stacked content landmark"
            description="Full-width vertical flow below the top header."
            specs={["flex-1", "min-h-0", "hosts PageLayout"]}
            className="h-full min-h-[164px]"
          />
        </AppShellMain>
      </AppShell>
    </div>
  );
}

export default function AppShellDoc() {
  return (
    <DocPage
      title="AppShell"
      slug="app-shell"
      description="A composable application frame with no router or navigation-state coupling."
    >
      <DocSection title="Playground">
        <VariantPlayground
          padding="none"
          align="bottom"
          minHeightClass="min-h-[296px]"
          variants={[
            {
              value: "sidebar",
              label: "Sidebar",
              code: sidebarCode,
              preview: <SidebarShellBlueprint withHeader />,
            },
            {
              value: "sidebar-no-header",
              label: "Sidebar without header",
              code: sidebarWithoutHeaderCode,
              preview: <SidebarShellBlueprint withHeader={false} />,
            },
            {
              value: "stacked",
              label: "Stacked",
              code: stackedCode,
              preview: <StackedShellBlueprint />,
            },
          ]}
        />
      </DocSection>

      <DocSection title="Sidebar layout">
        <ComponentPreview
          code={sidebarCode}
          padding="none"
          minHeightClass="min-h-[296px]"
          align="bottom"
          fullScreenable
          coverSource
        >
          <SidebarShellBlueprint withHeader />
        </ComponentPreview>
      </DocSection>

      <DocSection title="Sidebar without header">
        <ComponentPreview
          code={sidebarWithoutHeaderCode}
          padding="none"
          minHeightClass="min-h-[296px]"
          align="bottom"
          fullScreenable
        >
          <SidebarShellBlueprint withHeader={false} />
        </ComponentPreview>
      </DocSection>

      <DocSection title="Stacked layout">
        <ComponentPreview
          code={stackedCode}
          padding="none"
          minHeightClass="min-h-[272px]"
          align="bottom"
          fullScreenable
        >
          <StackedShellBlueprint />
        </ComponentPreview>
      </DocSection>

      <DocSection title="API Reference">
        <PropsTable props={props} />
      </DocSection>
    </DocPage>
  );
}
