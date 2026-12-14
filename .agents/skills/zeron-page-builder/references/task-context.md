# 按任务读取 Zeron 上下文

先看项目结构、组件版本和路由。只改控件时直接查对应组件。页面任务按以下顺序读取同一版本的资料。

1. 根据[外壳和身份范围](shell-context.md)、入口与返回路径选[页面类型](page-patterns.md)。
2. 用 `pagePattern` 读取[五类页面模板](page-templates.md)中的对应段落。补外壳或自定义结构时，再用 `layoutStarterId` 读取[六套布局骨架](layout-starters.md)。两种 ID 可以指向不同层级。
3. 写 JSX 前按[布局验收](layout-acceptance.md)确定检查范围和预期状态。管理详情还要按输入列出各页签的内容、字段与计数。

MCP 调用 `get_skill` 时固定 `catalogVersion`，用 `reference` 指定文件，用 `section` 指定该文件的段落 ID。旧版没有模板时查看匹配版本的 Block 类型与页面规范。

| 任务 | 需要的上下文 |
| --- | --- |
| 新应用 | `sidebar-resource-list` 或 `top-nav-app-shell-01`，读 [选型](selection-guide.md)、[布局归属](composition-contracts.md) 及宿主组件说明 |
| 已有应用新增页面或调整列表、详情 | 复用外壳，管理列表选 `sidebar-resource-list` 的 page 或 embedded 模式，已接入资源详情选 [ResourceDetailPage](page-templates.md#resource-detail)，按 `resource-detail-skeleton` 和 `--pattern resource-detail` 验收。读 [页面标题](page-header-contracts.md) |
| 广场与广场详情 | 筛选和发现选 catalog，接入、试用或阅读选 catalog-detail。复用顶栏或已有宿主 |
| 账户、主题、组织或项目切换 | 主题使用 UserAccount 下拉菜单，租户和项目在导航上方按授权展示和切换，校验切换后的权限和旧状态 |
| 双栏或页内侧栏 | 短编辑留在 Dialog，需要独立预览的编辑或主从详情才选 `two-column-primary-aside`。分类管理按 category 先分栏，设置选 page-sidebar-workspace |
| 独立登录、注册、聚焦向导 | `centered-auth-flow`，不加应用外壳 |
| 修改少量控件 | 只读相关组件 usage/api；普通图文 Button 使用图标插槽，children 是标签 |
| 接入接口、权限或业务状态 | [项目适配](project-adaptation.md)及组合的数据/回调接口 |
| 主题或迁移 | 先确认改变宿主的授权范围，再读主题适配或 swap-to-zeronui 对应流程 |

页面任务依次明确：已有宿主、任务结构、候选 Block（区分 `data-block` 受控接入与 `template` 业务模板改造，不因示例业务名词不同而弃用）、样式与业务修改边界、选中布局与组件（如 `PageLayout > PageHeader + PageContent > PageBody`）、业务状态、自查范围。保留简短工作记录，不为小改动额外创建计划文档。

禁止手搓 `<div className="p-6 flex justify-between">` 替代 `PageLayout`/`PageHeader`，禁止在 `PageHeaderContent` 下直接并排放置 `PageTitle` 与 `PageDescription`（需包裹 `<div className="min-w-0">`），禁止在 `PageBody` 主表外再套 `Card`/`Container`，禁止在 `AppShell`/`PageLayout`/`PageColumns` 与其直接槽位子组件之间插入额外 DOM 包装节点。

业务数据、菜单、路由、权限、接口和状态适配由项目拥有；组件的几何、surface、focus/disabled/loading 和交互反馈按公开 API 保留。主题通过已支持的统一入口设置。不要用内部 data-slot CSS、全局样式或修改受管理文件掩盖调用错误；合法业务排列与可视化可以自定义。

页面先列出目标路由、关键状态和返回路径。核对[已安装 API 与构建](verification.md#api-and-build-checks)，在实际业务路由[按状态验收](layout-acceptance.md#按状态验收)。每次切换后按当前页面的约定重测，保留操作、截图与未验证项。只改控件时执行[消费者自查](consumer-verification.md)。

MCP 的每次后续读取保留 catalogVersion，reference 使用响应中列出的精确路径；较长内容按 continuation 继续。未提供某组件指南时检查实际安装源码，不按别的组件猜 API。开发目录不能证明正式安装组合可用。
