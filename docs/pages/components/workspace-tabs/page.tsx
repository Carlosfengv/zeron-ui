"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useIcons } from "@zeron/icons/context";
import { Input } from "@zeron/ui/input";
import { Slider } from "@zeron/ui/slider";
import { TabPanel } from "@zeron/ui/tabs";
import {
  WorkspaceTabs,
  WorkspaceTabsBar,
  type WorkspaceTabsLabels,
  type WorkspaceTabsState,
} from "@zeron/ui/workspace-tabs";
import { ComponentPreview } from "@docs/components/content/ComponentPreview";
import { DocPage, DocSection } from "@docs/components/content/DocPage";
import { PropsTable } from "@docs/components/content/PropsTable";

const workspaceCode = `"use client";

import { useState } from "react";
import { TabPanel } from "@/components/ui/tabs";
import {
  WorkspaceTabs, WorkspaceTabsBar, type WorkspaceTabsState,
} from "@/components/ui/workspace-tabs";

export function Documents() {
  const [state, setState] = useState<WorkspaceTabsState>({
    tabs: [
      { id: "home", label: "Home", pinned: true, closable: false },
      { id: "models", label: "Models", group: "Resources" },
    ],
    activeId: "models",
  });

  return (
    <WorkspaceTabs state={state} onChange={setState}>
      <header><WorkspaceTabsBar /></header>
      <main>
        {state.tabs.map(tab => (
          <TabPanel key={tab.id} value={tab.id} keepMounted>
            <label>{tab.label} draft <input /></label>
          </TabPanel>
        ))}
      </main>
    </WorkspaceTabs>
  );
}`;

function WorkspaceTabsDemo() {
  const t = useTranslations("workspaceTabs");
  const { home: Home, layers: Layers, link: Link, workflow: Workflow, users: Users, "message-circle": Message } = useIcons();
  const [state, setState] = useState<WorkspaceTabsState>(() => ({
    tabs: [
      { id: "home", label: t("home"), group: "Workspace", leading: <Home size={16} />, pinned: true, closable: false },
      { id: "models", label: t("models"), group: "Connect", leading: <Layers size={16} /> },
      { id: "mcp", label: t("mcp"), group: "Connect", leading: <Link size={16} /> },
      { id: "traces", label: t("traces"), group: "Eval", leading: <Workflow size={16} /> },
      { id: "sessions", label: t("sessions"), group: "Works", leading: <Message size={16} /> },
      { id: "members", label: t("members"), group: "Directory", leading: <Users size={16} /> },
    ],
    activeId: "traces",
  }));
  const [width, setWidth] = useState(680);
  const [versions, setVersions] = useState<Record<string, number>>({});
  const serial = useRef(0);
  const labels: WorkspaceTabsLabels = {
    tabList: t("tabList"),
    search: t("search"),
    searchPlaceholder: t("searchPlaceholder"),
    openTabs: t("openTabs"),
    noTabs: t("noTabs"),
    noMatches: t("noMatches"),
    overflow: (count) => t("overflow", { count }),
    add: t("add"),
    actions: (label) => t("actions", { label }),
    close: (label) => t("close", { label }),
    pinned: (label) => t("pinned", { label }),
    pin: t("pin"),
    unpin: t("unpin"),
    moveEarlier: t("moveEarlier"),
    moveLater: t("moveLater"),
    duplicate: t("duplicate"),
    reload: t("reload"),
    closeTab: t("closeTab"),
    closeOthers: t("closeOthers"),
    closeAll: t("closeAll"),
    moved: (label, position) => t("moved", { label, position }),
  };

  function addTab(sourceId?: string) {
    serial.current += 1;
    const index = serial.current;
    const id = `added-${index}`;
    setState((current) => {
      const source = current.tabs.find((tab) => tab.id === sourceId);
      const label = source ? t("copiedTab", { label: source.label }) : t("newTab", { index });
      return { tabs: [...current.tabs, { id, label, group: source?.group, leading: source?.leading }], activeId: id };
    });
  }

  return (
    <div className="flex w-full min-w-0 flex-col gap-4">
      <Slider min={280} max={740} step={10} value={width} label={t("width")}
        formatValue={(value) => `${value}px`} className="max-w-64"
        onChange={(value) => { if (typeof value === "number") setWidth(value); }} />
      <div data-component-cover-source="" className="mx-auto flex w-full min-w-0 flex-col justify-center" style={{ maxWidth: width }}>
        <WorkspaceTabs state={state} onChange={setState} onAdd={() => addTab()} onDuplicate={addTab}
          onReload={(id) => setVersions((current) => ({ ...current, [id]: (current[id] ?? 0) + 1 }))}
          className="rounded-xl border-hairline border-border bg-surface-floating">
          <WorkspaceTabsBar labels={labels} className="rounded-t-xl border-b-hairline border-border bg-surface-base" />
          {state.tabs.map((tab) => (
            <TabPanel key={tab.id} value={tab.id} keepMounted className="min-h-36 p-4">
              {tab.group && <p className="text-label text-fg-muted">{tab.group}</p>}
              <h3 className="text-title font-semibold">{tab.label}</h3>
              <label className="mt-3 grid max-w-xs gap-1 text-label text-fg-muted">
                {t("draft")}
                <Input key={versions[tab.id] ?? 0} placeholder={t("draftPlaceholder")} />
              </label>
            </TabPanel>
          ))}
          {state.activeId === null && <p className="p-4 text-body text-fg-muted">{t("noTabs")}</p>}
        </WorkspaceTabs>
      </div>
    </div>
  );
}

export default function WorkspaceTabsDoc() {
  const t = useTranslations("workspaceTabs");
  return (
    <DocPage title="WorkspaceTabs" description={t("description")}>
      <DocSection title={t("interactive")}>
        <ComponentPreview code={workspaceCode}>
          <WorkspaceTabsDemo />
        </ComponentPreview>
        <p className="mt-3 text-body text-fg-muted">{t("keyboard")}</p>
        <p className="mt-2 text-body text-fg-muted">{t("closeBehavior")}</p>
      </DocSection>
      <DocSection title={t("apiReference")}>
        <PropsTable props={[
          { name: "state", type: "WorkspaceTabsState", description: t("stateProp") },
          { name: "onChange", type: "(next: WorkspaceTabsState, reason: WorkspaceTabsChangeReason) => void", description: t("onChangeProp") },
          { name: "onAdd", type: "() => void", description: t("onAddProp") },
          { name: "onDuplicate", type: "(id: string) => void", description: t("onDuplicateProp") },
          { name: "onReload", type: "(id: string) => void", description: t("onReloadProp") },
        ]} />
        <h3 className="mt-5 text-title font-semibold">WorkspaceTabsBar</h3>
        <PropsTable props={[
          { name: "labels", type: "Partial<WorkspaceTabsLabels>", description: t("labelsProp") },
          { name: "className", type: "string", description: t("classNameProp") },
        ]} />
        <h3 className="mt-5 text-title font-semibold">WorkspaceTab</h3>
        <PropsTable props={[
          { name: "id", type: "string", description: t("idProp") },
          { name: "label", type: "string", description: t("labelProp") },
          { name: "group", type: "string", description: t("groupProp") },
          { name: "leading", type: "ReactNode", description: t("leadingProp") },
          { name: "pinned", type: "boolean", default: "false", description: t("pinnedProp") },
          { name: "closable", type: "boolean", default: "true", description: t("closableProp") },
        ]} />
      </DocSection>
    </DocPage>
  );
}
