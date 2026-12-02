import { createRoot } from "react-dom/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@zeron/ui/table";

createRoot(document.getElementById("root")!).render(
  <main style={{ width: 480, margin: 24 }}>
    <Table
      variant="bordered"
      aria-label="Natural-height table"
      style={{ borderCollapse: "separate", borderSpacing: 0 }}
    >
      <TableHeader>
        <TableRow style={{ height: "4.25rem" }}>
          <TableHead>Name</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow index={0} style={{ height: "3.25rem" }}>
          <TableCell>Last row</TableCell>
        </TableRow>
      </TableBody>
    </Table>
    <Table
      variant="bordered"
      aria-label="Constrained table"
      containerClassName="test-constrained-table"
      style={{ width: 720, borderCollapse: "separate", borderSpacing: 0 }}
    >
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Value</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {Array.from({ length: 5 }, (_, index) => (
          <TableRow
            key={index}
            index={index}
            style={{ height: index % 2 === 0 ? "3.25rem" : "2.25rem" }}
          >
            <TableCell>Row {index + 1}</TableCell>
            <TableCell>Value {index + 1}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </main>,
);
