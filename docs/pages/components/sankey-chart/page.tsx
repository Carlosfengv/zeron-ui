"use client";

import { useLocale, useTranslations } from "next-intl";
import { SankeyDemo } from "@docs/components/charts/sankey-demo";
import { SankeyChart, sankeyChartZhLabels } from "@zeron/ui/sankey-chart";
import { ComponentPreview } from "@docs/components/content/ComponentPreview";
import { DocPage, DocSection } from "@docs/components/content/DocPage";
import { PropsTable } from "@docs/components/content/PropsTable";

const code = `"use client";

import { SankeyChart, type SankeyChartNode, type SankeyChartLink } from "@/components/ui/sankey-chart";

const nodes: SankeyChartNode[] = [
  { id: "search", label: "Search", colorIndex: 1 },
  { id: "direct", label: "Direct", colorIndex: 2 },
  { id: "docs", label: "Documentation", colorIndex: 5 },
  { id: "product", label: "Product", colorIndex: 4 },
];
const links: SankeyChartLink[] = [
  { id: "search-docs", source: "search", target: "docs", value: 420 },
  { id: "search-product", source: "search", target: "product", value: 180 },
  { id: "direct-docs", source: "direct", target: "docs", value: 100 },
  { id: "direct-product", source: "direct", target: "product", value: 260 },
];

export default function Example() {
  return <SankeyChart nodes={nodes} links={links} label="Website traffic flows" />;
}`;

const multiStageCode = `// Add intermediate and terminal nodes; references always use stable IDs.
const nodes = [
  { id: "visits", label: "Visits" },
  { id: "docs", label: "Documentation" },
  { id: "product", label: "Product" },
  { id: "signup", label: "Signups" },
  { id: "browse", label: "Continued browsing" },
];
const links = [
  { id: "a", source: "visits", target: "docs", value: 600 },
  { id: "b", source: "visits", target: "product", value: 600 },
  { id: "c", source: "docs", target: "signup", value: 140 },
  { id: "d", source: "docs", target: "browse", value: 460 },
  { id: "e", source: "product", target: "signup", value: 380 },
  { id: "f", source: "product", target: "browse", value: 220 },
];
<SankeyChart nodes={nodes} links={links} label="Visit journey" linkStyle="solid" />;`;

export default function SankeyChartDoc() {
  const t = useTranslations("sankeyChart");
  const locale = useLocale();
  return <DocPage title="SankeyChart" slug="sankey-chart" installSlug="sankey-chart" description={t("description")}>
    <DocSection title={t("basic")}><ComponentPreview code={code} padding="responsive" preservePreview coverSource fullScreenable standaloneHref={`${locale === "en" ? "/en" : ""}/chart-demo/sankey`}><SankeyDemo /></ComponentPreview></DocSection>
    <DocSection title={t("multiStage")}><ComponentPreview code={multiStageCode} padding="responsive" preservePreview><SankeyDemo multiStage solid /></ComponentPreview></DocSection>
    <DocSection title={t("states")}><ComponentPreview code={'<SankeyChart nodes={[]} links={[]} label="Empty flow" height={160} />'} padding="responsive"><div className="w-full"><SankeyChart nodes={[]} links={[]} label={t("emptyLabel")} height={160} labels={locale !== "en" ? sankeyChartZhLabels : undefined} /></div></ComponentPreview></DocSection>
    <DocSection title={t("behavior")}><div className="space-y-3 text-body text-fg-muted"><p>{t("dataBehavior")}</p><p>{t("keyboardBehavior")}</p><p>{t("styleBehavior")}</p><p>{t("layering")}</p></div></DocSection>
    <DocSection title={t("api")}><PropsTable props={[
      { name: "nodes / links", type: "readonly SankeyChartNode[] / readonly SankeyChartLink[]", description: t("dataProp") },
      { name: "label / description", type: "string / string?", description: t("labelProp") },
      { name: "locale / labels / formatValue", type: "string / Partial<SankeyChartLabels> / (value: number) => string", description: t("formatProp") },
      { name: "height / minWidth / labelWidth", type: "number", default: "440 / 540 / 144", description: t("sizeProp") },
      { name: "nodeWidth / nodePadding", type: "number", default: "6 / 32", description: t("nodeProp") },
      { name: "linkStyle", type: '"gradient" | "solid"', default: '"gradient"', description: t("linkProp") },
      { name: "activeNodeId / onActiveNodeChange", type: "string | null / (id: string | null) => void", description: t("activeProp") },
      { name: "renderNodeLabel", type: "(context: SankeyNodeLabelContext) => ReactNode", description: t("renderProp") },
      { name: "showDataTable", type: "boolean", default: "true", description: t("tableProp") },
    ]} /></DocSection>
  </DocPage>;
}
