"use client";

import { useEffect, useRef, useState } from "react";
import { useIcon } from "@zeron/icons/context";
import { ResourceListItemIdentity, ResourceListTable, type ResourceListItem } from "@zeron/blocks/resource-list-table-01";
import { Button } from "@zeron/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@zeron/ui/input-group";
import { MobileDrawer } from "@zeron/ui/mobile-drawer";
import {
  PageAside, PageBody, PageColumns, PageContent, PageContentHeader, PageLayout, PagePrimary,
} from "@zeron/ui/page-layout";
import { Tabs, TabsList, TabItem } from "@zeron/ui/tabs";
import { Separator } from "@zeron/ui/separator";
import { groups, openView } from "./catalog";
import { Glyph, Heading } from "./navigation";
import { useSession } from "./session";

export function Search({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  return <InputGroup size="md">
    <InputGroupAddon><Glyph name="search" size={16} /></InputGroupAddon>
    <InputGroupInput type="search" aria-label={label} placeholder={label} value={value} onChange={e => onChange(e.target.value)} />
  </InputGroup>;
}

function GroupPanel({ group, items, onClose }: {
  group: ResourceListItem; items: ResourceListItem[]; onClose?: () => void;
}) {
  const [query, setQuery] = useState("");
  const entries = items.filter(item => item.categoryId === group.id);
  const results = entries.filter(item => item.name.toLowerCase().includes(query.trim().toLowerCase()));
  return <section aria-label={group.name + "详情"} className="flex h-full min-h-0 flex-col">
    <div className="flex items-start justify-between gap-3 p-4">
      <div className="min-w-0">
        <div className="mb-3 flex size-10 items-center justify-center rounded-xl bg-surface-raised text-fg-brand">
          <Glyph name={group.iconName ?? "folder"} size={22} />
        </div>
        <h2 className="text-subtitle font-semibold">{group.name}</h2>
        <p className="mt-1 text-label text-fg-muted">{group.description}</p>
      </div>
      {onClose && <Button iconOnly aria-label="关闭分组详情" variant="ghost" onClick={onClose}><Glyph name="x" /></Button>}
    </div>
    <Separator />
    <div className="flex min-h-0 flex-1 flex-col gap-3 p-3">
      <Search value={query} onChange={setQuery} label="搜索组内连接器" />
      <div className="text-label text-fg-muted">{query ? "匹配结果" : "组内连接器"} · {results.length}</div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {results.map(item => <a key={item.id} href={"#detail/" + item.id}
          className="flex min-w-0 items-center gap-2 rounded-lg p-2 transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-focus-ring">
          <div className="min-w-0 flex-1"><ResourceListItemIdentity resource={item} /></div>
          <span className="text-fg-subtle"><Glyph name="chevron-right" size={16} /></span>
        </a>)}
        {!results.length && <p role="status" className="p-4 text-center text-body text-fg-muted">没有匹配的连接器</p>}
      </div>
    </div>
  </section>;
}

export function Inventory({ grouped, items, onOpen }: {
  grouped: boolean; items: ResourceListItem[];
  onOpen: (item: ResourceListItem, records: readonly ResourceListItem[]) => void;
}) {
  const { canEdit } = useSession();
  const [selected, setSelected] = useState(groups[0]);
  const [drawer, setDrawer] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!drawer) return;
    const desktop = window.matchMedia("(min-width: 80rem)");
    const closeOnDesktop = () => { if (desktop.matches) setDrawer(false); };
    closeOnDesktop();
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, [drawer]);
  const table = useIcon("table");
  const folder = useIcon("folder");
  const groupRows = groups.map(group => ({ ...group, itemCount: items.filter(item => item.categoryId === group.id).length }));
  const tabs = <PageContentHeader>
    <Tabs value={grouped ? "groups" : "list"} variant="pill" color="neutral" aria-label="连接器管理"
      onValueChange={value => openView(value === "groups" ? "groups" : "list")}>
      <TabsList>
        <TabItem value="list" icon={table} label="全部连接器" />
        <TabItem value="groups" icon={folder} label="分组管理" />
      </TabsList>
    </Tabs>
  </PageContentHeader>;

  return <PageLayout size="full" gutter="default">
    <Heading view={grouped ? "groups" : "list"} />
    {grouped ? <>
      <PageColumns columnsAt="xl" asideWidth="25rem" className="min-h-0 flex-1 grid-rows-[minmax(0,1fr)] items-stretch gap-2">
        <PagePrimary className="flex h-full min-h-0">
          <PageContent>
            {tabs}
            <PageBody className="max-w-none p-3">
              <ResourceListTable preset="category" surface="plain" resources={groupRows} activeRowId={selected.id}
                labels={{ name: "分组名称", itemCount: "连接器数量", searchPlaceholder: "搜索分组", ariaLabel: "分组列表" }}
                showCreateAction={false} showRefreshAction={false}
                onRowActivate={group => {
                  setSelected(group);
                  if (!window.matchMedia("(min-width: 80rem)").matches) setDrawer(true);
                }}
                toolbarTrailing={<Button ref={trigger} className="xl:hidden" iconOnly aria-label="查看分组详情" variant="tertiary"
                  onClick={() => setDrawer(true)}><Glyph name="layout-columns" /></Button>} />
            </PageBody>
          </PageContent>
        </PagePrimary>
        <PageAside aria-label="分组详情" className="hidden h-full min-h-0 xl:flex">
          <PageContent><GroupPanel key={selected.id} group={selected} items={items} /></PageContent>
        </PageAside>
      </PageColumns>
      <MobileDrawer ariaLabel="分组详情" open={drawer} onClose={() => setDrawer(false)} side="end" triggerRef={trigger}>
        <GroupPanel key={selected.id} group={selected} items={items} onClose={() => setDrawer(false)} />
      </MobileDrawer>
    </> : <PageContent>
      {tabs}
      <PageBody className="max-w-none p-3">
        <ResourceListTable preset="mcp" surface="plain" resources={items} showRefreshAction={false}
          labels={{ name: "连接器名称", ariaLabel: "连接器列表", category: "分组", categoryFilter: "分组", statusFilter: "状态",
            create: "添加连接器", searchPlaceholder: "搜索名称或描述", empty: "没有匹配的连接器" }}
          showCreateAction={canEdit} onCreate={canEdit ? () => openView("edit", "new") : undefined}
          onRowActivate={onOpen} />
      </PageBody>
    </PageContent>}
  </PageLayout>;
}
