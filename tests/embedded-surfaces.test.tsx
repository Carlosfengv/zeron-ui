// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Container, ContainerBody } from "@zeron/ui/container";
import { InputMessage } from "@zeron/ui/input-message";
import { ChatThread } from "@zeron/ui/chat-thread";
import { TopNav } from "@zeron/ui/top-nav";
import { SurfaceProvider, resolveSurface, useSurface } from "@zeron/ui/system/surface-context";
import { TooltipBox } from "../packages/ui/src/components/charts/tooltip/tooltip-box";

function Probe({ name }: { name: string }) {
  const surface = useSurface();
  return <span data-testid={name}>{[surface, resolveSurface(surface, "floating"), resolveSurface(surface, "overlay")].join("/")}</span>;
}

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("matchMedia", (media: string) => ({
    media, matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("embedded surfaces", () => {
  it.each([
    ["base", "raised/floating/overlay", "base/floating/overlay"],
    ["raised", "raised/floating/overlay", "raised/floating/overlay"],
    ["floating", "floating/overlay/overlay", "floating/overlay/overlay"],
    ["overlay", "overlay/top/top", "overlay/top/top"],
  ] as const)("keeps body, menu and dialog levels inside a %s parent", (parent, frame, inline) => {
    render(
      <SurfaceProvider role={parent}>
        <Container><ContainerBody><Probe name="body" /></ContainerBody></Container>
        <ChatThread composer={<Probe name="chat" />}>{null}</ChatThread>
        <InputMessage value="" onValueChange={() => {}} leftSlot={<Probe name="input" />} />
        <TopNav><Probe name="plain" /></TopNav>
        <TopNav variant="floating"><Probe name="navigation" /></TopNav>
      </SurfaceProvider>,
    );
    expect(screen.getByTestId("body").textContent).toBe(frame);
    expect(screen.getByTestId("chat").textContent).toBe(inline);
    expect(screen.getByTestId("input").textContent).toBe(frame);
    expect(screen.getByTestId("plain").textContent).toBe(inline);
    expect(screen.getByTestId("navigation").textContent?.split("/")[0]).toBe(resolveSurface(parent, "raised"));
  });

  it("uses the chart host's level and gives panel styles priority over the color prop", () => {
    const containerRef = { current: document.createElement("div") };
    const view = (insideDialog: boolean, backgroundColor?: string, override?: string) => (
      <SurfaceProvider role={insideDialog ? "overlay" : "base"}>
        <TooltipBox x={40} y={20} containerWidth={320} containerHeight={220} containerRef={containerRef}
          visible entrance={false} backgroundColor={backgroundColor} panelStyle={{ backgroundColor: override }}>
          Tooltip
        </TooltipBox>
      </SurfaceProvider>
    );
    const { rerender } = render(view(false));
    const panel = () => containerRef.current.querySelector<HTMLElement>('[data-slot="chart-tooltip-box"] > div')!;
    expect(panel().classList.contains("bg-surface-popup")).toBe(true);
    expect(panel().style.backgroundColor).toBe("");
    rerender(view(true));
    expect(panel().classList.contains("bg-surface-top")).toBe(true);
    rerender(view(false, "red"));
    expect(panel().style.backgroundColor).toBe("red");
    rerender(view(false, "red", "blue"));
    expect(panel().style.backgroundColor).toBe("blue");
  });
});
