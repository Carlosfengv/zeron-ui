import { createRoot } from "react-dom/client";
import { MiniChart } from "@zeron/ui/mini-chart";

createRoot(document.getElementById("root")!).render(
  <section style={{ width: 320 }}>
    <MiniChart
      label="Flow"
      spec={{
        kind: "sankey",
        nodes: [{ label: "Source" }, { label: "Destination", color: 1 }],
        links: [{ source: 0, target: 1, value: 10 }],
      }}
    />
    <MiniChart
      label="Allocation"
      spec={{ kind: "treemap", parts: [{ label: "Primary", value: 10 }, { label: "Secondary", value: 5 }] }}
    />
  </section>,
);
