"use client";

import { motion, useReducedMotion } from "motion/react";
import { memo, useMemo } from "react";

/** Full scroll stacks are skipped above this count — single label + instant updates. */
const COMPACT_TICKER_THRESHOLD = 60;

export interface DateTickerProps {
  currentIndex: number;
  labels: string[];
  visible: boolean;
}

// Preserve the independent month animation only for losslessly separable
// labels. A formatter may supply any text, including dates with a year.
function splitLabels(labels: string[]) {
  const prefixes: string[] = [];
  const indices: number[] = [];
  const suffixes: string[] = [];
  for (const label of labels) {
    const parts = /^(\S+) (\d{1,2})$/.exec(label);
    if (!parts) return null;
    if (prefixes.at(-1) !== parts[1]) prefixes.push(parts[1]);
    indices.push(prefixes.length - 1);
    suffixes.push(parts[2]);
  }
  return { prefixes, indices, suffixes };
}

function TickerStack({ labels, index }: { labels: string[]; index: number }) {
  return (
    <div className="h-6 overflow-hidden">
      <motion.div
        className="flex flex-col"
        initial={false}
        animate={{ y: `${-100 * index / labels.length}%` }}
        transition={{ type: "spring", stiffness: 400, damping: 35 }}
      >
        {labels.map((label, i) => (
          <span className="flex h-6 shrink-0 items-center justify-center" key={`${label}::${i}`}>
            {label}
          </span>
        ))}
      </motion.div>
    </div>
  );
}

const AnimatedDate = memo(function AnimatedDate({
  currentIndex,
  labels,
}: Omit<DateTickerProps, "visible">) {
  const parts = useMemo(() => splitLabels(labels), [labels]);
  return (
    <>
      <span className="sr-only">{labels[currentIndex]}</span>
      <div aria-hidden="true" className="flex items-center justify-center gap-1">
        {parts ? (
          <>
            <TickerStack labels={parts.prefixes} index={parts.indices[currentIndex]} />
            <TickerStack labels={parts.suffixes} index={currentIndex} />
          </>
        ) : (
          <TickerStack labels={labels} index={currentIndex} />
        )}
      </div>
    </>
  );
});

export function DateTicker({ currentIndex, labels, visible }: DateTickerProps) {
  const reducedMotion = useReducedMotion();
  if (!visible || labels.length === 0) return null;
  const index = labels[currentIndex] === undefined ? 0 : currentIndex;

  return (
    <div className="overflow-hidden rounded-full bg-inverse-background px-4 py-1 text-fg-on-inverse shadow-floating">
      <div className="flex h-6 items-center justify-center whitespace-nowrap font-medium text-body">
        {reducedMotion || labels.length > COMPACT_TICKER_THRESHOLD ? (
          <span>{labels[index]}</span>
        ) : (
          <AnimatedDate currentIndex={index} labels={labels} />
        )}
      </div>
    </div>
  );
}

DateTicker.displayName = "DateTicker";

export default DateTicker;
