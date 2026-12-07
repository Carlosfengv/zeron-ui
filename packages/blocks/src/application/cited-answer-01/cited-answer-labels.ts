import type { CitedAnswerLabels } from "./cited-answer-types";

export const citedAnswerEnglishLabels: CitedAnswerLabels = {
  title: "Cited answer", sources: "Sources",
  summary: (sources, pages) => `${sources} ${sources === 1 ? "source" : "sources"} · ${pages} ${pages === 1 ? "page" : "pages"} read`,
  coverage: (cited, total) => `${cited} of ${total} sentences backed by a source`,
  citedIn: (name, count) => `${name} · cited in ${count} ${count === 1 ? "sentence" : "sentences"}`,
  quoteFrom: (name) => `Quote from ${name}`,
  citation: (number, name) => `Source ${number}: ${name}`,
  close: "Close quote", openSource: "Open source", copyQuote: "Copy quote",
  copied: "Quote copied", copyFailed: "Couldn't copy. Select the quote and copy it manually.",
  followUp: "Follow up", empty: "No answer yet.",
};

export const citedAnswerZhLabels: CitedAnswerLabels = {
  title: "引用回答", sources: "来源",
  summary: (sources, pages) => `${sources} 个来源 · 已阅读 ${pages} 页`,
  coverage: (cited, total) => `${total} 句话中有 ${cited} 句附有来源`,
  citedIn: (name, count) => `${name} · 被 ${count} 句话引用`,
  quoteFrom: (name) => `引自 ${name}`,
  citation: (number, name) => `来源 ${number}：${name}`,
  close: "关闭引文", openSource: "打开来源", copyQuote: "复制引文",
  copied: "引文已复制", copyFailed: "复制失败，请选中引文手动复制。",
  followUp: "继续追问", empty: "暂无回答。",
};
