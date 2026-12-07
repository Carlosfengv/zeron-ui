---
schema_version: 1
name: cited-answer-01
kind: block
status: stable
locale: zh-CN
summary: 带行内引用、来源预览、原文高亮与引用覆盖率的回答卡片。
package_import: "@zeron/blocks/cited-answer-01"
registry_import: "@/components/blocks/cited-answer-01"
source: packages/blocks/src/application/cited-answer-01/cited-answer.tsx
types: packages/blocks/src/application/cited-answer-01/cited-answer-types.ts
registry: packages/blocks/registry.json
typecheck_examples: true
related: [cited-content, container, avatar, badge, button]
---


CitedContent 统一承接句子、编号、来源与原文的联动，底层复用 Citation、SourcePreview 和 Sources。原有 CitedAnswer、类型、文案、演示工厂与交互 API 保持兼容。统计、阅读页数、Container 和追问保留在 block，独立联动安装 `cited-content`。
# Cited Answer

安装 `npx zeron-ui add cited-answer-01`。适合在已有会话或研究页面中嵌入回答与来源，不增加应用外壳。

```tsx
"use client";
import { CitedAnswer, createCitedAnswerDemoData, citedAnswerZhLabels } from "@zeron/blocks/cited-answer-01";

export function CitedAnswerPreview() {
  return <CitedAnswer data={createCitedAnswerDemoData()} locale="zh-CN" labels={citedAnswerZhLabels} />;
}
```

Registry 消费项目改用 `@/components/blocks/cited-answer-01`。`data.sources` 提供唯一非空 id、name、initials、domain、ISO 日历日期 publishedAt、非负整数 pagesRead、title 与结构化 quote。quote 的 highlighted 片段用于原文高亮；tone 支持 neutral/success。`paragraphs` 提供唯一段落 id，sentences 中每句有唯一 id、text、sourceIds。句子不带尾随空格，组件负责句间分隔。来源编号按 sources 顺序生成，引用顺序按 sourceIds；重复引用只展示一次，无效 sourceId 不显示、不计入覆盖率。来源数、阅读页数、覆盖率与每来源句数均来自原始记录。

来源导航悬停或键盘聚焦仅高亮关联句并淡化无关句子，不展开或替换引文；移出来源标签或失焦后恢复。点击来源、行内引用或按 Enter/Space 才展开对应引文，再次点击同一来源、关闭或 Escape 收起。展开与收起使用现有 moderate/moderate-exit 动效时长过渡网格高度与透明度，系统减少动态效果时立即切换；收起期间保留原文用于退出过渡，同时通过 aria-hidden 和 inert 隔离不可见操作。高亮状态与展开状态独立，悬停其他来源不改变已展开的原文，也不改变打开来源、复制和追问的目标。sourceIds 是句子到来源的多对多关系，不使用易失效的字符偏移。所有来源与引用触发器提供可访问名称和真实的展开状态。

`onOpenSource(source)` 优先由宿主处理打开来源；缺少回调时使用来源的 HTTP(S) href。无有效 href 和回调时禁用打开来源。`onFollowUp(sourceOrNull)` 发出追问意图，缺少回调时隐藏入口。复制写入所有 quote 片段拼接后的纯文本，提供成功和失败反馈。`locale` 格式化日期，labels 可局部覆盖，并提供中英文默认值。

关闭或按 Escape 收起后，焦点返回实际打开引文的来源标签或行内编号；仅在组件关闭自身引文时消费 Escape，已收起时交给宿主处理。复制反馈同时匹配来源 ID 与引文正文，宿主更新同一来源的原文后不会显示旧内容的复制结果。成功提示通过常驻状态区播报，不额外撑高卡片；复制失败提供可见的手动复制提示。

无效的 locale 回退到 en-US；无效或不存在的 ISO 日历日期省略显示，避免日期格式化异常。页数的非有限值与负数按零计算，小数向下取整。回答长单词允许换行，多引用编号组自然换行；过长来源名称截断，并通过可访问名称及 title 保留完整文本。演示表单用 useId 隔离每个实例。

复用 Container、ContainerBody、ContainerFooter、Avatar、AvatarFallback、Badge、Button 以及现有 icon-context。采用现有语义颜色和字体，不新增主题变量或覆盖组件内部选择器。行内引用使用 Button 的 xs 尺寸，来源导航使用 contentSized 公开能力容纳头像与标签。

演示工厂每次返回独立对象：3 个虚构来源、12 页、6 句，其中 5 句有来源。域名使用保留的 .example 后缀，性能数字为说明交互的示例，并非真实测量。文档演示的打开来源为本地弹窗，追问为本地表单；真实检索、生成和来源验证由宿主接入。
