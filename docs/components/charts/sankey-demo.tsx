"use client";

import { useMemo, useState } from "react";
import { useLocale } from "next-intl";
import { SankeyChart, sankeyChartZhLabels, type SankeyChartNode, type SankeyChartLink } from "@zeron/ui/sankey-chart";

export function createSankeyDemoData(zh = false, multiStage = false): { nodes: SankeyChartNode[]; links: SankeyChartLink[] } {
  const nodes: SankeyChartNode[] = [
    { id: "search", label: zh ? "搜索" : "Search", colorIndex: 1 },
    { id: "direct", label: zh ? "直接访问" : "Direct", colorIndex: 2 },
    { id: "social", label: zh ? "社交媒体" : "Social", colorIndex: 5 },
    { id: "docs", label: zh ? "文档" : "Documentation", colorIndex: 1 },
    { id: "product", label: zh ? "产品" : "Product", colorIndex: 4 },
  ];
  const links = [
    { id: "search-docs", source: "search", target: "docs", value: 420 }, { id: "search-product", source: "search", target: "product", value: 180 },
    { id: "direct-docs", source: "direct", target: "docs", value: 100 }, { id: "direct-product", source: "direct", target: "product", value: 260 },
    { id: "social-docs", source: "social", target: "docs", value: 80 }, { id: "social-product", source: "social", target: "product", value: 160 },
  ];
  if (multiStage) {
    nodes.push({ id: "signup", label: zh ? "注册" : "Signups", colorIndex: 5 }, { id: "browse", label: zh ? "继续浏览" : "Continued browsing", colorIndex: 2 });
    links.push({ id: "docs-signup", source: "docs", target: "signup", value: 140 }, { id: "docs-browse", source: "docs", target: "browse", value: 460 }, { id: "product-signup", source: "product", target: "signup", value: 380 }, { id: "product-browse", source: "product", target: "browse", value: 220 });
  }
  return { nodes, links };
}

export function SankeyDemo({ multiStage = false, solid = false }: { multiStage?: boolean; solid?: boolean }) {
  const zh = useLocale() !== "en";
  const [activeNodeId, setActiveNodeId] = useState<string | null>(null);
  const data = useMemo(() => createSankeyDemoData(zh, multiStage), [zh, multiStage]);
  return <div className="w-full min-w-0 max-w-5xl">
    <SankeyChart {...data} label={zh ? "网站访问流向" : "Website traffic flows"} locale={zh ? "zh-CN" : "en-US"} labels={zh ? sankeyChartZhLabels : undefined}
      height={360} activeNodeId={activeNodeId} onActiveNodeChange={setActiveNodeId} linkStyle={solid ? "solid" : "gradient"} />
    <p className="mt-3 text-label text-fg-muted" role="status">{activeNodeId ? `${zh ? "当前节点" : "Active node"}: ${data.nodes.find(node => node.id === activeNodeId)?.label}` : zh ? "悬停节点，或聚焦图表后使用方向键浏览。" : "Hover a node, or focus the chart and use the arrow keys."}</p>
  </div>;
}
