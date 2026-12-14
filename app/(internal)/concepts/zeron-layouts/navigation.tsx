"use client";

import type { ReactNode } from "react";
import { useIcon, type IconName } from "@zeron/icons/context";
import { ResourceListItemIcon, type ResourceListItem } from "@zeron/blocks/resource-list-table-01";
import { AppShell, AppShellMain, AppShellSidebar } from "@zeron/ui/app-shell";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@zeron/ui/breadcrumb";
import { Button } from "@zeron/ui/button";
import { DropdownContent, DropdownMenu, DropdownTrigger } from "@zeron/ui/dropdown";
import { MenuItem } from "@zeron/ui/menu-item";
import { NavItem, NavItemContent, NavItemLabel, NavItemLeading, NavItemTrigger } from "@zeron/ui/nav-item";
import { NavMenu } from "@zeron/ui/nav-menu";
import { PageHeader, PageHeaderContent } from "@zeron/ui/page-layout";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent,
  SidebarGroupLabel, SidebarHeader, SidebarProvider, SidebarTrigger, useSidebar,
} from "@zeron/ui/sidebar";
import { ProductScopeSwitcher } from "../../zentrix-workspace/_components/product-scope-switcher";
import { Account, canOpen, useSession } from "./session";
import { openView, pinned, views, type View } from "./catalog";

export function Logo({ large = false }: { large?: boolean }) {
  return <span role="img" aria-label="Zentrix Connect"
    className={`shrink-0 bg-contain bg-center bg-no-repeat ${large ? "size-16" : "size-9"}`}
    style={{ backgroundImage: "url(/zentrix-workspace/logos/connect.svg)" }} />;
}

export function Glyph({ name, size = 18 }: { name: IconName; size?: number }) {
  const Icon = useIcon(name);
  return <Icon aria-hidden size={size} strokeWidth={1.6} />;
}

export function LayoutMenu({ current, id }: { current: View; id?: string }) {
  const session = useSession();
  const Layout = useIcon("layout-columns");
  const Down = useIcon("chevron-down");
  const selected = views.find(view => view.id === current)!;
  return <DropdownMenu>
    <DropdownTrigger render={current === "market" || current === "market-detail" ?
      <Button variant="tertiary" size="md" iconOnly aria-label="切换布局" title="切换布局"><Layout /></Button> :
      <Button variant="tertiary" size="md" leadingIcon={Layout} trailingIcon={Down} aria-label="切换布局">
        {selected.layout}
      </Button>
    } />
    <DropdownContent align="end" className="w-64">
      {views.filter(view => canOpen(view.id, session)).map((view, index) => <MenuItem key={view.id} index={index}
        label={view.name} leading={<Glyph name={view.icon} />}
        trailing={<span className="text-label text-fg-muted">{view.layout}</span>}
        checked={view.id === current}
        onSelect={() => openView(view.id, view.id === "edit" || view.id === "detail" ? id : undefined)} />)}
    </DropdownContent>
  </DropdownMenu>;
}

export function Path({ view, name, id }: { view: View; name?: string; id?: string }) {
  return <div className="flex w-screen min-w-0 items-center justify-between gap-2 max-sm:max-w-[calc(100vw-1.5rem)]">
    <div className="flex min-w-0 items-center gap-2">
      <SidebarTrigger label="切换侧栏" size="md" />
      <Breadcrumb className="min-w-0">
        <BreadcrumbList>
          <BreadcrumbItem className="max-sm:hidden">
            <BreadcrumbLink href="#list">Connect</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator className="max-sm:hidden" />
          {name && <><BreadcrumbItem className="max-md:hidden">
            <BreadcrumbLink href="#list">连接器</BreadcrumbLink>
          </BreadcrumbItem><BreadcrumbSeparator className="max-md:hidden" /></>}
          <BreadcrumbItem><BreadcrumbPage className="max-w-36 truncate sm:max-w-xs">
            {name ?? views.find(item => item.id === view)?.name}
          </BreadcrumbPage></BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    </div>
    <LayoutMenu current={view} id={id} />
  </div>;
}

export function Heading(props: Parameters<typeof Path>[0]) {
  return <PageHeader className={props.view === "detail" ? "px-0 max-sm:items-stretch" : "max-sm:items-stretch"}>
    <PageHeaderContent className="w-full"><Path {...props} /></PageHeaderContent>
  </PageHeader>;
}

export function NavLink({ value, name, leading, onSelect, className }: {
  value: string; name: string; leading?: ReactNode; onSelect: () => void; className?: string;
}) {
  return <NavItem value={value} className={className}>
    <NavItemTrigger render={<button type="button" />} tooltip={name} onClick={onSelect}>
      {leading && <NavItemLeading>{leading}</NavItemLeading>}
      <NavItemContent><NavItemLabel>{name}</NavItemLabel></NavItemContent>
    </NavItemTrigger>
  </NavItem>;
}

function WorkspaceSidebar({ view, active, items }: {
  view: View; active: ResourceListItem; items: ResourceListItem[];
}) {
  const { isMobile, state, closeMobile } = useSidebar();
  const { canManage, switcher } = useSession();
  const compact = !isMobile && state === "collapsed";
  const go = (next: View, id?: string) => { openView(next, id); closeMobile(); };
  const isResource = view === "detail" || view === "edit";
  const shortcuts = items.filter(item => pinned.includes(item.id));
  return <Sidebar width="260px" className="static h-full" ariaLabel="Connect 导航" collapsible="icon">
    {switcher && <SidebarHeader>
      <div data-scope-switcher={switcher.mode ?? "workspace"}>
        <ProductScopeSwitcher {...switcher} variant={compact ? "avatar" : "sidebar"}
          onScopeChange={next => { switcher.onScopeChange(next); closeMobile(); }} />
      </div>
    </SidebarHeader>}
    <SidebarContent>
      <SidebarGroup>
        <SidebarGroupLabel>工作区</SidebarGroupLabel>
        <SidebarGroupContent>
          <NavMenu aria-label="工作区" activeValue={isResource && !pinned.includes(active.id) ? "list" : view}>
            <NavLink value="list" name="连接器" leading={<Glyph name="layers" />} onSelect={() => go("list")} />
            <NavLink value="groups" name="分组管理" leading={<Glyph name="folder" />} onSelect={() => go("groups")} />
            <NavLink value="market" name="应用市场" leading={<Glyph name="grid" />} onSelect={() => go("market")} />
            {canManage && <NavLink value="settings" name="工作区设置" leading={<Glyph name="settings" />} onSelect={() => go("settings")} />}
          </NavMenu>
        </SidebarGroupContent>
      </SidebarGroup>
      <SidebarGroup>
        <SidebarGroupLabel>常用连接器</SidebarGroupLabel>
        <SidebarGroupContent>
          <NavMenu aria-label="常用连接器" activeValue={isResource ? active.id : null}>
            {shortcuts.map(item => <NavLink key={item.id} value={item.id} name={item.name}
              leading={<ResourceListItemIcon resource={item} />} onSelect={() => go("detail", item.id)} />)}
          </NavMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    </SidebarContent>
    <SidebarFooter className={compact ? "px-2" : undefined}>
      <Account compact={compact} />
    </SidebarFooter>
  </Sidebar>;
}

export function WorkspaceShell({ children, ...props }: Parameters<typeof WorkspaceSidebar>[0] & { children: ReactNode }) {
  return <SidebarProvider>
    <AppShell layout="sidebar" className="h-dvh overflow-hidden">
      <AppShellSidebar><WorkspaceSidebar {...props} /></AppShellSidebar>
      <AppShellMain landmark={false} className="flex min-h-0 flex-col">{children}</AppShellMain>
    </AppShell>
  </SidebarProvider>;
}
