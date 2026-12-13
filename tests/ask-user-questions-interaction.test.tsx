// @vitest-environment jsdom

import { StrictMode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AskUserQuestions } from "@zeron/ui/ask-user-questions";

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const question = { id: "q", title: "Pick one", options: [{ id: "a", title: "Alpha" }] };

it("accepts async questions across repeated empty states in StrictMode", () => {
  const complete = vi.fn();
  const demo = (loaded: boolean) => (
    <StrictMode>
      <AskUserQuestions questions={loaded ? [question] : []} onComplete={complete} />
    </StrictMode>
  );
  const { rerender } = render(demo(false));
  rerender(demo(true));
  expect(screen.getByText("Alpha")).toBeTruthy();
  rerender(demo(false));
  expect(screen.getByText("No questions.")).toBeTruthy();
  rerender(demo(true));
  fireEvent.click(screen.getByText("Alpha"));
  expect(complete).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
    q: expect.objectContaining({ selectedIds: ["a"] }),
  }));
});

it("does not submit a single-line answer during IME confirmation", () => {
  const complete = vi.fn();
  render(<AskUserQuestions questions={[{ title: "Name", freeText: true, freeTextMultiline: false }]} onComplete={complete} />);
  const input = screen.getByRole("textbox");
  fireEvent.change(input, { target: { value: "名字" } });
  expect(fireEvent.keyDown(input, { key: "Enter", isComposing: true })).toBe(true);
  expect(complete).not.toHaveBeenCalled();
  fireEvent.keyDown(input, { key: "Enter" });
  expect(complete).toHaveBeenCalledTimes(1);
});

it("keeps digit shortcuts out of unrelated controls and composition", () => {
  const complete = vi.fn();
  render(<><button type="button">Outside</button><AskUserQuestions questions={[question]} onComplete={complete} /></>);
  fireEvent.keyDown(screen.getByText("Outside"), { key: "1" });
  fireEvent.keyDown(screen.getByText("Alpha"), { key: "1", keyCode: 229 });
  expect(complete).not.toHaveBeenCalled();
  fireEvent.keyDown(screen.getByText("Alpha"), { key: "1" });
  expect(complete).toHaveBeenCalledTimes(1);
});
