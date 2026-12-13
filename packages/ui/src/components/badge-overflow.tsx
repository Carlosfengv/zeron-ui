"use client";

import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import * as React from "react";
import { useComposedRefs } from "#system/compose-refs";
import { cn } from "#system/utils";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "#components/popover";
import { useIsomorphicLayoutEffect } from "#hooks/use-isomorphic-layout-effect";

interface GetBadgeLabel<T> {
  /** Returns the text label used for rendering, measuring, and default keys. */
  getBadgeLabel: (item: T) => string;
}

type BadgeOverflowElement = HTMLDivElement;

type BadgeOverflowProps<T = string> = Omit<
  useRender.ComponentProps<"div">,
  "children"
> &
  (T extends object ? GetBadgeLabel<T> : Partial<GetBadgeLabel<T>>) & {
    /** Ordered items to fit into the available lines. */
    items: T[];
    /** Change this key when only the hidden badges' presentation changes. */
    measurementKey?: React.Key;
    labels?: {
      showAll?: (total: number, hidden: number) => string;
      list?: string;
    };
    /** Maximum number of visible badge rows. */
    lineCount?: number;
    /** Returns a stable React key. Labels are used by default. */
    getBadgeKey?: (item: T, label: string) => React.Key;
    /** Renders each visible badge. */
    renderBadge: (item: T, label: string) => React.ReactNode;
    /** Renders the final hidden-count badge. */
    renderOverflow?: (count: number) => React.ReactNode;
  };

// Fit the full sequence first. Only reserve the counter if there is overflow.
function countVisible(widths: number[], limit: number, gap: number, lines: number, counter: number) {
  let line = 1;
  let start = 0;
  let used = 0;
  let count = 0;
  for (const width of widths) {
    if (width > limit) break;
    if (count > start && used + gap + width > limit) {
      if (line === lines) break;
      line++;
      start = count;
      used = 0;
    }
    used += (count === start ? 0 : gap) + width;
    count++;
  }
  if (count < widths.length && line === lines) {
    while (count > start && used + gap + counter > limit) {
      used -= widths[--count] + gap;
    }
  }
  return count;
}

function BadgeOverflow<T = string>(props: BadgeOverflowProps<T>) {
  const {
    items,
    measurementKey,
    labels,
    getBadgeLabel: getBadgeLabelProp,
    getBadgeKey: getBadgeKeyProp,
    lineCount: lineCountProp = 1,
    render,
    renderBadge,
    renderOverflow,
    className,
    style,
    ref,
    ...rootProps
  } = props;
  const lineCount = Math.max(1, Math.floor(lineCountProp));

  const badges = items.map<{ item: T; label: string; key: React.Key }>((item) => {
    if (typeof item === "object" && item !== null && !getBadgeLabelProp) {
      throw new Error("`getBadgeLabel` is required when using an array of objects");
    }
    const label = getBadgeLabelProp ? getBadgeLabelProp(item) : String(item);
    const key = getBadgeKeyProp ? getBadgeKeyProp(item, label) : label;
    return { item, label, key };
  });

  const rootRef = React.useRef<BadgeOverflowElement | null>(null);
  const measureRef = React.useRef<HTMLDivElement | null>(null);
  const composedRef = useComposedRefs(ref, rootRef);
  const [containerWidth, setContainerWidth] = React.useState(0);
  const [badgeGap, setBadgeGap] = React.useState(4);
  // Inline callbacks frequently change identity without changing the rendered badges.
  const signature = JSON.stringify([
    measurementKey == null ? null : String(measurementKey),
    badges.map(({ key, label }) => [String(key), label]),
  ]);
  const [measurement, setMeasurement] = React.useState<{
    signature: string | null;
    widths: number[];
    counter: number;
  }>();
  const needsMeasurement = measurement?.signature !== signature;
  const visibleCount = !measurement
    ? Math.min(items.length, lineCount * 3 - (lineCount > 1 ? 1 : 0))
    : !containerWidth || measurement.widths.length !== items.length
      ? items.length
      : countVisible(measurement.widths, containerWidth, badgeGap, lineCount, measurement.counter);
  const hiddenCount = measurement ? items.length - visibleCount : 0;

  useIsomorphicLayoutEffect(() => {
    const children = measureRef.current?.children;
    if (!needsMeasurement || !children) return;
    setMeasurement({
      signature,
      widths: Array.from({ length: items.length }, (_, i) => (children[i] as HTMLElement)?.offsetWidth ?? 0),
      counter: (children[items.length] as HTMLElement)?.offsetWidth ?? 40,
    });
  }, [signature, items.length, needsMeasurement]);

  useIsomorphicLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    function measureContainer() {
      if (!root) return;
      const computed = getComputedStyle(root);
      const columnGap = parseFloat(computed.columnGap);
      const gap = Number.isFinite(columnGap) ? columnGap : parseFloat(computed.gap.split(" ").pop() ?? "");
      const padding = (parseFloat(computed.paddingLeft) || 0) + (parseFloat(computed.paddingRight) || 0);
      setBadgeGap(Number.isFinite(gap) ? gap : 4);
      setContainerWidth(Math.max(0, root.clientWidth - padding));
    }

    measureContainer();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measureContainer);
      return () => window.removeEventListener("resize", measureContainer);
    }
    // Watch actual size changes, including font loads, without keeping measurement copies mounted.
    const sizes = new Map<Element, number>();
    const observer = new ResizeObserver((entries) => {
      let changed = false;
      for (const { target, contentRect } of entries) {
        if (target === root) {
          measureContainer();
        } else {
          if (sizes.has(target) && sizes.get(target) !== contentRect.width) changed = true;
          sizes.set(target, contentRect.width);
        }
      }
      if (changed) setMeasurement((prev) => prev && { ...prev, signature: null });
    });
    observer.observe(root);
    for (const child of Array.from(root.children).slice(0, visibleCount)) observer.observe(child);
    return () => observer.disconnect();
  }, [visibleCount, signature, className, style?.gap, style?.columnGap, style?.padding, style?.paddingLeft, style?.paddingRight]);

  const overflow = (count: number) =>
    renderOverflow ? (
      renderOverflow(count)
    ) : (
      <span className="inline-flex h-badge-sm shrink-0 items-center rounded-lg border border-border px-1.5 text-label font-semibold text-fg-default">
        +{count}
      </span>
    );

  const overflowTrigger = (count: number) => (
    <Popover trigger="hover" hoverDelay={120} closeDelay={160}>
      <PopoverTrigger
        render={
          <button
            type="button"
            aria-label={labels?.showAll?.(items.length, count) ?? `Show all ${items.length} badges (${count} hidden)`}
            className={cn(
              "inline-flex shrink-0 cursor-pointer appearance-none border-0 bg-transparent p-0 text-inherit outline-none",
              "focus-visible:ring-1 focus-visible:ring-focus-ring",
              "rounded-lg"
            )}
          >
            {overflow(count)}
          </button>
        }
      />
      <PopoverContent
        align="center"
        side="bottom"
        sideOffset={6}
        className="w-max max-w-[min(90vw,360px)] p-1"
      >
        <div
          role="list"
          aria-label={labels?.list ?? "All badges"}
          className="flex max-h-[calc(var(--spacing-control-md)*5+0.5rem)] min-w-44 flex-col gap-0.5 overflow-y-auto overscroll-contain"
        >
          {badges.map(({ item, label, key }) => (
            <div
              role="listitem"
              key={key}
              className="flex h-control-lg w-full shrink-0 cursor-default items-center gap-2 rounded-lg px-2.5 text-body text-fg-muted transition-colors duration-fast hover:bg-hover hover:text-fg-default"
            >
              {renderBadge(item, label)}
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );

  const renderItem = ({ item, label, key }: (typeof badges)[number]) => (
    <React.Fragment key={key}>{renderBadge(item, label)}</React.Fragment>
  );
  const children = (
    <>
      {badges.slice(0, visibleCount).map(renderItem)}
      {hiddenCount > 0 && overflowTrigger(hiddenCount)}
    </>
  );

  const element = useRender({
    defaultTagName: "div",
    render,
    props: mergeProps<"div">(
      {
        ref: composedRef,
        className: cn("flex flex-wrap", className),
        style: {
          gap: 4,
          minHeight: !measurement ? 20 * lineCount + badgeGap * (lineCount - 1) : undefined,
          ...style,
        },
        children,
      },
      rootProps
    ),
    state: { slot: "badge-overflow" },
  });

  return (
    <>
      {needsMeasurement && (
        <div
          ref={measureRef}
          data-badge-overflow-measurement=""
          aria-hidden="true"
          inert
          className="pointer-events-none invisible absolute flex flex-wrap"
          style={{ gap: badgeGap }}
        >
          {badges.map(renderItem)}
          {overflow(Math.max(99, items.length))}
        </div>
      )}
      {element}
    </>
  );
}

export { BadgeOverflow };
export type { BadgeOverflowProps };
