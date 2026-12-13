import { createRoot } from "react-dom/client";
import { useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Calendar } from "@zeron/ui/calendar";
import { Combobox, ComboboxInput } from "@zeron/ui/combobox";
import { DataGrid, useDataGrid } from "@zeron/ui/data-grid";
import { Switch } from "@zeron/ui/switch";

type Row = { name: string; notes: string };
const columns: ColumnDef<Row>[] = [
  { accessorKey: "name", header: "Name", meta: { cell: { variant: "short-text" } } },
  { accessorKey: "notes", header: "Notes", meta: { cell: { variant: "long-text" } } },
];

function GridExample() {
  const [data, setData] = useState([{ name: "abcd", notes: "original" }]);
  const grid = useDataGrid({ data, columns, onDataChange: setData });
  return <section className="w-full">
    <button type="button">Before grid</button>
    <DataGrid {...grid} height={160} />
    <button type="button">After grid</button>
    <output>{data[0].notes}</output>
  </section>;
}

createRoot(document.getElementById("root")!).render(
  <main className="flex flex-col items-start gap-4 p-4">
    <button type="button">Before</button>
    <Switch disabled label="Disabled switch" />
    <Combobox items={["Alpha", "Beta"]}>
      <ComboboxInput aria-label="Search" showTrigger={false} />
    </Combobox>
    <Combobox items={["Alpha", "Beta"]}>
      <ComboboxInput aria-label="Invalid search" aria-invalid showTrigger={false} />
    </Combobox>
    <Switch checked={false} label="Controlled switch" onCheckedChange={() => {}} />
    <Calendar buttonVariant="primary" defaultMonth={new Date(2026, 2, 1)} />
    <GridExample />
  </main>,
);
