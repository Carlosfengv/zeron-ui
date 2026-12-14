# 五类业务页面的起点

按 [页面类型](page-patterns.md) 选择一个段落。每段是独立 TSX 文件，导入别名按已安装版本替换。外层提供应用所需的主题与图标 Provider。接入真实数据、授权与路由，避免沿用示例的账户、选项或回调。完整页参考图见各段链接，交付时保留实际路由的桌面和手机截图。

## resource-list

[资源列表参考](https://zeron-ui.vercel.app/docs/pages/resource-list-page-01) · `--layout sidebar-resource-list --mode app --pattern resource-list --account sidebar --context workspace`。以下是含项目切换的独立应用。宿主已提供导航时只取 PageLayout，删去额外收展按钮，改为 page 模式。没有分类管理需求时无需添加示例页签。自定义列用 [DataTable 组合](resource-list-structure.md)。

```tsx
"use client";
import { ResourceWorkspaceShell, ResourceWorkspaceTrigger, type ResourceWorkspaceShellProps } from "@/components/blocks/resource-workspace-shell-01";
import { ResourceListTable, type ResourceListTableProps } from "@/components/blocks/resource-list-table-01";
import { PageBody, PageContent, PageHeader, PageHeaderContent, PageLayout, PageTitle } from "@/components/ui/page-layout";

type Shell = Required<Pick<ResourceWorkspaceShellProps,
  "account" | "workspaces" | "workspaceId" | "onWorkspaceChange" | "navigation">> &
  Pick<ResourceWorkspaceShellProps, "scopeKind" | "activeNavigation" | "onNavigationSelect">;
type Table = ResourceListTableProps & Required<Pick<ResourceListTableProps, "resources" | "onRowActivate">>;

export function Inventory({ shell, table, title }: { shell: Shell; table: Table; title: string }) {
  return <ResourceWorkspaceShell {...shell} pageHasSidebarTrigger className="h-dvh">
    <PageLayout size="full">
      <PageHeader>
        <PageHeaderContent><ResourceWorkspaceTrigger /><PageTitle>{title}</PageTitle></PageHeaderContent>
      </PageHeader>
      <PageContent>
        <PageBody className="max-w-none p-3">
          <ResourceListTable key={shell.workspaceId} {...table} surface="plain"
            showCreateAction={!!table.onCreate} showRefreshAction={!!table.onRefresh} />
        </PageBody>
      </PageContent>
    </PageLayout>
  </ResourceWorkspaceShell>;
}
```

`account` 传 user、theme、onThemeChange 等已有能力。只有租户切换时传 `scopeKind="tenant"`。项目用稳定的授权 ID，头像来自 workspaces 中的 avatar 或当前名称缩写。只重挂随范围变化的内容，保留切换器。用鼠标和键盘分别切换，菜单关闭后检查焦点，手机抽屉关闭后焦点回到打开按钮。传给 onRowActivate 的第二个参数是筛选排序后的记录，保留它用于详情翻页。验证折叠头像、底部菜单、筛选、首末列和详情返回。

## resource-detail

[管理详情参考](https://zeron-ui.vercel.app/docs/pages/resource-detail-page-01) · `--layout resource-detail-skeleton --mode page --pattern resource-detail --account sidebar --context workspace`。ResourceDetailPage 提供记录栏、摘要和五个页签。逐页签列出所需内容。只在有独立详情字段时分栏。接入已有工作区时用下例。新建独立应用时可直接让 ResourceDetailPage 持有外壳，去掉 embedded、detailNavigation 和外层 PageLayout，在 Block 上传入列表同一套 shell 属性。给独立外壳提供明确高度，如 `className="h-dvh"`。

```tsx
"use client";
import { useState, type ReactNode } from "react";
import { ResourceDetailPage, type ResourceDetailPageProps } from "@/components/blocks/resource-detail-page-01";
import { PageContent, PageHeader, PageHeaderContent, PageLayout } from "@/components/ui/page-layout";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

function EditAction({ form }: { form: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger render={<Button variant="tertiary" />}>编辑配置</DialogTrigger>
    <DialogContent>
      <DialogHeader><DialogTitle>编辑配置</DialogTitle></DialogHeader>
      {open && form(() => setOpen(false))}
    </DialogContent>
  </Dialog>;
}

export function ManagedDetail({ recordKey, path, detail, editForm }: {
  recordKey: string; path: ReactNode;
  detail: Omit<ResourceDetailPageProps, "contentHeader" | "detailActions" | "onEdit">;
  editForm?: (close: () => void) => ReactNode;
}) {
  return <PageLayout size="full">
    <PageHeader><PageHeaderContent>{path}</PageHeaderContent></PageHeader>
    <PageContent>
      <ResourceDetailPage key={recordKey} {...detail} embedded detailNavigation={null}
        detailActions={editForm ? <EditAction form={editForm} /> : null} />
    </PageContent>
  </PageLayout>;
}
```

recordKey 由租户、项目和当前记录 ID 共同确定。detail 绑定 data、onClose、onPrevious、onNext 与获授权的修改操作。只读时省略 editForm，并用只读 `overviewAside` 替换内置的可编辑属性面板。editForm 返回含字段、取消和保存按钮的业务表单，取消或保存成功后调用 close，失败保留草稿。路径中的当前名称要能收缩，摘要允许长词换行。图表为首末刻度预留边距。用 [resourceDetailTabs](layout-acceptance.md#在已有会话收集证据) 逐项检查，再在保存最长合法名称后复测。

按输入选择结构。同一页签在不同需求中可使用下列任一列表布局。示例名称不决定布局。

| 页签 | 左侧详情 | 右侧内容 |
| --- | --- | --- |
| 基本信息 | 默认属性面板或 `overviewAside` | 用非空 `data.markdown` 说明资源用途和收录内容 |
| 纯列表 | 省略左栏 | 列表在 PageBody 内占满宽度 |
| 独立键值详情与列表 | `data.sectionDetails[tab]` 按 title 和 fields 分组 | 主列表占右侧余宽 |

**概览**默认保留 Block 的 Markdown 渲染器。省略 `sectionContent.overview`。没有现成说明时，用已提供的资源名称、批次名称和内容写一段简短介绍，不能推测用途。右侧不要只放标题、图案预览、批次跳转卡片或左侧属性的副本。明确要求自定义概览时保留可读的说明正文。普通文本插入 Markdown 前转义特殊字符。

**页签与数量**用 `overview / tools / scope / usage / audit` 表示五个位置。按需求依次把名称、正文、独立字段和总数绑定到同一个位置。只给实际列表显示记录总数，额外统计徽标需有明确语义。用原始集合长度或接口总数，搜索和分页不改变总数。示意写法如下。

```ts
const sectionCounts = { scope: first.total, audit: second.total }
const sectionDetails = { audit: second.fieldGroups }
const sections = { overview: title, tools: noteTitle, scope: first.name, usage: summaryTitle, audit: second.name }
```

这里的 `sections` 传给 `labels.sections`，其余两项放在 `data`。只按实际字段添加 `sectionDetails`。传了 `data.sectionCounts` 后，只显示映射内的数字，0 显示为 0，空对象隐藏全部。省略映射保留原模板的工具与调用计数。旧版缺少该 API 时先核对可用更新，或通过公开 Tabs 和 ResourceDetailLayout 自定页签。不要为纯说明虚构工具数、修改受管理组件或用 CSS 隐藏徽标。

需要返回资源表时，按 [DataTable API](resource-list-structure.md#datatable-api) 接入，核对返回路由的类型和生产构建。没有来源列表的单资源演示可以保留禁用的记录导航。

示例中的 `data.tools` 是纯列表。`data.scopeResources` 同时带有 `data.sectionDetails.scope`，因此有左栏。输入互换时布局也要互换。字段数据形如 `[{ title: group.title, fields: [{ label: field.label, value: field.value }] }]`。缺少字段、空数组或空分组时不占位。数值 0 有效。用 `sectionContent[tab]` 可替换主内容，保留外层布局。只在确认没有列表数据时显示 Empty。

检查已安装 Block 是否支持 `sectionDetails`。旧版若固定复用基本信息，单独替换 sectionContent 无法改变左栏。使用兼容更新，或通过公开 ResourceDetailLayout 保留记录栏、摘要和页签。纯列表省略 aside，设置 `scrollMode="body"`。有专属字段时设置 `asideSide="left"`、`asideWidth="25rem"`、`columnsAt="xl"` 和 `scrollMode="columns"`。

## catalog

[资源广场参考](https://zeron-ui.vercel.app/docs/pages/resource-catalog-01) · `--layout top-nav-app-shell-01 --mode app --pattern catalog --account topnav --context none --catalog-detail-prefix "/market/items/"`。用顶栏骨架的 page 槽承载本页和广场详情，账户放在 TopNavActions。已有外壳时用 `--layout page --mode page`。搜索与分类、排序由路由或持久的父级控制，返回恢复筛选与滚动。按真实路由替换前缀，核对每张卡片。

```tsx
"use client";
import { type ReactNode } from "react";
import { Card, CardContent, CardDescription, CardGroup, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageBody, PageContent, PageLayout, PageSidebar, PageTitle } from "@/components/ui/page-layout";

type Entry = { id: string; name: string; description: string; icon: ReactNode; href: string };
export function Catalog({ results, query, onQuery, filters }: {
  results: readonly Entry[]; query: string; onQuery: (value: string) => void; filters?: ReactNode;
}) {
  return <PageLayout size="full" className="pt-0 max-lg:grid-rows-[auto_minmax(0,1fr)]!">
    <PageSidebar aria-label="广场筛选" className="p-3">
      <Input type="search" aria-label="搜索应用" placeholder="搜索应用" value={query} onChange={e => onQuery(e.target.value)} />
      {filters}
    </PageSidebar>
    <PageContent>
      <PageBody className="max-w-[1620px] p-4">
        <PageTitle className="mb-4">应用广场</PageTitle>
        {results.length ? <CardGroup separated border="outlined" columns={3}
          style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 360px), 1fr))" }}>
          {results.map(item => <Card key={item.id} href={item.href} label={"查看 " + item.name}
            className="focus-within:overflow-visible">
            <CardContent className="flex min-w-0 items-start gap-2 p-4">
              {item.icon}
              <div className="min-w-0">
                <CardTitle className="truncate">{item.name}</CardTitle>
                <CardDescription className="line-clamp-3">{item.description}</CardDescription>
              </div>
            </CardContent>
          </Card>)}
        </CardGroup> : <p role="status">没有匹配的应用</p>}
      </PageBody>
    </PageContent>
  </PageLayout>;
}
```

窄屏多个筛选器并排时，给每列可收缩的宽度，必要时换行。确认触发器的最小宽度和点击区域都能放下。卡片的整面链接获得键盘焦点时，外框应完整可见。使用 Tab 聚焦并按 Enter 打开，返回后再测筛选器、卡片焦点和滚动位置。

## catalog-detail

[MCP 广场详情参考](https://zeron-ui.vercel.app/docs/pages/mcp-detail-01) · `--layout top-nav-app-shell-01 --mode app --pattern catalog-detail --variant mcp --account topnav --context none`。复用广场顶栏。下例使用 MCP 详情的 1320px 正文与 407px 右栏。模型详情改选 [model-detail-02](https://zeron-ui.vercel.app/docs/pages/model-detail-02) 和 `--variant model`，使用 200px 左侧章节导航。不要引入实例记录栏或编辑操作。

```tsx
"use client";
import type { ComponentProps } from "react";
import { McpDetail } from "@/components/blocks/mcp-detail-01";

type Props = ComponentProps<typeof McpDetail>;
type Integration = Required<Pick<Props, "service" | "onNavigate" | "onRequestConnection" | "onRunTool">>;
export function CatalogDetail(props: Props & Integration) {
  return <McpDetail key={props.service.id} {...props} />;
}
```

当前 McpDetail 使用 `next/image`，先核对安装版本的框架支持。其他框架按[模板移植](project-adaptation.md#port-a-template-across-frameworks)组合兼容的公开组件。返回动作映射到原广场路径。确认卡片与详情对象一致、文档和接入区可达。试用和连接由业务回调提供，缺少接口时不要启用示例返回值。

## settings

[设置参考](https://zeron-ui.vercel.app/docs/pages/personal-settings-01) · `--layout page-sidebar-workspace --mode page --pattern settings`。沿用宿主账户和作用域参数。设置区独立于应用导航，桌面分区菜单，手机切为页签。表单、未保存确认、权限与数据由当前账户或项目拥有。

```tsx
"use client";
import type { ReactNode } from "react";
import { NavMenu } from "@/components/ui/nav-menu";
import { NavItem, NavItemTrigger, NavItemContent, NavItemLabel } from "@/components/ui/nav-item";
import { PageBody, PageContent, PageLayout, PageSidebar } from "@/components/ui/page-layout";
import { Tabs, TabItem, TabsList } from "@/components/ui/tabs";

export function Settings({ sections, active, onSelect, children }: {
  sections: readonly { id: string; name: string }[];
  active: string; onSelect: (id: string) => void; children: ReactNode;
}) {
  return <PageLayout size="full" className="max-lg:grid-rows-[auto_minmax(0,1fr)]!">
    <PageSidebar width="200px" aria-label="设置导航" className="p-3">
      <NavMenu aria-label="设置项" activeValue={active} className="max-lg:hidden">
        {sections.map(item => <NavItem value={item.id} key={item.id}>
          <NavItemTrigger render={<button type="button" />} onClick={() => onSelect(item.id)}>
            <NavItemContent><NavItemLabel>{item.name}</NavItemLabel></NavItemContent>
          </NavItemTrigger>
        </NavItem>)}
      </NavMenu>
      <div className="lg:hidden">
        <Tabs value={active} onValueChange={onSelect} aria-label="设置项" variant="pill">
          <TabsList>{sections.map(item => <TabItem key={item.id} value={item.id} label={item.name} />)}</TabsList>
        </Tabs>
      </div>
    </PageSidebar>
    <PageContent><PageBody className="p-4">{children}</PageBody></PageContent>
  </PageLayout>;
}
```

多分区设置保留全宽 PageLayout。表单在 PageBody 内按需居中限宽，表格使用可用正文宽度。逐项操作分区、保存和取消，切换身份后核对草稿和权限。短编辑用 Dialog。[核实当前版本的反馈 API](verification.md#api-and-build-checks)，提交非法值后确认能读到错误原因。浅色、深色和跟随系统由 UserAccount 的主题子菜单提供。
