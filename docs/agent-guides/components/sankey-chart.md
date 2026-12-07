---
schema_version: 1
name: sankey-chart
kind: component
status: stable
locale: zh-CN
summary: 通用桑基图，支持稳定 ID、多阶段流向、主题色、受控高亮、键盘浏览及可访问数据表。
package_import: "@zeron/ui/sankey-chart"
registry_import: "@/components/ui/sankey-chart"
source: packages/ui/src/components/charts/sankey-chart.tsx
types: packages/ui/src/components/charts/sankey-data.ts
registry: packages/ui/registry.json
related: [chart, chart-primitives]
---

# SankeyChart

通用的 React 图表组件，不包含模型、回复、费用或服务商逻辑。由 Recharts Sankey 管理有向无环图布局，通过 Zeron ChartContainer、ChartTooltipContent、ChartDataTable 和 chartSeriesColor 沿用现有尺寸、提示、字体与配色规范。

```tsx
import { SankeyChart } from "@/components/ui/sankey-chart";

export function FlowExample() {
  return <SankeyChart label="Traffic flow"
    nodes={[{ id: "search", label: "Search", colorIndex: 1 }, { id: "docs", label: "Documentation", colorIndex: 5 }]}
    links={[{ id: "search-docs", source: "search", target: "docs", value: 420 }]} />;
}
```

nodes 使用唯一字符串 id、label，可选 description、colorIndex 和 color。links 使用唯一 id、source/target 节点 ID 与有限非负 value；不依赖节点数组位置。负数、非有限值、重复 ID、悬空引用、自连接和正值环在渲染前报错，避免布局递归。零连接及孤立节点省略。节点值为流入/流出和的较大值，组件不补造流量，不约束中间阶段守恒；宿主负责数据含义。更新 nodes/links 时传新数组。

默认颜色按稳定 ID 选择图表色，colorIndex 指定 1–7 色槽，color 优先并建议传现有主题变量。linkStyle=gradient/solid，渐变采用 userSpaceOnUse 避免水平路径消失。description 为默认次要标签；renderNodeLabel 可替换标签内容，不能引入交互控件。完整标签通过 title、朗读和数据表提供。

height/minWidth/labelWidth 默认 440/540/144，nodeWidth/nodePadding 默认 6/32。多阶段或密集节点自动扩展最小尺寸，窄容器仅图表区域横向滚动；宿主负责页面滚动。自定义长标签应适当增加标签宽度与节点间距。图表只有一个 Tab 焦点，方向键/Home/End 浏览节点，Escape 或失焦清除高亮。onActiveNodeChange 返回 ID/null，activeNodeId 支持受控，省略使用内部状态。无效 ID 不高亮。

showDataTable 默认 true，完整正值连线通过来源/去向/数值表访问。label 为必须的可访问标题，description 为可选说明。默认数字格式最多保留 15 位有效数字，避免小额正值被显示为零；需要特定精度或单位时传 formatValue。locale 默认 en-US，无效值回退。labels 覆盖空态、错误、列名、展开提示及键盘说明；导出中英文默认对象。空数据展示空态，无效数据不调用布局。宿主提供加载和重试 UI。

自动路由组合继续使用 AutoRoutingChart 进行业务适配：分类/模型 ID 加命名空间，选择原始或自动流向，将回复和费用格式化为标签；其余几何、提示、配色和键盘能力来自本组件。
