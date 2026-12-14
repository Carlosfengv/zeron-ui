# Zeron UI layout starters

Generated from docs/catalog/layout-starters.ts by scripts/generate-skill-layouts.mjs.

按选择的 ID 读取对应段落。先查看 [布局验收](layout-acceptance.md) 的宿主边界。代码中的导入别名按实际安装路径替换，业务槽位传入真实内容。已有外壳只取缺少的内层，已有 PageContent 时检查 embedded 适配。独立应用需有主题、图标等项目所需的 provider。

先选[页面模板](page-templates.md)和[身份范围](shell-context.md)。侧栏 account、projectContext 是接收 compact 的渲染函数，分别传入 UserAccount 和授权菜单。compact 时切换器用当前对象头像触发，手机完整显示。已有外壳复用其入口。广场和广场详情以完整页面替换顶栏骨架的默认主区。

## sidebar-resource-list

侧栏 + 标准资源列表骨架 / Sidebar + Standard Resource List · `/docs/components/page-layout#resource-list`

```tsx
"use client";
import type { ReactNode } from "react";
import { AppShell, AppShellMain, AppShellSidebar } from "@/components/ui/app-shell";
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarProvider, SidebarTrigger, useSidebar } from "@/components/ui/sidebar";
import { PageActions, PageBody, PageContent, PageContentHeader, PageHeader,
  PageHeaderContent, PageLayout, PageTitle } from "@/components/ui/page-layout";

type SidebarSlots = {
  projectContext?: (compact: boolean) => ReactNode;
  navigation: ReactNode;
  account?: (compact: boolean) => ReactNode;
};

function WorkspaceSidebar({ projectContext, navigation, account }: SidebarSlots) {
  const { state, isMobile } = useSidebar();
  const compact = !isMobile && state === "collapsed";
  const identity = projectContext?.(compact);
  const user = account?.(compact);
  return (
    <Sidebar width="260px" className="static h-full" collapsible="icon">
      {identity && <SidebarHeader>{identity}</SidebarHeader>}
      <SidebarContent>{navigation}</SidebarContent>
      {user && <SidebarFooter className={compact ? "px-2" : undefined}>{user}</SidebarFooter>}
    </Sidebar>
  );
}

export function ResourceListSkeleton({ projectContext, navigation, account, path, title, actions, children }: SidebarSlots & {
  path: ReactNode;
  title: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <SidebarProvider>
      <AppShell layout="sidebar" className="h-dvh overflow-hidden">
        <AppShellSidebar>
          <WorkspaceSidebar projectContext={projectContext} navigation={navigation} account={account} />
        </AppShellSidebar>
        <AppShellMain className="flex min-h-0 flex-col">
          <PageLayout size="full" gutter="default">
            <PageHeader>
              <PageHeaderContent><SidebarTrigger size="md" label="切换侧栏" />{path}</PageHeaderContent>
            </PageHeader>
            <PageContent>
              <PageContentHeader>
                <PageHeaderContent><PageTitle>{title}</PageTitle></PageHeaderContent>
                {actions && <PageActions>{actions}</PageActions>}
              </PageContentHeader>
              <PageBody className="max-w-none p-3">
                {/* Supply DataTable with its toolbar and pagination. */}
                {children}
              </PageBody>
            </PageContent>
          </PageLayout>
        </AppShellMain>
      </AppShell>
    </SidebarProvider>
  );
}
```

## top-nav-app-shell-01

顶栏居中导航应用骨架 / TopNav Stacked App Shell · `/docs/pages/top-nav-app-shell-01`

```tsx
import type { ReactNode } from "react";
import { AppShell, AppShellHeader, AppShellMain } from "@/components/ui/app-shell";
import { PageBody, PageContent, PageLayout } from "@/components/ui/page-layout";
import { TopNav, TopNavActions, TopNavBrand, TopNavNavigation } from "@/components/ui/top-nav";

export function TopNavShellSkeleton({ brand, navigation, actions, account, page, children }: {
  brand: ReactNode;
  navigation: ReactNode;
  actions?: ReactNode;
  account?: ReactNode;
  /** Pass a complete catalog or catalog detail here to keep a single PageLayout. */
  page?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <AppShell layout="stacked" className="h-dvh overflow-hidden">
      <AppShellHeader>
        <TopNav navigationAlign="center" className="max-sm:grid-cols-[auto_minmax(0,1fr)_auto] max-sm:gap-1">
          <TopNavBrand className="max-sm:px-0">{brand}</TopNavBrand>
          <TopNavNavigation>{navigation}</TopNavNavigation>
          <TopNavActions className="max-sm:px-1">{actions}{account}</TopNavActions>
        </TopNav>
      </AppShellHeader>
      <AppShellMain className="flex min-h-0 flex-col">
        {page ?? <PageLayout size="full" gutter="default" className="pt-0">
          <PageContent>
            <PageBody className="max-w-none p-4">{children}</PageBody>
          </PageContent>
        </PageLayout>}
      </AppShellMain>
    </AppShell>
  );
}
```

## resource-detail-skeleton

通用资源详情骨架 / Resource Detail Layout · `/docs/components/resource-detail-layout`

管理详情优先用 [ResourceDetailPage 模板](page-templates.md#resource-detail)。下面仅示范明确选择的通用布局。

```tsx
// Generic layout only. For managed records use ResourceDetailPage (resource-detail-page-01).
import type { ReactNode } from "react";
import { ResourceDetailLayout } from "@/components/ui/resource-detail-layout";

export function ResourceDetailSkeleton({ title, description, navigation, status, actions, tabs, aside, children }: {
  title: string;
  description?: ReactNode;
  navigation?: ReactNode;
  status?: ReactNode;
  actions?: ReactNode;
  tabs?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <ResourceDetailLayout
      title={title}
      description={description}
      navigation={navigation}
      status={status}
      actions={actions}
      tabs={tabs}
      aside={aside}
      asideLabel="Resource metadata"
      asideWidth="20rem"
      columnsAt="xl"
      scrollMode="columns"
    >
      {children}
    </ResourceDetailLayout>
  );
}
```

## two-column-primary-aside

主从双栏详情与编辑骨架 / Two-Column Primary + Aside · `/docs/components/page-layout#columns`

```tsx
import type { ReactNode } from "react";
import { PageAside, PageBody, PageColumns, PageContent, PageLayout, PagePrimary } from "@/components/ui/page-layout";

export function TwoColumnSkeleton({ children, aside }: { children: ReactNode; aside: ReactNode }) {
  return (
    <PageLayout size="full" gutter="default">
      <PageContent>
        <PageBody className="p-4">
          <PageColumns asideWidth="22rem" columnsAt="lg" asideSide="right">
            <PagePrimary>{children}</PagePrimary>
            <PageAside aria-label="Metadata">{aside}</PageAside>
          </PageColumns>
        </PageBody>
      </PageContent>
    </PageLayout>
  );
}
```

## page-sidebar-workspace

页内二级侧栏工作区骨架 / In-Page Sub-Sidebar Workspace · `/docs/components/page-layout#sidebar`

```tsx
import type { ReactNode } from "react";
import { PageBody, PageContent, PageLayout, PageSidebar } from "@/components/ui/page-layout";

export function InPageSidebarSkeleton({ navigation, children }: {
  navigation: ReactNode;
  children: ReactNode;
}) {
  return (
    <PageLayout size="full" gutter="default">
      <PageSidebar width="200px" aria-label="Local navigation" className="p-3">
        {navigation}
      </PageSidebar>
      <PageContent>
        <PageBody className="p-4">{children}</PageBody>
      </PageContent>
    </PageLayout>
  );
}
```

## centered-auth-flow

居中认证与分步向导骨架 / Centered Auth & Wizard Frame · `/docs/components/auth-layout`

```tsx
import type { ReactNode } from "react";
import { AuthLayout, AuthLayoutBody, AuthLayoutContent, AuthLayoutFooter, AuthLayoutHeader } from "@/components/ui/auth-layout";

export function CenteredAuthSkeleton({ brand, children, footer }: {
  brand?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <AuthLayout>
      <AuthLayoutContent size="sm">
        {brand && <AuthLayoutHeader>{brand}</AuthLayoutHeader>}
        <AuthLayoutBody>{children}</AuthLayoutBody>
        {footer && <AuthLayoutFooter>{footer}</AuthLayoutFooter>}
      </AuthLayoutContent>
    </AuthLayout>
  );
}
```
