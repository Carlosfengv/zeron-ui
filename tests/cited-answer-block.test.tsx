// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CitedAnswer, createCitedAnswerDemoData, citedAnswerZhLabels } from "@zeron/blocks/cited-answer-01";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("CitedAnswer", () => {
  it("derives coverage from unique valid source references and returns independent demo records", () => {
    const data = createCitedAnswerDemoData();
    data.paragraphs[0].sentences[0].sourceIds.push("tokenwise", "missing");
    data.paragraphs[1].sentences[2].sourceIds.push("missing");
    const { getByRole, container } = render(<CitedAnswer data={data} />);
    expect(getByRole("region").textContent).toContain("3 sources · 12 pages read");
    expect(getByRole("region").textContent).toContain("5 of 6 sentences backed by a source");
    expect(container.querySelector('[data-sentence="reuse-prefix"]')?.querySelectorAll("button")).toHaveLength(1);
    expect(createCitedAnswerDemoData().paragraphs[0].sentences[0].sourceIds).toEqual(["tokenwise"]);
    const navigation = within(getByRole("navigation", { name: "Sources" }));
    fireEvent.mouseEnter(navigation.getByRole("button", { name: "Source 1: Tokenwise" }));
    expect(getByRole("region").textContent).toContain("Tokenwise · cited in 3 sentences");
  });

  it("keeps the clicked quote open while another source is highlighted and closes with Escape", () => {
    const { getByRole, getAllByRole, container, queryByRole } = render(<CitedAnswer data={createCitedAnswerDemoData()} />);
    fireEvent.click(getAllByRole("button", { name: "Source 1: Tokenwise" })[0]);
    expect(getByRole("heading", { name: /Prompt caching, explained/ })).toBeTruthy();
    expect(container.querySelectorAll('[data-highlighted="true"]')).toHaveLength(3);
    const navigation = getByRole("navigation", { name: "Sources" });
    const otherSource = within(navigation).getByRole("button", { name: "Source 2: Latency Notes" });
    fireEvent.mouseEnter(otherSource);
    expect(getByRole("heading", { name: /Prompt caching, explained/ })).toBeTruthy();
    expect(queryByRole("heading", { name: "Designing cache-friendly prompts" })).toBeNull();
    expect(otherSource.getAttribute("aria-expanded")).toBe("false");
    expect(container.querySelectorAll('[data-highlighted="true"]')).toHaveLength(1);
    expect(getByRole("region", { name: "Cited answer" }).textContent).toContain("Latency Notes · cited in 1 sentence");
    fireEvent.mouseLeave(otherSource);
    expect(getByRole("heading", { name: /Prompt caching, explained/ })).toBeTruthy();
    expect(container.querySelectorAll('[data-highlighted="true"]')).toHaveLength(3);
    fireEvent.keyDown(getByRole("region", { name: "Cited answer" }), { key: "Escape" });
    expect(queryByRole("heading", { name: /Prompt caching, explained/ })).toBeNull();
  });

  it("only highlights on hover or focus and opens or closes the quote on click", () => {
    const { getByRole, queryByRole, container } = render(<CitedAnswer data={createCitedAnswerDemoData()} />);
    const source = within(getByRole("navigation")).getByRole("button", { name: "Source 2: Latency Notes" });
    fireEvent.mouseEnter(source);
    expect(queryByRole("heading")).toBeNull();
    expect(source.getAttribute("aria-expanded")).toBe("false");
    expect(container.querySelectorAll('[data-highlighted="true"]')).toHaveLength(1);
    fireEvent.mouseLeave(source);
    expect(container.querySelectorAll('[data-highlighted="true"]')).toHaveLength(0);
    fireEvent.focus(source);
    expect(container.querySelectorAll('[data-highlighted="true"]')).toHaveLength(1);
    expect(queryByRole("heading")).toBeNull();
    fireEvent.blur(source);
    expect(container.querySelectorAll('[data-highlighted="true"]')).toHaveLength(0);
    expect(queryByRole("heading")).toBeNull();
    fireEvent.focus(source);
    fireEvent.click(source);
    fireEvent.blur(source);
    expect(getByRole("heading", { name: "Designing cache-friendly prompts" })).toBeTruthy();
    expect(source.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(source);
    expect(queryByRole("heading")).toBeNull();
    const quote = document.getElementById(source.getAttribute("aria-controls")!);
    expect(quote?.getAttribute("aria-hidden")).toBe("true");
    expect(quote?.hasAttribute("inert")).toBe(true);
  });

  it("copies plain quote text, reports failures and ignores a result from a dismissed quote", async () => {
    const data = createCitedAnswerDemoData();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    const { getByRole, getAllByRole, queryByRole } = render(<CitedAnswer data={data} />);
    fireEvent.click(getAllByRole("button", { name: "Source 1: Tokenwise" })[0]);
    fireEvent.click(getByRole("button", { name: "Copy quote" }));
    await waitFor(() => expect(getByRole("button", { name: "Quote copied" })).toBeTruthy());
    expect(writeText).toHaveBeenCalledWith(data.sources[0].quote.map((part) => part.text).join(""));
    writeText.mockRejectedValueOnce(new Error("denied"));
    fireEvent.click(getByRole("button", { name: "Quote copied" }));
    await waitFor(() => expect(getByRole("status").textContent).toContain("Couldn't copy"));
    let complete: () => void = () => {};
    writeText.mockImplementationOnce(() => new Promise<void>((resolve) => { complete = resolve; }));
    fireEvent.click(getByRole("button", { name: "Copy quote" }));
    fireEvent.click(getByRole("button", { name: "Close quote" }));
    complete();
    fireEvent.click(getAllByRole("button", { name: "Source 1: Tokenwise" })[0]);
    await waitFor(() => expect(queryByRole("button", { name: "Quote copied" })).toBeNull());
  });

  it("delegates host actions, preserves link semantics and rejects unsafe source URLs", () => {
    const data = createCitedAnswerDemoData();
    const open = vi.fn(); const followUp = vi.fn();
    const { getByRole, getAllByRole, rerender, queryByRole } = render(<CitedAnswer data={data} onOpenSource={open} onFollowUp={followUp} />);
    fireEvent.click(getByRole("button", { name: "Follow up" }));
    expect(followUp).toHaveBeenLastCalledWith(null);
    fireEvent.click(getAllByRole("button", { name: "Source 1: Tokenwise" })[0]);
    fireEvent.mouseEnter(within(getByRole("navigation")).getByRole("button", { name: "Source 2: Latency Notes" }));
    fireEvent.click(getByRole("button", { name: "Open source" }));
    expect(open).toHaveBeenCalledWith(data.sources[0]);
    fireEvent.click(getByRole("button", { name: "Follow up" }));
    expect(followUp).toHaveBeenLastCalledWith(data.sources[0]);
    data.sources[0].href = "https://example.com/source";
    rerender(<CitedAnswer data={data} />);
    expect(getByRole("link", { name: "Open source" }).getAttribute("href")).toBe(data.sources[0].href);
    data.sources[0].href = "javascript:alert(1)";
    rerender(<CitedAnswer data={data} />);
    expect(queryByRole("link")).toBeNull();
    expect((getByRole("button", { name: "Open source" }) as HTMLButtonElement).disabled).toBe(true);
    expect(queryByRole("button", { name: "Follow up" })).toBeNull();
  });

  it("handles an empty answer, host data replacement and Chinese labels", () => {
    const { getByRole, rerender, getAllByRole, queryByRole } = render(<CitedAnswer data={createCitedAnswerDemoData()} locale="zh-CN" labels={citedAnswerZhLabels} />);
    expect(getByRole("region", { name: "引用回答" }).textContent).toContain("3 个来源 · 已阅读 12 页");
    fireEvent.click(getAllByRole("button", { name: "来源 2：Latency Notes" })[0]);
    expect(getByRole("region", { name: "引用回答" }).textContent).toContain("2026年8月2日");
    rerender(<CitedAnswer data={{ sources: [], paragraphs: [] }} labels={citedAnswerZhLabels} />);
    expect(getByRole("region").textContent).toContain("暂无回答。");
    expect(queryByRole("heading")).toBeNull();
    expect(queryByRole("navigation")).toBeNull();
  });

  it("returns keyboard focus to the actual opener after closing the quote", () => {
    const { getByRole } = render(<CitedAnswer data={createCitedAnswerDemoData()} />);
    const opener = within(getByRole("navigation")).getByRole("button", { name: "Source 2: Latency Notes" });
    fireEvent.click(opener);
    const close = getByRole("button", { name: "Close quote" });
    close.focus();
    fireEvent.click(close);
    expect(document.activeElement).toBe(opener);
    expect(opener.getAttribute("aria-expanded")).toBe("false");
  });

  it("consumes Escape only when it closes its own quote", () => {
    const parentEscape = vi.fn();
    const { getByRole, getAllByRole } = render(<div onKeyDown={parentEscape}><CitedAnswer data={createCitedAnswerDemoData()} /></div>);
    const opener = getAllByRole("button", { name: "Source 1: Tokenwise" })[0];
    fireEvent.click(opener);
    const copy = getByRole("button", { name: "Copy quote" });
    copy.focus();
    fireEvent.keyDown(copy, { key: "Escape" });
    expect(parentEscape).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(opener);
    fireEvent.keyDown(opener, { key: "Escape" });
    expect(parentEscape).toHaveBeenCalledOnce();
  });

  it("does not report an old quote as copied after the host replaces its text", async () => {
    let complete: () => void = () => {};
    const writeText = vi.fn().mockImplementationOnce(() => new Promise<void>((resolve) => { complete = resolve; }));
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    const { getByRole, getAllByRole, queryByRole, rerender } = render(<CitedAnswer data={createCitedAnswerDemoData()} />);
    fireEvent.click(getAllByRole("button", { name: "Source 1: Tokenwise" })[0]);
    fireEvent.click(getByRole("button", { name: "Copy quote" }));
    const updated = createCitedAnswerDemoData();
    updated.sources[0].quote = [{ text: "The source quote has been updated." }];
    rerender(<CitedAnswer data={updated} />);
    await act(async () => complete());
    expect(queryByRole("button", { name: "Quote copied" })).toBeNull();
    writeText.mockResolvedValueOnce(undefined);
    fireEvent.click(getByRole("button", { name: "Copy quote" }));
    await waitFor(() => expect(getByRole("button", { name: "Quote copied" })).toBeTruthy());
    expect(writeText).toHaveBeenLastCalledWith("The source quote has been updated.");
  });

  it.each(["not-a-date", "2026-02-30"])("omits invalid publication dates (%s) and non-finite page counts", (publishedAt) => {
    const data = createCitedAnswerDemoData();
    data.sources[0].publishedAt = publishedAt;
    data.sources[0].pagesRead = Infinity;
    const { getByRole, getAllByRole, container } = render(<CitedAnswer data={data} />);
    fireEvent.click(getAllByRole("button", { name: "Source 1: Tokenwise" })[0]);
    expect(getByRole("heading", { name: /Prompt caching, explained/ })).toBeTruthy();
    expect(getByRole("region", { name: "Cited answer" }).textContent).toContain("3 sources · 7 pages read");
    expect(container.querySelector("time")).toBeNull();
  });

  it.each(["", "invalid_locale"])("falls back to English dates for invalid locale %j", (locale) => {
    const { getByRole, getAllByRole } = render(<CitedAnswer data={createCitedAnswerDemoData()} locale={locale} />);
    fireEvent.click(getAllByRole("button", { name: "Source 1: Tokenwise" })[0]);
    expect(getByRole("region", { name: "Cited answer" }).textContent).toContain("Sep 18, 2026");
  });
});
