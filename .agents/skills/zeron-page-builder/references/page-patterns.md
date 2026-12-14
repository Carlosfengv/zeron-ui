# 页面类型与布局选择

先读[外壳与账户](shell-context.md)，再看用户当前任务、对象归属、入口和返回路径。五类标准页面先读[可运行模板](page-templates.md)的对应英文 ID 段落。六套[布局骨架](layout-starters.md)可以复用，页面语义由当前视图决定。目录 shell、pageArchetype 和 layoutStarterId 是候选线索。核对活动变体和真实页面来源，特别是 lists-catalogs、details 这样的宽泛分类。

| 用户任务 | 页面类型与参考 | 骨架与验收 |
| --- | --- | --- |
| 管理已有实例，筛选、批量操作、创建 | 资源列表 resource-list-page-01 | sidebar-resource-list，pattern 为 resource-list |
| 查看一个已接入实例，监控、编辑、切换记录 | 资源详情 resource-detail-page-01 | resource-detail-skeleton，完整页使用 pattern resource-detail。纯列表用 body，独立键值详情加列表用 columns |
| 发现和筛选可用应用、模型或服务 | 资源广场 resource-catalog-01 | top-nav-app-shell-01，pattern 为 catalog |
| 了解能力、文档、接入或试用 | 广场详情 mcp-detail-01 或 model-detail-02 | top-nav-app-shell-01，pattern 为 catalog-detail，再选 variant mcp 或 model |
| 调整个人、租户或项目的选项 | 设置 personal-settings-01 | page-sidebar-workspace，pattern 为 settings |
| 编辑配置、修改基本信息等短任务 | 当前页面中的 Zeron Dialog | 沿用宿主页面类型，另做[配置编辑验收](layout-acceptance.md#配置编辑验收) |
| 新建或复杂编辑需要实时预览 | 主表单与辅助预览 | two-column-primary-aside，pattern 为 editor |
| 分类管理，选择一组并检查成员 | resource-list-page-01 的分类变体 | two-column-primary-aside，pattern 为 category，先分栏再放左侧页签 |
| 查看指标、趋势或专项工作区 | 与实际任务匹配的仪表盘、画布或工作台 | 按公开布局选择 page 或专用 Block，保留各自的滚动和交互契约 |
| 登录或注册 | 独立认证 | centered-auth-flow，pattern 为 auth |

## 资源列表与资源详情

标准列表沿用[资源列表规范](resource-list-structure.md)。全宽 PageLayout 中，PageHeader 可放唯一标题。若 PageHeader 已用于路径，则由 PageContent 内的 PageContentHeader 放标题或页签。全宽 PageBody 直接容纳 DataTable 及其工具栏和分页。使用真实行链接或激活回调打开同一项目的详情。分类管理按[专用变体](layout-acceptance.md#分类管理变体)处理。

管理资源详情默认复用 [resource-detail-page-01](https://zeron-ui.vercel.app/docs/pages/resource-detail-page-01) 的 ResourceDetailPage。通用骨架里的 20rem 可选右栏仅演示 ResourceDetailLayout 的组合 API。指定此参考时按以下结构交付。

- 沿用列表的工作区外壳和页面路径。宿主已有 PageLayout、PageHeader 和 PageContent 时用 `embedded` 与 `detailNavigation={null}`，由 Block 生成独立记录栏、摘要、页签和 PageBody。传入 contentHeader 会同时收起默认路径和记录栏，仅用于明确要求合并头部的宿主。
- 记录栏含关闭、上一条、下一条和当前位置 / 总数。记录范围沿用来源列表的筛选和排序。资源图标、名称、状态、说明和有权限的编辑操作放在其下的摘要中。只读角色同步限制属性修改。
- **逐页签判断内容**。先列出需求给出的主内容和独立键值字段。只有列表时，列表占满 PagePrimary，由 PageBody 滚动。列表标题、数量、筛选、行内属性都属于列表本身，不能据此增加左栏。不要为填满左栏复制基本信息或补造字段。
- **概览和数量**。概览左侧放资源属性，右侧用 `data.markdown` 写资源说明。缺少原文时从给定记录概括，不要用跳转卡片代替说明。换序后把总数按实际列表绑定到 `data.sectionCounts`，并检查不应出现数字的页签。
- **键值详情与列表并存**。该页签有独立描述字段时，xl 起左侧 25rem 的 PageAside 放分组 DetailList，右侧 PagePrimary 展示主列表，两栏独立滚动。窄屏先列表后详情，统一由 PageBody 滚动。列表为空时仍保留有意义的字段。页签名称、顺序和示例数据不能替代这个判断。
- 区分业务数据与示例数据。按项目和资源 ID 绑定数据、回调及权限，切换记录时重置对应状态。用 [专项验收](layout-acceptance.md#资源详情专项验收) 核对每种状态。

## 配置编辑

「编辑配置」等短编辑默认在当前位置打开 Zeron Dialog。列表行操作、详情摘要和空态里的同一编辑动作共用表单与保存逻辑。保留原页面、项目、选中记录、页签和滚动位置。已明确要求独立页面，或任务需要多步流程、持续对照预览时，再选择独立编辑布局。

- ResourceDetailPage 可通过 `detailActions` 放置带 DialogTrigger 的操作按钮，也可用 `onEdit` 打开受控 Dialog。只读时隐藏编辑操作，保存时校验项目和资源权限。
- 使用 DialogContent、DialogHeader、DialogTitle、DialogFooter 和 Field。每次打开都从当前资源生成独立草稿。取消、关闭和 Escape 按产品的未保存策略处理。成功后更新当前数据并关闭，失败保留草稿和错误反馈。

## 资源广场与广场详情

同一广场的两个路由共用顶栏及账户。已有宿主时仅替换其主区，验收用 `--layout page --mode page` 加对应 pattern。新建外壳用 `--layout top-nav-app-shell-01 --mode app`，以以下主区替换骨架的通用 PageLayout。已选 Block 提供外壳时避免再包一层。

- **资源广场**采用 PageLayout size="full"，PageSidebar 放搜索、排序、分类或厂商过滤，与 PageContent 直接同级。PageBody 上限 1620px，使用 CardGroup 和可点击 Card。按 resource-catalog-01 使用横向图标与标题说明，网格按 360px 最小列宽自动分配，容器不足 360px 时收为可用宽度。手机提供紧凑过滤入口。先检查有结果的网格，再测空结果、清除条件、卡片键盘访问。
- **MCP 广场详情**采用 mcp-detail-01。PageBody 上限 1320px 并拥有滚动，面包屑与介绍在 PageColumns 前。xl 起左侧 PagePrimary 为说明和工具测试，右侧 407px 的 PageAside 放接入配置。窄屏堆叠，试用数据必须标明来源。
- **模型广场详情**采用 model-detail-02 的独立页。PageContent 管滚动，PageBody 上限 1320px、flex-none 和 overflow-visible。介绍和体验动作之后，lg 起左侧 200px 章节导航，右侧 PagePrimary 展示文档、价格表和分析。手机改用窄屏章节导航。确保宿主有明确高度，若绝对定位的状态提示撑高文档，可在外壳上用 relative 限定定位范围。嵌入版按 Block 的实际契约单独验收。
- 检查广场卡片进入对应广场详情，返回保留查询、分类、排序和滚动位置。避免借用项目实例的编辑、上一条、下一条和运行指标。进入已安装实例要有明确的跨场景操作。

## 设置

先识别个人、租户、项目作用域。多分区设置使用全宽 PageLayout，PageSidebar 放局部导航，与 PageContent 并列。只在正文里限制表单阅读宽度，管理表格可占满正文。手机将分区收为页签或下拉。验证保存、取消、错误、未保存内容和权限变化。主题归[账户下拉菜单](shell-context.md#用户菜单与主题)。
