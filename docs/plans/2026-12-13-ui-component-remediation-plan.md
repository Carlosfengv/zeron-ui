# Zeron UI 组件修复与验证记录

2026-12-13 · 基准 `f178c990` · 对照 `component-review-report.md` 第 2–6 节

六批改动涵盖表格编辑、表单与筛选、键盘导航、浮层、聊天与文件预览、图表和组件安装。下表记录已验证的行为及限制。后文保留初始复现、实施方案和仍需验证的场景。

[原报告逐项对照](#原报告-20-项-p0-对照) · [首批修复](#3-首批修复规格) · [后续实施](#4-后续实施清单) · [入口清单](#5-全部一级入口的回归清单) · [验证](#6-执行和验收) · [回退](#7-合入回退和完成定义)

## 本次修复

| 任务 | 本轮进度 | 验证边界 |
| --- | --- | --- |
| A1、A6、B1 | DataGrid 取消待保存草稿，合并重复提交，修复光标跳尾、上一个编辑器延迟失焦关闭下一个编辑器、日期粘贴偏移 | [浏览器回归](../../tests/rendered-controls.test.mjs) 覆盖连续编辑和取消后重开。洛杉矶、上海、UTC 分进程验证日期。保留宿主外部新值，不能撤销已经发出的网络请求 |
| A2、A3、B5 | 问卷切换空态不再改变 Hook 数量，数字键不干扰其他控件。数组按交集匹配，旧单日按同日区间读取。修正组合输入拦截、旧值重复提交和编辑框重开 | [问卷测试](../../tests/ask-user-questions-interaction.test.tsx) 和 [查询测试](../../tests/filter-query-input-interaction.test.tsx) 使用合成事件，系统输入法待测 |
| A4、A5 | 缩略图绑定文件身份，取消失效任务、清理 PDF 资源和图片错误状态。格式化遇到非法语言回退到 `en-US`，非法货币显示占位符 | [缩略图测试](../../tests/file-thumbnail.test.tsx) 覆盖异步取消。真实文件与 worker 记录见第五批 |
| B2、B4、B6 的 Switch | 折叠面板和增强单选行统一状态更新，触屏切换保持滚动视口，禁用开关不再获得 Tab 焦点，受控拒绝拖动后回弹 | [单选和滚动测试](../../tests/selection-scroll-interaction.test.tsx) 模拟指针变化，尚未验证触屏真机 |
| C1 部分、D1 | 统一输入组焦点标记，恢复日历导航背景，快捷键使用主按钮前景色。补齐 CodeBlock 四个子入口的包内映射 | 默认主色在浅深主题下的普通、悬停和按下态计算对比度最低约 4.58∶1。Chromium 验证了输入框和日历，Next 与 Vite 消费端用 npm 构建了 CodeBlock |
| B3 | CheckboxGroup 和 AskUserQuestions 共用相邻选项分组。React 丢弃一次合并渲染时，同步丢弃该次计算的 ID | [中断与快速拆分回归](../../tests/selection-run-identity.test.tsx) 在 StrictMode 下重现 ID 从 2 变为 3 的问题，修复后两个分组都保留原 ID |
| B6、D3 的时间选择 | [Button](../../tests/button-as-child.test.tsx) 合并子元素和外层 ref、事件与禁用状态。选择器由 Popover 统一管理开关，抽屉保留自身触发器。JSX 摘要参与可访问名称，时间列不再嵌套在 label 中 | [时间选择测试](../../tests/temporal-picker-interaction.test.tsx) 覆盖二次点击、跨分钟步进、12 小时制和最后一秒。空值且下限为 23∶59∶59 时，修复前记录到 518,400 次 `parseISOTime` 调用。修复后按小时排除、按分钟求出首个有效秒，断言少于 150 次。未据此推算整页加速倍数 |
| C2 | [Tree](../../tests/tree-interaction.test.tsx) 用父节点包含子组，事件由所属行处理。Sidebar 在完全收起时禁止内部聚焦，焦点回到相同 Provider 的可见触发器，用户操作后才保存偏好。Resizable 按分隔条方向旋转手柄，键盘聚焦时上移到操作层 | [浏览器回归](../../tests/rendered-controls.test.mjs) 覆盖图标栏、移动抽屉、桌面快捷键、双向调整、12px 命中区、单行焦点和 DataGrid 按 Esc 后正反向离开。表格离开路径只测了单行双列样例，未改 Tab 导航，尚未用读屏器听读 |
| C3 | Dialog 将外部事件交给 Base UI 合成，遵循减动效。Toast 转发列表项 ref、保留列表语义、区分提醒级别，补充 warning 与 danger 快捷方法，悬停或聚焦时单独暂停 | [Dialog](../../tests/dialog-interaction.test.tsx) 覆盖默认行为取消和方向键冒泡。[Toast](../../tests/toast-interaction.test.tsx) 覆盖剩余时间、加载转成功。Chromium 验证中间项退出时脱离布局、相邻焦点不变、嵌套弹层逐级返回 |
| C4 部分 | ContainerBody、ChatThread 和 InputMessage 继承所在层级，浮动 TopNav 向下传递实际层级。CommandDialog 透出对话框底色。图表提示默认跟随宿主弹层级别，显式面板样式优先 | [四种父层级矩阵](../../tests/embedded-surfaces.test.tsx) 覆盖正文、菜单、对话框及颜色覆盖。暗色 Chromium 验证图表提示从 `#1F1F1F` 改为 `#343434`。保留 Sidebar 透明背景、NotificationBell 既有切口规则及 SurfaceRole 公共名称 |
| C4 图表 | 可悬停的图例用焦点触发同一回调。单标记支持点击和键盘，成组标记支持展开、Tab 切换和 Esc 返回。仅保留相对、HTTP(S)、mailto、tel 链接。日期提示保留完整文字，动画由 Motion 在提交后驱动，浮层使用语义阴影 | [图表测试](../../tests/chart-legend-layout.test.tsx) 覆盖日期跨月、多语言、非法链接、动作优先级和焦点保持。[Chromium](../../tests/rendered-controls.test.mjs) 验证标记内部没有重复 Tab 停留。仅提供悬停高亮的图例没有增加开关状态 |
| D2 代码流 | [CodeStream](../../tests/code-block-stream.test.tsx) 在 StrictMode 重放时仅启动一次，替换后忽略旧错误。[FileStream](../../tests/code-block-file-stream.test.ts) 取消初始化期间被换掉、卸载或初始化失败的未锁定流。[Worker](../../tests/code-block-worker.test.tsx) 保留相同配置的池，语言变化重建。补齐 CodeDiffHeader 客户端声明 | 单测使用可控的高亮器、模拟 Worker 和真实 ReadableStream，验证取消次数和配置变化。宿主已锁定的流仍由原读取者负责。单次流不保证配置变化后可重放，需要重开时传入工厂 |
| D2 消息附件 | 受控列表按 File 实例保留预览和删除操作，退出时停止交互，只读时移除删除按钮。触屏常显删除键。队列在缺少 `randomUUID` 时用时间和序号分配本地 ID | [输入测试](../../tests/input-message-header.test.tsx) 复现同名、同大小、同修改时间文件重排后按钮身份错误，验证删除的是目标文件。Chromium 模拟触屏验证点击。保留选择器和拖入时按文件元数据去重的现有行为 |
| D3 DataGrid | 逐行读取可见单元格，按当前固定列顺序搜索。行选择同步映射到可见行，保留同一事件中选行后立即复制。复制与剪切共用按可见列顺序输出的逻辑，列 ID 含冒号时不再丢列 | [批量操作测试](../../tests/review-data-grid.test.tsx) 覆盖隐藏列、禁选行、缺失或重复 ID、含冒号列和稀疏选择。调用次数见第 4 节，只测行选择全选，Ctrl+A 单元格全选的快捷键行为未改 |
| D2、E4 聊天 | [ChatThread](../../tests/chat-scroll-to-latest.test.tsx) 以视口实际滚动位置判定跟随，向上滚动立即暂停，向下回到距底部不足 24 像素处恢复。回复切换和重新生成时清除反馈提示。中文语言环境默认使用中文，宿主传入的 labels 逐项优先 | [Chromium](../../tests/rendered-controls.test.mjs) 验证上滚 8 像素、继续输出、回到最新和前插历史后保持消息位置。消息 ID 集合完全更换时重置跟随。跨会话复用相同 ID 时，宿主应提供会话级 React key。真机滚动惯性待测 |
| D2 Markdown | [Markdown](../../tests/markdown.test.tsx) 固定内置代码块、标题和链接的渲染器身份，工具栏文案通过上下文更新。流式光标放在最后的段落或列表项内，未闭合的代码围栏保留原文。沿用链接过滤和打开方式 | 下方记录了节点计数。Chromium 验证真实 CodeBlock 的文本选区、换行和复制反馈。剪贴板写入使用测试替身。调用方自定义的渲染器若每次都是新的组件函数，React 仍会重建对应节点 |
| C2、D3、E4 DataTable | [表格测试](../../tests/data-table-control-labels.test.tsx) 覆盖主排序列方向、选中行语义、换列与嵌套列生成筛选器、重置文案和列设置。沿用 TanStack 的列定义类型，允许字符串和数值列混用 | 先用 createColumnHelper 复现编译失败，修复后类型检查通过。多列排序只对主排序列标注 aria-sort。修正两种语言中表格外观 variant 文案被筛选类型覆盖的问题 |
| D3 图表 | [BarChart](../../tests/bar-animation-toggle.test.tsx) 将 squareSnap 传到图表上下文，边距数值相等时复用对象。[FunnelChart](../../tests/funnel-chart.test.tsx) 缺少 ResizeObserver 时在挂载、窗口缩放时测量，卸载时移除监听 | 无观察器时单独改变父容器尺寸可能不会触发重测。FunnelChart 的公开说明和既有测试要求仅受控模式调用 onHoverChange，保留该行为。未把原报告建议的非受控回调作为修复项 |
| B1、C2 表格焦点 | [DataGrid 回归](../../tests/review-data-grid.test.tsx) 固定在下一帧前点击单元格和按 Esc。已挂载的目标同步获得焦点，未挂载的虚拟行继续等待定位 | 同一 Chromium 脚本在修复前 15 轮中观察到 5 轮未正常离开。事件记录显示 Esc 落在表格外，延后的聚焦又从外部按钮抢回焦点。修复后 30 轮双向退出都成功。保留点击两次进入编辑的覆盖 |
| C2、D3 排序与步骤 | [SortableCollection 和 Stepper 回归](../../tests/review-navigation-regressions.test.tsx) 覆盖跨列表同 ID、丢失指针捕获、其他指针干扰、禁用与删除。搜索框独立关联标签，预览显示自定义插槽且不可交互。步骤切焦复用注册，描述仅关联实际挂载的节点 | 上一步也会传入 `prev` 调用 `onValidate`。只希望拦截前进的调用方应在后退时返回 true。旧的 `addLabel` 和 `reorderLabel` 仍然生效 |
| D3、E4 徽章与颜色 | [测量与注册测试](../../tests/component-registration.test.tsx) 覆盖徽章宽度刚好放满、零间距、缺少 ResizeObserver、菜单切换悬停项、色块选中。更新中英文 API 文档和安装示例 | [Chromium 回归](../../tests/rendered-controls.test.mjs) 验证父级连续更新三次仍为同一个弹层节点，实际徽章变宽后隐藏计数随之变化。只改隐藏徽章样式时由调用方改变 `measurementKey`。色块用 aria-pressed 表示选中，键盘焦点有独立轮廓 |
| D3 树组件 | [Tree 场景测试](../../tests/tree-scenarios.test.tsx) 覆盖默认选择类型、带字符集的 CSV 和嵌套文件的本地化禁用提示。显式禁用原因优先 | 主线已有受控缓存和单行截断。保留既有测试规定的重复成员 ID 校验，矩阵组织的身份模型需单独设计 |
| A4、D2 文件 | [FileThumbnail](../../packages/ui/src/components/file-thumbnail.tsx) 延迟加载 PDF.js。未配置 worker 时由打包器解析同版本本地资源。使用宿主的 worker 地址或端口时保留原配置 | [真实 PDF 夹具](../../tests/fixtures/pdf-thumbnail.tsx) 与 Chromium 回归覆盖两份同名文件、解析失败、卸载和外部端口复用。两份真实样本均为单页，另有大文档合成测试。未覆盖数小时运行的浏览器进程 |
| C3、E1 菜单 | [Dropdown](../../packages/ui/src/components/dropdown.tsx) 和 [MenuItem](../../packages/ui/src/components/menu-item.tsx) 合并外部事件，方向键跳过禁用行。可省略 `index`，按 DOM 顺序从 0 分配并避开显式索引。选中、高亮和焦点层等测量完成后再显示，行重排时重新测量 | [交互测试](../../tests/menu-item-activation.test.tsx) 验证键盘、鼠标、取消、子组件独立更新及水合。禁用时保留原节点，覆盖账号退出失败后重试。可访问名称默认包含尾部文字，调用方仍可显式指定 `aria-label` |
| C3、E2 提示与弹层 | [Tooltip](../../packages/ui/src/components/tooltip.tsx) 支持 `open`、`defaultOpen` 和 `onOpenChange`。原有 `forceOpen` 即使为 false 也优先。保留触发器原有说明。Popover 的液态表面只绘制一次阴影，补全头尾和子组件类型。Command 保持输入框与容器高度一致，允许覆盖空态样式 | [浮层测试](../../tests/overlay-contracts.test.tsx) 验证受控拒绝、非受控退出、说明关联、ref 和样式。React 19 下头尾 ref 在基准已能到达 DOM。账号子菜单使用宿主提供的门户容器。已同步 Tooltip 和 MenuItem 的中英文文档 |
| C2 Tree 选中区 | [Tree](../../packages/ui/src/components/tree/tree.tsx) 根据勾选状态绘制背景。连续选中按可见顺序跨层级连接，首行保留两个上角，末行保留两个下角。单行保留四角，半选节点不高亮 | [交互测试](../../tests/tree-interaction.test.tsx) 覆盖折叠、搜索和选中回调。[浏览器测试](../../tests/focus-modality.e2e.ts) 覆盖桌面和移动宽度。勾选 Engineering 与 Archive 后，从 Engineering 到 Archive 共五行相连。叶节点模式仍只返回叶子 key |
| 后续 | 第 4 节中的 C1 其他状态、C2 其余组合交互、C3 嵌套与播报、C4 表面层级、D2 扫描件与长时资源、E 批其余项 | 系统输入法、触摸惯性、真实读屏和长时间内存检查单独跟进。尚未完成整份报告 |

## 验证摘要

| 检查 | 结果 |
| --- | --- |
| 单元测试 | 403 个文件、3,638 个用例通过，包含 12 项国际化用例。jsdom 提示跨文档导航未实现，实际跳转另由 Chromium 验证 |
| 浏览器控件与 CLI | Chromium 33 项通过，CLI 139 项通过 |
| 生产站点 | Next.js 生成 546 个页面，3 项生产测试通过 |
| PR 端到端测试 | 80 项通过，按配置跳过 11 项，无失败或不稳定用例。文档 23、导航 14、焦点 8、代码块 9、详情加载 26 |
| 静态检查 | 根项目、UI、Blocks 类型检查，常规与设计 lint，206 项 Registry、语义 token 和组件元数据通过 |
| 文档与示例 | 74 份预览源码、171 条路由、175 份文档加载器、133 份指南，以及 84 份指南中的 91 个 TSX 示例通过检查 |

下列对照实验与单元测试、浏览器检查有重叠，数量分开记录。

### 菜单与浮层

**第六批对照**　用 Node 22.17.0 和相同依赖，在临时目录加载 `f178c990` 的 UI 源码。两份菜单与浮层单测共 21 项，基准通过 9 项、失败 12 项，修复后全部通过。自动索引和受控接口属于新增能力。以下三个场景共用[浏览器夹具](../../tests/fixtures/menu-overlays.tsx)和 [Chromium 测试](../../tests/rendered-controls.test.mjs)，基准按原有 `.bg-active` 定位选中层。

| 场景 | 基准首次可见结果 | 修复后 |
| --- | --- | --- |
| 从菜单前的按钮按 Tab，首项被禁用 | 直接跳到菜单后的按钮 | 落到第一个可用项，首尾和方向键跳过禁用行。弹出菜单在视口底部翻转，Esc 和选中后焦点回到触发器 |
| 系统减动效，提示框贴近视口上缘 | 提示框已翻到下方，仍有位移矩阵 | 提示框位移为 none，过渡时长为零。Popover 和账号子菜单挂在指定容器，Esc 逐层退出并恢复焦点 |
| 交换两行的顺序，索引和容器尺寸不变 | 选中层跟随目标行 | 对照在基准通过。本批曾出现高亮停在旧位置的问题，已修复。重排后高亮与行顶部误差小于 1 像素 |

**第六批浏览器补测**　临时夹具将触发器分别放到视口四边。读取 Chromium 的 CSS 过渡关键帧，翻转后的提示框在下、上、右、左侧分别从 Y −4、Y +4、X −4、X +4 像素移入，退出则反向。另在普通和减动效模式下各循环打开菜单 10 次，交替从首尾进入、跨过禁用项，再按 Esc。20 次均恢复触发器焦点，选择计数保持为 0。每种模式首轮按 `s`，搜索均跳过禁用的 `Skipped` 并聚焦 `Second`。补测单列，不计入仓库测试总数。

**第六批回归修正**　[只读代码块依赖检查](../../tests/code-block-entry-graph.test.mjs) 发现直接导入 Motion 会让只读入口加载动画运行时。提示框使用 CSS `motion-safe` 和实际定位方向，保留首屏同步渲染。账号菜单在请求中途禁用时继续复用原节点，[重复退出保护与失败重试](../../tests/account-blocks-interaction.test.tsx) 通过。版本菜单显示 `v2 Latest`，按[完整可访问名称](../../tests/artifact.test.tsx)验证恢复中切换版本后仍保留新选择。

**第六批消费验证**　通过[安装脚本](../../scripts/test-consumer-installs.mjs)，在临时目录用 npm 分别安装并构建 dropdown（含 menu-item）、tooltip、popover、command 和 sidebar-account-menu。Next.js 和 Vite 共 10 组通过。Vite 对部分依赖的 `use client` 指令发出提示，命令面板与账号菜单示例的入口分块压缩后分别为 538.98 kB、583.47 kB（gzip 后 171.11 kB、187.16 kB）。这些数值包含示例应用与依赖。临时 Next.js 依赖树的 npm 审计报告 1 项高危、1 项严重，Vite 报告 1 项高危。未执行强制升级，仓库依赖版本和锁文件保持不变。

### 表格、集合和文件

**第五批实测**　将 `f178c990` 的 UI 源码导入临时目录，沿用相同依赖和三份交互测试。基准版 22 项通过、12 项失败，修复后 34 项全部通过。以下次数来自 Node 22.17.0、Vitest 4.1.10 的 jsdom 测试。只统计表中指定操作。指针移动计数取自加入无关指针干扰前的独立用例。

| 输入和操作 | 观察对象 | 修复前 | 修复后 |
| --- | --- | ---: | ---: |
| 两个排序列表各两行，拖动期间向列表外发送 5 次 pointermove | 活动列表的 items.find 调用 | 10 | 0 |
| 三个 Stepper 触发器挂载 | 新增 document 键盘监听 | 6 | 0 |
| 手动激活模式下切换两次焦点 | 从注册表删除步骤的次数 | 6 | 0 |
| 四个颜色格式选项，改变三次悬停下标 | 注册和注销调用合计 | 24 | 0 |
| 三枚徽章及一个计数器，等价重渲染一次 | 隐藏测量区读取 offsetWidth 的次数 | 4 | 0 |
| FileTree 和 MemberTree 各一个节点，复用数据重渲染一次 | 归一化读取 selectable 的次数 | 2 | 0 |

**第五批 PDF 实测**　PDF.js 5.7.284 标准构建在 Chromium 140.0.7339.186 中启动了 worker，但渲染首屏时因缺少 `Map.prototype.getOrInsertComputed` 失败。检测到 Map 或 WeakMap 缺失此能力时选用 PDF.js 的兼容渲染器。保留标准模块中的宿主配置。浏览器测试阻止外部请求，交替加载仓库自带的两份 PDF（639 字节和 19,839 字节），都命名为 `same.pdf`。每轮检查两张内容不同、宽度均为 192 像素的预览，卸载后核对 worker 数量。另测无效文件和宿主共享端口。

在仓库根目录执行 `ZERON_PDF_STRESS=1 pnpm exec vitest run --config vitest.config.mts tests/rendered-controls.test.mjs -t "releases real PDF" --reporter=verbose --silent=false` 可复测。以下为主动垃圾回收后的主页面 JS 堆，不含已退出 worker、图形缓冲和进程常驻内存。首轮包含冷启动开销，60 轮不能证明所有条件下都没有泄漏。

| 完成轮次 | 1 | 10 | 20 | 30 | 40 | 50 | 60 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| JS 堆字节 | 4,426,312 | 4,959,784 | 5,050,892 | 5,119,348 | 5,160,740 | 5,188,956 | 5,062,600 |
| DOM 节点数 | 30 | 30 | 30 | 30 | 30 | 30 | 30 |
| 累计启动 worker | 2 | 20 | 40 | 60 | 80 | 100 | 120 |
| 卸载后存活 worker | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

**第五批消费验证**　在临时项目使用 [安装脚本](../../scripts/test-consumer-installs.mjs)，以 npm 分别在 Next.js 和 Vite 构建 badge-overflow、sortable-collection、stepper、color-picker、file-tree、member-tree 和 file-thumbnail。共 14 组通过。临时 Next.js 依赖树的 npm 提示为 1 项高危和 1 项严重，Vite 为 1 项高危。未运行强制升级，仓库依赖及锁文件没有改动。

另在两端的生产预览中拦截非本地网络请求。两份真实文件均能得到 192 像素宽的首屏，worker 分别来自 Next.js 的静态资源目录和 Vite 的 assets 目录。延迟首个 worker 的响应，等待加载指示出现后卸载，再放行并连续选择两份文件。两端均恢复成功，最终存活 worker 和外部请求均为 0。

临时合成 1,024 页、9,957,467 字节的矢量 PDF，每页 512 个矩形。在两端分别连续执行 10 次选择、解码首屏和卸载。第 1、5、10 轮主动回收后的页面 JS 堆字节分别为 Next.js 4,638,052、4,723,400、4,741,408，Vite 3,785,620、4,071,696、4,110,628。两端三个采样点均无活动 worker。此测试仅渲染首页，未覆盖扫描件解码、长时间连续使用和浏览器进程总内存。

### 流式内容与消费端

**第四批实测**　用 Node 22.17.0、Vitest 4.1.10、jsdom 渲染一段固定的 TypeScript 围栏，首次渲染后向后续正文追加 10 次。复用 [Markdown 单测](../../tests/markdown.test.tsx) 的 CodeBlock 替身，统计 11 次渲染出现的不同代码块 DOM 节点数。对照组从 `f178c990` 加载 Markdown 源码。节点数只反映是否重挂载。

| 调用方式 | 基准节点数 | 第四批节点数 |
| --- | --- | --- |
| 省略工具栏和渲染器配置 | 1 | 1 |
| 每次传入内容相同的新 codeMessages 对象 | 11 | 1 |
| 每次传入新的 components 对象，仅替换段落标签 | 11 | 1 |

- 使用 npm 在临时项目安装组件。Next.js 构建 chat-thread 和 grouped-data-table-01，Vite 构建 chat-thread、bar-chart 和 funnel-chart。
- CodeBlock 在 Next.js 验证服务端预载、编辑与 worker 入口，Vite 同时验证 CodeStream。初装和再次添加组件均通过 `pnpm test:consumer:styles` 的样式检查。
- 临时安装只覆盖上文列出的组件、框架和包管理器。输入法、触摸惯性与读屏效果仍需在实际设备上验收。

## 1. 范围与证据

- 复现基准为 `origin/main` 的 `f178c990d357443004f1e811bcc686f303cf109f`（2026-12-11）。
- 范围为 [UI 组件目录](../../packages/ui/src/components) 的 369 个 TS/TSX 文件及其依赖。[包导出表](../../packages/ui/package.json) 中直接指向该目录的一级入口共 112 个，分组清单见第 5 节。二级入口、共享 Hook、Registry 配方和使用这些组件的 Blocks 随对应任务验证。覆盖清单表示已分配检查项，不代表逐个完成运行验证。
- 修复前的基准使用 Node 22.17.0、pnpm 10.12.4，离线冻结锁文件安装并跳过安装脚本。选跑 33 个相关 Vitest 文件，397 个用例通过。`packages/ui` 的 TypeScript 检查及组件目录的设计 ESLint 检查通过。额外复现使用临时脚本，未计入 397 个用例，首批已将复现场景转为仓库测试。
- 表中「实测」指在上述基准运行过的额外用例。「前测」来自先前工作区的浏览器、合成事件或色值测量，须在基准重跑。「静态」表示代码或契约证据，未确认实际影响。「待证」先写场景，若通过则保留有价值的回归测试并记录结论。报告原编号仅用于追溯。

## 2. 交付顺序

| 批次 | 范围与优先级 | 依赖与退出条件 |
| --- | --- | --- |
| A | 数据正确性与崩溃。A1–A3 优先，随后 A4–A6 | 每项可独立合入。取消、筛选、空数据切换、格式化和文件切换的失败用例全部转绿，宿主回调记录符合预期 |
| B | 编辑、选择、触屏和输入法 | 表格编辑沿用 A1 的退出规则，查询输入沿用 A3 的值协议。其余可独立交付。键盘、触摸和受控拒绝均有行为证据 |
| C | 键盘可达性、弹层、视觉反馈 | 基于 B 的状态行为验证。先锁定现有主题和布局契约，再修改受影响的组件，浏览器验证真实焦点和样式 |
| D | 包入口、Registry 和运行时可靠性 | D1 不依赖 B/C，可在 A 后提前合入。裸包与安装链分别通过，流式资源可清理，性能优化有前后对比 |
| E | 设计规范、跨组件 API、文档 | 每项以已确认的组件行为为前提。新增能力有类型和旧用法测试，破坏性改动须另立迁移提案 |

源码、相关单元测试和 Registry 产物按功能一起提交。跨组件的 Chromium 场景和安装示例单独归档。

### 原报告 20 项 P0 对照

| 原编号 | 证据与范围 | 处理任务与验收重点 |
| --- | --- | --- |
| P0-01 | 实测，空题变有题触发 Hook 数量变化 | A2，双向切换不抛错，提交一次 |
| P0-02 | 前测，主按钮快捷键在深色下约 3.06∶1 | C1，普通文字在两套主题和启用状态下达 4.5∶1 |
| P0-03 | 前测，Combobox 内外焦点指示同时消失 | C1，键盘聚焦显示单一可见焦点环 |
| P0-04 | 前测，Calendar 的 `primary` 导航白图标透明底 | C1，保留默认 `ghost`，两种变体均验证 |
| P0-05 | 实测，取消未提交的合并后第二组 ID 变化 | B3，重复合并拆分、撤回渲染后保持身份 |
| P0-06 | 实测，增强型 RadioItem 外层与内部选中态不一致 | B2，视觉、读屏、表单值一致 |
| P0-07 | 实测，移除中间项时退场元素仍以相对定位占位 | C3，验证移除中间项的动画，阴影单列样式检查 |
| P0-08 | 实测，Esc 可以关闭，外部键盘回调会让方向键穿透到父级 | C3，补嵌套、取消默认行为和焦点返回用例，按结果改动 |
| P0-09 | 实测，内嵌正文会错误抬升菜单。floating 内的 Dialog 仍为 overlay | C4，分别验证正文、菜单和对话框层级 |
| P0-10 | 实测，完全收起后焦点仍在面板中，初始化可能覆盖偏好 | C2/C4，区分收起模式，保留透明背景 |
| P0-11 | 前测，模拟触屏时内容树重挂载 | B4，水合及输入设备变化不丢子树状态 |
| P0-12 | 实测，水平分隔条的手柄旋转和聚焦层级未生效 | C2，检查计算样式及点击命中 |
| P0-13 | 实测，Accordion 非受控加回调后只通知不展开 | B2，单选、多选、分组、禁止折叠分别验证 |
| P0-14 | 实测，Tree 子组和父节点并列，输入法选词的 Enter 还会触发选中 | C2，验证可访问性树、层级与方向键 |
| P0-15 | 实测，模拟 PDF 渲染时 B 文件沿用 A 缩略图，资源泄漏待证 | A4/D2，先隔离文件身份，再测资源回收 |
| P0-16 | 前测，光标跳尾已复现，简单场景 Esc 后可 Tab 离开 | B1/C2，分测编辑与离开表格。另将原 P1 的取消回写提前到 A1 |
| P0-17 | 前测，合成输入法事件被取消，真实输入法影响待证 | B5，候选键不触发菜单或提交，真机上屏可用 |
| P0-18 | 实测，数组匹配反向、单日期通过校验却不命中 | A3，谓词、编辑器、存储及查询往返一致 |
| P0-19 | 实测，去掉工作区路径别名后四个子入口解析失败 | D1，分开验证私有源码包、Registry 安装和服务端 |
| P0-20 | 实测，非法 Intl 参数触发异常。图表同名导出可分别导入 | A5 修异常，C4 查提示框样式，E3 保留两个子路径 |

## 3. 首批修复规格

### A1 · DataGrid 长文本取消后仍写回

**复现**　在 [LongTextCell](../../packages/ui/src/components/data-grid/data-grid-cell-variants.tsx) 编辑 `original` 为 `draft`，300 ms 以内按 Esc，保持单元格挂载。回调先收到 `original`，等待 420 ms 后又收到 `draft`。宿主可能将最后一次回调持久化。

**改动**

1. 为待执行保存提供取消能力。若扩展 [useDebouncedCallback](../../packages/ui/src/hooks/use-debounced-callback.ts)，保留可直接调用的签名和搜索框的行为，补取消后可再次调度的测试。
2. 进入编辑时记录行身份、列、初始值和本次已发出的值。编辑期间保留 300 ms 自动保存。切换行、卸载或进入只读时使旧任务失效，提交前核对目标，避免排序后向旧下标写入。
3. Esc、Ctrl/Cmd+Enter、Tab/Shift+Tab、失焦、弹层关闭走同一个结束流程。先标记本次编辑已结束并清掉计时器，再按下表处理。重复的 blur、关闭通知和延迟任务不得二次提交。中文选词期间的 Enter、Esc 交给输入法。

| 操作 | 建议语义与断言 |
| --- | --- |
| 299 ms 内 Esc | 未发出草稿时零写入，恢复原显示。推进至 1 秒后仍无草稿 |
| 已自动保存，再输入并 Esc | 若宿主现值仍是本次已提交值，最多发一次原值恢复请求。若已收到外部新值，保留新值。禁止把旧草稿写回 |
| 确认、Tab、失焦或正常关闭 | 最新变更至多提交一次，保留原方向导航。普通 Enter 仍可换行 |
| 只读、切换记录、虚拟列表复用、卸载 | 原计时器不再写入。快速重开同一格时上次关闭回调无效 |

**边界**　恢复请求无法撤销外部已经执行的网络写入。现有回调没有提交版本确认，值相同的并发写入无法可靠区分。先按宿主回传值做保守判断，若业务需要事务式撤销，单独扩展协议。

**测试**　扩展 [单元格测试](../../tests/review-data-grid-cells.test.tsx)、[表格测试](../../tests/review-data-grid.test.tsx) 和 [行身份用例](../../tests/review-data-grid-duplicate-identity.test.tsx)。假时钟覆盖 299/300/301 ms，既断言回调序列，也接入真实受控数据刷新。浏览器补一条 Esc → blur → 关闭 → 重开的真实事件顺序。

### A2 · 问卷异步加载崩溃

[AskUserQuestions](../../packages/ui/src/components/ask-user-questions.tsx) 同一实例从空数组切换到有效问题时出现 `Rendered more hooks than during the previous render`。将依赖有效题目的逻辑拆到独立子组件，或将空态判断移到所有 Hook 之后并保证空数组访问安全。保留现有空态和默认选项，题目变化只保留仍有效的选择，当前索引越界时回到有效题。

新增交互测试，覆盖 StrictMode 下空 → 有 → 空 → 再加载、题目缩减、焦点与回调次数。数字键只在问卷的交互范围内生效，不拦截编辑框与输入法。快捷键配色另由 C1 处理。

### A3 · 数组与日期筛选

从 [filter-utils.ts](../../packages/ui/src/components/filter-builder/filter-utils.ts)、[值编辑器](../../packages/ui/src/components/filter-builder/filter-value-editor.tsx) 和 [查询解析器](../../packages/ui/src/components/filter-query-core/filter-query-parser.ts) 建立同一组样例，依次通过表单编辑、校验、序列化、读取和谓词测试。

| 输入 | 期望结果 |
| --- | --- |
| 行值 `["a","b"]`，条件 `["b"]` | `isAnyOf=true`、`isNoneOf=false`，基准实测两者相反 |
| 无交集、空数组、标量、包含逗号的单项、`0`、`false` | 按元素判断交集与其否定，保留标量比较、空值规则及 `includesAll`/`excludesAll` 语义 |
| `date + isBetween` | 显示区间编辑器，使用 `{from,to}`，含两端。允许合法单边区间，双空、非法日期和倒序在编辑阶段给出错误 |
| 已存单日 `"2026-01-20"` | 建议仅对内置日期字段的旧 `isBetween` 字符串按同日闭区间读取，命中当天，不命中前后日。读取不自动覆盖存储 |
| 编辑中从 equals 切到 isBetween | 维持现有 `{from: d}` 草稿约定，和已存单日分开。数字区间仍用数组，自定义运算符及 `meta` 原样保留 |

旧值单日兼容属于本方案的产品假设。归一化要覆盖反序列化和直接传入的受控条件，不能只改界面。未知条件沿用现有保留策略，无法用查询语法无损表达时继续保留结构化条件，避免回写残缺文本。已知无效条件应提示修正，防止静默丢弃后扩大结果集。用旧存档作为回归夹具，确认读取不触发保存。

测试落在 [工具函数](../../tests/filter-builder-utils.test.ts)、[交互](../../tests/filter-builder-interaction.test.tsx)、`filter-query-{parser,codec,reconcile}` 和 `use-filter-query-input`。补日期边界、闰日、空行值、组合 AND/OR、切换字段及清除后重建。

### A4–A6 · 单独合入的正确性修复

| 任务 | 修改范围与测试 |
| --- | --- |
| A4 文件切换 | [FileThumbnail](../../packages/ui/src/components/file-thumbnail.tsx) 将结果与文件实例及渲染参数绑定。文件变化当次渲染就隐藏旧图，过期异步结果不得更新新图，失败显示当前文件的占位。测试 A 成功 → B 失败、同名不同文件、A 慢 B 快、图片加载失败、卸载与重试。真实 PDF 资源另见 D2 |
| A5 格式化 | [ContextWindow](../../packages/ui/src/components/context-window.tsx) 对 `locale="bad_locale"` 和 `currency="???"` 分别兜底。建议非法语言回落到组件默认值 `en-US`，非法币种仅将金额显示为占位符并保留其他数值，不擅自换币。沿用紧凑视图已有的语言回退方式，补主视图、提示及 SSR 检查，合法配置输出保持不变 |
| A6 日期粘贴 | [use-data-grid](../../packages/ui/src/hooks/use-data-grid.ts) 先复现负时区日期偏移，范围覆盖单格与多格粘贴。裸日期用 [本地日期工具](../../packages/ui/src/system/data-grid.ts) 做严格解析和回读校验，带时区时间戳沿用原契约。覆盖洛杉矶、上海、UTC、闰日、无效日期、撤销及宿主字符串字段类型 |

## 4. 后续实施清单

### B · 输入、选中与触屏

| 编号 | 实施方案 | 验收 |
| --- | --- | --- |
| B1 | DataGrid 短文本和 URL 编辑只在进入编辑或首字符预填时初始化选区，日常受控更新保留光标。与 A1 共用编辑退出约定 | 浏览器将光标置于 `ab` 与 `cd` 之间，键入 X、Y 得 `abXYcd`。覆盖选区替换、粘贴、中文输入、撤销、切换单元格 |
| B2 | [Accordion](../../packages/ui/src/components/accordion.tsx) 和 AccordionGroup 用 `value` 判断是否受控，回调只负责通知。[RadioGroup](../../packages/ui/src/components/radio-group.tsx) 让增强行与底层单选控件共享同一选中来源，避免双重交互语义 | 默认 A 点 B 后仅 B 选中且回调一次。单选、多选、`collapsible=false`、禁用、方向键、表单序列化、父级拒绝变更、SSR 水合均检查。保留简版 RadioGroupItem 及旧属性优先级 |
| B3 | [CheckboxGroup](../../packages/ui/src/components/checkbox-group.tsx) 与 [useMergeSplit](../../packages/ui/src/hooks/use-merge-split.tsx) 从已提交的分组映射推导新分组，提交后才更新映射。若需改共享 Hook，先列出所有使用处 | 在 StrictMode 下勾选相邻项、合并、拆分、调序、快速反选，检查 ID 唯一、已选项和焦点稳定，外部事件各一次。无漂移证据则按内部改进排期 |
| B4 | [ScrollArea](../../packages/ui/src/components/scroll-area.tsx) 保持根节点与滚动视口稳定。[触屏检测](../../packages/ui/src/hooks/use-touch-primary.tsx) 只切换滚动条显示与输入策略，保留 `viewportRef`、`viewportProps`、方向、原生触摸滚动 | 对比 SSR 水合前后 DOM 身份、输入值、焦点、滚动位置和子组件挂载次数。排除 StrictMode 开发重放，补模拟触屏、混合设备和 ChatThread 跟随测试，真机验证惯性滚动 |
| B5 | [FilterQueryInput](../../packages/ui/src/components/filter-query-input/filter-query-input.tsx) 在键盘处理入口识别组合态及键码 229，跳过快捷键和命令菜单选择，保留原生候选行为。核对内层 cmdk 事件顺序。[查询 Hook](../../packages/ui/src/components/filter-query-core/use-filter-query-input.ts) 合并旧闭包微任务与 effect 的重复提交，使用最新草稿 | 合成事件断言未取消原生按键、不提前选择菜单项或提交。真实中文输入法验证候选翻页、选词、取消及上屏。`immediate` 每次有效变更仅提交一次，`debounced` 和 `submit` 时序保持。关闭值编辑器 500 ms 内不抢回焦点 |
| B6 | Switch 禁用时退出键盘序列，受控拒绝拖拽后回到当前值。Button 的 `asChild` 合并双方 ref、事件和状态，尊重默认行为取消及链接语义。TemporalPicker 统一开关入口，避免嵌套交互控件，将 JSX 摘要与可访问名称分开 | Tab 跳过禁用项，拖拽、键盘、点击均不重复通知，禁用和加载不触发链接或表单。时间选择器二次点击可关、无 `[object Object]`、水合首帧一致 |

### C · 可访问性、焦点和设计语义

**C1　表单反馈与对比度**

- AskUserQuestions 的快捷键优先使用主按钮前景色并去掉降低对比度的浅色叠层。前测中仅改白字并叠加 15% 白底，深色约 4.09∶1、浅色约 4.40∶1。用浏览器获取实际合成后的背景和文字色，分别验默认、悬停和按下。
- [InputGroup](../../packages/ui/src/components/input-group.tsx) 与 [Combobox](../../packages/ui/src/components/combobox.tsx) 使用共享的控件标记或兼容选择器，保留现有 `data-slot`。测试单选、多选、错误态、禁用态和键盘聚焦，外框可见且无双环。同步检查 Select 的宽度与无效态。
- [Calendar 实现](../../packages/ui/src/components/data-grid/data-grid-calendar.tsx) 为前后月导航复用按钮变体，保留 DayPicker 的名称、事件和 ref。浅色、深色分别检查主色背景、默认悬停、跨月、禁用月份及焦点。浏览器断言放在 [控件观察测试](../../tests/rendered-controls.test.mjs)。

**C2　键盘与结构**

- [Tree](../../packages/ui/src/components/tree/tree.tsx) 让父 treeitem 在可访问性树中拥有子 group。优先 DOM 嵌套，交互监听限定到本行，防止子节点触发父节点。检查三级树、方向键、折叠后焦点、附加操作、`selectionMode="none"`、长标签以及 FileTree、MemberTree。补实际读屏记录。
- DataGrid 测非编辑、编辑、单选区、多选区、首尾格、固定列、RTL、虚拟化下的正反向 Tab 和 Esc。页面前后放可聚焦按钮，验证可从两端离开，焦点移出后不被强制夺回。保留已验证的 Esc 退出路径，只有复现无法离开才改导航逻辑。检查嵌套按钮与行内操作。
- Sidebar 逐一检查展开、图标收起、彻底离屏和移动抽屉。仅彻底隐藏时从焦点序列移除，关闭前先将内部焦点移到可见触发器。确认读取持久化偏好前不会将默认值写回。TopNav 独立验证。
- [Resizable](../../packages/ui/src/components/resizable.tsx) 从实际承载方向属性的父节点匹配样式。前测两种 `focus-visible:z-*` 候选均未生成规则。使用能编译的焦点规则，检查水平、垂直、键盘调整、相邻面板遮挡、实际层级和命中区域。

**C3　浮层与通知**

- Dialog 增补带外部事件、主动 `preventDefault`、嵌套 Popover、嵌套 Dialog、遮罩点击、Esc 及焦点返回的测试，利用 [现有交互测试](../../tests/dialog-interaction.test.tsx) 和 [关闭流程 E2E](../../tests/dialog-dismissal.e2e.ts)。只在内部处理器确实被覆盖时组合事件，避免 Base UI 重复执行。
- Toast 连续插入三条再移除中间一条，记录位置、焦点和读屏播报。确认 `popLayout` 取得实际列表项 ref，保持列表结构。暂停计时、悬停及焦点恢复、warning/danger 快捷方法和阴影分开评估。Tooltip、Dropdown、Popover 验证翻转方向、门户容器、禁用项与退出焦点。

**C4　表面层级与图表提示**

- 对照 [Surface 上下文](../../packages/ui/src/system/surface-context.tsx) 与 [语义测试](../../tests/surface-semantics.test.ts)，先记录 base、raised、floating、overlay 中内嵌控件、菜单、Dialog 的预期层级。现有 `floating + floating`、`floating + overlay` 均得到 `overlay`。分别检查 ContainerBody、TopNav、ChatThread、Command、InputMessage 和 NotificationBell 的实际背景。
- 区分 CSS 的 `--surface-floating` 与 TypeScript 的 `SurfaceRole`。如果内嵌正文错误抬升了菜单，优先继承父上下文，复测模态框内的容器。遵守 [Sidebar 透明背景约束](../../tests/sidebar-source-contract.test.ts) 和 [通知铃铛测试](../../tests/counter-notification-bell.test.tsx)，不全局替换色值。
- [TooltipBox](../../packages/ui/src/components/charts/tooltip/tooltip-box.tsx) 核对默认背景、调用方自定义值及嵌套层级优先级。图例可操作项补键盘、选中状态及可见焦点，关键信息同时提供文字说明。

### D · 解析、资源与性能

**D1　CodeBlock 交付渠道**

1. 扩展 [入口依赖测试](../../tests/code-block-entry-graph.test.mjs)，让 esbuild 在关闭 tsconfig paths 且保留 package imports 的环境解析四个 `@zeron/ui/code-block/*` 子入口。另加独立 TypeScript 消费者检查纯类型导入。工作区的 `paths` 会掩盖缺失映射。
2. 在 [包配置](../../packages/ui/package.json) 补齐实际引用的 `#system/code-engine/*` 文件映射。`stream` 覆盖 FileStream、areOptionsEqual 及流类型，`edit` 覆盖 editor、EditContext、EditStateManager 与类型，`worker` 覆盖 WorkerPoolContext 和 worker-factory，`server` 覆盖三个 preload 模块。按实际 `.ts`、`.tsx` 路径映射，避免无差别开放内部目录。
3. 保留只读入口的依赖边界，检查服务端不意外引入浏览器专用模块。Registry 已重写为 `@lib/code-engine/*`，单独跑 [安装测试](../../tests/code-block-registry-install.test.ts) 及 [消费端脚本](../../scripts/test-consumer-installs.mjs)。补 stream 用例，Next 验证服务端预载，Next/Vite 验证客户端交互和 Worker。私有包的解析失败单独跟踪，只有影响安装链时才阻塞对应 Registry 发布。

**D2　异步资源与流式输出**

- FileThumbnail 区分宿主提供的 worker、组件自建任务与共享资源。尊重已配置的 worker 地址，检查无外网路径。按实际所有权取消渲染、释放文档、处理失败后重试，避免终止共享 worker。用真实大小不同的 PDF 连续打开、换文件、卸载，记录活动任务数和内存趋势，保留一次冷启动对照。
- CodeStream 在 StrictMode、流替换和卸载时验证 reader 所有权、取消次数和重新连接。WorkerProvider 对等价选项避免重建池，真实配置变化仍须生效。检查 CodeDiffHeader 的客户端边界。Markdown 分段追加时记录 CodeBlock 挂载次数、选择和复制状态，不强制改变宿主外链打开方式。
- ChatThread 用连续追加、用户上滚、返回底部、历史记录前插和线程切换检查自动跟随。InputMessage 校验附件稳定 ID、同名文件重排后删除、触屏可操作性与缺少 `randomUUID` 的环境。若复现错删，提升至 A 批。

**D3　先测量再优化**

**DataGrid 实测**　基准为 `f178c990`，对照组加载原始 Hook 及单元格键工具，实验组加载第三批版本。Node 22.17.0、Vitest 4.1.10、jsdom、单个 worker。每组 12 次，调用次数每次一致，耗时取去掉首次后的 11 次中位数。耗时包含 React 测试更新和探针开销，同机还有构建任务运行，仅作参考。全选统计 `toggleAllRowsSelected(true)`，搜索统计 `onSearch("MATCH-")`。搜索用例隐藏一列，首尾两列分别固定在右侧和左侧。

| 场景 | 统计对象 | 基准次数 → 第三批 | 基准耗时 → 第三批（毫秒） |
| --- | --- | --- | --- |
| 搜索 4 行 × 7 可见列 | `getVisibleCells()` | 28 → 4 | 0.690 → 0.401 |
| 搜索 4 行 × 31 可见列 | `getVisibleCells()` | 124 → 4 | 1.807 → 0.573 |
| 搜索 32 行 × 7 可见列 | `getVisibleCells()` | 224 → 32 | 1.859 → 0.837 |
| 全选 32 行 × 3 可见列 | 读取 `row.id` | 592 → 96 | 0.396 → 0.372 |
| 全选 128 行 × 3 可见列 | 读取 `row.id` | 8,512 → 384 | 0.825 → 0.565 |

每行现在读取一次可见单元格列表，搜索仍需逐个匹配可见单元格，全选仍需生成所选单元格集合。这些数据不能推算整页响应时间。仓库内回归只断言调用次数上限和操作结果，避免机器负载影响验收。

| 场景 | 基准与拟改动 | 通过条件 |
| --- | --- | --- |
| DataGrid 搜索、全选 | 固定列数增加行数，再固定行数增加列数。统计可见单元格查找次数、选择集合构建和每次交互耗时。按结果改为一次遍历或建立索引 | 命中顺序、隐藏列、禁选行、重复业务 ID 的行为不变。全选复杂度结论以调用次数为准 |
| TemporalPicker 秒级禁用 | 统计首次打开及修改一段时间时的解析和候选遍历次数，预解析边界并缩小搜索范围 | 极值、跨日、不同精度和禁用条件结果一致，解析次数下降 |
| SortableCollection、Tree、Stepper、ColorPicker、BadgeOverflow | 多实例 ID、拖动、移动指针、切焦、父级重渲染时记录监听增删、测量和弹层关闭次数。按依赖拆分注册与更新 | ID 唯一、无监听残留，等价重渲染不意外关闭弹层。自定义预览和真实插槽一致 |
| 图表与表格 | 比较流式更新、主题切换、容器缩放及排序。检查 `squareSnap` 透传、无 ResizeObserver 的降级、DataTable 派生状态和 `aria-sort` | 提示对齐、排序状态可读、工具栏及时刷新，降级环境不崩溃 |

同一机器与构建模式固定样本，预热后重复执行，记录数据规模、样本数、中位数、P95 和计数。无证据的性能推断不作为排期依据。优先用确定性的次数断言，避免把本机耗时直接作为 CI 阈值。

### E · 设计规范与兼容性

- **E1 样式与动效**　以 [语义 token 定义](../../packages/ui/src/tokens/semantic-tokens.mjs)、[动效规范](../../motion-guidelines.md) 和 [动画规范](../../animation-guidelines.md) 为准。分批检查阴影、层级、圆角、状态色、`color-mix`、`transition-all` 及代码高亮浅色主题。先处理真实视觉偏差，保留数据驱动颜色和动态定位等必要例外。为 [设计 lint](../../eslint.design.config.mjs) 增加正反样例，先限制新增违规。验证 [站点 MotionConfig](../../app/app-providers.tsx) 以及组件独立安装时的减动效行为，覆盖 CSS 微光、旋转、过渡与 JS 动画。保留宿主动效偏好和状态反馈。
- **E2 React 与 SSR**　对事件、ref 和 props 分别检查类型及运行时。React 19 实测 Checkbox、RadioGroupItem 的 ref 能到达 DOM。针对类型缺口、丢失的 ref 或底层组件的明确要求修改。检查时间、随机数、媒体查询、布局测量和首屏 ID，服务端渲染后水合应无新增可恢复错误、重复副作用或焦点丢失。逐个判断布局 effect 的用途。
- **E3 公开 API**　保留 Slider 的 [`nature` 用法](../../tests/slider.test.ts)、[Empty 的 data-reason](../../tests/empty-contract.test.ts)、[MemberTree 重复 ID 检查](../../tests/tree-scenarios.test.tsx) 和 [两套图表入口](../agent-guides/components/chart-core.md)。如需新增 `neutral`、组织节点 ID、图表别名、受控别名、Toast 快捷方法或简化 DataGrid 传参，采用可选增量接口，写清同时传入时的优先级并加编译测试。保留旧路径，移除接口单列版本及迁移说明。
- **E4 文案与共用实现**　保留 `locale` 格式化和 `labels` 自定义文案的分工，覆盖中英、长文本、RTL 和宿主覆盖。清点 Filter schema、ModelSelector、PageLayout 未消费属性，逐项选择实现、标注限制或弃用。先确认两个 Artifact 面板、DataGrid 内部控件的行为差异，再提取稳定的共用逻辑。内部组件公开导出另评估包、文档和 Registry 影响。

## 5. 全部一级入口的回归清单

按 [exports](../../packages/ui/package.json) 中指向 `./src/components/` 的一级子路径去掉 `./` 后分组。下表 112 个入口各出现一次。每行按组件适用范围验收，不要求无缺陷的组件产生变更。

| 对应任务 | 入口 | 补充检查 |
| --- | --- | --- |
| B6/C1/E2 | `input`、`field`、`textarea`、`input-copy`、`input-group`、`combobox`、`select` | 键盘焦点、错误提示关联、复制与选区、表单 ref 类型、宽度与小号圆角 |
| B3/B6/E3 | `button`、`button-group`、`checkbox`、`checkbox-group`、`radio-group`、`switch`、`slider` | 子元素事件与 ref、禁用和加载、分组方向与尺寸、拖拽拒绝回弹、滑块等值边界及提示关联 |
| A6/B6/C1/D3 | `calendar`、`temporal-picker`、`color-picker` | 日期导航、时区、时间禁用、色板选中与焦点区分、菜单注册次数 |
| B6/C3/E1 | `alert`、`inline-notice`、`empty`、`skeleton`、`kbd`、`separator` | 静态与动态播报、空态原因、浅色骨架可辨识、段落内合法标记和分隔间距 |
| C4/D3/E1 | `avatar`、`badge`、`badge-colors`、`badge-overflow`、`counter`、`notification-bell` | 状态色可覆盖、未知颜色兜底、缺口环与混合尺寸、溢出弹层稳定性 |
| C3/C4/E1 | `dialog`、`toast`、`popover`、`tooltip`、`dropdown`、`command`、`menu-item` | 焦点返回、退出时序、列表语义、菜单禁用、翻转、动效与同心圆角 |
| C2/C4/E4 | `auth-layout`、`app-shell`、`page-layout`、`resource-detail-layout`、`container`、`card` | 数字宽度转 CSS 长度、窄屏边界、卡片标题关联与多选、容器层级及插槽兼容 |
| C2/C3/C4 | `sidebar`、`sidebar-account-menu`、`sidebar-identity-row`、`mobile-drawer`、`top-nav` | 离屏焦点、首帧偏好、ReactNode 头像回退、子菜单门户、抽屉宽度与样式覆盖 |
| B2/C2/E3 | `accordion`、`breadcrumb`、`nav-item`、`nav-menu`、`tabs`、`tabs-subtle`、`workspace-tabs` | 键盘跳过禁用项、RTL、激活色和子项布局、隐藏说明、固定标签播报、搜索与拖拽清理 |
| B4/C2 | `scroll-area`、`resizable` | 水合前后视口身份、触控滚动、双方向手柄命中与键盘操作 |
| C2/D3/E4 | `detail-list`、`info-item`、`metric-card`、`status-overview`、`stepper`、`list-pagination` | 列表子项、交互角色、提示裁切、状态焦点、校验说明、分页导航和页码文案 |
| A4/C2/D2/D3 | `tree`、`decision-tree`、`file-tree`、`member-tree`、`file-type`、`file-thumbnail`、`sortable-collection` | 层级、选择身份、长文本、CSV 和错误消息、头像重试、拖动预览、多实例搜索 ID、文件替换 |
| A1/A6/B1/C2/D3 | `table`、`data-table`、`data-grid` | 取消保存、粘贴、列泛型编译、排序播报、工具栏更新、固定列与搜索规模 |
| A3/B5/E4 | `filter-builder`、`filter-query-core`、`filter-query-input` | 日期区间、集合谓词、语法往返、未知条件、输入法、文案与值编辑器 schema |
| A2/B5/D2/E4 | `ask-user-questions`、`chat-message`、`chat-thread`、`input-message`、`message-navigation`、`model-selector` | 空态、草稿、滚动跟随、附件操作、导航热区、模型能力与费用字段及尺寸 |
| D2/E1/E4 | `citation`、`cited-content`、`sources`、`markdown`、`code-block`、`thinking-indicator`、`thinking-steps` | 来源复制反馈复位、链接、流式渲染、工作线程、闲置动效、折叠退出与文案 |
| A5/C4/E1/E4 | `artifact-card`、`artifact-panel`、`artifact-preview-panel`、`context-map`、`context-window` | 空资源、版本切换、重试与剪贴板、预览滚动焦点、格式化兜底和分类色板 |
| C4/D3/E3 | `chart`、`chart-core`、`chart-primitives`、`chart-brush`、`chart-motion`、`chart-summary` | 独立路径导入、图例可操作性、提示背景、刷选键盘交互和减动效 |
| D3/E1/E2 | `area-chart`、`bar-chart`、`line-chart`、`live-line-chart`、`pie-chart`、`ring-chart`、`radar-chart`、`mini-chart` | 缩放与主题切换、轴标签、方格吸附、流式更新、边距与格式化缓存、ref 类型 |
| C4/D3/E1 | `funnel-chart`、`heatmap-chart`、`sankey-chart`、`time-range-histogram`、`time-window-timeline` | 无观察器环境、悬停回调、连线透明度、时间标签、键盘选择与主题切换 |

内部实现 `tooltip-motion-popup` 跟随 Tooltip，`artifact-content-renderer` 跟随 Artifact，`charts/` 下的提示框、图例和标记跟随图表。它们不另计为一级入口。

## 6. 执行和验收

下面是实施期的检查清单。本轮实际覆盖范围见文首进度表。以 [维护指南](../maintaining.md#validation) 和 [CI 配置](../../.github/workflows/ci.yml) 为准。

### 6.1 每项修复

1. 用最小夹具在基准上确认症状，记录输入、输出、平台及提交号。前测与当前基准不一致时以当前结果为准。未复现的场景记录测试条件，区分已受保护和仍缺少真实环境。
2. 先写能表达用户可见结果的测试，再连同修复一起提交，避免仅断言源码字符串。组件变更检查回调顺序、可访问名称、键盘、外部受控回传及拒绝。共享 Hook 变更补其他调用方的回归。
3. 在仓库根目录用 Node 22 与 pnpm 10.12.4 准备依赖，并按任务重跑相关测试。下列命令为 A1 和 A3 的现有测试起点，新增文件应加入对应命令。

```sh
pnpm install --frozen-lockfile
pnpm code-engine:build
pnpm exec vitest run --config vitest.config.mts --maxWorkers=2 \
  tests/review-data-grid-cells.test.tsx tests/review-data-grid.test.tsx \
  tests/review-data-grid-duplicate-identity.test.tsx
pnpm exec vitest run --config vitest.config.mts --maxWorkers=2 \
  tests/filter-builder-utils.test.ts tests/filter-builder-interaction.test.tsx \
  tests/filter-query-parser.test.ts tests/filter-query-codec.test.ts \
  tests/filter-query-reconcile.test.ts tests/use-filter-query-input.test.tsx \
  tests/filter-query-input-interaction.test.tsx
pnpm --filter @zeron/ui typecheck
pnpm --filter @zeron/blocks typecheck
```

日期测试用 `TZ=America/Los_Angeles`、`TZ=Asia/Shanghai`、`TZ=UTC` 各启动一次独立进程。A2、A4 建议新增 `tests/ask-user-questions-interaction.test.tsx`、`tests/file-thumbnail.test.tsx`，A5 扩展 `tests/context-window-component.test.tsx` 和 `tests/context-window-compact.test.tsx`。B/C 的实际键盘路径优先扩展 [焦点 E2E](../../tests/focus-modality.e2e.ts) 或引入隔离的组件夹具。

### 6.2 每个合入单元

- 涉及 Registry 源时运行 `pnpm registry:build`、`pnpm registry:check`，审阅 `public/r` 的新增、删除和共享依赖变更。源文件和受影响的安装产物一并交付。禁止手改生成的 JSON。干净检出重建后 `git diff --exit-code -- public/r` 通过且无新生成的未跟踪文件。
- 涉及样式时运行 `pnpm tokens:check`。更改 token 源后先运行 `pnpm tokens:build`。涉及示例、页面、指南或文案时运行相应的 `docs:sources:check`、`docs:routes:check`、`agents:guides:check`、`test:i18n:unit`，按差异更新受影响产物。
- 执行下列通用验证。若基线已有无关失败，附相同环境的前后对照，不能将未通过项目列作成功。

```sh
pnpm exec playwright install chromium
pnpm agents:check
pnpm agents:build --mode development
pnpm lint
pnpm lint:design
pnpm typecheck
pnpm test:unit
pnpm test:controls:browser
pnpm cli:test
```

### 6.3 集成与发布前

| 范围 | 证据要求 |
| --- | --- |
| 生产构建 | 依次执行 `pnpm test:e2e:build`、`pnpm test:production`、`pnpm test:e2e:run`。同一份构建验证文档、导航、焦点和 CodeBlock，源码变更后重建 |
| 消费端 | `pnpm test:consumer:smoke` 与 `pnpm test:consumer:styles`。核对 Next、Vite 安装结果、重复安装、浅深色及 Portal。涉及迁移时补 `pnpm test:consumer:migrations` |
| 真实交互 | B1、B5 用系统中文输入法录入、选词、取消和再次提交。B4 检查触屏真机。C2 用读屏器核对展开层级、焦点与退出。记录系统、浏览器和操作序列，不以合成事件代替人工结果 |
| 浏览器差异 | 涉及引擎差异时安装 Firefox、WebKit 并运行 `pnpm test:e2e:full`。该命令仅覆盖已配置的项目，未覆盖的表格、触摸或读屏场景单列证据 |
| 资源与性能 | D2、D3 附相同输入规模、构建模式和环境下的前后记录。泄漏结论需有可重复的增长和资源归属证据 |

## 7. 合入、回退和完成定义

- **合入建议**　优先审查表格编辑、异步问卷和筛选的行为变化，随后检查安装文件与源码的一致性。
- **回退**　按任务独立回退实现和生成物，重跑受影响的安装与回归测试。如果多个任务修改了同一份生成物，从回退后的源码重建。保留能在回退版本上通过的契约测试，重新登记被撤销的修复及触发条件。
- **数据边界**　A1 无法通过代码回退还原已经发出的宿主写入。若发现线上错写，暂停受影响版本的推广，由宿主依据变更历史核实记录。A3 不批量改写旧存档，保留原条件夹具，回退前验证新旧版本读写，无法兼容时先停止写入新格式。
- **完成定义**　每个任务记录基准、复现、改动、验证命令和结果、未覆盖平台、回退方式。确认缺陷以失败用例转绿并通过受影响的消费链为准。未复现项记录证据和复查触发条件。仅有提案的 API 变更独立跟踪，不计入已修缺陷数。
