import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { BadgeOverflow } from "@zeron/ui/badge-overflow";
import { SortableCollection } from "@zeron/ui/sortable-collection";
import { ColorSwatch } from "@zeron/ui/color-picker";

function Collection({ name }: { name: string }) {
  const [items, setItems] = useState([{ id: "a", title: "A" }, { id: "b", title: "B" }]);
  return (
    <section aria-label={name} style={{ width: 350 }}>
      <SortableCollection items={items} onItemsChange={setItems}
        addLabel={`Add to ${name}`} addOptions={[{ id: "c", title: "C" }]}
        renderLeading={() => <span>Icon</span>}
        renderContent={(item) => <span>{name} {item.title}</span>}
        renderActions={() => <button type="button">Action</button>} />
      <output>{items.map(item => item.id).join(",")}</output>
    </section>
  );
}

function Fixture() {
  const [revision, setRevision] = useState(0);
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "r") setRevision(value => value + 1);
      if (event.key === "w") setWide(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <main style={{ padding: 24 }}>
      <div style={{ display: "flex", gap: 24 }}>
        <Collection name="First" />
        <Collection name="Second" />
      </div>
      <BadgeOverflow style={{ width: 160, marginTop: 40 }} items={["A", "B", "C", "D"]}
        labels={{ list: "全部标签", showAll: (all, hidden) => `共 ${all} 项，隐藏 ${hidden} 项` }}
        renderBadge={(label) => <span style={{ width: wide ? 90 : 55, flexShrink: 0 }}>{label}</span>}
        renderOverflow={(n) => <span style={{ display: "block", width: 36 }}>+{n}</span>} />
      <output aria-label="Revision">{revision}</output>
      <button type="button">Before swatch</button>
      <ColorSwatch selected color="#123456" />
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<Fixture />);
