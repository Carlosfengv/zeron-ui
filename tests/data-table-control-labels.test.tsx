// @vitest-environment jsdom

import { createColumnHelper, type ColumnDef, type SortingState } from "@tanstack/react-table";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DataTable, DataTableColumnHeader, DataTableFacetedFilter, DataTableToolbar, useDataTable } from "../packages/ui/src/components/data-table";

afterEach(cleanup);
type Item = { name: string; status: string };
const data = [{ name: "Atlas", status: "running" }, { name: "Orion", status: "pending" }];
const copy = {
  en: { ascending: "Ascending", descending: "Descending", resetSorting: "Reset sorting", hideColumn: "Hide column", clearFilters: "Clear filters" },
  zh: { ascending: "升序", descending: "降序", resetSorting: "清除排序", hideColumn: "隐藏此列", clearFilters: "清空筛选" },
};

describe("DataTable state changes", () => {
  const helper = createColumnHelper<Item>();
  const mixedColumns = [
    helper.accessor("name", { header: "Name", meta: { variant: "text", placeholder: "Filter names" } }),
    helper.accessor(item => item.name.length, { id: "length", header: "Length", cell: info => info.getValue().toFixed(0) }),
  ];

  function TableView({ sorting = [] }: { sorting?: SortingState }) {
    const { table } = useDataTable({ data, columns: mixedColumns, state: { sorting, rowSelection: { "1": true } } });
    return <DataTable table={table} showPagination={false} />;
  }

  it("announces only the primary sort column and updates it with controlled state", () => {
    const { container, rerender } = render(<TableView sorting={[{ id: "name", desc: false }, { id: "length", desc: true }]} />);
    expect(screen.getByRole("columnheader", { name: "Name" }).getAttribute("aria-sort")).toBe("ascending");
    expect(container.querySelectorAll("th[aria-sort]")).toHaveLength(1);
    rerender(<TableView sorting={[{ id: "length", desc: true }]} />);
    expect(screen.getByRole("columnheader", { name: "Length" }).getAttribute("aria-sort")).toBe("descending");
    rerender(<TableView />);
    expect(container.querySelectorAll("th[aria-sort]")).toHaveLength(0);
  });

  it("marks rows selected by the table as well as active detail rows", () => {
    render(<TableView />);
    const row = screen.getByText("Orion").closest("tr");
    expect(row?.dataset.state).toBe("selected");
    expect(row?.getAttribute("aria-selected")).toBe("true");
  });

  it("refreshes toolbar filters on the same table instance when its columns change", () => {
    function Toolbar({ changed }: { changed: boolean }) {
      const { table } = useDataTable({ data, columns: changed ? [
        helper.group({ id: "group", columns: [
          helper.accessor("status", { meta: { variant: "text", placeholder: "Filter status" } }),
        ] }),
      ] : mixedColumns });
      return <DataTableToolbar table={table} showViewOptions={false} />;
    }
    const { rerender } = render(<Toolbar changed={false} />);
    expect(screen.getByPlaceholderText("Filter names")).toBeTruthy();
    rerender(<Toolbar changed />);
    expect(screen.queryByPlaceholderText("Filter names") === null).toBe(true);
    expect(screen.getByPlaceholderText("Filter status")).toBeTruthy();
  });

  it("localizes the toolbar reset and view options and keeps reset functional", () => {
    function Toolbar() {
      const { table } = useDataTable({ data, columns: mixedColumns });
      return <DataTableToolbar table={table} labels={{ reset: "重置", resetFilters: "重置筛选", customizeColumns: "自定义列" }} />;
    }
    render(<Toolbar />);
    const input = screen.getByPlaceholderText("Filter names") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "Atlas" } });
    const reset = screen.getByRole("button", { name: "重置筛选" });
    expect(reset.textContent).toBe("重置");
    expect(screen.getByRole("button", { name: "自定义列" })).toBeTruthy();
    fireEvent.click(reset);
    expect(input.value).toBe("");
  });
});

function Example({ localized }: { localized: boolean }) {
  const labels = localized ? copy.zh : undefined;
  const columns: ColumnDef<Item, unknown>[] = [
    { accessorKey: "name", header: ({ column }) => <DataTableColumnHeader column={column} label="Resource" labels={labels} /> },
    { accessorKey: "status", header: "Status", filterFn: (row, id, values: string[]) => values.includes(row.getValue(id)) },
  ];
  const { table } = useDataTable({ data, columns });
  return <DataTable table={table} showPagination={false}>
    <DataTableFacetedFilter column={table.getColumn("status")!} multiple title="Filter status" labels={labels} options={[{ value: "running", label: "Running" }]} />
  </DataTable>;
}

describe.each(["en", "zh"] as const)("DataTable controls: %s", (locale) => {
  it("localizes menus and facet clearing while retaining English defaults", async () => {
    const labels = copy[locale];
    render(<Example localized={locale === "zh"} />);
    fireEvent.click(screen.getByRole("button", { name: "Resource" }));
    expect(screen.getByRole("menuitemradio", { name: labels.ascending })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: labels.hideColumn })).toBeTruthy();
    fireEvent.click(screen.getByRole("menuitemradio", { name: labels.descending }));
    fireEvent.click(screen.getByRole("button", { name: "Resource" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: labels.resetSorting }));
    fireEvent.click(screen.getByRole("button", { name: "Filter status" }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Running/ }));
    expect(screen.queryByText("Orion")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: labels.clearFilters }));
    expect(screen.getByText("Orion")).toBeTruthy();
  });
});
