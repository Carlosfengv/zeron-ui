import { useState } from "react";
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
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 10 });
  const [changes, setChanges] = useState(0);
  const { table: controlledTable } = useDataTable({
    columns,
    data,
    state: { pagination },
    onPaginationChange: (updater) => {
      setChanges((count) => count + 1);
      setPagination(updater);
    },
  });

  return (
    <main className="p-4">
      <BreadcrumbPage resources={[
        { value: "a", label: "Project A" },
        { value: "b", label: "Project B" },
      ]} />
      <section aria-label="Initial page size">
        <DataTable table={table} />
      </section>
      <section aria-label="Restored page size">
        <button type="button" onClick={() => setPagination({ pageIndex: 0, pageSize: 5 })}>
          Restore saved page size
        </button>
        <output aria-label="Pagination updates">{changes}</output>
        <DataTable table={controlledTable} />
      </section>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<Example />);
