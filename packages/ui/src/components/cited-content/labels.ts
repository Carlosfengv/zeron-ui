import type { CitationLabels } from "./types";

export const citationEnLabels: CitationLabels = {
  sources: "Sources", citation: (number, name) => `Source ${number}: ${name}`,
  close: "Close quote", openSource: "Open source", copyQuote: "Copy quote",
  copied: "Quote copied", copyFailed: "Couldn't copy. Select the quote and copy it manually.",
};
export const citationZhLabels: CitationLabels = {
  sources: "来源", citation: (number, name) => `来源 ${number}：${name}`,
  close: "关闭引文", openSource: "打开来源", copyQuote: "复制引文",
  copied: "引文已复制", copyFailed: "复制失败，请选中引文手动复制。",
};
