---
schema_version: 1
name: notification-bell
kind: component
status: stable
locale: zh-CN
summary: 顶栏与工作区告警通知入口按钮，支持按最高严重级别分色的数字/圆点角标、静音降级与自适应表面抠空描边。
package_import: "@zeron/ui/notification-bell"
registry_import: "@/components/ui/notification-bell"
source: packages/ui/src/components/notification-bell.tsx
registry: packages/ui/registry.json
typecheck_examples: true
related: [counter, badge, popover, top-nav]
---

# NotificationBell

`NotificationBell` 组合 `Button (iconOnly)`、`Bell` 图标与 `Counter (size="xs", variant="strong")`（或语义圆点），用于顶栏、壳层和导航条中的通知与告警入口。

始终只展示最高严重级别对应的 1 个角标（`danger > warning > info > neutral`）；业务层负责将 P0/P1/P2 等领域等级映射到 `status`。组件本身不耦合浮层内容，配合 `PopoverTrigger` 使用，并在必填的 `aria-label` 中合并入口名、数量与最高严重级别。

```tsx
import { NotificationBell } from "@zeron/ui/notification-bell";
import { Popover, PopoverContent, PopoverTrigger } from "@zeron/ui/popover";

export function HeaderAlerts() {
  return (
    <Popover>
      <PopoverTrigger
        render={
          <NotificationBell
            count={3}
            status="danger"
            variant="tertiary"
            aria-label="监控告警，3 条严重告警"
          />
        }
      />
      <PopoverContent align="end" className="w-72 p-3">
        告警详情列表
      </PopoverContent>
    </Popover>
  );
}
```
