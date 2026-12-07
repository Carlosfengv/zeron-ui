import type { CitedAnswerData } from "./cited-answer-types";

/** Fictional publications and illustrative performance figures, not research claims. */
export function createCitedAnswerDemoData(): CitedAnswerData {
  return {
    sources: [
      {
        id: "tokenwise", name: "Tokenwise", initials: "T", tone: "neutral",
        domain: "tokenwise.example", publishedAt: "2026-09-18", pagesRead: 5,
        title: "Prompt caching, explained: what gets stored and for how long",
        quote: [
          { text: "A cached prefix is " }, { text: "read instead of recomputed", highlighted: true },
          { text: ". On prompts over 10,000 tokens this " }, { text: "cut time to first token by up to 80%", highlighted: true },
          { text: " in our tests, and cached input is billed at a fraction of the normal rate." },
        ],
      },
      {
        id: "latency-notes", name: "Latency Notes", initials: "L", tone: "success",
        domain: "latencynotes.example", publishedAt: "2026-08-02", pagesRead: 4,
        title: "Designing cache-friendly prompts",
        quote: [
          { text: "Keep the stable part — system prompt, tool definitions, long documents — " },
          { text: "at the very start", highlighted: true }, { text: ", and put " },
          { text: "anything that changes per request after it", highlighted: true },
          { text: ". A single changed character early on " }, { text: "invalidates everything behind it", highlighted: true }, { text: "." },
        ],
      },
      {
        id: "inference-weekly", name: "Inference Weekly", initials: "I", tone: "success",
        domain: "inferenceweekly.example", publishedAt: "2026-09-05", pagesRead: 3,
        title: "A semantic cache for the questions people ask again",
        quote: [
          { text: "Close semantic matches returned a stored answer in " }, { text: "about 40 ms", highlighted: true },
          { text: ". In this production setup, the cache covered " }, { text: "nearly a third of FAQ-style traffic", highlighted: true },
          { text: "; other requests continued to the model." },
        ],
      },
    ],
    paragraphs: [
      { id: "prompt-cache", sentences: [
        { id: "reuse-prefix", text: "The biggest win is prompt caching: the provider reuses the processed start of your prompt, so a long system prompt isn't recomputed on every call.", sourceIds: ["tokenwise"] },
        { id: "first-token", text: "On prompts over 10K tokens that can cut time to first token by up to 80%.", sourceIds: ["tokenwise"] },
        { id: "stable-start", text: "It only works while that start stays identical, so put the system prompt, tools and long documents first and anything that changes per request last.", sourceIds: ["latency-notes", "tokenwise"] },
      ] },
      { id: "semantic-cache", sentences: [
        { id: "stored-answer", text: "For repeated questions, add a semantic cache in front of the model: close matches get a stored answer in about 40 ms,", sourceIds: ["inference-weekly"] },
        { id: "cache-coverage", text: "which covered nearly a third of FAQ-style traffic in one production setup.", sourceIds: ["inference-weekly"] },
        { id: "stream-rest", text: "Stream the rest, so people see the first words while the answer is still being written.", sourceIds: [] },
      ] },
    ],
  };
}
