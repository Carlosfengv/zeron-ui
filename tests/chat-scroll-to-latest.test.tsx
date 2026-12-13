// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CHAT_SCROLL_FOLLOW_THRESHOLD } from "@zeron/ui/chat-message";
import { ChatAssistantMessage, ChatThread, ChatUserMessage, chatThreadZhLabels } from "@zeron/blocks/chat-thread-01";

beforeEach(() => {
  Object.defineProperty(window, "matchMedia", { configurable: true, value: (media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }) });
  Object.defineProperty(HTMLElement.prototype, "getAnimations", { configurable: true, value: () => [] });
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

function setViewportSize(viewport: HTMLElement, height = 1000) {
  Object.defineProperty(viewport, "scrollHeight", { configurable: true, value: height });
  Object.defineProperty(viewport, "clientHeight", { configurable: true, value: 400 });
}

describe("shared latest-content navigation", () => {
  function transcript(text: string) {
    return <ChatThread composer={<textarea />}>
      <ChatUserMessage id="q" text="Question" />
      <ChatAssistantMessage id="a" text={text} />
    </ChatThread>;
  }

  it("pauses on a small upward step, then resumes on moving back toward latest", () => {
    const { rerender } = render(transcript("First"));
    const viewport = screen.getByRole("region", { name: "Conversation" });
    setViewportSize(viewport);
    viewport.scrollTop = 600;
    fireEvent.scroll(viewport);
    fireEvent.wheel(viewport, { deltaY: -6 });
    viewport.scrollTop -= 6;
    fireEvent.scroll(viewport);
    fireEvent.scroll(viewport);
    rerender(transcript("Second"));
    expect(viewport.scrollTop).toBe(594);
    expect(screen.getByRole("button", { name: "Scroll to latest" })).toBeTruthy();
    viewport.scrollTop += 2;
    fireEvent.scroll(viewport);
    setViewportSize(viewport, 1200);
    rerender(transcript("Third"));
    expect(viewport.scrollTop).toBe(1200);
  });

  it("honors a scroll that already moved before the browser dispatched its event", () => {
    const { rerender } = render(transcript("First"));
    const viewport = screen.getByRole("region", { name: "Conversation" });
    setViewportSize(viewport);
    viewport.scrollTop = 600;
    fireEvent.scroll(viewport);
    viewport.scrollTop = 591;
    setViewportSize(viewport, 1060);
    rerender(transcript("Second"));
    fireEvent.scroll(viewport);
    expect(viewport.scrollTop).toBe(591);
  });

  it.each(["scroll", "pointer", "wheel", "touch", "keyboard"])("ignores %s without movement while new content is waiting for layout", input => {
    const { rerender } = render(transcript("First"));
    const viewport = screen.getByRole("region", { name: "Conversation" });
    setViewportSize(viewport);
    viewport.scrollTop = 600;
    fireEvent.scroll(viewport);
    setViewportSize(viewport, 1200);
    if (input === "scroll") fireEvent.scroll(viewport);
    if (input === "pointer") fireEvent.pointerDown(viewport);
    if (input === "wheel") fireEvent.wheel(viewport, { deltaX: 20, deltaY: 0 });
    if (input === "touch") fireEvent.touchStart(viewport);
    if (input === "keyboard") fireEvent.keyDown(viewport, { key: "ArrowDown" });
    rerender(transcript("Second"));
    expect(viewport.scrollTop).toBe(1200);
    expect(screen.queryByRole("button", { name: "Scroll to latest" })).toBeNull();
  });

  it("starts at latest after replacing a paused transcript", () => {
    const { rerender } = render(transcript("First"));
    const viewport = screen.getByRole("region", { name: "Conversation" });
    setViewportSize(viewport);
    viewport.scrollTop = 300;
    fireEvent.scroll(viewport);
    rerender(<ChatThread composer={<textarea />}><ChatUserMessage id="other" text="New conversation" /></ChatThread>);
    expect(viewport.scrollTop).toBe(1000);
    expect(screen.queryByRole("button", { name: "Scroll to latest" })).toBeNull();
  });

  it("keeps the visible entry at the same offset after prepending history", async () => {
    let complete!: () => void;
    const load = vi.fn(() => new Promise<void>(resolve => { complete = resolve; }));
    const view = (older: boolean) => <ChatThread composer={null} hasOlder onLoadOlder={load}>
      {older && <ChatUserMessage key="older" id="older" text="Older" />}
      <ChatUserMessage key="q" id="q" text="Question" />
      <ChatAssistantMessage key="a" id="a" text="Answer" />
    </ChatThread>;
    const { container, rerender } = render(view(false));
    const viewport = screen.getByRole("region", { name: "Conversation" });
    setViewportSize(viewport);
    const entry = container.querySelector('[data-thread-message="q"]')!;
    let top = 250;
    Object.defineProperties(entry, { offsetTop: { get: () => top }, offsetHeight: { value: 100 } });
    viewport.scrollTop = 300;
    fireEvent.scroll(viewport);
    fireEvent.click(screen.getByRole("button", { name: "Load earlier messages" }));
    top += 260;
    setViewportSize(viewport, 1260);
    rerender(view(true));
    await act(async () => complete());
    expect(viewport.scrollTop).toBe(560);
    rerender(view(true));
    expect(viewport.scrollTop).toBe(560);
  });

  it.each(["pointer", "touch", "keyboard"])("keeps following after a %s interaction that does not scroll the transcript", async (input) => {
    const view = (text: string) => <ChatThread composer={<textarea />}>
      <ChatUserMessage id="q" text="Question" />
      <ChatAssistantMessage id="a" text={text}>
        {text}<button type="button" onKeyDown={(event) => event.preventDefault()}>Inspect block</button>
      </ChatAssistantMessage>
    </ChatThread>;
    const { rerender } = render(view("Partial"));
    const viewport = screen.getByRole("region", { name: "Conversation" });
    setViewportSize(viewport);
    viewport.scrollTop = 600;
    fireEvent.scroll(viewport);
    const control = screen.getByRole("button", { name: "Inspect block" });
    if (input === "pointer") fireEvent.pointerDown(control);
    else if (input === "touch") fireEvent.touchStart(control);
    else fireEvent.keyDown(control, { key: "ArrowDown" });
    expect(screen.queryByRole("button", { name: "Scroll to latest" })).toBeNull();
    setViewportSize(viewport, 1200);
    await act(async () => rerender(view("A longer streamed reply")));
    expect(viewport.scrollTop).toBe(1200);
  });

  it("pauses on actual history scrolling and resumes when native scrolling reaches the bottom", async () => {
    const view = (text: string) => <ChatThread composer={<textarea />}>
      <ChatUserMessage id="q" text="Question" /><ChatAssistantMessage id="a" text={text} />
    </ChatThread>;
    const { rerender } = render(view("Partial"));
    const viewport = screen.getByRole("region", { name: "Conversation" });
    setViewportSize(viewport);
    viewport.scrollTop = 300;
    fireEvent.scroll(viewport);
    expect(screen.getByRole("button", { name: "Scroll to latest" })).toBeTruthy();
    setViewportSize(viewport, 1200);
    await act(async () => rerender(view("A longer streamed reply")));
    expect(viewport.scrollTop).toBe(300);
    viewport.scrollTop = 800;
    fireEvent.scroll(viewport);
    expect(screen.queryByRole("button", { name: "Scroll to latest" })).toBeNull();
    setViewportSize(viewport, 1400);
    await act(async () => rerender(view("Finished reply")));
    expect(viewport.scrollTop).toBe(1400);
  });


  it("keeps the Thread control hidden at the bottom, then returns from history and resumes following", async () => {
    const messages = <><ChatUserMessage id="q" text="Question" /><ChatAssistantMessage id="a" text="Reply" /></>;
    const { rerender } = render(<ChatThread labels={chatThreadZhLabels} composer={<textarea aria-label="Composer" />}>{messages}</ChatThread>);
    const viewport = screen.getByRole("region", { name: "对话" });
    setViewportSize(viewport);
    viewport.scrollTop = 600;
    fireEvent.pointerDown(viewport);
    expect(screen.queryByRole("button", { name: "回到最新内容" })).toBeNull();
    viewport.scrollTop = 300;
    fireEvent.scroll(viewport);
    fireEvent.click(screen.getByRole("button", { name: "回到最新内容" }));
    expect(viewport.scrollTop).toBe(1000);
    expect(screen.queryByRole("button", { name: "回到最新内容" })).toBeNull();
    setViewportSize(viewport, 1200);
    await act(async () => rerender(<ChatThread labels={chatThreadZhLabels} composer={<textarea aria-label="Composer" />}>{messages}<ChatAssistantMessage id="next" text="More streamed content" /></ChatThread>));
    expect(viewport.scrollTop).toBe(1200);
  });

  it("uses the shared latest-position threshold in Thread", () => {
    const { container } = render(<ChatThread composer={<textarea />}><ChatUserMessage id="q" text="Question" /></ChatThread>);
    const thread = screen.getByRole("region", { name: "Conversation" });
    setViewportSize(thread);
    fireEvent.wheel(thread, { deltaY: -1 });
    thread.scrollTop = 600 - CHAT_SCROLL_FOLLOW_THRESHOLD;
    fireEvent.scroll(thread);
    expect(container.querySelector('[data-slot="chat-scroll-to-latest"]')).not.toBeNull();
    thread.scrollTop += 1;
    fireEvent.scroll(thread);
    expect(screen.queryByRole("button", { name: "Scroll to latest" })).toBeNull();
  });
});
