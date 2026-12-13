// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { InputMessage } from "@zeron/ui/input-message";

beforeEach(() => {
  Object.defineProperty(window, "matchMedia", { configurable: true, value: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it("keeps distinct attachments with matching metadata associated with their remove buttons", () => {
  const first = new File(["a"], "same.txt", { lastModified: 5 });
  const second = new File(["b"], "same.txt", { lastModified: 5 });
  const onFilesChange = vi.fn();
  const composer = (files: File[]) => (
    <InputMessage value="" onValueChange={() => {}} files={files} onFilesChange={onFilesChange} />
  );
  const { rerender } = render(composer([first, second]));
  const [removeFirst, removeSecond] = screen.getAllByRole("button", { name: "Remove same.txt" });
  rerender(composer([second, first]));
  const buttons = screen.getAllByRole("button", { name: "Remove same.txt" });
  expect(buttons[0] === removeSecond && buttons[1] === removeFirst).toBe(true);
  fireEvent.click(removeFirst);
  expect(onFilesChange.mock.calls[0][0]).toHaveLength(1);
  expect(onFilesChange.mock.calls[0][0][0]).toBe(second);
  rerender(composer([second]));
  fireEvent.click(removeFirst);
  expect(onFilesChange).toHaveBeenCalledTimes(1);
});

it("omits the remove control for a read-only attachment", () => {
  render(<InputMessage value="" onValueChange={() => {}} files={[new File(["a"], "readonly.txt")]} />);
  expect(screen.queryByRole("button", { name: "Remove readonly.txt" }) === null).toBe(true);
});

it("queues drafts without randomUUID and gives each entry a distinct ID", () => {
  vi.stubGlobal("crypto", {});
  const onQueueChange = vi.fn();
  render(<InputMessage value=" Draft " onValueChange={() => {}} status="streaming" queue={[]} onQueueChange={onQueueChange} />);
  const input = screen.getByRole("textbox");
  fireEvent.keyDown(input, { key: "Enter" });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(onQueueChange).toHaveBeenCalledTimes(2);
  const items = onQueueChange.mock.calls.map(([queue]) => queue[0]);
  expect(items[0].text).toBe("Draft");
  expect(items[0].id).toBeTruthy();
  expect(items[0].id).not.toBe(items[1].id);
});

it("keeps header actions outside editor focus and message submission", () => {
  const open = vi.fn();
  const send = vi.fn();
  const { container } = render(<InputMessage value="Draft in progress" onValueChange={() => {}} onSend={send}
    header={<><span>2 items need review</span><button onClick={open}>Review first</button></>} />);
  const header = container.querySelector('[data-slot="container-header"]');
  const action = screen.getByRole("button", { name: "Review first" });
  expect(header?.contains(action)).toBe(true);
  action.focus();
  fireEvent.mouseDown(action);
  fireEvent.click(action);
  expect(document.activeElement).toBe(action);
  expect(open).toHaveBeenCalledTimes(1);
  expect(send).not.toHaveBeenCalled();
  expect((screen.getByRole("textbox") as HTMLTextAreaElement).value).toBe("Draft in progress");
});

it("retains the textarea and its draft when the header appears or disappears", () => {
  const props = { value: "Draft in progress", onValueChange: () => {} };
  const { container, rerender } = render(<InputMessage {...props} />);
  const textarea = screen.getByRole("textbox");
  expect(container.querySelector('[data-slot="container-header"]')).toBeNull();
  rerender(<InputMessage {...props} header={<span>1 item needs review</span>} />);
  expect(screen.getByRole("textbox")).toBe(textarea);
  rerender(<InputMessage {...props} />);
  expect(screen.getByRole("textbox")).toBe(textarea);
  expect(container.querySelector('[data-slot="container-header"]')).toBeNull();
});
