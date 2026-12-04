import { createRoot } from "react-dom/client";
import { Tooltip } from "@zeron/ui/tooltip";

createRoot(document.getElementById("root")!).render(
  <main className="p-4">
    <Tooltip content="Theme sample" forceOpen>
      <button type="button">Tooltip trigger</button>
    </Tooltip>
  </main>,
);
