---
schema_version: 1
name: cited-content
kind: component
status: stable
locale: zh-CN
summary: 正文引用、来源导航、原文预览与可独立使用的受控子组件。
package_import: "@zeron/ui/cited-content"
registry_import: "@/components/ui/cited-content"
source: packages/ui/src/components/cited-content.tsx
types: packages/ui/src/components/cited-content/types.ts
registry: packages/ui/registry.json
typecheck_examples: true
related: [chat-message, cited-answer-01, avatar, badge, button]
---

# CitedContent

安装 `npx zeron-ui add cited-content`。从 `@zeron/ui/cited-content` 或 Registry 路径 `@/components/ui/cited-content` 导入联动组件及它的子组件。

```tsx
import { CitedContent } from "@zeron/ui/cited-content";
export function CitedText() {
  return <CitedContent locale="zh-CN"
    sources={[{ id: "guide", name: "缓存指南", quote: [{ text: "保持稳定前缀。" }] }]}
    paragraphs={[{ id: "answer", sentences: [{ id: "one", text: "复用稳定的提示词前缀。", sourceIds: ["guide"] }] }]} />;
}
```

```tsx
import { CitedContent, type CitationSource, type CitedContentProps } from "@zeron/ui/cited-content";
export function MessageContent(props: CitedContentProps<CitationSource>) {
  return <CitedContent {...props}>{({ body, sourceList, preview, selectedSource }) => <div>
    {body}{sourceList}{preview}<p>{selectedSource?.name}</p>
  </div>}</CitedContent>;
}
```

sources 为只读泛型 CitationSource 数组，唯一稳定 id/name 必需；可选 title、domain、publishedAt、href、quote。paragraphs 包含稳定段落 id 和只读 sentences，每句为 id/text/sourceIds。文本按句子渲染，不解析 Markdown 引用语法。编号按来源顺序，重复引用去重、无效引用忽略。回调与 render state 返回原始完整来源对象。

defaultSelectedId 只初始化本地选择。悬停与键盘聚焦来源只改变高亮，不打开引文；点击来源或编号切换选中。关闭与 Escape 收起，焦点返回实际打开按钮；默认展开或打开按钮已移除时回退第一个触发器。只在关闭自身原文时消费 Escape。ID 稳定的数据更新保留选中；来源删除后不再呈现活动引文。收起期间保留上一引文并使用 aria-hidden/inert，复用 SourcePreview 的复制反馈隔离和 HTTP(S) 链接限制。

children 可定制布局，接收 body、preview、sourceList、selectedSource、activeSource、highlighting。各部分只渲染一次并保持在根节点内。render 复用现有根组件，block 使用 render={<Container />} 保留原根节点、surface 与布局，不加额外包装。默认顺序为正文、预览、来源；根节点不创建 surface、会话消息或滚动器。onOpenSource 接收已展开来源，悬停其他来源不改变目标。labels 局部覆盖 CitationLabels 和 empty；locale 默认 en-US，zh 前缀使用中文，也用于日期格式化。

## 子组件

- `Citation` 显示行内编号。调用方传入 `number`、`label`、`active`，并通过按钮的 `aria-controls` 和 `aria-expanded` 关联预览。
- `Sources` 显示来源列表，按输入顺序从 1 编号。`activeId` 控制高亮，`expandedId` 标记已展开的来源，`previewId` 关联预览的 DOM ID。`onHoverChange` 和 `onFocusChange` 分别报告来源 ID 或 `null`。`onSelect` 返回原始记录和按钮事件，关闭时可以用触发按钮恢复焦点。
- `SourcePreview` 由 `source`、`open` 和 `onClose` 控制。`quote` 由文本片段组成，通过 `highlighted` 标记高亮。收起时保留上一次来源以完成动效，隐藏内容使用 `aria-hidden` 和 `inert`。复制会拼接纯文本，`onOpenSource` 优先交由调用方打开来源，直接打开时使用 HTTP(S) 链接。

```tsx
"use client";
import { useId, useRef, useState } from "react";
import { Citation, SourcePreview, citationZhLabels, type CitationSource } from "@zeron/ui/cited-content";

export function QuotedReference({ source }: { source: CitationSource }) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  return <>
    <Citation ref={trigger} number={1} label={citationZhLabels.citation(1, source.name)}
      active={open} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} />
    <SourcePreview id={id} source={source} number={1} open={open} labels={citationZhLabels} locale="zh-CN"
      onClose={() => { setOpen(false); trigger.current?.focus(); }} />
  </>;
}
```

## Cited Answer 区块

`cited-answer-01` 可以单独安装。它使用 CitedContent 提供引用交互，并组合阅读页数、引用覆盖率、来源统计和追问动作。
