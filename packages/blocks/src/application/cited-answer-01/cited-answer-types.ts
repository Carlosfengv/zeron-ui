import type { CitationSource, CitationQuotePart, CitedContentSentence } from "@zeron/ui/cited-content";

export interface CitedAnswerQuotePart extends CitationQuotePart {
  text: string;
}

export interface CitedAnswerSource extends CitationSource {
  id: string;
  name: string;
  initials: string;
  tone?: "neutral" | "success";
  domain: string;
  /** ISO calendar date, displayed in the host locale. */
  publishedAt: string;
  title: string;
  /** Optional public source URL. Demo sources deliberately omit this. */
  href?: string;
  /** Non-finite and negative values count as zero; fractional pages round down. */
  pagesRead: number;
  quote: CitedAnswerQuotePart[];
}

export interface CitedAnswerSentence extends CitedContentSentence {
  id: string;
  text: string;
  sourceIds: string[];
}

export interface CitedAnswerData {
  sources: CitedAnswerSource[];
  paragraphs: { id: string; sentences: CitedAnswerSentence[] }[];
}

export interface CitedAnswerLabels {
  title: string;
  sources: string;
  summary: (sources: number, pages: number) => string;
  coverage: (cited: number, total: number) => string;
  citedIn: (name: string, count: number) => string;
  quoteFrom: (name: string) => string;
  citation: (number: number, name: string) => string;
  close: string;
  openSource: string;
  copyQuote: string;
  copied: string;
  copyFailed: string;
  followUp: string;
  empty: string;
}

export interface CitedAnswerProps {
  data: CitedAnswerData;
  /** Formats publication dates; invalid language tags fall back to en-US. */
  locale?: string;
  labels?: Partial<CitedAnswerLabels>;
  onOpenSource?: (source: CitedAnswerSource) => void;
  onFollowUp?: (source: CitedAnswerSource | null) => void;
  className?: string;
}
