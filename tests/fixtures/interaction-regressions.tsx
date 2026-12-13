import { useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { InputMessage } from "@zeron/ui/input-message";
import { ChartLegend, DateTicker, MarkerGroup } from "@zeron/ui/chart-core";

function Interactions() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [count, setCount] = useState(0);
  const [files, setFiles] = useState(() => [new File(["a"], "draft.txt")]);
  const marker = { date: new Date(0), icon: "+", title: "Release", onClick: () => setCount(n => n + 1) };
  return (
    <main>
      <ChartLegend items={[{ label: "Requests", value: 42, color: "var(--chart-1)" }]}
        hoveredIndex={hover} onHover={setHover} />
      <div ref={containerRef} className="relative">
        <svg width={320} height={180}>
          <MarkerGroup x={60} y={90} animate={false} markers={[marker]} />
          <MarkerGroup x={200} y={90} containerRef={containerRef} animate={false} markers={[
            { ...marker, title: "Expand" },
            { title: "Details", date: marker.date, icon: "i", href: "#details" },
          ]} />
        </svg>
      </div>
      <output>{hover === null ? "none" : hover}/{count}/{files.length}</output>
      <div data-testid="ticker">
        <DateTicker labels={["13 déc. 2026", "2026年12月14日", "Tue, December 15, 2026"]} currentIndex={count} visible />
      </div>
      <InputMessage value="" onValueChange={() => {}} files={files} onFilesChange={setFiles} />
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<Interactions />);
