# 布局验收

页面任务先核对[账户与项目](shell-context.md)和[页面类型](page-patterns.md)，按[页面模板](page-templates.md)与需求确定预期。补齐结构时再看[对应骨架](layout-starters.md)。指定参考时追踪到实际渲染的变体。优先复用匹配的 Block 或其公开内容区。旧版没有某项 API 时，用该版本支持的公开组合并记录差异。

## 选择范围

| mode | 目标区域 | 如何选择 |
| --- | --- | --- |
| app | 新建完整应用外壳 | sidebar-resource-list 或 top-nav-app-shell-01，包含 AppShell 与主区 |
| page | 宿主已提供外壳，本次负责页面 | 选择 PageLayout 所在的路由，保留已有导航。sidebar-resource-list 只取 PageLayout 内外的页面层，去掉 SidebarTrigger 等已有壳控件 |
| embedded | 已有 PageContent、TabPanel 或局部面板 | 用 --scope 指向**这次交付的完整区域**，不包含外层宿主。列表只接表格，双栏只接 PageColumns。管理详情用 `embedded detailNavigation={null}` 保留独立记录栏和 PageBody。仅当宿主明确合并头部时传 contentHeader |
| standalone | 独立认证或聚焦向导 | centered-auth-flow 独占认证区，无 AppShell 和 PageLayout |

先说明「宿主 / 骨架 ID 与模式 / 参考 Block 和需要保留的结构 / 标题、页签、宽度、滚动和窄屏行为」。新建外壳与内页可以分别选型，分别验收。在已有外壳里新增路由不等于嵌入已有正文。不能因检查失败把完整页面改标成 embedded。纯控件调整按[控件检查](consumer-verification.md)处理。

## 按状态验收

先列出本次业务路径上的页面、目标和返回状态。每次切换后，用**当前页面**的预期参数重新测量。先跑窄屏与桌面，再覆盖布局断点两侧、最窄支持宽度和短窗口。常用样本为 320×640、390×844、1440×900、1440×390，按实际断点补测。只验证任务中已有或明确要求的能力。

| 场景 | 需要重新测量的状态 | 同时核对 |
| --- | --- | --- |
| 资源列表 | 有数据、筛选、无结果与清空、详情返回 | 首末列可达，原筛选和滚动恢复。折叠后分别用鼠标和键盘切项目，核对同名记录、菜单选中项和焦点 |
| 资源详情 | 默认记录、全部五个页签、前后记录、长名称保存后、返回列表 | 每个面板的内容与滚动归属、图表首末刻度、页头和摘要。编辑失败后草稿可重试 |
| 资源广场 | 全部、窄屏组合筛选、空结果与清空、键盘打开不同卡片并返回 | 控件不重叠，焦点框可见，链接 ID 与目标一致，返回恢复筛选、位置和焦点 |
| 广场详情 | 来源广场、介绍、工具或章节、接入方式、返回后的广场 | 详情和返回页各测一次。即使只改详情，也验证已有返回路径上最窄屏的筛选框 |
| 设置 | 分区切换、取消、校验失败、保存后、切换可写与只读身份 | 错误原因可见、草稿隔离、正确成员与权限。分别检查抽屉开启、关闭和恢复后的分区 |

只有测试数据或获授权的测试路径可用于写操作。保存后再检查允许的最长连续名称、中文说明及长列表，不能只看输入框。用 Tab、Enter 和 Escape 检查焦点，鼠标路径也要复测。手机和桌面都看实际截图。验证关联页不代表可以额外改造它。

### 在已有会话收集证据

从同一版本的 [check-layout-states.mjs](../scripts/check-layout-states.mjs) 导入以下函数。传入 Playwright 的 `page`。每次调用使用同一视口。各步骤用唯一名称和独立的 `expectation`，与只读脚本的选项相同。业务导航、授权范围和数据断言由调用者提供。下面假设已有测试账号、已打开详情、`screens` 是已创建的截图目录。

```js
const { checkLayoutStates, resourceDetailTabs } = await import(verifiedStatesScriptUrl)
const detail = {
  layout: "resource-detail-skeleton", mode: "page", pattern: "resource-detail",
  account: "sidebar", context: "workspace"
}
// 与页面模板的换序示例对应，两个列表分别位于第三、第五个页签。
const tabs = resourceDetailTabs(detail, [
  { content: "overview", label: names[0], overviewText: expectedOverview },
  { content: "body", label: names[1], count: null },
  { content: "list", label: names[2], count: firstTotal },
  { content: "body", label: names[3], count: null },
  { content: "list", label: names[4], fields: expectedFields, count: secondTotal }
])
const report = await checkLayoutStates(page, tabs, {
  drawerTrigger: page.getByRole("button", { name: "打开管理后台导航" }),
  capture: (p, name, phase) => p.screenshot({
    path: screens + "/" + name + "-" + phase + ".png"
  })
})
```

`resourceDetailTabs` 按顺序打开五个页签。上例对应[详情模板的换序示例](page-templates.md#resource-detail)。实际验收时从需求和测试输入填写第二个参数，不能从渲染结果反推。省略它仅能检查内置演示的布局顺序，无法核对名称、计数、正文事实和字段值。遇到异步内容，用 `ready(page, name)` 等待数据就绪。截图按路由和视口保存。

- `names` 是按显示顺序排列的五个名称。`expectedOverview` 是非空字符串数组，取自本资源说明中必须出现的事实，例如资源名称和收录范围。只在概览正文内比对，不靠页头命中。核对实际说明是否准确。预览或批次入口不能替代说明。
- `firstTotal`、`secondTotal` 是对应列表的原始总数。按需求移动 `label`、`content`、`count` 和字段。`count: 0` 必须显示 0，`count: null` 不显示。只要声明了任一 count，未填 count 的页签也不得带徽标。全都省略时保留旧版检查范围。
- `expectedFields` 是非空的字段名到预期值的映射。两个页签都有独立字段时分别给出各自的值。两个都是纯列表时都省略 fields。`fields: true` 只验证结构和重复属性，无法发现同名字段的值被调换。

```js
const catalog = {
  layout: "top-nav-app-shell-01", mode: "app", pattern: "catalog",
  account: "topnav", context: "none", catalogDetailPrefix: "/mcp/"
}
const service = {
  layout: "top-nav-app-shell-01", mode: "app", pattern: "catalog-detail",
  variant: "mcp", account: "topnav", context: "none"
}
const result = await checkLayoutStates(page, [
  { name: "filtered", expectation: catalog, enter: filterAndCheckResults },
  { name: "service", expectation: service, enter: openAndCheckServiceId },
  { name: "returned", expectation: catalog, enter: returnAndCheckFilters }
])
```

用项目实际路由、选择器和操作替换示例。每个 `enter(page)` 执行操作、等待业务结果并断言，条件不符合时抛出错误。仅当页面已经处于目标状态时省略 enter。空结果没有 CardGroup 时，另测空态提示、清空和恢复。

业务断言要能识别只看 DOM 结构发现不了的问题。例如在折叠栏选择项目后，等待菜单收起并校验目标 ID，再检查焦点。手机抽屉关闭时则检查抽屉的打开按钮。测试自定义校验时先确认错误文案和草稿，再取消或更正内容，回到页面测布局。

```js
// 分别放入对应的 enter 回调，变量由业务页面提供
await scopeMenu.waitFor({ state: "hidden" })
if (!(await picker.evaluate(el => el === document.activeElement))) throw new Error("切换后焦点丢失")

await dialog.getByRole("alert").filter({ hasText: expectedMessage }).waitFor({ state: "visible" })
if (await nameInput.inputValue() !== draftName) throw new Error("校验后草稿丢失")
```

保存完整 JSON。脚本按步骤保留页面、可选抽屉和关闭后的原始快照。提供 `drawerTrigger` 时，遇到 `identity-drawer` 才会点击并用 Escape 关闭。后台导航确实被模态侧栏隔离时记为 `not-applicable`。只有同一步骤、同一地址和尺寸有完整的打开与关闭证据，才能汇总关闭时待测的身份项。其他失败和未测项继续保留。操作异常会停止后续步骤，剩余状态为 `unchecked`。

顶层 `status` 只汇总已声明步骤的测量和执行错误。缺少状态、业务断言或视觉复核时，不得宣称整页通过。用原始报告定位问题，修复后重跑受影响的状态和返回路径。按[交付模板](../assets/usage-report-template.md)分别报告构建、几何、结构、操作和视觉。

## 验收矩阵

| --layout | 关键结构 | 需实际操作或目测 |
| --- | --- | --- |
| sidebar-resource-list | app 检查 Sidebar、主区和完整列表。page 检查 PageHeader、PageContent、全宽 PageBody 和 DataTable。embedded 仅检查局部表格 | 标题和路径不重复，工具栏、创建入口和分页各有唯一归属，桌面折叠及手机抽屉可用 |
| top-nav-app-shell-01 | stacked AppShell，AppShellHeader 内为 TopNav。通用主区全宽，广场和广场详情按 pattern 限宽 | 居中导航、吸顶、窄屏入口和键盘访问 |
| resource-detail-skeleton | summary 单独持有 PageTitle，PageBody 内有 PageColumns 和 PagePrimary。通用骨架可选具名 PageAside。指定 resource-detail-page-01 时另按下方完整页规则验收。模板使用 --scroll columns，明确采用共享滚动时传 --scroll body | 状态在标题外，详情返回和切换记录可用，窄屏两栏堆叠并恢复正文滚动 |
| two-column-primary-aside | PageColumns 下直接放 PagePrimary 和具名 PageAside，默认正文滚动。嵌入现有正文时保留那一层滚动 | 断点、列宽、DOM 顺序和窄屏焦点移动 |
| page-sidebar-workspace | PageSidebar 与 PageContent 直接同级，局部导航和 PageBody 分别滚动 | 栏宽、公共边界、窄屏顺序，切换时状态保留 |
| centered-auth-flow | AuthLayout 包含居中限宽的 AuthLayoutContent 和 AuthLayoutBody | 长表单、键盘弹出时可滚到提交按钮，品牌头尾按需出现 |

通用表单、设置页或仪表盘在这六种之外可用 `--layout page --mode page` 检查 PageLayout、PageContent 和 PageBody。窄表单可选 size="md"。目录将某些仪表盘归入侧栏外壳族，只借用外壳时无需添加表格。专用画布、宿主自带页面或版本不匹配的结构按参考源码逐项验收，并说明脚本未覆盖的部分。不要为通过检查修改受管理的 data-slot、添加假组件或缩小目标范围。

## 页面类型、账户和作用域

先根据任务填写期望，不能从渲染结果反推。完整页面按下表同时给出 `--pattern`、`--account` 与 `--context`。这些参数与已有布局检查叠加。保留不带 pattern 的通用骨架检查以兼容旧调用，单独用它无法证明账户和页面类型。

| --pattern | --layout 与附加参数 | 附加判定 |
| --- | --- | --- |
| resource-list | sidebar-resource-list | 资源管理入口、全宽表格与实例详情路由 |
| resource-detail | resource-detail-skeleton | 完整页默认 --variant resource-detail-page-01。--panel overview 用 columns，--panel list 根据有无独立字段选 columns 或 body，--panel body 用 body |
| catalog | top-nav-app-shell-01 或已有外壳中的 page | 可用筛选、1620px 上限与可交互 CardGroup。先打开有结果的状态。用 `--catalog-detail-prefix` 传入预期的详情路由前缀，再逐项核对链接 |
| catalog-detail | top-nav-app-shell-01、page 或完整页的 two-column-primary-aside，附 --variant mcp 或 model | 1320px 上限、介绍在分栏前、无管理详情摘要。MCP 接入栏在右，模型章节在左且 PageContent 管滚动 |
| settings | page-sidebar-workspace | PageSidebar 中有可用的本地导航，核对设置作用域 |
| category 或 editor | two-column-primary-aside | category 自动使用分类管理变体，editor 验收主辅区 |
| auth | centered-auth-flow | 两项身份参数都填 none |

按[外壳矩阵](shell-context.md)选择参数。--account 为 sidebar、topnav、none 或 inherit，--context 为 workspace、tenant、none 或 inherit。局部嵌入选择 inherit 并提供 --scope。--scope 用于定位 DOM，和项目权限无关。已有外壳只负责局部时，另在外壳范围验证入口。单一身份无切换时填 none 并另行确认静态身份。

脚本根据公开菜单触发器和区域定位。可用 --account-selector 和 --context-selector 各自指向实际按钮，或在业务容器标记 `data-account-menu`、`data-scope-switcher="workspace"` 或 `"tenant"`。不要修改受管理组件。核对选择器能覆盖所有可见入口，尤其是自定义或本地化入口。只靠 DOM 无法证明授权、主题变更、缓存隔离和退出成功。手机抽屉关闭时会报告 unchecked，在会话中打开后再测。保留关闭时的页面检查和打开时的身份检查。

`--account sidebar` 的 `layout-sidebar-bounds` 检查侧栏是否铺满 AppShell 或手机抽屉。`identity-account-bottom` 从该宿主底边量到账户行或其下方操作反馈的底边。标准间距为 0.75rem（默认 12px），允许 2px 渲染误差。上下同时加大内边距也会失败。若有设备安全区，另行实测并记录。确认长导航滚动时账户保持可见，头像未被遮挡。

侧栏有项目或租户切换器时，`identity-sidebar-header` 检查入口位于侧栏顶部、头部没有额外产品标识或空白占位、折叠时有可见头像且与底部账户按钮水平居中。顶部间距展开为 0.75rem，折叠为 0.5rem，允许 2px 渲染误差。分别在展开、折叠和打开的手机抽屉验收。目测头像与侧栏按钮对齐，确认没有页头副本。点击折叠头像切换项目或租户，确认头像、按钮名称、菜单选中项和实际内容一起变化。脚本无法仅凭图片判断身份归属。

以下示例在已登录的 Playwright 会话使用。先完成关闭菜单时的普通检查，再通过实际的账户按钮打开主题子菜单。按应用语言调整名称，用 `themeLabels` 核对两个菜单的 aria-controls 关联、三项选择与唯一选中态。该参数供浏览器函数使用。只读脚本不会自动点击或改动偏好。

```js
const expected = {
  layout: "sidebar-resource-list", mode: "app", pattern: "resource-list",
  account: "sidebar", context: "workspace",
  accountSelector: "[data-account-menu] button"
}
const closed = await page.evaluate(inspectRenderedControls, expected)
await page.locator(expected.accountSelector).click()
await page.getByRole("menuitem", { name: "主题", exact: true }).click()
await page.getByRole("menuitemradio", { name: "深色" }).waitFor()
const opened = await page.evaluate(inspectRenderedControls, {
  ...expected, themeLabels: ["跟随系统", "浅色", "深色"]
})
```

在测试会话验证三种偏好、跨页与跨项目一致性、刷新恢复和退出。脚本可发现带常见中英文名称的独立主题按钮或 data-theme-toggle 标记，仍要检查侧栏、顶栏、设置页有无其他重复主题控件。切换租户及项目后重测旧记录、只读、无权直达和进行中的请求。验证广场卡片、接入详情及返回后的筛选和滚动，另验管理列表进入管理详情。未覆盖状态逐项记录。

广场卡片使用 href 时，按业务路由预先设定带分隔符的前缀，如 `--catalog-detail-prefix '/market/items/'` 或 `--catalog-detail-prefix '#market-detail/'`。在浏览器函数中用 `catalogDetailPrefix`。未指定前缀时只核对入口是否可操作。回调导航和实际重定向必须通过点击验证。搜索后打开结果，核对目标 ID 和广场详情布局，返回时核对筛选与滚动。

## 资源详情专项验收

在完整页面使用 `--layout resource-detail-skeleton --mode page --pattern resource-detail --account sidebar --context workspace`，按实际外壳调整身份参数。即使内部组件设置了 embedded，检查范围仍是整条路由。仅检查通用骨架或合并头部的嵌入面板时，按真实范围另列依据，不得据此宣称通过 resource-detail-page-01。

1. 先根据需求声明页签内容。脚本核对记录栏、摘要、页签、活动面板和宽度。基本信息用 `--panel overview --scroll columns`。检查右侧有可读的资源说明正文，空 article、孤立标题、图片或按钮均不合格。再用 overviewText 核对内容归属。全宽正文用 `--panel body --scroll body`。
2. 纯列表用 `--panel list --scroll body`。确认没有 PageAside、占位空列或复制的基本信息，列表占满正文宽度。列表自带的数量、工具栏和列值无需单独建栏。
3. 列表带独立键值详情时用 `--panel list --scroll columns`。xl 起左栏 25rem，右侧列表占满余宽，两栏独立滚动。窄屏先列表再详情，共用 PageBody 滚动。检查每个字段都有可见值，保留数字 0。对照独立测试数据核实字段属于当前页签。禁止直接复用基本信息凑数。
4. 两种布局都需在当前 TabPanel 中显示列表行、表格行或 Empty。空列表仍可有独立字段。加载失败不能当作空数据。对同一页签分别提供有字段、无字段的输入，验证布局跟随内容。切换页签时检查首条内容可见。
5. 检查首末条、关闭返回和编辑权限。保存长名称后复测页头、摘要和正文边界。图表要覆盖首末刻度。表格、代码块和页签可在局部滚动。

## 广场、设置和列表的窄屏边界

- 广场核对卡片最小宽度与窄屏筛选控件。卡片聚焦后若命中 `layout-catalog-focus-clip`，放大截图确认外框是否可见。内描边或自定义焦点样式应另附目测证据。
- 设置和广场的 PageSidebar 与 PageContent 只去掉相接边，手机上下拼接时保留左边框和两个底角。整页无横向滚动仍需核对内部裁切。
- 资源列表允许表格内部横向滚动。确认固定列没有挤占其他列的可视空间。分别滑到左右两端，通过屏幕截图和实际点击或 elementFromPoint 确认首末列可达。恢复宽屏后复核固定列和筛选状态。

## 配置编辑验收

「编辑配置」等短任务沿用当前页面的布局验收。额外在真实浏览器里执行以下检查。仅凭静态脚本、按钮存在或双栏编辑页通过验收，无法确定弹窗行为。

1. 记录当前 URL、项目、资源、活动页签和滚动位置。点击每个可用的编辑入口，确认出现一个有标题的 Dialog，地址和当前记录不变。只读角色无可用编辑入口。
2. 检查预填值、初始焦点、键盘焦点范围和输入校验。取消、关闭或按 Escape 后核实未保存内容未写入，焦点返回触发按钮。重新打开时读取当前资源的最新数据。
3. 保存后检查摘要及关联数据原地更新，当前页签、筛选和滚动位置保持稳定。涉及远程提交时验证失败可重试和防重复提交。
4. 桌面、手机和短窗口都要实测。核对字段标签、下拉菜单、内容滚动和底部操作是否可达。明确要求独立编辑或并排预览时，按对应页面另验。

## 分类管理变体

参考 resource-list-page-01 的分类管理或模型分组时选 `--layout two-column-primary-aside --variant category`。该页面的默认目录提示指向列表，切换到分类管理后应按实际变体验收。复用宿主外壳或标题栏，在**页签外**划分主辅区。避免把右栏塞到共享滚动的 TabPanel 里。下面是内容区的组合，变量由业务提供。完整页还需外层 PageLayout，嵌入时由非滚动的宿主提供可用高度。

```tsx
<PageColumns columnsAt="xl" asideWidth="25rem"
  className="min-h-0 flex-1 grid-rows-[minmax(0,1fr)] items-stretch gap-2">
  <PagePrimary className="flex h-full min-h-0">
    <PageContent>
      <PageContentHeader>{sectionTabs}</PageContentHeader>
      <PageBody className="max-w-none p-3">{tableWithToolbar}</PageBody>
    </PageContent>
  </PagePrimary>
  <PageAside aria-label="分组详情" className="hidden h-full min-h-0 xl:flex">
    <PageContent>
      {summaryAndSearch}
      <div className="min-h-0 flex-1 overflow-y-auto">{records}</div>
    </PageContent>
  </PageAside>
</PageColumns>
```

宽屏选中一行后核对左侧页签和右侧摘要顶部对齐、两栏独立滚动。给 PageAside 或其内部详情 section 提供可访问名称。xl 以下在列外接 MobileDrawer，测试打开、关闭及焦点返回。保持抽屉打开再拉宽到 xl，确认抽屉关闭且仅保留右侧 25rem 详情栏，再缩窄时抽屉保持关闭。

## 运行与判定

在消费者项目运行已核对版本的配套脚本，环境见[消费者自查](consumer-verification.md)。示例使用已有外壳中的完整列表。以实际安装路径、业务 URL、当前状态和报告目录替换示例值。

```sh
(
  CHECK="$HOME/.codex/skills/zeron-page-builder/scripts/check-rendered-controls.mjs"
  result=0
  for viewport in 1920x1000 390x844; do
    node "$CHECK" --url http://127.0.0.1:3000/orders --layout sidebar-resource-list --mode page \
      --pattern resource-list --account topnav --context none \
      --viewport "$viewport" --output ".zeron/reports/orders-$viewport.json" || result=$?
  done
  exit "$result"
)
```

需要登录或切换页签时，在已有 Playwright 会话进入目标状态并等待数据稳定，再用脚本导出的函数。通过 `parseControlCheckArgs` 可取与 CLI 相同的 `expectation`。直接调用时给出完整选项。

```js
const { inspectRenderedControls } = await import(verifiedScriptUrl)
const report = await page.evaluate(inspectRenderedControls, {
  layout: "two-column-primary-aside", mode: "embedded",
  pattern: "category", scope: "#active-groups", account: "inherit", context: "inherit"
})
```

- `--scope` 是 CSS 选择器，必须唯一命中可见区域。默认检查整份文档，嵌入模式必须指定范围。工作台用当前活动面板，避免其他挂载的路由干扰。窄屏隐藏的桌面控件仅在当前布局中记为 not-applicable，需到对应视口单独验证。页面横向溢出始终按整个视口检查。指定范围时还要人工核对宿主的纵向滚动。
- 保存每条路由、状态和视口的结果。检查报告中的 layout、checks、实际宽度、滚动区域和未覆盖项。退出码 1 表示有失败，2 表示有项目未检查，0 仅表示本次脚本没有检测到失败或未检查项。缺少 layout 的旧报告不能作为页面结构证据。
- 逐项记录 `coverage.structure`（结构）、`geometry`（尺寸与位置）、`interaction`（交互）、`visual`（视觉）。脚本只汇总前两项，后两项初始为 unchecked。另附实际点击、键盘操作和桌面、手机截图的复查结果，保留原始 JSON。缺少页面类型的通用骨架检查只能证明基础结构。
- 实测长内容、短视口、空态、错误态和权限态。确认滚动时标题、页签、工具栏与参考页一致，表格横向溢出留在局部。业务支持的特殊布局差异需记录原因和实测结果。修复失败后重跑，不能将无法打开的路由、错误登录态或缺失的人工检查标为通过。
