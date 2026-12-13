import { createRoot } from "react-dom/client";
import { Sidebar, SidebarProvider, SidebarTrigger } from "@zeron/ui/sidebar";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@zeron/ui/resizable";
import { Tree } from "@zeron/ui/tree";

createRoot(document.getElementById("root")!).render(
  <main className="flex gap-4">
    <SidebarProvider defaultOpen={false}>
      <SidebarTrigger label="Unrelated toggle" />
    </SidebarProvider>
    <SidebarProvider keyboardShortcut="mod+b">
      <SidebarTrigger label="Navigation toggle" />
      <Sidebar collapsible="offcanvas">
        <button type="button">Inside</button>
        <SidebarTrigger label="Close from inside" />
      </Sidebar>
      <button type="button">After panel</button>
    </SidebarProvider>
    <SidebarProvider defaultOpen={false}>
      <Sidebar collapsible="icon"><button type="button">Rail</button></Sidebar>
    </SidebarProvider>
    <div style={{ width: 320 }}>
      <button type="button">Before panels</button>
      {(["vertical", "horizontal"] as const).map(orientation => (
        <div key={orientation} style={{ height: 180 }}>
          <ResizablePanelGroup orientation={orientation}>
            <ResizablePanel>One</ResizablePanel>
            <ResizableHandle withHandle />
            <ResizablePanel>Two</ResizablePanel>
          </ResizablePanelGroup>
        </div>
      ))}
      <Tree aria-label="Projects" defaultExpandedKeys={["team"]}
        items={[{ key: "team", label: "Team", children: [{ key: "leaf", label: "A".repeat(120) }] }]} />
    </div>
  </main>,
);
