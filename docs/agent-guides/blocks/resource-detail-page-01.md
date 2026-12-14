---
schema_version: 1
name: resource-detail-page-01
kind: block
status: stable
summary: 使用共享 Workspace Sidebar 的资源详情页。列表默认全宽，当前页签有独立键值说明时显示左侧详情和右侧列表。
package_import: "@zeron/blocks/resource-detail-page-01"
registry_import: "@/components/blocks/resource-detail-page-01"
source: packages/blocks/src/application/resource-detail-page-01/resource-detail-page.tsx
types: packages/blocks/src/application/resource-detail-page-01/resource-detail-page-data.ts
registry: packages/blocks/registry.json
related:
  - resource-detail-layout
  - resource-workspace-shell-01
  - detail-list
  - dialog
  - tabs
---

# Resource Detail Page 01

## Agent intent

使用此 Block 构建带应用级左侧导航的资源详情页。它负责 Workspace Sidebar、记录导航、详情头、Pill Tabs、属性栏和独立滚动。业务项目负责 API 查询、路由、权限、保存操作和各业务 Tab 的内容。

默认数据和图标用于 MCP 飞书示例。`data` 是必填属性；文档演示会显式传入 `defaultResourceDetailPageData`。生产接入必须传入项目数据，并通过 props 覆盖业务名称、图标和内容。不要直接修改 Block 内的默认示例数据。

## Install

消费者项目通过 Registry 安装；`@zeron/blocks` 只用于 Zeron 源码仓库内部。

```bash
npx zeron-ui add resource-detail-page-01 --dry-run
npx zeron-ui add resource-detail-page-01
```

安装会递归包含 `resource-workspace-shell-01`、`resource-detail-layout`、Sidebar、Tabs、Select、Dropdown、DetailList、InfoItem、Empty 和所需样式依赖。

```tsx
import {
  ResourceDetailPage,
  type ResourceDetailPageChange,
  type ResourceDetailPageData,
} from "@/components/blocks/resource-detail-page-01";
```

## Data adapter

在项目数据层把接口响应映射为稳定的 `ResourceDetailPageData`。不要把接口原始对象直接扩散到 Block，也不要用类型断言掩盖字段缺失。

```tsx
function toDetailData(response: ResourceResponse): ResourceDetailPageData {
  return {
    id: response.id,
    name: response.displayName,
    description: response.summary,
    status: response.published ? "已发布" : "未发布",
    recordIndex: response.position,
    recordTotal: response.total,
    sectionCounts: { tools: response.tools.length, scope: response.authorizedResources.length },
    source: response.source.label,
    version: response.version,
    categories: response.categories,
    categoryOptions: response.availableCategories,
    published: response.published,
    authentication: {
      endpoint: response.endpoint,
      transport: response.transport,
      credentialStatus: response.credentialStatus,
    },
    security: {
      level: response.security.level,
      levelOptions: response.security.availableLevels,
      description: response.security.description,
    },
    protection: response.protection,
    tools: response.tools.map(({ id, name, description }) => ({ id, name, description })),
    sectionDetails: { scope: [{
      title: "范围信息",
      fields: [
        { label: "资源类型", value: response.resourceTypes.join("、") || "—" },
        { label: "可见范围", value: response.visibility },
        { label: "已授权资源", value: response.authorizedResources.length },
      ],
    }] },
    scopeResources: response.authorizedResources.map(({ id, name, type, description }) => ({
      id, name, type, description,
    })),
    markdown: response.readmeMarkdown?.trim() || response.summary,
  };
}
```

`data.id` 必须是稳定资源 ID。切换资源时传入新的 `data` 对象，Block 会同步发布状态、分类、安全级别和防护设置。

## 详情与关联资源列表

概览左侧用默认属性或 `overviewAside`。右侧默认用 `data.markdown` 说明当前资源及其内容。省略 `sectionContent.overview` 即可保留 Markdown 正文。没有现成文档时，用给出的资源事实写一段说明，避免只提供跳转入口。

上例假设 `tools` 和 `authorizedResources` 是完整集合。分页或搜索时，使用接口提供的原始总数。重排页签时，将 `labels.sections`、`sectionContent`、`data.sectionDetails` 和 `data.sectionCounts` 绑定到相同的键。例如列表移到第三、第五位，可传 `sectionCounts: { scope: firstTotal, audit: secondTotal }`。计数为 0 时显示 0，未列出的页签不显示计数，空对象隐藏全部计数。省略整个映射时兼容原有工具数和调用数。

按页签实际内容布局。纯列表占满正文。有独立键值字段时，xl 起左侧 25rem 放本页签的详情，右侧放列表，两栏独立滚动。窄屏先显示列表，再显示详情，统一由 PageBody 滚动。

- `overviewAside` 只管理基本信息。其他页签通过 `data.sectionDetails[tab]` 传入分组。每组有 title 和 fields，每个字段有 label 和字符串或数字 value。未传字段、空数组和空分组都不占用左栏。
- 示例的 `data.tools` 是纯列表，`data.scopeResources` 有单独的 `data.sectionDetails.scope`。也可以传入 `data.sectionDetails.tools` 并省略 scope 分组，两种列表会互换布局。每行提供 id 和 name，可选 description、iconName，范围列表另含 type。
- 确认无数据时传空数组，已提供的独立详情仍会显示。通过 `labels.toolList`、`labels.emptyTools`、`labels.scopeResources` 和 `labels.emptyScope` 修改标题和空态。筛选、分页或异步加载可用 `sectionContent.tools` 或 `sectionContent.scope` 覆盖右侧列表，避免嵌套页面外壳。

## 编辑配置

编辑配置等短任务默认在详情页内打开 Zeron Dialog，保持当前资源、页签和滚动位置。可通过 `onEdit` 打开受控 Dialog，或在 `detailActions` 中提供带 DialogTrigger 的编辑按钮。下面的 `EditResourceDialog` 是业务组件，由项目使用 Dialog 和表单组件实现。打开时读取当前数据，提交成功后更新缓存并关闭，失败保留草稿。需要并排预览或明确要求独立编辑页时再进入单独路由。

## Mutation adapter

使用 `onResourceChange` 接收统一的判别联合事件，再映射到后端 mutation。原有的 `onPublishedChange`、`onCategoriesChange`、`onSecurityLevelChange` 和 `onProtectionChange` 可用于需要拆分 handler 的项目；不要同时在两组回调中重复提交请求。

```tsx
async function saveChange(change: ResourceDetailPageChange) {
  switch (change.type) {
    case "published":
      return api.updateResource(id, { published: change.value });
    case "categories":
      return api.updateResource(id, { categories: change.value });
    case "security-level":
      return api.updateSecurity(id, { level: change.value });
    case "protection":
      return api.updateProtection(id, change.value);
  }
}

<ResourceDetailPage
  activeNavigation="mcp-services"
  data={toDetailData(query.data)}
  onClose={() => router.push("/resources")}
  detailActions={canEdit ? <EditResourceDialog key={id} resource={query.data} /> : null}
  onNext={() => navigateRecord("next")}
  onPrevious={() => navigateRecord("previous")}
  overviewAside={canEdit ? undefined : <ReadOnlyProperties resource={query.data} />}
  onResourceChange={canEdit ? saveChange : undefined}
  onSectionChange={(section) => router.replace(`#${section}`)}
  sectionContent={{
    // 如需分页，可传入 tools 或 scope 自定义对应列表。
    usage: <ResourceUsage resourceId={id} />,
    audit: <ResourceAudit resourceId={id} />,
  }}
  workspaceId={workspaceId}
  workspaces={workspaces}
  onWorkspaceChange={setWorkspaceId}
/>
```

`ReadOnlyProperties` 是项目用 `DetailList` 等组件组合的只读属性区。内置面板会更新本地交互状态，仅移除 `onResourceChange` 仍能操作控件。只读时同时替换属性区、隐藏编辑入口并在服务端校验权限。写入失败时显示错误，通过缓存回滚或重新获取 `data` 恢复服务端状态。

## Generic resource adaptation

通过 `labels` 覆盖资源类型、按钮、记录单位、Tab 名称和无内容提示。通过 `resourceIcon`、`sourceIcon` 替换示例 SVG。

以下区域可整体替换，传入 `null` 可以移除对应可选区域：

- `detailActions`：详情头操作区。
- `detailNavigation`：顶部资源路径。
- `detailStatus`：标题状态。
- `recordNavigation`：关闭、上一条、下一条和计数区。
- `overviewAside` 只用于基本信息。函数形式会收到当前可编辑状态，以及 `onCategoriesChange`、`onPublishedChange`、`onSecurityLevelChange`、`onProtectionChange` 四个更新入口。
- `sectionContent` 只替换五个 Tab 的主内容。

当资源属性模型不是 MCP 的来源、认证、安全和防护结构时，使用 `overviewAside` 组合项目业务内容，不要修改内置 `ResourceMetadataPanel` 或复制 `ResourceDetailLayout`。

## Host shell boundary

此 Block 自带 `ResourceWorkspaceShell`。新建完整资源管理应用时，可与 `resource-list-page-01` 共享 `workspaces`、`navigation`、账户信息和回调。

已有 Sidebar、PageLayout 与 PageContent 时使用 embedded。宿主在 PageHeader 提供路径，传入 detailNavigation={null}，保留独立记录栏、摘要、五个页签及各页签独立的布局。只有宿主明确合并路径与记录栏时才传 contentHeader。该属性会同时隐藏原版的路径和记录导航。

```tsx
<ResourceDetailPage
  embedded
  data={toDetailData(query.data)}
  detailNavigation={null}
  resourceIcon={<ResourceLogo resource={query.data} />}
  onResourceChange={saveChange}
/>
```

列表和详情应复用同一个资源 Logo 渲染。`resource-list-table-01` 导出的 `ResourceListItemIcon` 接受同一份 `ResourceListItem`，可通过 `size="sm" | "md" | "lg"` 调整显示尺寸，品牌资产和回退图标保持一致。

## Loading and errors

加载、请求失败、无权限和资源不存在属于业务查询状态，应在渲染 Block 前由页面路由处理。`data` 未就绪时不要渲染 Block；必填类型会阻止生产页面意外回退到飞书演示数据。

关闭、上一条、下一条和编辑按钮仅在传入对应回调后可用。未接入动作会保留布局但显示为禁用，避免用户触发无反馈操作；也可以通过对应的区域插槽整体替换。

## Verification checklist

- [ ] `--dry-run` 能解析全部 Registry 依赖和 SVG 文件。
- [ ] API 响应经过显式 adapter 转换为 `ResourceDetailPageData`。
- [ ] 路由接入关闭、上一条、下一条、Tab 和左侧导航。
- [ ] 点击编辑配置打开 Dialog，取消不写入，保存后原地更新，关闭后恢复焦点。只读时无法进入编辑。
- [ ] mutation 成功后更新查询缓存；失败时可见错误并回滚。
- [ ] 非 MCP 资源覆盖 labels、icons 和 `overviewAside`。
- [ ] 按需求逐一核对页签名称、顺序和计数。搜索后保留原始总数，说明和汇总页签默认不显示徽标。
- [ ] 概览正文描述当前资源，切换记录后同步更新。纯列表占满宽度，无空白左栏，无重复的基本属性。
- [ ] 有独立字段时，左侧详情与右侧列表对应同一组数据。空列表保留有效详情，数字 0 正常显示。
- [ ] 同一列表分别测试有字段和无字段。双栏时桌面独立滚动，窄屏先主内容后详情。
- [ ] 窄屏和 Sidebar 折叠态可恢复，Workspace Avatar 正确显示。
