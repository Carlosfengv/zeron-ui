import type { ReactNode } from "react";
import type { ChartColorIndex } from "#components/chart-primitives";

export interface SankeyChartNode {
  id: string;
  label: string;
  /** Secondary text, such as a formatted amount and unit. */
  description?: string;
  colorIndex?: ChartColorIndex;
  /** Prefer an existing semantic or chart variable. */
  color?: string;
}
export interface SankeyChartLink { id: string; source: string; target: string; value: number }
export interface SankeyNodeLabelContext {
  node: SankeyChartNode;
  value: number;
  formattedValue: string;
  color: string;
  isSource: boolean;
}
export type SankeyNodeLabelRenderer = (context: SankeyNodeLabelContext) => ReactNode;

/** Validate before invoking Recharts: cycles otherwise recurse indefinitely. */
export function prepareSankeyData(nodes: readonly SankeyChartNode[], links: readonly SankeyChartLink[]) {
  const invalid = { state: "invalid" as const, nodes: [], links: [], columns: 0, maxColumnNodes: 0 };
  const indices = new Map<string, number>();
  for (const [index, node] of nodes.entries()) {
    if (!node.id.trim() || indices.has(node.id)) return invalid;
    indices.set(node.id, index);
  }
  const ids = new Set<string>();
  const incoming = nodes.map(() => 0);
  const outgoing = nodes.map(() => 0);
  const indegree = nodes.map(() => 0);
  const next: number[][] = nodes.map(() => []);
  let total = 0;
  for (const link of links) {
    const source = indices.get(link.source);
    const target = indices.get(link.target);
    if (!link.id.trim() || ids.has(link.id) || source === undefined || target === undefined || source === target || !Number.isFinite(link.value) || link.value < 0) return invalid;
    ids.add(link.id);
    if (link.value === 0) continue;
    total += link.value;
    if (!Number.isFinite(total)) return invalid;
    outgoing[source] += link.value;
    incoming[target] += link.value;
    if (!Number.isFinite(outgoing[source]) || !Number.isFinite(incoming[target])) return invalid;
    next[source].push(target);
    indegree[target] += 1;
  }
  const queue = nodes.flatMap((_, index) => indegree[index] === 0 ? [index] : []);
  const depth = nodes.map(() => 0);
  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    const source = queue[cursor];
    for (const target of next[source]) {
      depth[target] = Math.max(depth[target], depth[source] + 1);
      if (--indegree[target] === 0) queue.push(target);
    }
  }
  if (queue.length !== nodes.length) return invalid;
  const visible = nodes.flatMap((node, index) => Math.max(incoming[index], outgoing[index]) > 0
    ? [{ ...node, name: node.label, value: Math.max(incoming[index], outgoing[index]), isSource: incoming[index] === 0, depth: depth[index] }] : []);
  const visibleIndices = new Map(visible.map((node, index) => [node.id, index]));
  const positiveLinks = links.filter(link => link.value > 0).map(link => ({ ...link, source: visibleIndices.get(link.source)!, target: visibleIndices.get(link.target)! }));
  const columns = visible.reduce((max, node) => Math.max(max, node.depth + 1), 0);
  const columnCounts = new Map<number, number>();
  for (const node of visible) {
    // Recharts justifies sink nodes to the final column.
    const column = outgoing[indices.get(node.id)!] === 0 ? columns - 1 : node.depth;
    columnCounts.set(column, (columnCounts.get(column) ?? 0) + 1);
  }
  return { state: positiveLinks.length ? "ready" as const : "empty" as const, nodes: visible, links: positiveLinks, columns, maxColumnNodes: Math.max(0, ...columnCounts.values()) };
}
