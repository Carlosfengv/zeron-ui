import { getBlockPreviewSource } from "@docs/lib/block-preview-sources.generated";
import { CitedAnswerBlockDocClient } from "./CitedAnswerBlockDocClient";

export default function CitedAnswerBlockDoc() {
  return <CitedAnswerBlockDocClient code={getBlockPreviewSource("cited-answer-01")} />;
}
