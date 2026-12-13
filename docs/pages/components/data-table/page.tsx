"use client";

import { ComponentPreview } from "@docs/components/content/ComponentPreview";
import { VariantPlayground } from "@docs/components/playground/variant-playground";
import { PropsTable, type PropDef } from "@docs/components/content/PropsTable";
import { DocPage, DocSection } from "@docs/components/content/DocPage";
import { useTranslations } from "next-intl";
import {
  EmptyProjectsTable,
  GroupedProjectsTable,
  LoadingProjectsTable,
  PinnedProjectsTable,
  ProjectsTable,
  SelectedProjectsTable,
} from "./data-table-examples";

const exampleCode = `import type { ColumnDef } from "@tanstack/react-table";
import {
  DataTable,
  DataTableColumnHeader,
  DataTableToolbar,
  useDataTable,
} from "./components/data-table";

const columns: ColumnDef<Project, unknown>[] = [
  {
    accessorKey: "name",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} label="Project" />
    ),
    meta: {
      label: "Project",
      placeholder: "Filter projects…",
      variant: "text",
    },
  },
  {
    accessorKey: "status",
    filterFn: (row, id, value: string[]) => value.includes(row.getValue(id)),
    meta: {
      label: "Status",
      variant: "multiSelect",
      options: [
        { label: "Active", value: "Active" },
        { label: "Paused", value: "Paused" },
      ],
    },
  },
];

function ProjectsTable() {
  const { table } = useDataTable({
    columns,
    data: projects,
    enableRowSelection: true,
    initialState: { pagination: { pageIndex: 0, pageSize: 10 } },
  });

  return (
    <DataTable table={table}>
      <DataTableToolbar table={table} />
    </DataTable>
  );
}`;

const selectionCode = `import { Button } from "@zeron/ui/button";
import {
  DataTable,
  DataTableToolbar,
  useDataTable,
} from "@zeron/ui/data-table";

const initialRowSelection = {
  "PRJ-101": true,
  "PRJ-102": true,
  "PRJ-103": true,
};

function SelectedProjectsTable() {
  const { table } = useDataTable({
    columns,
    data: projects,
    enableRowSelection: true,
    getRowId: (row) => row.id,
    initialState: {
      pagination: { pageIndex: 0, pageSize: 10 },
      rowSelection: initialRowSelection,
    },
  });
  const selectedRows = table.getSelectedRowModel().rows;

  return (
    <DataTable table={table}>
      {selectedRows.length > 0 ? (
        <div
          aria-label="Bulk actions for selected projects"
          className="flex flex-wrap items-center justify-between gap-2 p-1"
          role="toolbar"
        >
          <div className="flex items-center gap-1">
            <span>
              {selectedRows.length}{" "}
              {selectedRows.length === 1 ? "project" : "projects"} selected
            </span>
            <Button
              aria-label="Clear project selection"
              onClick={() => table.resetRowSelection(true)}
              variant="ghost"
            >
              Clear
            </Button>
          </div>
          <div
            aria-label="Selected project actions"
            className="flex flex-row items-center gap-1.5"
            role="group"
          >
            <Button
              onClick={() => changeProjectStatus(selectedRows)}
              variant="tertiary"
            >
              Change status
            </Button>
            <Button
              onClick={() => exportProjects(selectedRows)}
              variant="tertiary"
            >
              Export
            </Button>
            <Button
              onClick={() => archiveProjects(selectedRows)}
              variant="destructive"
            >
              Archive
            </Button>
          </div>
        </div>
      ) : (
        <DataTableToolbar table={table} />
      )}
    </DataTable>
  );
}`;

const pinnedColumnsCode = `"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { useMemo } from "react";
import { Badge, type BadgeColor } from "@zeron/ui/badge";
import { Checkbox } from "@zeron/ui/checkbox";
import {
  DataTable,
  DataTableColumnHeader,
  DataTableToolbar,
  useDataTable,
} from "@zeron/ui/data-table";
import { type IconComponent, useIcon } from "@zeron/ui/system/icon-context";

type Project = {
  id: string;
  name: string;
  owner: string;
  status: "Active" | "Paused" | "Draft";
  budget: number;
};

const projects: Project[] = [
  { id: "PRJ-101", name: "Atlas", owner: "Maya Chen", status: "Active", budget: 48000 },
  { id: "PRJ-102", name: "Beacon", owner: "Theo Grant", status: "Paused", budget: 27500 },
  { id: "PRJ-103", name: "Canvas", owner: "Iris Kim", status: "Draft", budget: 19000 },
  { id: "PRJ-104", name: "Drift", owner: "Maya Chen", status: "Active", budget: 63000 },
  { id: "PRJ-105", name: "Ember", owner: "Noah Bell", status: "Active", budget: 35500 },
  { id: "PRJ-106", name: "Folio", owner: "Iris Kim", status: "Draft", budget: 21000 },
  { id: "PRJ-107", name: "Glint", owner: "Theo Grant", status: "Paused", budget: 32500 },
  { id: "PRJ-108", name: "Harbor", owner: "Maya Chen", status: "Active", budget: 72000 },
  { id: "PRJ-109", name: "Index", owner: "Noah Bell", status: "Draft", budget: 18500 },
  { id: "PRJ-110", name: "Juniper", owner: "Iris Kim", status: "Active", budget: 44000 },
  { id: "PRJ-111", name: "Keystone", owner: "Theo Grant", status: "Paused", budget: 39000 },
  { id: "PRJ-112", name: "Lumen", owner: "Noah Bell", status: "Active", budget: 56000 },
];

const statusColors: Record<Project["status"], BadgeColor> = {
  Active: "green",
  Paused: "amber",
  Draft: "gray",
};

function getColumns(StatusIcon: IconComponent): ColumnDef<Project, unknown>[] {
  return [
    {
      id: "select",
      header: ({ table }) => (
        <Checkbox
          aria-label="Select all rows on this page"
          checked={table.getIsAllPageRowsSelected()}
          onCheckedChange={(checked) => table.toggleAllPageRowsSelected(checked)}
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          aria-label={"Select " + row.original.name}
          checked={row.getIsSelected()}
          onCheckedChange={(checked) => row.toggleSelected(checked)}
        />
      ),
      enableHiding: false,
      enableSorting: false,
      size: 44,
    },
    {
      accessorKey: "name",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} label="Project" />
      ),
      meta: {
        label: "Project",
        placeholder: "Filter projects…",
        variant: "text",
      },
    },
    {
      accessorKey: "owner",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} label="Owner" />
      ),
      meta: { label: "Owner" },
    },
    {
      accessorKey: "status",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} label="Status" />
      ),
      cell: ({ row }) => (
        <Badge color={statusColors[row.original.status]} size="sm" variant="dot">
          {row.original.status}
        </Badge>
      ),
      filterFn: (row, id, value: string[]) => value.includes(row.getValue(id)),
      meta: {
        filterIcon: StatusIcon,
        label: "Status",
        options: [
          { label: "Active", value: "Active" },
          { label: "Paused", value: "Paused" },
          { label: "Draft", value: "Draft" },
        ],
        variant: "multiSelect",
      },
    },
    {
      accessorKey: "budget",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} label="Budget" />
      ),
      cell: ({ row }) => (
        <span className="tabular-nums">
          {new Intl.NumberFormat("en-US", {
            currency: "USD",
            maximumFractionDigits: 0,
            style: "currency",
          }).format(row.original.budget)}
        </span>
      ),
      meta: { label: "Budget" },
    },
  ];
}

export function PinnedProjectsTable() {
  const StatusIcon = useIcon("dot");
  const columns = useMemo(() => getColumns(StatusIcon), [StatusIcon]);
  const { table } = useDataTable({
    columns,
    data: projects,
    enableRowSelection: true,
    initialState: {
      columnPinning: {
        left: ["select", "name"],
        right: ["budget"],
      },
      pagination: { pageIndex: 0, pageSize: 10 },
    },
  });

  return (
    <DataTable
      actionBar={
        <div className="border border-border-subtle bg-muted/40 px-3 py-2 text-body">
          {table.getFilteredSelectedRowModel().rows.length} projects selected
        </div>
      }
      className="[&_table]:min-w-[960px]"
      table={table}
    >
      <DataTableToolbar table={table} />
    </DataTable>
  );
}`;

const emptyStateCode = `import { Button } from "@zeron/ui/button";
import { DataTable } from "@zeron/ui/data-table";
import {
  Empty,
  EmptyActions,
  EmptyDescription,
  EmptyHeader,
  EmptyIllustration,
  EmptyMedia,
  EmptyTitle,
} from "@zeron/ui/empty";

<DataTable
  emptyState={
    <Empty density="compact" reason="first-use" scope="section">
      <EmptyMedia>
        <EmptyIllustration variant="resources" />
      </EmptyMedia>
      <EmptyHeader>
        <EmptyTitle>No projects found.</EmptyTitle>
        <EmptyDescription>
          Create a project to start tracking work, ownership, and budget.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyActions>
        <Button size="sm">Create project</Button>
      </EmptyActions>
    </Empty>
  }
  table={table}
/>`;

const loadingCode = `import { DataTable } from "@zeron/ui/data-table";

<DataTable
  isLoading={isLoading}
  loadingMessage="Loading projects"
  table={table}
/>`;

const groupingCode = `import { getGroupedRowModel, getExpandedRowModel } from "@tanstack/react-table";
import { DataTable, useDataTable } from "@zeron/ui/data-table";

function GroupedProjectsTable() {
  const { table } = useDataTable({
    data: projects, columns,
    getRowId: (project) => project.id,
    getGroupedRowModel: getGroupedRowModel(),
    getExpandedRowModel: getExpandedRowModel(),
    groupedColumnMode: "remove",
    manualPagination: true,
    initialState: { grouping: ["status"], expanded: true },
  });
  return <DataTable table={table} showPagination={false} grouping={{
    getRowLimit: () => 2,
    renderFooter: ({ leafRowCount, visibleRowCount }) => leafRowCount > 2
      ? <span>{visibleRowCount} / {leafRowCount}</span> : null,
  }} />;
}`;

const dataTableProps = (t: ReturnType<typeof useTranslations>): PropDef[] => [
  { name: "table", type: "Table<TData>", description: t("table") },
  { name: "variant", type: '"framed" | "embedded"', default: '"framed"', description: t("variant") },
  { name: "grouping", type: "DataTableGroupingOptions<TData>", description: t("groupingOptions") },
  { name: "density", type: '"comfortable" | "compact"', default: '"comfortable"', description: t("density") },
  { name: "activeRowId", type: "string | null", description: t("activeRowId") },
  { name: "onRowActivate", type: "(row: Row<TData>) => void", description: t("onRowActivate") },
  { name: "children", type: "ReactNode", description: t("children") },
  { name: "actionBar", type: "ReactNode", description: t("actionBar") },
  { name: "emptyState", type: "ReactNode", description: t("emptyStateContent") },
  { name: "emptyMessage", type: "ReactNode", default: '"No results."', description: t("emptyMessage") },
  { name: "isLoading", type: "boolean", default: "false", description: t("isLoading") },
  { name: "loadingMessage", type: "ReactNode", default: '"Loading data."', description: t("loadingMessage") },
  { name: "loadingRowCount", type: "number", default: "Current page size", description: t("loadingRowCount") },
  { name: "paginationProps", type: "Omit<DataTablePaginationProps<TData>, \"table\">", description: t("paginationProps") },
  { name: "stickyHeader", type: "boolean", default: "false", description: t("stickyHeader") },
  { name: "scrollAreaMaxHeight", type: 'CSSProperties["maxHeight"]', description: t("scrollAreaMaxHeight") },
  { name: "renderRowHeader", type: "({ row, previousRow, table }) => ReactNode", description: t("renderRowHeader") },
  { name: "renderExpandedRow", type: "({ row, table }) => ReactNode", description: t("renderExpandedRow") },
  { name: "showPagination", type: "boolean", default: "true", description: t("showPagination") },
  { name: "renderLoadingCell", type: "(context) => ReactNode", description: t("renderLoadingCell") },
];

const hookProps = (t: ReturnType<typeof useTranslations>): PropDef[] => [
  { name: "data", type: "TData[]", description: t("data") },
  { name: "columns", type: 'TableOptions<TData>["columns"]', description: t("columns") },
  { name: "initialState", type: "TableOptions<TData>[\"initialState\"]", description: t("initialState") },
  { name: "getSubRows / getExpandedRowModel", type: "TableOptions<TData>", description: t("hierarchy") },
  { name: "getGroupedRowModel / state.grouping", type: "TableOptions<TData>", description: t("groupingModel") },
  { name: "…options", type: "TableOptions<TData>", description: t("options") },
];

const metaProps = (t: ReturnType<typeof useTranslations>): PropDef[] => [
  { name: "label", type: "string", description: t("label") },
  { name: "filterIcon", type: "IconComponent", description: "Optional semantic icon for a faceted-filter button." },
  { name: "variant", type: '"text" | "number" | "select" | "multiSelect"', description: t("filterVariant") },
  { name: "options", type: "DataTableFilterOption[]", description: t("filterOptions") },
  { name: "placeholder", type: "string", description: t("placeholder") },
  { name: "unit", type: "string", description: t("unit") },
];

export default function DataTableDoc() {
  const t = useTranslations("dataTable");
  return (
    <DocPage
      title="DataTable"
      slug="data-table"
      description="Composable data table with sorting, filtering, pagination, selection, column visibility, drag reordering, and pinning."
    >
      <DocSection title="Playground">
        <VariantPlayground
          variants={[
            { value: "directory", label: "Project directory", code: exampleCode, preview: <div className="w-full"><ProjectsTable /></div> },
            { value: "selection", label: "Selection & bulk actions", code: selectionCode, preview: <div className="w-full"><SelectedProjectsTable /></div> },
            { value: "pinned", label: "Pinned columns", code: pinnedColumnsCode, preview: <div className="w-full"><PinnedProjectsTable /></div> },
            { value: "grouping", label: t("grouping"), code: groupingCode, preview: <div className="w-full"><GroupedProjectsTable /></div> },
            { value: "loading", label: "Loading", code: loadingCode, preview: <div className="w-full"><LoadingProjectsTable /></div> },
            { value: "empty", label: "Empty state", code: emptyStateCode, preview: <div className="w-full"><EmptyProjectsTable /></div> },
          ]}
        />
      </DocSection>

      <DocSection title={t("projectDirectory")}>
        <ComponentPreview code={exampleCode}>
          <div className="w-full">
            <ProjectsTable />
          </div>
        </ComponentPreview>
      </DocSection>

      <DocSection title={t("bulkSelection")}>
        <p className="text-body text-fg-muted">
          {t("bulkSelectionDescription")}
        </p>
        <ComponentPreview code={selectionCode}>
          <div className="w-full">
            <SelectedProjectsTable />
          </div>
        </ComponentPreview>
      </DocSection>

      <DocSection title={t("pinnedColumns")}>
        <p className="text-body text-fg-muted">
          {t("pinnedColumnsDescription")}
        </p>
        <ComponentPreview code={pinnedColumnsCode}>
          <div className="w-full">
            <PinnedProjectsTable />
          </div>
        </ComponentPreview>
      </DocSection>

      <DocSection title={t("emptyState")}>
        <ComponentPreview code={emptyStateCode}>
          <div className="w-full">
            <EmptyProjectsTable />
          </div>
        </ComponentPreview>
      </DocSection>

      <DocSection title={t("grouping")}>
        <p className="text-body text-fg-muted">{t("groupingDescription")}</p>
        <ComponentPreview code={groupingCode}><div className="w-full"><GroupedProjectsTable /></div></ComponentPreview>
      </DocSection>

      <DocSection title={t("loadingState")}>
        <p className="text-body text-fg-muted">{t("loadingStateDescription")}</p>
        <ComponentPreview code={loadingCode}>
          <div className="w-full">
            <LoadingProjectsTable />
          </div>
        </ComponentPreview>
      </DocSection>

      <DocSection title={t("apiReference")}>
        <p className="text-body text-fg-muted">{t("controlLabels")}</p>
        <div className="flex flex-col gap-8">
          <div className="flex flex-col gap-3">
            <h3 className="text-body text-fg-default">DataTable</h3>
            <PropsTable props={dataTableProps(t)} />
          </div>
          <div className="flex flex-col gap-3">
            <h3 className="text-body text-fg-default">useDataTable</h3>
            <PropsTable props={hookProps(t)} />
          </div>
          <div className="flex flex-col gap-3">
            <h3 className="text-body text-fg-default">Column meta</h3>
            <PropsTable props={metaProps(t)} />
          </div>
        </div>
      </DocSection>
    </DocPage>
  );
}
