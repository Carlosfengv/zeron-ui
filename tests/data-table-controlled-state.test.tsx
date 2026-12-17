// @vitest-environment jsdom

import {
  type ColumnDef,
  functionalUpdate,
  type PaginationState,
} from "@tanstack/react-table";
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DataTableFacetedFilter,
  DataTablePagination,
  useDataTable,
} from "../packages/ui/src/components/data-table";

afterEach(cleanup);

type Item = { name: string };

const columns: ColumnDef<Item, unknown>[] = [
  { accessorKey: "name", header: "Name" },
];

function ControlledTable({
  onPaginationChange,
  pagination,
}: {
  onPaginationChange: (next: PaginationState) => void;
  pagination: PaginationState;
}) {
  const { table } = useDataTable({
    columns,
    data: [{ name: "Atlas" }],
    manualPagination: true,
    onPaginationChange: (updater) =>
      onPaginationChange(functionalUpdate(updater, pagination)),
    rowCount: 30,
    state: { pagination },
  });

  return (
    <button onClick={() => table.nextPage()} type="button">
      Page {table.getState().pagination.pageIndex + 1}
    </button>
  );
}

function PaginationControls({ disabled = false, pageSize = 10 }) {
  const { table } = useDataTable({
    columns,
    data: [{ name: "Atlas" }],
    manualPagination: true,
    rowCount: 30,
    state: { pagination: { pageIndex: 0, pageSize } },
  });

  return (
    <DataTablePagination
      disabled={disabled}
      labels={{
        nextPage: "下一页",
        pageSummary: (page, pageCount) => `第 ${page} 页，共 ${pageCount} 页`,
        rowsPerPage: "每页行数",
      }}
      table={table}
    />
  );
}

function ServerFacet() {
  const { table } = useDataTable({
    columns: [{ accessorKey: "name", header: "Name" }],
    data: [{ name: "Atlas" }],
  });

  return (
    <DataTableFacetedFilter
      column={table.getColumn("name")!}
      options={[{ count: 99, label: "Atlas", value: "Atlas" }]}
      title="Teams"
    />
  );
}

describe("useDataTable controlled state", () => {
  it("keeps a controlled slice external and forwards its updater", () => {
    const onPaginationChange = vi.fn();
    const pagination = { pageIndex: 0, pageSize: 10 };
    const { rerender } = render(
      <ControlledTable
        onPaginationChange={onPaginationChange}
        pagination={pagination}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Page 1" }));

    expect(onPaginationChange).toHaveBeenCalledWith({
      pageIndex: 1,
      pageSize: 10,
    });
    expect(screen.getByRole("button").textContent).toBe("Page 1");

    rerender(
      <ControlledTable
        onPaginationChange={onPaginationChange}
        pagination={{ pageIndex: 1, pageSize: 10 }}
      />
    );
    expect(screen.getByRole("button").textContent).toBe("Page 2");
  });

  it("keeps the temporary option mounted while the open select receives a new page size", async () => {
    const { rerender } = render(<PaginationControls pageSize={5} />);
    fireEvent.click(screen.getByRole("combobox", { name: "每页行数" }));
    const temporary = await screen.findByRole("option", { name: "5" });

    rerender(<PaginationControls pageSize={20} />);
    expect(screen.getByRole("option", { name: "5" })).toBe(temporary);
    expect(screen.getByRole("option", { name: "20", selected: true })).toBeTruthy();
  });

  it("disables and localizes the built-in pagination controls", () => {
    render(<PaginationControls disabled />);

    expect(screen.getByText("第 1 页，共 3 页")).toBeTruthy();
    expect(screen.getByText("每页行数")).toBeTruthy();
    expect(screen.getByRole("button", { name: "下一页" })).toHaveProperty(
      "disabled",
      true,
    );
  });

  it("renders an authoritative server facet count", () => {
    render(<ServerFacet />);

    fireEvent.click(screen.getByRole("button", { name: "Teams" }));
    expect(screen.getByText("99")).toBeTruthy();
  });
});


describe("all TanStack controlled state slices", () => {
  it("passes global filtering, expansion, grouping, row pinning and sizing through", () => {
    const onGlobalFilterChange = vi.fn();
    const state = {
      globalFilter: "Alice", expanded: { alice: true }, grouping: ["name"],
      rowPinning: { top: ["alice"] }, columnSizing: { name: 240 },
    };
    const { result, rerender } = renderHook(({ controlled }) => useDataTable({
      columns, data: [{ name: "Alice" }, { name: "Bob" }],
      state: controlled, onGlobalFilterChange,
    }), { initialProps: { controlled: state } });
    expect(result.current.table.getState()).toMatchObject(state);
    expect(result.current.table.getRowModel().rows.map((row) => row.original.name)).toEqual(["Alice"]);
    act(() => result.current.table.setGlobalFilter("Bob"));
    expect(onGlobalFilterChange).toHaveBeenCalledWith("Bob");
    expect(result.current.table.getState().globalFilter).toBe("Alice");
    rerender({ controlled: { ...state, globalFilter: "Bob" } });
    expect(result.current.table.getRowModel().rows.map((row) => row.original.name)).toEqual(["Bob"]);
  });
});
