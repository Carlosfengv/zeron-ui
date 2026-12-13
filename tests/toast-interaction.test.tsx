// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createRef } from "react";
import { Toast, Toaster, toast } from "../packages/ui/src/components/toast";

afterEach(() => {
  cleanup();
  toast.dismiss();
  vi.useRealTimers();
});

describe("Toast interactions", () => {
  it("forwards the list item ref and puts the live region inside the item", () => {
    const ref = createRef<HTMLLIElement>();
    render(<ol><Toast ref={ref} toast={{ id: 1, status: "danger", title: "Danger" }} /></ol>);
    expect(ref.current?.tagName).toBe("LI");
    expect(screen.getByRole("alert").closest("li")).toBe(screen.getByRole("listitem"));
  });

  it("provides both warning and danger shortcuts with distinct announcement priority", () => {
    toast.warning("Warning");
    toast.danger("Danger");
    render(<Toaster placement="static" duration={0} />);
    expect(screen.getByRole("status").textContent).toContain("Warning");
    expect(screen.getByRole("alert").textContent).toContain("Danger");
  });

  it("pauses one lifetime until both hover and focus leave and resumes only the remainder", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    toast("Pause me", { action: { label: "Undo", onClick: vi.fn() } });
    toast.error("Independent");
    render(<Toaster placement="static" duration={1000} />);
    const item = screen.getByText("Pause me").closest("li")!;
    const action = screen.getByRole("button", { name: "Undo" });
    act(() => vi.advanceTimersByTime(400));
    fireEvent.mouseEnter(item);
    act(() => action.focus());
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("status").textContent).toContain("Pause me");
    fireEvent.mouseLeave(item);
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.getByRole("status").textContent).toContain("Pause me");
    act(() => action.blur());
    act(() => vi.advanceTimersByTime(599));
    expect(screen.getByRole("status")).toBeTruthy();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("starts a fresh lifetime after a paused loading toast becomes a success", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    const id = toast.loading("Loading");
    render(<Toaster placement="static" duration={800} />);
    const item = screen.getByText("Loading").closest("li")!;
    fireEvent.mouseEnter(item);
    act(() => vi.advanceTimersByTime(2000));
    act(() => toast.update(id, { status: "success", title: "Done" }));
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.getByRole("status")).toBeTruthy();
    fireEvent.mouseLeave(item);
    act(() => vi.advanceTimersByTime(799));
    expect(screen.getByRole("status")).toBeTruthy();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByRole("status")).toBeNull();
  });
});
