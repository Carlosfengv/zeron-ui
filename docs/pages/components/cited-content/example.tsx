"use client";

import { useId, useRef, useState } from "react";
import { useLocale } from "next-intl";
import {
  Citation, CitedContent, Sources, SourcePreview, citationEnLabels, citationZhLabels,
  type CitationSource, type CitedContentParagraph,
} from "@zeron/ui/cited-content";
import { ChatMessage } from "@zeron/ui/chat-message";
import { Button } from "@zeron/ui/button";

function records(zh: boolean) {
  const sources: CitationSource[] = [
    { id: "guide", name: zh ? "缓存指南" : "Caching guide", initials: "CG", domain: "guide.example", title: zh ? "稳定的提示词前缀" : "Stable prompt prefixes", quote: [{ text: zh ? "将稳定内容置于前面，" : "Place stable content first, " }, { text: zh ? "保持提示词前缀一致。" : "keeping prompt prefixes consistent.", highlighted: true }] },
    { id: "notes", name: zh ? "实现笔记" : "Implementation notes", initials: "IN", domain: "notes.example", title: zh ? "按需追加内容" : "Append content when needed", quote: [{ text: zh ? "将变化内容放在稳定前缀之后。" : "Append changing content after the stable prefix." }] },
  ];
  const paragraphs: CitedContentParagraph[] = [{ id: "brief", sentences: [
    { id: "stable", text: zh ? "保持稳定的提示词前缀，便于重复使用。" : "Keep a stable prompt prefix for reuse.", sourceIds: ["guide"] },
    { id: "append", text: zh ? "将变化内容按需追加到后面。" : "Append changing content afterwards.", sourceIds: ["notes", "guide"] },
    { id: "plain", text: zh ? "这句话没有关联来源。" : "This sentence has no linked source.", sourceIds: [] },
  ] }];
  return { sources, paragraphs };
}

export function CitedContentExample() {
  const locale = useLocale();
  const zh = locale.startsWith("zh");
  const [empty, setEmpty] = useState(false);
  const [notice, setNotice] = useState("");
  const data = records(zh);
  return <div className="w-full min-w-0 max-w-xl space-y-4">
    <div className="flex flex-wrap gap-2">
      <Button variant="tertiary" size="sm" onClick={() => { setEmpty(true); setNotice(""); }}>{zh ? "清空示例" : "Clear example"}</Button>
      <Button variant="ghost" size="sm" onClick={() => { setEmpty(false); setNotice(""); }}>{zh ? "重置示例" : "Reset example"}</Button>
    </div>
    <CitedContent sources={empty ? [] : data.sources} paragraphs={empty ? [] : data.paragraphs} locale={locale}
      onOpenSource={(source) => setNotice(zh ? `本地示例来源：${source.name}` : `Local example source: ${source.name}`)} />
    <p role="status" className="text-label text-fg-subtle">{notice || (zh ? "虚构来源示例，不执行检索或生成。" : "Fictional sources; no retrieval or generation.")}</p>
  </div>;
}

export function CitedContentMessageExample() {
  const locale = useLocale();
  const zh = locale.startsWith("zh");
  return <ChatMessage from="assistant"><CitedContent {...records(zh)} locale={locale} defaultSelectedId="guide">
    {({ body, preview, sourceList, selectedSource }) => <div className="space-y-3">
      {body}{sourceList}{preview}
      <p className="text-label text-fg-subtle">{selectedSource ? (zh ? `已展开：${selectedSource.name}` : `Expanded: ${selectedSource.name}`) : (zh ? "选择来源查看引文。" : "Select a source to inspect its quote.")}</p>
    </div>}
  </CitedContent></ChatMessage>;
}

export function CitationPartsExample() {
  const locale = useLocale();
  const zh = locale.startsWith("zh");
  const labels = zh ? citationZhLabels : citationEnLabels;
  const { sources, paragraphs } = records(zh);
  const firstSource = sources[0];
  const previewId = useId();
  const citationRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLButtonElement>(null);
  const [source, setSource] = useState(firstSource);
  const [open, setOpen] = useState(true);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const expandedId = open ? source.id : null;

  function select(next: CitationSource, button: HTMLButtonElement) {
    openerRef.current = button;
    setSource(next);
    setOpen(expandedId !== next.id);
    setNotice("");
  }

  function close() {
    setOpen(false);
    const opener = openerRef.current ?? citationRef.current;
    opener?.focus();
  }

  return <div className="w-full min-w-0 max-w-xl space-y-3">
    <p className="text-body text-fg-muted">
      {paragraphs[0].sentences[0].text}{" "}
      <Citation ref={citationRef} number={1} label={labels.citation(1, firstSource.name)}
        active={expandedId === firstSource.id} aria-expanded={expandedId === firstSource.id}
        aria-controls={previewId} onClick={(event) => select(firstSource, event.currentTarget)} />
    </p>
    <Sources sources={sources} labels={labels} previewId={previewId} expandedId={expandedId}
      activeId={hoveredId ?? focusedId ?? expandedId}
      onHoverChange={setHoveredId} onFocusChange={setFocusedId}
      onSelect={(item, event) => select(item, event.currentTarget)} />
    <SourcePreview id={previewId} source={source} number={sources.findIndex((item) => item.id === source.id) + 1}
      open={open} locale={locale} labels={labels} onClose={close}
      onOpenSource={(item) => setNotice((zh ? "本地示例来源 " : "Local example source ") + item.name)} />
    <p role="status" className="text-label text-fg-subtle">{notice}</p>
  </div>;
}
