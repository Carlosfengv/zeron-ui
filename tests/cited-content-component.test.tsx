// @vitest-environment jsdom
import { createRef } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CitedContent, type CitedContentParagraph } from "@zeron/ui/cited-content";
import { Container, ContainerBody } from "@zeron/ui/container";
import type { CitedAnswerSource, CitedAnswerSentence, CitedAnswerQuotePart } from "@zeron/blocks/cited-answer-01";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const sources = Object.freeze([
  Object.freeze({ id: "guide", name: "Guide", title: "Original guide", quote: Object.freeze([{ text: "Keep the original quote." }]), workspace: "host" }),
  Object.freeze({ id: "notes", name: "Notes", title: "Original notes", quote: Object.freeze([{ text: "Append changing text." }]), workspace: "host" }),
]);
const paragraphs: readonly CitedContentParagraph[] = [{ id: "answer", sentences: [
  { id: "one", text: "Keep stable prefixes.", sourceIds: ["guide", "guide", "missing"] },
  { id: "two", text: "Append changing text.", sourceIds: ["notes"] },
  { id: "plain", text: "No reference here.", sourceIds: [] },
] }];

describe("CitedContent", () => {
  it("links readonly host data without a block, message, conversation or summary shell", () => {
    const ref = createRef<HTMLDivElement>();
    const { container } = render(<CitedContent ref={ref} sources={sources} paragraphs={paragraphs} />);
    expect(ref.current).toBe(container.firstElementChild);
    expect(container.querySelector('[data-sentence="one"]')?.querySelectorAll("button")).toHaveLength(1);
    expect(container.querySelector('[data-slot="container"], [data-slot="chat-thread"], [data-thread-message], [data-slot="chat-message"]')).toBeNull();
    expect(screen.queryByRole("heading")).toBeNull();
    expect(screen.getByRole("navigation", { name: "Sources" })).toBeTruthy();
    expect(sources[0].workspace).toBe("host");
  });

  it("keeps selected quotes independent of hover and focus highlighting", () => {
    const ref = createRef<HTMLDivElement>();
    const { container } = render(<CitedContent ref={ref} sources={sources} paragraphs={paragraphs} />);
    expect(ref.current).toBe(container.firstElementChild);
    fireEvent.click(screen.getAllByRole("button", { name: "Source 1: Guide" })[0]);
    const notes = within(screen.getByRole("navigation")).getByRole("button", { name: "Source 2: Notes" });
    fireEvent.focus(notes);
    expect(container.querySelector('[data-sentence="two"]')?.getAttribute("data-highlighted")).toBe("true");
    expect(container.querySelector('[data-sentence="one"]')?.hasAttribute("data-highlighted")).toBe(false);
    expect(screen.getByRole("heading", { name: "Original guide" })).toBeTruthy();
    expect(notes.getAttribute("aria-expanded")).toBe("false");
    fireEvent.blur(notes);
    expect(container.querySelector('[data-sentence="one"]')?.getAttribute("data-highlighted")).toBe("true");
    fireEvent.mouseEnter(notes);
    expect(screen.getByRole("heading", { name: "Original guide" })).toBeTruthy();
    fireEvent.mouseLeave(notes);
  });

  it("closes only its own quote on Escape, preserves hidden content and restores its opener", () => {
    const parent = vi.fn();
    const { container } = render(<div onKeyDown={parent}><CitedContent sources={sources} paragraphs={paragraphs} /></div>);
    const opener = screen.getAllByRole("button", { name: "Source 1: Guide" })[0];
    fireEvent.click(opener);
    const close = screen.getByRole("button", { name: "Close quote" }); close.focus();
    fireEvent.keyDown(close, { key: "Escape" });
    expect(parent).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(opener);
    expect(screen.queryByRole("heading")).toBeNull();
    const preview = container.querySelector('[data-slot="source-preview"]');
    expect(preview?.hasAttribute("inert")).toBe(true);
    expect(preview?.textContent).toContain("Keep the original quote.");
    fireEvent.keyDown(opener, { key: "Escape" });
    expect(parent).toHaveBeenCalledOnce();
  });

  it("returns the exact selected object when a different source is highlighted", () => {
    const open = vi.fn();
    render(<CitedContent sources={sources} paragraphs={paragraphs} onOpenSource={open}>
      {({ body, preview, sourceList, selectedSource, activeSource }) => <div>
        {body}{preview}{sourceList}<output>{selectedSource?.workspace}:{activeSource?.name}</output>
      </div>}
    </CitedContent>);
    fireEvent.click(screen.getAllByRole("button", { name: "Source 1: Guide" })[0]);
    fireEvent.mouseEnter(within(screen.getByRole("navigation")).getByRole("button", { name: "Source 2: Notes" }));
    expect(screen.getByText("host:Notes")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Open source" }));
    expect(open.mock.calls[0][0]).toBe(sources[0]);
  });

  it("retains selection across stable-ID updates and removes the active preview for deleted sources", () => {
    const { rerender } = render(<CitedContent sources={sources} paragraphs={paragraphs} defaultSelectedId="guide" />);
    expect(screen.getByRole("heading", { name: "Original guide" })).toBeTruthy();
    const updated = sources.map((source) => ({ ...source, title: "Updated " + source.name }));
    rerender(<CitedContent sources={updated} paragraphs={paragraphs} defaultSelectedId="notes" />);
    expect(screen.getByRole("heading", { name: "Updated Guide" })).toBeTruthy();
    rerender(<CitedContent sources={[updated[1]]} paragraphs={paragraphs} />);
    expect(screen.queryByRole("heading")).toBeNull();
    expect(screen.queryByRole("button", { name: "Source 1: Guide" })).toBeNull();
    expect(screen.getAllByRole("button", { name: "Source 1: Notes" })).toHaveLength(2);
  });

  it("keeps a focused source highlighted when the hovered source is removed", () => {
    const { container, rerender } = render(<CitedContent sources={sources} paragraphs={paragraphs} />);
    const navigation = within(screen.getByRole("navigation", { name: "Sources" }));
    fireEvent.focus(navigation.getByRole("button", { name: "Source 1: Guide" }));
    fireEvent.mouseEnter(navigation.getByRole("button", { name: "Source 2: Notes" }));
    expect(container.querySelector('[data-sentence="two"]')?.getAttribute("data-highlighted")).toBe("true");

    rerender(<CitedContent sources={[sources[0]]} paragraphs={paragraphs} />);
    expect(container.querySelector('[data-sentence="one"]')?.getAttribute("data-highlighted")).toBe("true");
    expect(container.querySelector('[data-sentence="two"]')?.hasAttribute("data-highlighted")).toBe(false);
    expect(screen.queryByRole("heading")).toBeNull();
  });

  it("uses localized empty content and supports custom labels", () => {
    const { rerender } = render(<CitedContent sources={[]} paragraphs={[]} locale="zh-CN" />);
    expect(screen.getByText("暂无内容。")).toBeTruthy();
    expect(screen.queryByRole("navigation")).toBeNull();
    rerender(<CitedContent sources={[]} paragraphs={[]} labels={{ empty: "Nothing to cite" }} />);
    expect(screen.getByText("Nothing to cite")).toBeTruthy();
  });

  it("isolates preview IDs and default-open focus recovery between instances", () => {
    const { container } = render(<><CitedContent sources={sources} paragraphs={paragraphs} defaultSelectedId="guide" /><CitedContent sources={sources} paragraphs={paragraphs} defaultSelectedId="notes" /></>);
    const roots = container.querySelectorAll<HTMLElement>('[data-slot="cited-content"]');
    const first = within(roots[0]); const second = within(roots[1]);
    const firstOpener = first.getAllByRole("button", { name: "Source 1: Guide" })[0];
    const secondOpener = second.getAllByRole("button", { name: "Source 1: Guide" })[0];
    expect(firstOpener.getAttribute("aria-controls")).not.toBe(secondOpener.getAttribute("aria-controls"));
    fireEvent.click(first.getByRole("button", { name: "Close quote" }));
    expect(document.activeElement).toBe(firstOpener);
    expect(first.queryByRole("heading")).toBeNull();
    expect(second.getByRole("heading", { name: "Original notes" })).toBeTruthy();
  });

  it("restores focus to a citation when a custom layout contains other controls", () => {
    render(
      <CitedContent sources={sources} paragraphs={paragraphs} defaultSelectedId="guide">
        {({ body, preview, sourceList }) => <>
          <button type="button" aria-controls="unrelated-filters">Filters</button>
          {body}{preview}{sourceList}
        </>}
      </CitedContent>,
    );
    const citation = screen.getAllByRole("button", { name: "Source 1: Guide" })[0];
    fireEvent.click(screen.getByRole("button", { name: "Close quote" }));
    expect(document.activeElement).toBe(citation);
  });

  it("composes an existing root without adding a DOM wrapper or changing its layout contract", () => {
    const { container } = render(<CitedContent sources={sources} paragraphs={paragraphs} render={<Container data-block="custom-answer" className="h-full w-1/2" />}>
      {({ body, preview, sourceList }) => <><ContainerBody>{body}{preview}</ContainerBody>{sourceList}</>}
    </CitedContent>);
    const root = container.firstElementChild!;
    expect(root.getAttribute("data-slot")).toBe("container");
    expect(root.getAttribute("data-block")).toBe("custom-answer");
    expect(root.classList.contains("h-full")).toBe(true);
    expect(root.classList.contains("w-1/2")).toBe(true);
    expect(root.classList.contains("w-full")).toBe(false);
    expect(root.children[0].getAttribute("data-slot")).toBe("container-body");
    expect(root.children[1].getAttribute("data-slot")).toBe("sources");
  });

  it("accepts the original mutable block types and complete required source fields", () => {
    const part: CitedAnswerQuotePart = { text: "Host quote", highlighted: true };
    const source: CitedAnswerSource = { id: "legacy", name: "Legacy", initials: "L", domain: "local.example", title: "Legacy source", publishedAt: "2026-10-21", pagesRead: 2, quote: [part] };
    const sentence: CitedAnswerSentence = { id: "legacy", text: "Legacy text", sourceIds: [source.id] };
    render(<CitedContent sources={[source]} paragraphs={[{ id: "old", sentences: [sentence] }]} defaultSelectedId={source.id} />);
    expect(screen.getByRole("heading", { name: "Legacy source" })).toBeTruthy();
    expect(source.pagesRead).toBe(2);
  });
});
