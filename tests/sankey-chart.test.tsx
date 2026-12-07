// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SankeyChart, sankeyChartZhLabels, type SankeyChartNode, type SankeyChartLink } from "@zeron/ui/sankey-chart";
import { prepareSankeyData } from "../packages/ui/src/components/charts/sankey-data";

const nodes: SankeyChartNode[] = [{ id: "search", label: "Search" }, { id: "direct", label: "Direct" }, { id: "page", label: "Product" }, { id: "signup", label: "Signup" }];
const links: SankeyChartLink[] = [{ id: "a", source: "search", target: "page", value: 42 }, { id: "b", source: "direct", target: "page", value: 18 }, { id: "c", source: "page", target: "signup", value: 50 }];
beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("Sankey graph data", () => {
  it("resolves ID references independently of array order and preserves stage values", () => {
    const graph = prepareSankeyData([...nodes].reverse(), links);
    expect(graph.state).toBe("ready");
    expect(graph.columns).toBe(3);
    expect(graph.nodes.find(node => node.id === "page")?.value).toBe(60);
    expect(graph.nodes.find(node => node.id === "signup")?.value).toBe(50);
    expect(graph.links.map(link => [graph.nodes[link.source].id, graph.nodes[link.target].id, link.value])).toEqual(links.map(link => [link.source, link.target, link.value]));
  });
  it("rejects cycles, self-links, missing references, duplicate IDs and invalid values", () => {
    const invalid = [
      [...links, { id: "cycle", source: "signup", target: "search", value: 1 }],
      [{ ...links[0], target: "search" }], [{ ...links[0], source: "missing" }],
      [...links, links[0]], [{ ...links[0], value: -1 }], [{ ...links[0], value: NaN }],
      [{ ...links[0], value: Infinity }],
      [{ ...links[0], value: Number.MAX_VALUE }, { ...links[1], value: Number.MAX_VALUE }],
    ];
    for (const data of invalid) expect(prepareSankeyData(nodes, data).state).toBe("invalid");
    expect(prepareSankeyData([...nodes, nodes[0]], links).state).toBe("invalid");
  });
  it("omits zero flows and isolated nodes without inventing values", () => {
    const graph = prepareSankeyData([...nodes, { id: "isolated", label: "Unused" }], [{ ...links[0], value: 0 }, links[1]]);
    expect(graph.nodes.map(node => node.id)).toEqual(["direct", "page"]);
    expect(graph.links.map(link => link.value)).toEqual([18]);
    expect(prepareSankeyData(nodes, []).state).toBe("empty");
  });
});

describe("SankeyChart accessible interaction", () => {
  it("provides one focus stop, keyboard selection, announcements and original link values", () => {
    const { container } = render(<SankeyChart nodes={nodes} links={links} label="Visits" formatValue={value => `${value} visits`} />);
    const plot = screen.getByRole("region", { name: "Visits" });
    expect(container.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
    fireEvent.focus(plot); fireEvent.keyDown(plot, { key: "ArrowRight" });
    expect(container.querySelector('[data-slot="sankey-chart"]')?.getAttribute("data-active-node")).toBe("search");
    fireEvent.keyDown(plot, { key: "End" });
    expect(container.querySelector('[aria-live="polite"]')?.textContent).toBe("Signup: 50 visits");
    fireEvent.keyDown(plot, { key: "Escape" });
    expect(container.querySelector('[data-active-node]')).toBeNull();
    fireEvent.click(screen.getByText("View flow data"));
    const table = screen.getByRole("table");
    expect(within(table).getByText("42 visits")).toBeTruthy();
    expect(within(table).getByText("50 visits")).toBeTruthy();
  });
  it("keeps controlled selection with the host and ignores removed IDs", () => {
    const onActiveNodeChange = vi.fn();
    const { container, rerender } = render(<SankeyChart nodes={nodes} links={links} label="Visits" activeNodeId="direct" onActiveNodeChange={onActiveNodeChange} />);
    fireEvent.keyDown(screen.getByRole("region", { name: "Visits" }), { key: "End" });
    expect(onActiveNodeChange).toHaveBeenCalledWith("signup");
    expect(container.querySelector('[data-active-node]')?.getAttribute("data-active-node")).toBe("direct");
    rerender(<SankeyChart nodes={nodes} links={links} label="Visits" activeNodeId="removed" />);
    expect(container.querySelector('[data-active-node]')).toBeNull();
  });
  it("keeps small positive flow values visible in the default table and announcements", () => {
    const { container } = render(<SankeyChart nodes={nodes} links={[{ ...links[0], value: 0.0000042 }]} label="Small flows" />);
    const plot = screen.getByRole("region", { name: "Small flows" });
    fireEvent.keyDown(plot, { key: "Home" });
    expect(container.querySelector('[aria-live="polite"]')?.textContent).toBe("Search: 0.0000042");
    fireEvent.click(screen.getByText("View flow data"));
    expect(within(screen.getByRole("table")).getByText("0.0000042")).toBeTruthy();
  });
  it("localizes empty/invalid states and does not attempt a cyclic layout", () => {
    const { rerender } = render(<SankeyChart nodes={[]} links={[]} label="Visits" labels={sankeyChartZhLabels} />);
    expect(screen.getByRole("status").textContent).toBe("暂无流向数据。");
    rerender(<SankeyChart nodes={nodes} links={[...links, { id: "cycle", source: "signup", target: "search", value: 1 }]} label="Visits" labels={sankeyChartZhLabels} />);
    expect(screen.getByRole("alert").textContent).toContain("循环连接");
    expect(screen.queryByRole("region")).toBeNull();
  });
});
