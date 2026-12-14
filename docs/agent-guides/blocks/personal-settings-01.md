---
schema_version: 1
name: personal-settings-01
kind: block
status: stable
typecheck_examples: true
locale: zh-CN
summary: 覆盖模型服务、API 密钥、访问凭证、个人资料与用量概览的多视图个人设置工作台模板。
registry_import: "@/components/blocks/personal-settings-01"
source: packages/blocks/src/application/personal-settings-01/personal-settings.tsx
registry: packages/blocks/registry.json
related:
  - app-shell
  - sidebar
  - page-layout
  - card
  - field
  - input-copy
  - button
---

# Personal Settings 01

## 版式母版与跨业务设计改写（Visual Archetype & Adaptation）

- **所属页面母版**：**分组导航设置中心（Categorized Settings Workspace Archetype）**。
- **空间与呼吸感法则**：
  - 多分区设置使用 `PageLayout size="full"`，`PageSidebar` 与 `PageContent` 直接并列。在正文内限制表单宽度，密集表格按任务使用可用空间。单独的短表单可以使用 `PageLayout size="md"`。
  - **卡片分组与就地保存**：每个设置小节按职责封装为语义清晰的 `Card` 或 `border-hairline` 分组，每个独立配置卡的更改操作就近放置在卡片底栏或右侧，危险操作（如吊销密钥、删除账号）单独置于页面最底部。

## Use when

- 构建 SaaS 产品的“个人设置 / 团队空间设置 / 开发者凭证与 API Key 管理中心”。

## Do not use when

- 仅需切换跟随系统、浅色或深色时，使用 `user-account-01` 的主题子菜单。宿主已有账户入口时沿用同一份偏好，接入模板时避免重复展示示例主题控件。

## 直接安装与集成契约

```bash
npx zeron-ui add personal-settings-01
```

- 该模板包含多视图演示数据（`readiness: "demo-only"` / 原型工作台），在生产项目中落地时，按业务实际开放的设置模块裁剪左侧分类，并将密钥生成、复制（`InputCopy`）与资料保存对接至真实后端接口。

## 工作区集成示例

```tsx
import { PersonalSettings, type PersonalSettingsProps } from "@zeron/blocks/personal-settings-01";

export function AccountSettings(props: Pick<PersonalSettingsProps, "data" | "actions" | "view" | "onViewChange">) {
  return <PersonalSettings {...props} defaultView="keys" />;
}
```
