---
schema_version: 1
name: counter
kind: component
status: stable
locale: zh-CN
summary: 紧凑数字计数器原语，内置等宽数字、上限截断、五态语义色与随宿主自适应的继承变体。
package_import: "@zeron/ui/counter"
registry_import: "@/components/ui/counter"
source: packages/ui/src/components/counter.tsx
registry: packages/ui/registry.json
typecheck_examples: true
related: [badge, notification-bell, tabs]
---

# Counter

`Counter` 专门承载聚合数量，与表达分类/状态文本的 `Badge` 分工明确。内置 `tabular-nums` 等宽数字、单数字正圆/多数字胶囊几何、`max = 99`（`99+`）截断与 `value <= 0` 默认隐藏。

`status` 直接复用 `BadgeStatus`（`danger`、`warning`、`success`、`info`、`neutral`），优先于 `tone`。中性场景使用 `tone="muted"`；嵌入带选中态背景的控件（如 `Tabs`、`Button`）时使用 `tone="inherit"`，由 `currentColor` 自动计算半透明背景，无需覆写内部颜色。

```tsx
import { Counter } from "@zeron/ui/counter";

export function AlertCounters() {
  return (
    <div className="flex items-center gap-2">
      <Counter value={3} status="danger" variant="strong" />
      <Counter value={12} status="warning" />
      <Counter value={128} max={99} />
      <Counter value={42} variant="plain" tone="brand" />
    </div>
  );
}
```
