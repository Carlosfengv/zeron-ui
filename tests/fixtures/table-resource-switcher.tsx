import { createRoot } from "react-dom/client";
import { BreadcrumbPage } from "@zeron/ui/breadcrumb";
import { DataTable, useDataTable } from "@zeron/ui/data-table";

const columns = [{ accessorKey: "name", header: "Name" }];
const data = Array.from({ length: 12 }, (_, i) => ({ name: `Item ${i + 1}` }));

function Example() {
  const { table } = useDataTable({
    columns,
    data,
    initialState: { pagination: { pageIndex: 0, pageSize: 5 } },
  });

  return (
    <main className="p-4">
      <BreadcrumbPage resources={[
        { value: "a", label: "Project A" },
        { value: "b", label: "Project B" },
      ]} />
      <DataTable table={table} />
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<Example />);
