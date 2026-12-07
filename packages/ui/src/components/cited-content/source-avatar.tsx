"use client";

import { Avatar, AvatarFallback } from "#components/avatar";
import type { CitationSource } from "./types";

export function CitationSourceAvatar({ source }: { source: Pick<CitationSource, "name" | "initials" | "tone"> }) {
  return <Avatar size="sm" shape="rounded" aria-hidden="true">
    <AvatarFallback className={source.tone === "success" ? "bg-success-surface text-fg-success" : undefined}>{source.initials ?? source.name.slice(0, 2)}</AvatarFallback>
  </Avatar>;
}
