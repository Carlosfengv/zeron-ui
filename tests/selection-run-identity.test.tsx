// @vitest-environment jsdom

import { startTransition, StrictMode, Suspense, useState } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CheckboxGroup, CheckboxItem } from "@zeron/ui/checkbox-group";
import type { Run } from "../packages/ui/src/hooks/use-merge-split";

// Observe the IDs that would be used as Motion keys, independent of geometry.
vi.mock("../packages/ui/src/hooks/use-merge-split", async (importOriginal) => ({
  ...await importOriginal<typeof import("../packages/ui/src/hooks/use-merge-split")>(),
  useMergeSplitBlocks: (runs: Run[]) => runs,
  SelectionBackgrounds: ({ blocks }: { blocks: Run[] }) => (
    <output data-testid="runs">{blocks.map(run => run.id).join(",")}</output>
  ),
}));

afterEach(cleanup);

it("keeps the upper run stable and never reuses the absorbed key during rapid splits", () => {
  const view = (indices: number[]) => (
    <StrictMode><CheckboxGroup checkedIndices={new Set(indices)}>{null}</CheckboxGroup></StrictMode>
  );
  const { rerender } = render(view([0, 2, 4]));
  const ids = () => screen.getByTestId("runs").textContent!.split(",");
  const [first, second, third] = ids();
  rerender(view([0, 1, 2, 4]));
  expect(ids()).toEqual([first, third]);
  rerender(view([4, 2, 0]));
  expect(new Set(ids()).size).toBe(3);
  expect(ids()[0]).toBe(first);
  expect(ids()[1]).not.toBe(second);
  expect(ids()[2]).toBe(third);
  rerender(view([0, 1, 2, 3, 4]));
  expect(ids()).toEqual([first]);
});

it("keeps both committed group IDs when a pending merge is abandoned", () => {
  const pending = new Promise<never>(() => {});
  const attempted = vi.fn();
  function Blocked(): never {
    attempted();
    throw pending;
  }
  const onToggle = vi.fn();
  function Example() {
    const [indices, setIndices] = useState([0, 2]);
    const blocked = indices.length === 3;
    return (
      <>
        <button onClick={() => startTransition(() => setIndices([0, 1, 2]))}>Preview</button>
        <button onClick={() => setIndices([2, 0])}>Cancel</button>
        <CheckboxGroup checkedIndices={new Set(indices)}>
          {[0, 1, 2].map(i => (
            <CheckboxItem key={i} index={i} label={`Option ${i}`} checked={indices.includes(i)}
              onToggle={() => {
                onToggle(i);
                setIndices(current => current.includes(i) ? current.filter(k => k !== i) : [...current, i]);
              }} />
          ))}
        </CheckboxGroup>
        {blocked && <Blocked />}
      </>
    );
  }
  render(<StrictMode><Suspense fallback="Pending"><Example /></Suspense></StrictMode>);
  const ids = () => screen.getByTestId("runs").textContent!.split(",");
  const original = ids();
  expect(new Set(original).size).toBe(2);
  const middle = screen.getByRole("checkbox", { name: "Option 1" });
  act(() => middle.focus());
  fireEvent.click(screen.getByText("Preview"));
  expect(attempted).toHaveBeenCalled();
  fireEvent.click(screen.getByText("Cancel"));
  expect(ids()).toEqual(original);
  expect(document.activeElement).toBe(middle);
  expect(onToggle).not.toHaveBeenCalled();
  fireEvent.keyDown(screen.getByRole("checkbox", { name: "Option 2" }), { key: " " });
  expect(ids()).toEqual([original[0]]);
  expect(onToggle).toHaveBeenCalledTimes(1);
});
