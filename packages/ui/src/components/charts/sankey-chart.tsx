"use client";

import { useId, useMemo, useRef, useState, type ComponentPropsWithoutRef } from "react";
import { Sankey, type SankeyLinkProps, type SankeyNodeProps } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "#components/chart";
import { ChartDataTable, chartSeriesColor } from "#components/chart-primitives";
import { cn } from "#system/utils";
import { prepareSankeyData, type SankeyChartLink, type SankeyChartNode, type SankeyNodeLabelRenderer } from "./sankey-data";

export interface SankeyChartLabels {
  empty: string; invalid: string; source: string; target: string; value: string; viewData: string; instructions: string;
}
export interface SankeyChartProps extends Omit<ComponentPropsWithoutRef<"div">, "children"> {
  nodes: readonly SankeyChartNode[];
  links: readonly SankeyChartLink[];
  /** Accessible chart title and data-table caption. */
  label: string;
  description?: string;
  locale?: string;
  labels?: Partial<SankeyChartLabels>;
  formatValue?: (value: number) => string;
  /** Minimum plot height; expands to fit dense columns. Default: 440. */
  height?: number;
  /** Minimum plot width; only the plot scrolls when space is limited. Default: 540. */
  minWidth?: number;
  /** Space on each side for labels. Default: 144. */
  labelWidth?: number;
  nodeWidth?: number;
  nodePadding?: number;
  linkStyle?: "gradient" | "solid";
  activeNodeId?: string | null;
  onActiveNodeChange?: (id: string | null) => void;
  /** Replace label content within the chart-owned region; keep it noninteractive. */
  renderNodeLabel?: SankeyNodeLabelRenderer;
  showDataTable?: boolean;
}
export const sankeyChartEnLabels: SankeyChartLabels = {
  empty: "No flow data.", invalid: "Invalid flow data. Check IDs, references, nonnegative values and cycles.",
  source: "Source", target: "Target", value: "Value", viewData: "View flow data",
  instructions: "Use arrow keys to browse nodes, Home or End to reach either boundary, and Escape to clear the highlight.",
};
export const sankeyChartZhLabels: SankeyChartLabels = {
  empty: "暂无流向数据。", invalid: "流向数据无效，请检查 ID、引用、非负数值及循环连接。",
  source: "来源", target: "去向", value: "数值", viewData: "查看流向数据",
  instructions: "使用方向键浏览节点，Home 或 End 跳到首尾，Escape 清除高亮。",
};
const dimension = (value: number, fallback: number, minimum = 0) => Number.isFinite(value) ? Math.max(minimum, value) : fallback;

export function SankeyChart({ nodes, links, label, description, locale = "en-US", labels: suppliedLabels, formatValue,
  height = 440, minWidth = 540, labelWidth = 144, nodeWidth = 6, nodePadding = 32, linkStyle = "gradient",
  activeNodeId, onActiveNodeChange, renderNodeLabel, showDataTable = true, className, ...props }: SankeyChartProps) {
  const instanceId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const helpId = `${instanceId}-help`;
  const statusId = `${instanceId}-status`;
  const labels = { ...sankeyChartEnLabels, ...suppliedLabels };
  const graph = useMemo(() => prepareSankeyData(nodes, links), [nodes, links]);
  const number = useMemo(() => {
    try { return new Intl.NumberFormat(locale, { maximumSignificantDigits: 15 }); }
    catch { return new Intl.NumberFormat("en-US", { maximumSignificantDigits: 15 }); }
  }, [locale]);
  const format = formatValue ?? ((value: number) => number.format(value));
  const [localActiveId, setLocalActiveId] = useState<string | null>(null);
  const focused = useRef(false);
  const requestedId = activeNodeId === undefined ? localActiveId : activeNodeId;
  const active = graph.state === "ready" ? graph.nodes.find(node => node.id === requestedId) : undefined;
  function highlight(id: string | null) {
    if (activeNodeId === undefined) setLocalActiveId(id);
    onActiveNodeChange?.(id);
  }
  const labelSize = dimension(labelWidth, 144, 48);
  const padding = dimension(nodePadding, 32);
  const plotHeight = Math.max(dimension(height, 440, 80), graph.maxColumnNodes * 40 + Math.max(0, graph.maxColumnNodes - 1) * padding + 36);
  const plotMinWidth = Math.max(dimension(minWidth, 540, 200), labelSize * 2 + Math.max(1, graph.columns - 1) * 220);
  const color = (node: SankeyChartNode) => node.color ?? chartSeriesColor(node.id, { colorIndex: node.colorIndex });
  const renderNode = ({ x, y, width, height: nodeHeight, index }: SankeyNodeProps) => {
    const node = graph.nodes[index];
    const formattedValue = format(node.value);
    const selected = active?.id === node.id;
    return <g data-node-id={node.id} opacity={active && !selected ? 0.45 : 1} onMouseEnter={() => highlight(node.id)}>
      <title>{`${node.label}: ${node.description ?? formattedValue}`}</title>
      <rect x={x} y={y} width={width} height={nodeHeight} fill={color(node)} rx={1} stroke={selected ? "var(--focus-ring)" : "none"} strokeWidth={2} />
      <foreignObject x={node.isSource ? x - labelSize - 12 : x + width + 12} y={y + nodeHeight / 2 - 32} width={labelSize} height={64}>
        <div className={node.isSource ? "flex h-full flex-wrap content-center justify-end gap-x-2 text-right text-label" : "flex h-full flex-col justify-center gap-1 text-label"}>
          {renderNodeLabel ? renderNodeLabel({ node, value: node.value, formattedValue, color: color(node), isSource: node.isSource }) : <>
            <span title={node.label} className="line-clamp-2 break-words font-medium text-fg-default">{!node.isSource && <span aria-hidden="true" className="mr-1.5 inline-block size-2 rounded-full" style={{ backgroundColor: color(node) }} />}{node.label}</span>
            <span title={node.description ?? formattedValue} className="line-clamp-1 break-words tabular-nums text-fg-muted">{node.description ?? formattedValue}</span>
          </>}
        </div>
      </foreignObject>
    </g>;
  };
  const renderLink = ({ sourceX, sourceY, sourceControlX, targetX, targetY, targetControlX, linkWidth, index }: SankeyLinkProps) => {
    const link = graph.links[index];
    const target = graph.nodes[link.target];
    const selected = !active || active.id === graph.nodes[link.source].id || active.id === target.id;
    const gradientId = `${instanceId}-link-${index}`;
    return <g data-link-id={link.id}>
      {linkStyle === "gradient" && <defs><linearGradient id={gradientId} gradientUnits="userSpaceOnUse" x1={sourceX} y1={0} x2={targetX} y2={0}><stop offset="0%" stopColor="var(--fg-subtle)" stopOpacity={0.2} /><stop offset="100%" stopColor={color(target)} /></linearGradient></defs>}
      <path d={`M${sourceX},${sourceY}C${sourceControlX},${sourceY} ${targetControlX},${targetY} ${targetX},${targetY}`} fill="none" stroke={linkStyle === "gradient" ? `url(#${gradientId})` : color(target)} strokeWidth={linkWidth} strokeOpacity={selected ? 0.5 : 0.12} className="transition-opacity duration-fast motion-reduce:transition-none" />
    </g>;
  };
  return <div {...props} data-slot="sankey-chart" data-state={graph.state} data-active-node={active?.id} className={cn("min-w-0", className)}>
    {graph.state !== "ready" ? <p role={graph.state === "invalid" ? "alert" : "status"} className="flex items-center justify-center text-body text-fg-muted" style={{ minHeight: dimension(height, 440, 80) }}>{graph.state === "invalid" ? labels.invalid : labels.empty}</p> : <>
      <p id={helpId} className="sr-only">{description} {labels.instructions}</p>
      <p id={statusId} className="sr-only" aria-live="polite" aria-atomic="true">{active ? `${active.label}: ${active.description ?? format(active.value)}` : ""}</p>
      <div className="overflow-x-auto rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus-ring" tabIndex={0} role="region" aria-label={label} aria-describedby={`${helpId} ${statusId}`}
        onFocus={() => { focused.current = true; }} onBlur={() => { focused.current = false; highlight(null); }}
        onMouseLeave={() => { if (!focused.current) highlight(null); }}
        onKeyDown={event => {
          if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "Escape"].includes(event.key)) return;
          event.preventDefault(); event.stopPropagation();
          if (event.key === "Escape") { highlight(null); return; }
          const current = graph.nodes.findIndex(node => node.id === active?.id);
          const index = event.key === "Home" ? 0 : event.key === "End" ? graph.nodes.length - 1 : current < 0 ? 0
            : Math.max(0, Math.min(graph.nodes.length - 1, current + (["ArrowLeft", "ArrowUp"].includes(event.key) ? -1 : 1)));
          highlight(graph.nodes[index].id);
          event.currentTarget.querySelectorAll<SVGGElement>("[data-node-id]")[index]?.scrollIntoView({ block: "nearest", inline: "nearest" });
        }}>
        <div style={{ minWidth: plotMinWidth }}>
          <ChartContainer config={{ value: { label: labels.value } }} style={{ height: plotHeight }} aria-hidden="true">
            <Sankey data={graph} node={renderNode} link={renderLink} nodeWidth={dimension(nodeWidth, 6, 1)} nodePadding={padding} iterations={0} sort={false} accessibilityLayer={false} margin={{ top: 12, bottom: 24, left: labelSize + 12, right: labelSize + 12 }}>
              <ChartTooltip content={({ active: visible, payload }) => <ChartTooltipContent active={visible} payload={payload} label={typeof payload?.[0]?.name === "string" ? payload[0].name : label} valueFormatter={value => format(Number(value))} />} />
            </Sankey>
          </ChartContainer>
        </div>
      </div>
      {showDataTable && <ChartDataTable caption={label} summary={labels.viewData} columns={[labels.source, labels.target, labels.value]} rows={graph.links.map(link => ({ id: link.id, label: graph.nodes[link.source].label, values: [graph.nodes[link.target].label, format(link.value)] }))} />}
    </>}
  </div>;
}
