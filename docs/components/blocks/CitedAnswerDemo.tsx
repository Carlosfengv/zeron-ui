"use client";

import { useId, useState } from "react";
import { useLocale } from "next-intl";
import { CitedAnswer, createCitedAnswerDemoData, citedAnswerZhLabels, type CitedAnswerSource } from "@zeron/blocks/cited-answer-01";
import { Button } from "@zeron/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@zeron/ui/dialog";
import { Input } from "@zeron/ui/input";
import { Field, FieldLabel } from "@zeron/ui/field";

export function CitedAnswerDemo() {
  const locale = useLocale();
  const zh = locale.startsWith("zh");
  const questionId = useId();
  const [data] = useState(createCitedAnswerDemoData);
  const [source, setSource] = useState<CitedAnswerSource | null>(null);
  const [followUp, setFollowUp] = useState<{ source: CitedAnswerSource | null } | null>(null);
  const [question, setQuestion] = useState("");
  const [feedback, setFeedback] = useState("");

  return <div className="flex h-full min-h-0 w-full flex-col overflow-auto bg-surface-base p-4 sm:p-8">
    <div className="m-auto w-full max-w-md shrink-0 space-y-3">
      <CitedAnswer data={data} locale={locale} labels={zh ? citedAnswerZhLabels : undefined} onOpenSource={setSource}
        onFollowUp={(selected) => { setFollowUp({ source: selected }); setFeedback(""); }} />
      {followUp && <form className="space-y-2 rounded-xl bg-surface-floating p-3" onSubmit={(event) => {
        event.preventDefault();
        if (!question.trim()) return;
        setFeedback(zh ? `已记录追问：“${question.trim()}”。此演示未连接模型服务。` : `Follow-up saved: “${question.trim()}”. This demo is not connected to a model.`);
        setQuestion("");
      }}>
        <Field>
          <FieldLabel htmlFor={questionId}>{followUp.source
            ? zh ? `关于 ${followUp.source.name} 的追问` : `Follow up about ${followUp.source.name}`
            : zh ? "继续追问这条回答" : "Ask about this answer"}</FieldLabel>
          <Input id={questionId} value={question} onChange={(event) => setQuestion(event.target.value)} placeholder={zh ? "输入你的问题…" : "Ask a question…"} />
        </Field>
        <div className="flex justify-end"><Button type="submit" size="sm" disabled={!question.trim()}>{zh ? "提交追问" : "Submit follow-up"}</Button></div>
      </form>}
      {feedback && <p role="status" className="px-2 text-label text-fg-muted">{feedback}</p>}
      <p className="px-2 text-center text-label text-fg-subtle">{zh ? "虚构来源与示例数据 · 悬停高亮关联句，点击展开引文" : "Fictional sources · hover to highlight claims, click to expand a quote"}</p>
    </div>
    <Dialog open={!!source} onOpenChange={(open) => { if (!open) setSource(null); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{source?.title}</DialogTitle>
          <DialogDescription>{zh ? "本地演示来源，内容与性能数字均为示例。" : "Local demo source. Content and performance figures are illustrative."}</DialogDescription>
        </DialogHeader>
        <p className="text-label text-fg-subtle">{source?.name} · {source?.domain} · {source?.publishedAt}</p>
        <blockquote className="mt-3 border-l-2 border-border pl-3 text-body text-fg-muted">{source?.quote.map((part) => part.text).join("")}</blockquote>
      </DialogContent>
    </Dialog>
  </div>;
}
