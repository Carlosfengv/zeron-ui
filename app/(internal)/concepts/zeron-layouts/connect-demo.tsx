"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { ResourceListItem } from "@zeron/blocks/resource-list-table-01";
import { toast } from "@zeron/ui/toast";
import { resolveWorkspaceScope, type WorkspaceScope } from "../../zentrix-workspace/_components/workspace-scope";
import { groups, openView, views } from "./catalog";
import { Inventory } from "./inventory";
import { Market } from "./market";
import { WorkspaceShell } from "./navigation";
import { Login, Settings } from "./preferences";
import { Editor, ResourceDetail, type Connector } from "./resource";
import { canOpen, createProjects, projectKey, SessionContext, tenants } from "./session";

function watchRoute(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

const defaultScope = resolveWorkspaceScope(tenants)!;

export function ConnectDemo() {
  const hash = useSyncExternalStore(watchRoute, () => window.location.hash, () => "");
  const [route, id] = hash.slice(1).split("/");
  const [email, setEmail] = useState<string | null>("lin@example.com");
  const [scope, setScope] = useState(defaultScope);
  const [projects, setProjects] = useState(createProjects);
  const [recordIds, setRecordIds] = useState<string[]>([]);
  const key = projectKey(scope);
  const project = projects[key];
  const { items, workspace, canEdit, canManage } = project;
  const requested = views.find(option => option.id === route)?.id ?? "list";
  const creating = requested === "edit" && id === "new";
  const match = items.find(item => item.id === id);
  const missing = (requested === "detail" || requested === "edit") && id && !creating && !match;
  const allowed = canOpen(requested, project) && !missing;
  const view = allowed ? requested : "list";
  const active = match ?? items[0];
  const order = match && recordIds.includes(match.id) ? recordIds : items.map(item => item.id);

  useEffect(() => {
    if (view !== "detail" && view !== "edit" && recordIds.length) setRecordIds([]);
  }, [view, recordIds]);

  useEffect(() => {
    if (email && !allowed) {
      window.location.replace("#list");
      toast.info("当前项目无法访问该页面，已返回连接器列表");
    }
  }, [allowed, email]);

  function resetSession(next: string | null) {
    setProjects(createProjects());
    setScope(defaultScope);
    setEmail(next);
    openView(next ? "list" : "login");
  }

  function switchProject(next: WorkspaceScope) {
    const resolved = resolveWorkspaceScope(tenants, next);
    if (!resolved || projectKey(resolved) === key) return;
    const target = projects[projectKey(resolved)];
    const fallback = view === "detail" || view === "edit" || !canOpen(view, target);
    if (fallback) openView("list");
    setScope(resolved);
    toast.info("已切换到" + target.workspace.name + (fallback ? "，已返回连接器列表" : ""));
  }

  function updateProject(changes: Partial<Pick<typeof project, "items" | "workspace">>) {
    setProjects(current => ({ ...current, [key]: { ...current[key], ...changes } }));
  }

  function updateConnector(item: Connector) {
    if (canEdit) updateProject({ items: items.map(row => row.id === item.id ? item : row) });
  }

  function save(item: ResourceListItem) {
    if (!canEdit) return;
    if (creating) updateProject({ items: [item, ...items] });
    else updateConnector(item);
    toast.success(creating ? "已添加连接器" : "配置已保存");
    openView("detail", item.id);
  }

  if (!email || view === "login") return <Login signedIn={!!email} onLogin={resetSession} />;

  const choices = tenants.map(tenant => ({
    ...tenant,
    workspaces: tenant.workspaces.map(option => {
      const { name } = projects[projectKey({ tenantId: tenant.id, workspaceId: option.id })].workspace;
      return { ...option, label: name, monogram: Array.from(name)[0] };
    }),
  }));
  const blank: ResourceListItem = {
    id: "custom-" + (items.length + 1), name: "", description: "", iconName: "link",
    status: workspace.review ? "draft" : "enabled", categoryId: groups[0].id, visibility: workspace.access,
  };
  return <SessionContext.Provider value={{
    email, canEdit, canManage, onSignOut: () => resetSession(null),
    switcher: { tenants: choices, scope, onScopeChange: switchProject },
  }}>
    {view === "market" || view === "market-detail" ? <Market detail={view === "market-detail"} id={id} /> :
      <WorkspaceShell items={items} active={active} view={view}>
        {view === "detail" ? <ResourceDetail key={key + "/" + active.id} item={active}
          recordIds={order} onChange={updateConnector} />
          : view === "edit" ? <Editor key={key + "/" + id} item={creating ? blank : active} create={creating} onSave={save} />
          : view === "settings" ? <Settings key={key} workspace={workspace}
            onSave={next => { updateProject({ workspace: next }); toast.success("设置已保存"); }} />
          : <Inventory key={key} grouped={view === "groups"} items={items} onOpen={(item, records) => {
            openView("detail", item.id);
            setRecordIds(records.map(row => row.id));
          }} />}
      </WorkspaceShell>}
  </SessionContext.Provider>;
}
