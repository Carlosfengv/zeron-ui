import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";
import type { useRender } from "@base-ui/react/use-render";

export interface CitationQuotePart {
  text: string;
  highlighted?: boolean;
}

/** A source record, independent of answer paragraphs, coverage or retrieval metrics. */
export interface CitationSource {
  id: string;
  name: string;
  initials?: string;
  tone?: "neutral" | "success";
  title?: string;
  domain?: string;
  publishedAt?: string;
  href?: string;
  quote?: readonly CitationQuotePart[];
}

export interface CitationLabels {
  sources: string;
  citation: (number: number, name: string) => string;
  close: string;
  openSource: string;
  copyQuote: string;
  copied: string;
  copyFailed: string;
}

export interface CitationProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "type" | "aria-label"> {
  number: number;
  label: string;
  active?: boolean;
}

export interface SourcePreviewProps<TSource extends CitationSource = CitationSource> extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Keep the last source while open=false to retain its closing animation. */
  source: TSource | null;
  number?: number;
  open: boolean;
  onClose: () => void;
  onOpenSource?: (source: TSource) => void;
  labels?: Partial<CitationLabels>;
  locale?: string;
}

export interface CitedContentSentence {
  id: string;
  text: string;
  sourceIds: readonly string[];
}

export interface CitedContentParagraph {
  id: string;
  sentences: readonly CitedContentSentence[];
}

export interface CitedContentLabels extends CitationLabels {
  empty: string;
}

/** Ready-made parts share one interaction owner; customize layout without reimplementing selection. */
export interface CitedContentRenderState<TSource extends CitationSource = CitationSource> {
  body: ReactNode;
  preview: ReactNode;
  sourceList: ReactNode;
  selectedSource: TSource | null;
  activeSource: TSource | null;
  highlighting: boolean;
}

export interface CitedContentProps<TSource extends CitationSource = CitationSource> extends Omit<useRender.ComponentProps<"div">, "children"> {
  sources: readonly TSource[];
  paragraphs: readonly CitedContentParagraph[];
  defaultSelectedId?: string;
  onOpenSource?: (source: TSource) => void;
  labels?: Partial<CitedContentLabels>;
  locale?: string;
  /** Optional layout for the body, preview and source navigation, e.g. a block's summary/footer. */
  children?: (state: CitedContentRenderState<TSource>) => ReactNode;
}
