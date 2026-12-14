# 应用外壳、账户与项目

## 写页面前的判断

沿入口路由查看 AppShell、用户会话、授权列表、主题 Provider 和手机导航。先确定以下四件事，再选[页面类型](page-patterns.md)。已有产品约定和用户明确要求优先。只改正文时沿用宿主，在交付记录中说明由谁提供入口。

1. 由现有宿主提供外壳，还是本次新建侧栏、顶栏或独立页面。
2. 访客、已登录用户、登录流程分别有哪些真实可用的操作。
3. 页面数据归属个人、租户还是项目。工作区（Workspace）和项目在这里指同一层级。账户为当前用户，租户为组织，项目为该组织下获授权的资源范围。按产品模型核对，不能根据标题推断。
4. 哪一层拥有当前 ID、权限、切换、导航和缓存。切换入口与当前身份展示分开判断，单个选项也有当前身份。

| 场景 | 入口归属 | 验收参数 |
| --- | --- | --- |
| 登录后的项目工作台，存在多个可选项目 | 侧栏顶部仅显示按租户分组的项目菜单，折叠时用当前项目头像切换。底部放账户 | `--account sidebar --context workspace` |
| 只有租户级数据且可切换组织 | 只展示租户菜单，侧栏折叠时用当前租户头像切换 | `--account sidebar --context tenant` 或已有顶栏的 topnav |
| 单一授权范围 | 显示当前身份，只有一项时可使用静态行。没有切换入口时填写 none | `--account sidebar --context none` |
| 已登录的全局广场、广场详情 | 顶栏右侧账户，复用同一会话和主题。全局浏览无需切换项目 | `--account topnav --context none` |
| 访客或独立认证页 | 访客按业务提供登录入口，认证页独立呈现 | `--account none --context none` |
| 宿主拥有入口，本次只更新局部区域 | 不重复渲染账户、切换器、全局导航、主题 Provider | `--scope "#active-panel" --account inherit --context inherit` |

单租户多项目仍要提供项目菜单，省去单独的租户选择。多租户各有一个项目时也要支持跨租户选择。多租户多项目时先按租户分组，再按项目勾选当前值。已有两级控件可沿用，切租户后必须重新解析项目。全局目录发起安装等项目操作时，在提交前明确目标项目和权限。

## 用户菜单与主题

优先检查 `user-account-01` 的 `UserAccount`（内部使用 `SidebarAccountMenu`）和当前安装的公开类型。已登录侧栏的 `SidebarFooter` 使用头像、姓名、邮箱。项目角色跟随项目展示。折叠侧栏使用 compact，手机抽屉显示完整信息。顶栏用 `TopNavActions` 中的 compact 账户，菜单向下打开。每个可见外壳只保留一个可用账户入口。

账户行应贴近侧栏底边。让 SidebarContent 占满剩余高度并独立滚动，SidebarFooter 保留组件默认内边距（当前为 p-3）。展开、折叠、短窗口和手机抽屉都要核对实际间距和头像点击区域。开发浮标遮挡时调整预览环境，避免为浮标给产品布局添加底部留白。

**浅色、深色、跟随系统统一放在用户设置下拉菜单的「主题」子菜单。** 使用已有 `theme` 与 `onThemeChange`，接到同一 ThemeProvider。保留 system 这个偏好值，避免把它当成本次解析出的 light 或 dark。不要在产品导航、顶栏、页头、项目设置再加太阳/月亮按钮或平行的主题选项。已有外壳在本次范围外时沿用并报告冲突。仅当用户明确指定其他入口时调整。

```tsx
// 用当前项目已安装的导出与别名。回调由会话层提供。
const { theme, setTheme } = useThemeContext()
const account = (
  <UserAccount
    user={{ name: user.name, email: user.email, avatar }}
    compact={inTopNav || (collapsed && !isMobile)}
    menuSide={inTopNav ? "bottom" : undefined}
    theme={theme}
    onThemeChange={setTheme}
    onOpenSettings={openPersonalSettings}
    onSignOut={signOut}
  />
)
```

复用已安装的 ResourceWorkspaceShell、ResourceListPage、ResourceDetailPage 时传 `account={{ user, theme, onThemeChange: setTheme, onSignOut: signOut }}`，不要重复挂载账户。项目使用 workspaces、workspaceId、onWorkspaceChange。同一层级可以传 `scopeKind="tenant"` 绑定租户。每项 avatar 优先，缺图显示名称缩写。多租户下的项目分组用项目现有的授权选择器。独立列表和详情在路径栏自带收展按钮。直接用 ResourceWorkspaceShell 且页面已有路径时，设置 pageHasSidebarTrigger 并在路径栏渲染 ResourceWorkspaceTrigger。手机通过该按钮打开抽屉。

旧版折叠头像可能只会展开侧栏。先核对类型并实测，缺少切换能力时沿用宿主的授权菜单并用嵌入详情。顶栏外壳已有 PageBody 时，优先选可替换完整主区的入口，避免嵌套 PageLayout。

个人设置和项目设置各有自己的权限与目的地。无对应能力就省去可选回调。语言需要 locale、选项、切换回调一起提供。退出登录等待会话失效、隔离缓存并清理敏感页面后导航，失败时保留错误反馈、允许重试并防止重复提交。只在明确的 Demo 中使用模拟账户和本地回调。

## 租户与项目

优先复用项目的授权选择器。需要自定义分组时，由业务层提供租户、项目和授权数据。只有静态信息时用 SidebarIdentityRow，交互入口用 DropdownTrigger 与 `SidebarIdentityRow as="button" trailingPlacement="edge"`，显示项目名、租户和角色，提供菜单名、当前项、键盘操作和焦点返回。

侧栏有租户或项目切换器时，`SidebarHeader` 只放这一项身份。展开和手机抽屉显示完整身份行，去掉额外的产品 Logo、产品名称及其占位。折叠到图标栏时，原位保留同一菜单，用当前租户或项目自己的头像作为可点击按钮。优先使用实体图片，缺图用该实体的 `SidebarIdentityAvatar` 缩写。用可访问名称说明切换操作和当前对象，切换后同步更新。保留组件默认内边距，页头不重复放切换器。没有入口且头部为空时移除空容器。独立广场顶栏和登录页沿用各自的品牌规则。

- 只展示获授权的租户和项目。使用稳定的 tenantId、workspaceId 与受控回调，显示名不参与查找。只做单租户时可沿用 workspaceId 和 onWorkspaceChange。权限来自真实授权信息。
- 切换时同时提交有效的 ID 对。优先保留当前有效项目，其次选新租户内可用项目。空授权提供空态，禁止回落到不可访问数据。重复选择当前项无副作用。
- 请求、缓存与持久化偏好按账户和实际数据范围隔离。取消旧请求或丢弃迟到响应，阻止旧写入结果落到新项目。进行中的写入和未保存表单按产品策略处理。清理或按项目隔离选择、分页、过滤、抽屉、草稿和编辑状态。
- 切换后重算菜单、页签、创建和编辑权限，并检查直接访问、浏览器后退与当前详情的归属。目标不可用时返回有权限的列表并提示。授权校验沿用已有服务端边界。主题属于用户偏好，保持跨项目一致。

## 验收

在桌面展开、折叠和手机抽屉检查当前身份及入口位置。用键盘和鼠标从折叠头像切换，核对头像、可访问名称、菜单选中项和页面数据都属于新范围。打开用户菜单，展开主题，逐项切换并核对选中态、根主题、弹层与跨页一致性，最后恢复原偏好。验证相同项目 ID 不同租户、只读成员、无权限直达、退出与失败恢复。用可控测试数据制造异步迟到和空授权。按[布局验收](layout-acceptance.md)附上实际覆盖和未验证项。
