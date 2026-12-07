// @vitest-environment jsdom
import { createRef } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Citation, Sources, SourcePreview, citationZhLabels, type CitationSource } from "@zeron/ui/cited-content";
import { Citation as LegacyCitation, SourcePreview as LegacySourcePreview } from "@zeron/ui/citation";
import { Sources as LegacySources } from "@zeron/ui/sources";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const source = { id: "guide", name: "Guide", domain: "docs.example", title: "Source document", quote: [{ text: "Keep " }, { text: "original text", highlighted: true }], project: "workspace" };

describe("standalone citation and source components", () => {
  it("keeps the original package imports mapped to the shared parts", () => {
    expect(LegacyCitation).toBe(Citation);
    expect(LegacySources).toBe(Sources);
    expect(LegacySourcePreview).toBe(SourcePreview);
  });

  it("forwards inline trigger refs and native accessibility attributes", () => {
    const ref = createRef<HTMLButtonElement>();
    const select = vi.fn();
    render(<Citation ref={ref} number={2} label="Read source 2" active aria-expanded aria-controls="quote" onClick={select} />);
    const trigger = screen.getByRole("button", { name: "Read source 2" });
    expect(ref.current).toBe(trigger);
    expect(trigger.getAttribute("aria-controls")).toBe("quote");
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(trigger);
    expect(select).toHaveBeenCalledOnce();
  });

  it("keeps hover, focus and selection independent and returns the original source", () => {
    const select = vi.fn(); const hover = vi.fn(); const focus = vi.fn();
    render(<Sources sources={[source]} activeId="guide" expandedId="guide" previewId="quote" onSelect={select} onHoverChange={hover} onFocusChange={focus} />);
    const trigger = screen.getByRole("button", { name: "Source 1: Guide" });
    fireEvent.mouseEnter(trigger); fireEvent.focus(trigger);
    expect(hover).toHaveBeenCalledWith("guide"); expect(focus).toHaveBeenCalledWith("guide");
    expect(select).not.toHaveBeenCalled();
    fireEvent.mouseLeave(trigger); fireEvent.blur(trigger); fireEvent.click(trigger);
    expect(hover).toHaveBeenLastCalledWith(null); expect(focus).toHaveBeenLastCalledWith(null);
    expect(select.mock.calls[0][0]).toBe(source);
    expect(trigger.getAttribute("aria-controls")).toBe("quote");
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
  });

  it("renders nothing for an empty source list and accepts minimal source data", () => {
    const { container, rerender } = render(<Sources sources={[]} onSelect={vi.fn()} />);
    expect(container.firstChild).toBeNull();
    rerender(<Sources sources={[{ id: "minimal", name: "Local notes" }]} onSelect={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Source 1: Local notes" })).toBeTruthy();
  });

  it("previews quotes independently of answer data and returns all host metadata", async () => {
    const copy = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: copy } });
    const open = vi.fn(); const close = vi.fn();
    render(<SourcePreview source={source} number={1} open onClose={close} onOpenSource={open} />);
    expect(screen.getByRole("heading", { name: "Source document" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Open source" }));
    expect(open.mock.calls[0][0]).toBe(source);
    fireEvent.click(screen.getByRole("button", { name: "Copy quote" }));
    await waitFor(() => expect(copy).toHaveBeenCalledWith("Keep original text"));
    expect(await screen.findByRole("button", { name: "Quote copied" })).toBeTruthy();
    fireEvent.keyDown(screen.getByRole("heading"), { key: "Escape" });
    expect(close).toHaveBeenCalledOnce();
  });

  it("retains hidden content for exit animation and ignores dismissed copy requests", async () => {
    let resolve!: () => void;
    const copy = vi.fn(() => new Promise<void>((done) => { resolve = done; }));
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: copy } });
    const props = { source, onClose: vi.fn(), id: "quote" };
    const { rerender } = render(<SourcePreview {...props} open />);
    fireEvent.click(screen.getByRole("button", { name: "Copy quote" }));
    rerender(<SourcePreview {...props} open={false} />);
    expect(document.getElementById("quote")?.hasAttribute("inert")).toBe(true);
    expect(screen.queryByRole("heading")).toBeNull();
    expect(document.getElementById("quote")?.textContent).toContain("Keep original text");
    await act(async () => resolve());
    rerender(<SourcePreview {...props} open />);
    expect(screen.queryByRole("button", { name: "Quote copied" })).toBeNull();
  });

  it("blocks unsafe source links and handles optional or invalid metadata", () => {
    const unsafe: CitationSource = { id: "one", name: "Local source", href: "javascript:alert(1)", publishedAt: "2026-02-31" };
    const { container, rerender } = render(<SourcePreview source={unsafe} open onClose={vi.fn()} locale="invalid_locale" labels={citationZhLabels} />);
    expect(screen.getByRole("heading", { name: "Local source" })).toBeTruthy();
    expect((screen.getByRole("button", { name: "打开来源" }) as HTMLButtonElement).disabled).toBe(true);
    expect(container.querySelector("time")).toBeNull();
    expect((screen.getByRole("button", { name: "复制引文" }) as HTMLButtonElement).disabled).toBe(true);
    rerender(<SourcePreview source={{ ...unsafe, href: "https://docs.example/source" }} open onClose={vi.fn()} />);
    const link = screen.getByRole("link", { name: "Open source" });
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  });
});
