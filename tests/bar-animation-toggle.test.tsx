// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BarChart, Bar, BarSquares } from "@zeron/ui/bar-chart";
import { useChartStable } from "@zeron/ui/chart-core";

vi.hoisted(() => {
  window.matchMedia = () => ({ matches: true, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList;
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => window.setTimeout(() => callback(performance.now()), 16));
  vi.stubGlobal("cancelAnimationFrame", (id: number) => window.clearTimeout(id));
  vi.stubGlobal("ResizeObserver", class {
    constructor(private callback: ResizeObserverCallback) {}
    observe(target: Element) { this.callback([{ target, contentRect: { width: 600, height: 300 } } as unknown as ResizeObserverEntry], this as unknown as ResizeObserver); }
    disconnect() {}
    unobserve() {}
  });
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("bar animation controls", () => {
  it("forwards square snapping changes without replacing equal margin values", async () => {
    const margins: unknown[] = [];
    function Probe() {
      const { margin, squareSnap } = useChartStable();
      margins.push(margin);
      return <text data-testid="snap">{JSON.stringify(squareSnap)}</text>;
    }
    const data = [{ name: "First", value: 12 }];
    const chart = (gap: number, top: number) => (
      <BarChart data={data} animationDuration={0} margin={{ top }} squareSnap={{ squareGap: 3, groupGap: gap, fit: true }}>
        <BarSquares dataKey="value" /><Probe />
      </BarChart>
    );
    const { getByTestId, rerender } = render(chart(8, 10));
    await act(async () => { vi.advanceTimersByTime(100); });
    expect(getByTestId("snap").textContent).toBe(JSON.stringify({ squareGap: 3, groupGap: 8, fit: true }));
    const first = margins.at(-1);
    rerender(chart(0, 10));
    expect(getByTestId("snap").textContent).toBe(JSON.stringify({ squareGap: 3, groupGap: 0, fit: true }));
    expect(margins.at(-1)).toBe(first);
    rerender(chart(0, 0));
    expect(margins.at(-1)).toMatchObject({ top: 0 });
  });

  it.each([["Bar", Bar], ["BarSquares", BarSquares]] as const)("keeps %s mounted when animation is toggled", async (_name, Series) => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const chart = (animate: boolean) => <BarChart data={[{ name: "First", value: 10 }, { name: "Second", value: 20 }]} animationDuration={0}><Series dataKey="value" animate={animate} /></BarChart>;
    const view = render(chart(true));
    await act(async () => { vi.advanceTimersByTime(100); });
    expect(view.container.querySelector('rect[fill="var(--chart-1)"]')).not.toBeNull();

    expect(() => view.rerender(chart(false))).not.toThrow();
    expect(() => view.rerender(chart(true))).not.toThrow();
    await act(async () => { vi.advanceTimersByTime(100); });
    fireEvent.keyDown(view.getByRole("group"), { key: "End" });
    await act(async () => { vi.advanceTimersByTime(100); });
    expect(view.getByRole("status").textContent).toContain("20");
    expect(errors).not.toHaveBeenCalled();
  });
});
