export type PageShellType = "sidebar" | "topnav" | "host" | "standalone";

export interface LayoutStarter {
  id: string;
  title: { zh: string; en: string };
  description: { zh: string; en: string };
  shell: PageShellType;
  /** Canonical authority documentation route (no duplicate detail route). */
  href: string;
  installCommand: string;
  specs: readonly string[];
  searchTerms: readonly string[];
  code: string;
}

export const layoutStarters: readonly LayoutStarter[] = [
  {
    id: "sidebar-resource-list",
    title: { zh: "侧栏 + 标准资源列表骨架", en: "Sidebar + Standard Resource List" },
    description: {
      zh: "左侧导航栏配合全宽 PageLayout，头部放面包屑与操作区，PageBody 直接承载全出血 DataTable。",
      en: "Persistent Sidebar AppShell paired with a full-width PageLayout header and a full-bleed scrollable PageBody for DataTable.",
    },
    shell: "sidebar",
    href: "/docs/components/page-layout#resource-list",
    installCommand: "npx zeron-ui add app-shell sidebar page-layout data-table",
    specs: ["Sidebar: 260px", "gutter: 12px (p-3)", "PageBody: max-w-none", "↕ Body scroll"],
    searchTerms: ["layout", "skeleton", "sidebar", "list", "table", "布局", "骨架", "侧栏", "列表页"],
    code: `"use client";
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
}`,
  },
  {
    id: "top-nav-app-shell-01",
    title: { zh: "顶栏居中导航应用骨架", en: "TopNav Stacked App Shell" },
    description: {
      zh: "堆叠式 AppShell 搭配吸顶居中 TopNav 与聚焦居中内容区，适合文档、市场与分析详情类应用。",
      en: "Stacked AppShell with a sticky centered TopNav and a focused PageContent working surface.",
    },
    shell: "topnav",
    href: "/docs/pages/top-nav-app-shell-01",
    installCommand: "npx zeron-ui add top-nav-app-shell-01",
    specs: ["AppShell: stacked", "TopNav: 48px sticky", "PageBody: full width (max-w-none)", "↕ Body scroll"],
    searchTerms: ["layout", "skeleton", "top nav", "stacked", "shell", "顶部导航", "应用外壳", "布局", "骨架"],
    code: `import type { ReactNode } from "react";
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
}`,
  },
  {
    id: "resource-detail-skeleton",
    title: { zh: "通用资源详情骨架", en: "Resource Detail Layout" },
    description: {
      zh: "内置面包屑导航、图标摘要头、状态胶囊、可选 Tabs 与可独立滚动的主副双栏，开箱即用。",
      en: "Full-width detail preset with fixed breadcrumb, summary header, status, tabs, and body or column scrolling.",
    },
    shell: "sidebar",
    href: "/docs/components/resource-detail-layout",
    installCommand: "npx zeron-ui add resource-detail-layout",
    specs: ["aside: 20rem (320px)", "columnsAt: xl", "gap: 12px (gap-3)", "↕ Body or columns scroll"],
    searchTerms: ["layout", "skeleton", "detail", "inspection", "tabs", "aside", "详情页", "布局", "骨架"],
    code: `// Generic layout only. For managed records use ResourceDetailPage (resource-detail-page-01).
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
}`,
  },
  {
    id: "two-column-primary-aside",
    title: { zh: "主从双栏详情与编辑骨架", en: "Two-Column Primary + Aside" },
    description: {
      zh: "嵌入现有宿主外壳的 PageColumns 双栏骨架，宽屏左右分栏（gap-5），窄屏按 DOM 顺序自动堆叠。",
      en: "Host-embedded PageColumns grid with an adaptable primary track and fixed-width auxiliary aside.",
    },
    shell: "host",
    href: "/docs/components/page-layout#columns",
    installCommand: "npx zeron-ui add page-layout",
    specs: ["aside: 25rem default", "gap: 20px (gap-5)", "columnsAt: lg | xl", "asideSide: left | right"],
    searchTerms: ["layout", "skeleton", "columns", "aside", "master-detail", "split", "双栏", "分栏", "布局"],
    code: `import type { ReactNode } from "react";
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
}`,
  },
  {
    id: "page-sidebar-workspace",
    title: { zh: "页内二级侧栏工作区骨架", en: "In-Page Sub-Sidebar Workspace" },
    description: {
      zh: "在 PageLayout 内部通过 PageSidebar 与 PageContent 共享统一浮动表面，适合筛选树或二级设置菜单。",
      en: "Unified PageSidebar and PageContent surface inside PageLayout for local filters, trees, or settings submenus.",
    },
    shell: "host",
    href: "/docs/components/page-layout#sidebar",
    installCommand: "npx zeron-ui add page-layout",
    specs: ["PageSidebar: 200px", "max-lg: stacked", "shared surface", "↕ Independent scroll"],
    searchTerms: ["layout", "skeleton", "page sidebar", "settings", "filter rail", "二级侧栏", "设置布局", "骨架"],
    code: `import type { ReactNode } from "react";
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
}`,
  },
  {
    id: "centered-auth-flow",
    title: { zh: "居中认证与分步向导骨架", en: "Centered Auth & Wizard Frame" },
    description: {
      zh: "无背景约束的全屏居中三段式框架，提供 sm / md / lg 三档宽度，适合登录、注册与引导向导。",
      en: "Full-height surface-neutral centered stack with sm/md/lg width presets for auth and onboarding flows.",
    },
    shell: "standalone",
    href: "/docs/components/auth-layout",
    installCommand: "npx zeron-ui add auth-layout",
    specs: ["sm: 24rem", "md: 28rem", "lg: 36rem", "gap: 24px (gap-6)"],
    searchTerms: ["layout", "skeleton", "auth", "login", "signup", "wizard", "认证", "登录布局", "向导", "骨架"],
    code: `import type { ReactNode } from "react";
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
}`,
  },
];
