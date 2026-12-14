"use client";

import { useState, type ReactNode } from "react";
import {
  PageBody,
  PageAside,
  PageActions,
  PageColumns,
  PageContent,
  PageContentHeader,
  PageDescription,
  PageHeader,
  PageHeaderContent,
  PageLayout,
  PageSidebar,
  PagePrimary,
  PageSubnav,
  PageSubnavItem,
  PageSubnavList,
  PageTitle,
} from "@zeron/ui/page-layout";
import { ComponentPreview } from "@docs/components/content/ComponentPreview";
import { SlotChromePill, SlotPlaceholder } from "@docs/components/content/SlotPlaceholder";
import { VariantPlayground } from "@docs/components/playground/variant-playground";
import { DocPage, DocSection } from "@docs/components/content/DocPage";
import { PropsTable, type PropDef } from "@docs/components/content/PropsTable";
import { useIcon } from "@zeron/icons/context";

const compositionCode = `<PageLayout gutter="none" className="h-[32rem]">
  <PageHeader>
    <PageHeaderContent icon={SectionIcon}>
      <nav aria-label="Breadcrumb">Section / Subview</nav>
    </PageHeaderContent>
  </PageHeader>
  <PageContent>
    <PageContentHeader>
      <PageSubnav aria-label="Section views">
        <PageSubnavList activeValue="view-a">
          <PageSubnavItem value="view-a" icon={OverviewIcon}>View A</PageSubnavItem>
          <PageSubnavItem value="view-b" icon={MembersIcon}>View B</PageSubnavItem>
        </PageSubnavList>
      </PageSubnav>
      <PageActions>{/* Primary header actions */}</PageActions>
    </PageContentHeader>
    <PageBody className="p-3">
      {/* Primary scrollable content */}
    </PageBody>
  </PageContent>
</PageLayout>`;

const titleCompositionCode = `<PageLayout gutter="none" className="h-[32rem]">
  <PageHeader>
    <PageHeaderContent icon={SectionIcon}>
      <nav aria-label="Breadcrumb">Section</nav>
    </PageHeaderContent>
  </PageHeader>
  <PageContent>
    <PageContentHeader>
      <PageHeaderContent icon={FolderIcon}>
        <div className="min-w-0">
          <PageTitle>Page Title</PageTitle>
          <PageDescription className="mt-0">Optional supporting summary.</PageDescription>
        </div>
      </PageHeaderContent>
      <PageActions>{/* Primary header actions */}</PageActions>
    </PageContentHeader>
    <PageBody className="p-3">
      {/* Primary scrollable content */}
    </PageBody>
  </PageContent>
</PageLayout>`;

const bodyOnlyCode = `<PageLayout gutter="none" className="h-[24rem]">
  <PageContent>
    <PageBody className="p-3">
      {/* Full-surface scrollable body */}
    </PageBody>
  </PageContent>
</PageLayout>`;

const resourceListCode = `import {
  PageActions,
  PageBody,
  PageContent,
  PageContentHeader,
  PageHeader,
  PageHeaderContent,
  PageLayout,
  PageTitle,
} from "@zeron/ui/page-layout";

export function StandardListSkeleton() {
  return (
    <PageLayout size="full" gutter="default" className="h-full">
      <PageHeader>
        <PageHeaderContent>
          <nav aria-label="Breadcrumb">Workspace / Resources</nav>
        </PageHeaderContent>
      </PageHeader>
      <PageContent>
        <PageContentHeader>
          <PageHeaderContent>
            <PageTitle>Resources</PageTitle>
          </PageHeaderContent>
          <PageActions>{/* Primary create or filter actions */}</PageActions>
        </PageContentHeader>
        {/* Add PageSubnav before PageBody only when the route has peer views. */}
        <PageBody className="max-w-none p-3">
          {/* Place DataTable or ResourceListTable directly inside PageBody */}
        </PageBody>
      </PageContent>
    </PageLayout>
  );
}`;

const sidebarCode = `<PageLayout className="h-[28rem]">
  <PageSidebar width="200px" aria-label="Local navigation">
    {/* Local filter or secondary navigation tree */}
  </PageSidebar>
  <PageContent>
    <PageBody className="p-3">
      {/* Primary scrollable content */}
    </PageBody>
  </PageContent>
</PageLayout>`;

const columnsCode = `<PageLayout gutter="default" className="h-[24rem]">
  <PageContent>
    <PageBody className="p-4">
      <PageColumns asideWidth="20rem" columnsAt="lg" asideSide="right">
        <PageAside aria-label="Auxiliary panel">{/* Complementary metadata */}</PageAside>
        <PagePrimary>{/* Primary content column */}</PagePrimary>
      </PageColumns>
    </PageBody>
  </PageContent>
</PageLayout>`;

const previewSections = {
  primary: {
    label: "View A",
    slot: "PageBody · View A",
    description: "Fixed header & subnav remain anchored while PageBody owns vertical scroll.",
  },
  secondary: {
    label: "View B",
    slot: "PageBody · View B",
    description: "Peer route views swap inside PageBody without remounting PageContentHeader.",
  },
  activity: {
    label: "View C",
    slot: "PageBody · View C",
    description: "Supports scrolling content with centered max-w-[1280px] reading width.",
  },
} as const;

function PageSubnavPreview({ action }: { action?: ReactNode }) {
  const [activeSection, setActiveSection] = useState<keyof typeof previewSections>("primary");
  const section = previewSections[activeSection];
  const OverviewIcon = useIcon("home");
  const MembersIcon = useIcon("users");
  const ActivityIcon = useIcon("clock");
  const icons = { primary: OverviewIcon, secondary: MembersIcon, activity: ActivityIcon };

  return (
    <PageContent>
      <PageContentHeader>
        <PageSubnav aria-label="Section subnavigation">
          <PageSubnavList activeValue={activeSection}>
            {(Object.entries(previewSections) as [keyof typeof previewSections, (typeof previewSections)[keyof typeof previewSections]][]).map(([value, item]) => (
              <PageSubnavItem
                key={value}
                value={value}
                icon={icons[value]}
                href={`#${value}`}
                onClick={(event) => {
                  event.preventDefault();
                  setActiveSection(value);
                }}
              >
                {item.label}
              </PageSubnavItem>
            ))}
          </PageSubnavList>
        </PageSubnav>
        {action && <PageActions>{action}</PageActions>}
      </PageContentHeader>
      <PageBody className="p-3">
        <div aria-live="polite" className="h-full">
          <SlotPlaceholder
            slot={section.slot}
            label={section.label}
            description={section.description}
            specs={["max-w: 1280px", "p: 12px (p-3)", "↕ scroll owner"]}
            scrollable
          />
        </div>
      </PageBody>
    </PageContent>
  );
}

function PageTitlePreview({ action }: { action?: ReactNode }) {
  const FolderIcon = useIcon("folder");

  return (
    <PageContent>
      <PageContentHeader>
        <PageHeaderContent icon={FolderIcon}>
          <div className="min-w-0">
            <PageTitle>Page Title</PageTitle>
            <PageDescription className="mt-0 text-label">Optional compact subtitle inside PageContentHeader.</PageDescription>
          </div>
        </PageHeaderContent>
        {action && <PageActions>{action}</PageActions>}
      </PageContentHeader>
      <PageBody className="p-3">
        <SlotPlaceholder
          slot="PageBody"
          label="Primary content region"
          description="Content surface without secondary subnavigation; PageContentHeader stays pinned above."
          specs={["max-w: 1280px", "p: 12px (p-3)", "↕ scroll owner"]}
          className="h-full min-h-[11rem]"
        />
      </PageBody>
    </PageContent>
  );
}

function PageSidebarPreview() {
  return (
    <PageLayout className="h-[26rem]">
      <PageSidebar width="200px" aria-label="Local sidebar slot" className="p-2">
        <SlotPlaceholder
          slot="PageSidebar"
          label="Local rail"
          description="Shares unified floating surface with PageContent; stacks above below lg."
          specs={["w: 200px", "max-lg: w-full", "↕ own scroll"]}
          className="h-full"
        />
      </PageSidebar>
      <PageContent>
        <PageBody className="p-3">
          <SlotPlaceholder
            slot="PageBody"
            label="Main content area"
            description="Flexible 1fr track paired seamlessly with PageSidebar."
            specs={["1fr track", "border-l-0 merged", "↕ scroll owner"]}
            className="h-full"
          />
        </PageBody>
      </PageContent>
    </PageLayout>
  );
}

function PageColumnsPreview() {
  return (
    <PageLayout gutter="none" className="h-[22rem] bg-surface-raised p-3">
      <PageContent>
        <PageBody className="p-3">
          <PageColumns asideWidth="14rem" columnsAt="lg" className="h-full">
            <PageAside aria-label="Auxiliary column" className="h-full">
              <SlotPlaceholder
                slot="PageAside"
                label="Auxiliary column"
                description="Placed first in DOM so it surfaces first when collapsed, pinned right on lg+."
                specs={["w: 14rem (default 25rem)", "asideSide: right"]}
                className="h-full min-h-[14rem]"
              />
            </PageAside>
            <PagePrimary className="h-full">
              <SlotPlaceholder
                slot="PagePrimary"
                label="Primary column"
                description="Occupies the main flexible 1fr grid column beside PageAside."
                specs={["1fr track", "gap: 20px (gap-5)", "min-w-0"]}
                className="h-full min-h-[14rem]"
              />
            </PagePrimary>
          </PageColumns>
        </PageBody>
      </PageContent>
    </PageLayout>
  );
}

function ResourceListPagePreview() {
  return (
    <PageLayout size="full" gutter="default" className="h-[28rem] bg-surface-base">
      <PageHeader>
        <PageHeaderContent>
          <SlotChromePill>PageHeader · Breadcrumb path</SlotChromePill>
        </PageHeaderContent>
      </PageHeader>
      <PageContent>
        <PageContentHeader>
          <PageHeaderContent>
            <PageTitle>Resource Title</PageTitle>
          </PageHeaderContent>
          <PageActions>
            <SlotChromePill>PageActions · Primary CTA</SlotChromePill>
          </PageActions>
        </PageContentHeader>
        <PageBody className="max-w-none p-3">
          <SlotPlaceholder
            slot="PageBody (max-w-none)"
            label="Full-bleed DataTable / Inventory slot"
            description="Place DataTable directly inside PageBody without an extra Card wrapper; let PageBody own vertical scroll."
            specs={["gutter: 12px (p-3)", "gap: 8px (gap-2)", "max-w: none", "↕ scroll owner"]}
            scrollable
          />
        </PageBody>
      </PageContent>
    </PageLayout>
  );
}

const props: PropDef[] = [
  {
    name: "size",
    type: '"sm" | "md" | "lg" | "full"',
    default: '"full"',
    description: "Maximum width for the composed page. Defaults to the available width.",
  },
  {
    name: "gutter",
    type: '"default" | "none"',
    default: '"default"',
    description: "Use none for immersive content that owns its own edge spacing.",
  },
  {
    name: "PageHeader",
    type: "header props",
    description: "Optional breadcrumb context above the page's unified content container.",
  },
  {
    name: "PageSidebar",
    type: 'aside props & { width?: CSSProperties["width"] }',
    default: 'width: "200px"',
    description: "A direct PageLayout child for page-local navigation or filters. It forms one shared surface with PageContent and stacks above it below lg.",
  },
  {
    name: "PageHeaderContent",
    type: "div props & { icon?: IconComponent }",
    description: "Header content with an optional 20px leading icon and gap-2 spacing.",
  },
  {
    name: "PageContent",
    type: "div props",
    description: "Fills the remaining layout height and stacks optional PageContentHeader above its scrolling PageBody.",
  },
  {
    name: "PageContentHeader",
    type: "div props",
    description: "A fixed content bar that keeps tabs or an icon-title group left and optional PageActions right.",
  },
  {
    name: "PageActions",
    type: "div props",
    description: "A wrapping action group whose placement is controlled by PageHeader or PageContentHeader.",
  },
  {
    name: "PageBody",
    type: "div props",
    description: "The flexible vertical scroll region. It centers direct page content and constrains its width to 1280px.",
  },
  {
    name: "PageColumns",
    type: 'div props & { asideWidth?: CSSProperties["width"]; columnsAt?: "lg" | "xl"; asideSide?: "left" | "right" }',
    default: 'asideWidth: "25rem", columnsAt: "lg", asideSide: "right"',
    description: "A PageBody-local grid. On collapse it keeps DOM order; when expanded asideSide positions PageAside beside PagePrimary.",
  },
  {
    name: "PagePrimary / PageAside",
    type: "div props / aside props",
    description: "Direct PageColumns children with min-width protection. PageAside retains native complementary-content semantics.",
  },
  {
    name: "PageSubnav",
    type: "nav props",
    description: "Optional route navigation, fixed above the scrolling body.",
  },
  {
    name: "PageSubnavList",
    type: 'NavMenu props & { labelVisibility?: "all" | "active" }',
    description: "Horizontal segment-style navigation with one-line scrolling overflow.",
  },
  {
    name: "PageSubnavItem",
    type: "anchor props & { value: string; active?: boolean; icon?: IconComponent; label?: string }",
    description: "A route link. Use icon with labelVisibility=active to collapse inactive labels accessibly.",
  },
];

export default function PageLayoutDoc() {
  const WorkspaceIcon = useIcon("home");

  return (
    <DocPage
      title="PageLayout"
      slug="page-layout"
      description="Responsive composition with a breadcrumb context header and one unified content container."
    >
      <DocSection title="Playground">
        <VariantPlayground
          padding="compact"
          variants={[
            {
              value: "subnav",
              label: "With subnavigation",
              code: compositionCode,
              preview: (
                <PageLayout gutter="none" className="h-[26rem]">
                  <PageHeader>
                    <PageHeaderContent icon={WorkspaceIcon}>
                      <SlotChromePill>PageHeader · Breadcrumb</SlotChromePill>
                    </PageHeaderContent>
                  </PageHeader>
                  <PageSubnavPreview action={<SlotChromePill>PageActions</SlotChromePill>} />
                </PageLayout>
              ),
            },
            {
              value: "title",
              label: "With title",
              code: titleCompositionCode,
              preview: (
                <PageLayout gutter="none" className="h-[22rem]">
                  <PageHeader>
                    <PageHeaderContent icon={WorkspaceIcon}>
                      <SlotChromePill>PageHeader · Path</SlotChromePill>
                    </PageHeaderContent>
                  </PageHeader>
                  <PageTitlePreview action={<SlotChromePill>PageActions</SlotChromePill>} />
                </PageLayout>
              ),
            },
            {
              value: "body-only",
              label: "Body only",
              code: bodyOnlyCode,
              preview: (
                <PageLayout gutter="none" className="h-[18rem] bg-surface-raised p-2">
                  <PageContent>
                    <PageBody className="p-3">
                      <SlotPlaceholder
                        slot="PageBody"
                        label="Body-only surface"
                        description="Omit PageHeader and PageContentHeader when the route needs a clean canvas."
                        specs={["max-w: 1280px", "p: 12px (p-3)", "↕ scroll owner"]}
                        className="h-full"
                      />
                    </PageBody>
                  </PageContent>
                </PageLayout>
              ),
            },
            {
              value: "sidebar",
              label: "With sidebar",
              code: sidebarCode,
              preview: <PageSidebarPreview />,
            },
            {
              value: "columns",
              label: "Primary with aside",
              code: columnsCode,
              preview: <PageColumnsPreview />,
            },
          ]}
        />
      </DocSection>

      <DocSection title="Composition">
        <ComponentPreview code={compositionCode} padding="compact" coverSource>
          <PageLayout gutter="none" className="h-[26rem]">
            <PageHeader>
              <PageHeaderContent icon={WorkspaceIcon}>
                <SlotChromePill>PageHeader · Breadcrumb</SlotChromePill>
              </PageHeaderContent>
            </PageHeader>
            <PageSubnavPreview action={<SlotChromePill>PageActions</SlotChromePill>} />
          </PageLayout>
        </ComponentPreview>
      </DocSection>

      <DocSection title="Composition with title">
        <ComponentPreview code={titleCompositionCode} padding="compact">
          <PageLayout gutter="none" className="h-[22rem]">
            <PageHeader>
              <PageHeaderContent icon={WorkspaceIcon}>
                <SlotChromePill>PageHeader · Path</SlotChromePill>
              </PageHeaderContent>
            </PageHeader>
            <PageTitlePreview action={<SlotChromePill>PageActions</SlotChromePill>} />
          </PageLayout>
        </ComponentPreview>
      </DocSection>

      <DocSection id="resource-list" title="Resource list page">
        <p className="text-body text-fg-muted">
          Keep route context and optional subnavigation in PageLayout, then place the data table directly inside PageBody with max-w-none.
        </p>
        <ComponentPreview code={resourceListCode} padding="none" minHeightClass="min-h-[460px]" align="top" fullScreenable>
          <ResourceListPagePreview />
        </ComponentPreview>
      </DocSection>

      <DocSection title="Body only">
        <ComponentPreview code={bodyOnlyCode} padding="compact">
          <PageLayout gutter="none" className="h-[18rem] bg-surface-raised p-2">
            <PageContent>
              <PageBody className="p-3">
                <SlotPlaceholder
                  slot="PageBody"
                  label="Body-only surface"
                  description="A page can omit its separate title area and let PageBody own full height."
                  specs={["max-w: 1280px", "p: 12px (p-3)", "↕ scroll owner"]}
                  className="h-full"
                />
              </PageBody>
            </PageContent>
          </PageLayout>
        </ComponentPreview>
      </DocSection>

      <DocSection id="sidebar" title="Sidebar content layout">
        <ComponentPreview code={sidebarCode} padding="compact">
          <PageSidebarPreview />
        </ComponentPreview>
      </DocSection>

      <DocSection id="columns" title="Primary with aside">
        <ComponentPreview code={columnsCode} padding="compact">
          <PageColumnsPreview />
        </ComponentPreview>
      </DocSection>

      <DocSection title="API Reference">
        <PropsTable props={props} />
      </DocSection>
    </DocPage>
  );
}
