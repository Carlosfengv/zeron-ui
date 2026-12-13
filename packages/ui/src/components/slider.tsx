"use client";

import {
  forwardRef,
  useRef,
  useState,
  useEffect,
  useLayoutEffect,
  useCallback,
  useMemo,
  useId,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import {
  motion,
  useMotionValue,
  useTransform,
  animate,
  AnimatePresence,
  useReducedMotion,
  type MotionValue,
} from "motion/react";
import { Slider as SliderPrimitive } from "@base-ui/react/slider";
import { cn } from "#system/utils";
import { spring } from "#system/springs";
import { Tooltip } from "#components/tooltip";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type SliderValue = number | [number, number];
type ValuePosition = "left" | "right" | "top" | "bottom" | "tooltip";
type SliderColor = "brand" | "nature" | "danger" | "warning";

interface SliderProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "onChange" | "defaultValue"> {
  value: SliderValue;
  onChange: (value: SliderValue) => void;
  /** Ticks uses a slim capsule thumb and a graduated track. */
  variant?: "default" | "ticks";
  /** Visual graduations only; does not change step or the allowed values. Bounded to 2–101. */
  tickCount?: number;
  /** Content at the current thumb, portalled with viewport collision handling. */
  renderTooltip?: (value: number, thumbIndex: number) => ReactNode;
  min?: number;
  max?: number;
  step?: number;
  /**
   * Discrete list of allowed values, e.g. [0.1, 0.5, 0.7, 1.1, 1.3].
   *
   * When set, the thumb snaps only to these values (positioned proportionally
   * along the track) and arrow keys walk the list. `min`/`max` derive from the
   * list's extremes and `step` is ignored.
   */
  steps?: number[];
  showSteps?: boolean;
  showValue?: boolean;
  /** Shows the temporary range between the current value and hovered position. */
  showHoverPreview?: boolean;
  valuePosition?: ValuePosition;
  formatValue?: (v: number) => string;
  label?: string;
  /** Semantic color applied to the filled track and thumb. */
  color?: SliderColor;
  disabled?: boolean;
  trackClassName?: string;
  trackStyle?: CSSProperties;
  fillClassName?: string;
  fillStyle?: CSSProperties;
  hideFill?: boolean;
  thumbColor?: string;
  thumbBorderColor?: string;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const THUMB_SIZE = 20;
const THUMB_SIZE_REST = 16;
const TRACK_BG_HEIGHT = 18;
const DOT_SIZE = 4;
const PIP_SIZE = 5;
// Inset track BG so its rounded-end centers align with thumb centers at min/max
const TRACK_INSET = (THUMB_SIZE - TRACK_BG_HEIGHT) / 2;

const sliderColors: Record<
  SliderColor,
  { fillClassName: string; fill: string; onFill: string }
> = {
  brand: {
    fillClassName: "bg-brand",
    fill: "var(--brand)",
    onFill: "var(--fg-on-brand)",
  },
  nature: {
    fillClassName: "bg-neutral-status-border",
    fill: "var(--neutral-status-border)",
    onFill: "var(--fg-on-inverse)",
  },
  danger: {
    fillClassName: "bg-destructive",
    fill: "var(--destructive)",
    onFill: "var(--fg-on-danger)",
  },
  warning: {
    fillClassName: "bg-warning-border",
    fill: "var(--warning-border)",
    onFill: "var(--fg-on-danger)",
  },
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function valueToPixel(
  v: number,
  min: number,
  max: number,
  trackWidth: number
): number {
  if (max === min) return 0;
  const usable = trackWidth - THUMB_SIZE;
  return ((v - min) / (max - min)) * usable;
}

function nearestStepIndex(v: number, steps: number[]): number {
  let idx = 0;
  for (let i = 1; i < steps.length; i++) {
    if (Math.abs(steps[i] - v) < Math.abs(steps[idx] - v)) idx = i;
  }
  return idx;
}

function pixelToValue(
  px: number,
  min: number,
  max: number,
  step: number,
  trackWidth: number,
  stepValues: number[] | null = null
): number {
  const usable = trackWidth - THUMB_SIZE;
  if (usable <= 0) return min;
  const raw = (px / usable) * (max - min) + min;
  if (stepValues) return stepValues[nearestStepIndex(raw, stepValues)];
  const snapped = Math.round((raw - min) / step) * step + min;
  return Math.max(min, Math.min(max, snapped));
}

function toPrimitiveValue(value: SliderValue): number[] {
  return Array.isArray(value) ? value : [value];
}

// ---------------------------------------------------------------------------
// ValueDisplay (internal)
// ---------------------------------------------------------------------------

interface ValueDisplayProps {
  values: number[];
  editingIndex: number | null;
  onStartEdit: (index: number) => void;
  onCommitEdit: (index: number, v: number) => void;
  onCancelEdit: () => void;
  min: number;
  max: number;
  step: number;
  stepValues: number[] | null;
  formatValue: (v: number) => string;
  label?: string;
  isRange: boolean;
  isInteracting: boolean;
}

function ValueDisplay({
  values,
  editingIndex,
  onStartEdit,
  onCommitEdit,
  onCancelEdit,
  min,
  max,
  step,
  stepValues,
  formatValue,
  label,
  isRange,
  isInteracting,
}: ValueDisplayProps) {
  const [inputValue, setInputValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingIndex !== null) {
      setInputValue(String(values[editingIndex]));
      requestAnimationFrame(() => inputRef.current?.select());
    }
  }, [editingIndex]);

  const commitEdit = useCallback(
    (index: number) => {
      const parsed = parseFloat(inputValue);
      if (!isNaN(parsed)) {
        const clamped = Math.max(min, Math.min(max, parsed));
        const snapped = stepValues
          ? stepValues[nearestStepIndex(clamped, stepValues)]
          : Math.round((clamped - min) / step) * step + min;
        onCommitEdit(index, snapped);
      } else {
        onCancelEdit();
      }
    },
    [inputValue, min, max, step, stepValues, onCommitEdit, onCancelEdit]
  );

  const renderValue = (index: number) => {
    if (editingIndex === index) {
      const editingReserve = `${label ? `${label}: ` : ""}${formatValue(max)}`;

      return (
        <span
          data-reserve-text={editingReserve}
          className="inline-grid text-body after:pointer-events-none after:col-start-1 after:row-start-1 after:invisible after:font-medium after:content-[attr(data-reserve-text)]"
        >
          <span className="col-start-1 row-start-1 flex items-center gap-1">
            {label && (
              <span className="text-fg-muted">{label}:</span>
            )}
            <input
              ref={inputRef}
              type="number"
              value={inputValue}
              min={min}
              max={max}
              step={stepValues ? "any" : step}
              onChange={(e) => setInputValue(e.target.value)}
              onBlur={() => commitEdit(index)}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitEdit(index);
                if (e.key === "Escape") onCancelEdit();
              }}
              aria-label={`Edit slider value${isRange ? (index === 0 ? " (start)" : " (end)") : ""}`}
              className={cn(
                "w-[5ch] bg-transparent text-fg-default outline-none border-b border-input text-center hover:border-input-hover focus-visible:border-focus-ring",
                "rounded-lg",
                "font-medium"
              )}
            />
          </span>
        </span>
      );
    }

    return (
      <span
        className="cursor-text select-none"
        onClick={() => onStartEdit(index)}
      >
        {formatValue(values[index])}
      </span>
    );
  };


  const widestValue = isRange
    ? `${label ? `${label}: ` : ""}${formatValue(max)} — ${formatValue(max)}`
    : `${label ? `${label}: ` : ""}${formatValue(max)}`;

  return (
    <span
      data-reserve-text={widestValue}
      className={cn(
        "inline-grid shrink-0 text-body leading-none text-fg-muted transition-[font-weight] duration-fast motion-reduce:transition-none",
        "tabular-nums",
        "after:pointer-events-none after:col-start-1 after:row-start-1 after:invisible after:whitespace-nowrap after:font-medium after:content-[attr(data-reserve-text)]",
        isInteracting ? "font-medium" : "font-normal"
      )}
    >
      <span className="col-start-1 row-start-1 whitespace-nowrap">
        {label && editingIndex === null && (
          <span className="text-fg-muted">{label}: </span>
        )}
        {isRange ? (
          <>
            {renderValue(0)}
            <span className="mx-1 text-fg-muted/50">—</span>
            {renderValue(1)}
          </>
        ) : (
          renderValue(0)
        )}
      </span>
    </span>
  );
}

// ---------------------------------------------------------------------------
// TooltipValue (internal)
// ---------------------------------------------------------------------------

interface TooltipValueProps {
  value: number;
  formatValue: (v: number) => string;
  motionX: MotionValue<number>;
}

function TooltipValue({ value, formatValue, motionX }: TooltipValueProps) {
  const tooltipX = useTransform(motionX, (x) => x + THUMB_SIZE / 2);
  return (
    <motion.div
      className="absolute -translate-x-1/2 pointer-events-none z-raised"
      style={{
        x: tooltipX,
        top: -16,
      }}
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 4, transition: spring.fast.exit }}
      transition={spring.fast}
    >
      <span
        className={cn("text-label text-fg-on-inverse tabular-nums whitespace-nowrap bg-inverse-background px-2 py-1", "rounded-lg", "font-medium")}
      >
        {formatValue(value)}
      </span>
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// Slider
// ---------------------------------------------------------------------------

const Slider = forwardRef<HTMLDivElement, SliderProps>(
  (
    {
      value,
      onChange,
      variant = "default",
      tickCount = 41,
      renderTooltip,
      min: minProp = 0,
      max: maxProp = 100,
      step = 1,
      steps,
      showSteps = false,
      showValue = true,
      showHoverPreview = true,
      valuePosition = "left",
      formatValue = String,
      label,
      color = "brand",
      disabled = false,
      trackClassName,
      trackStyle,
      fillClassName,
      fillStyle,
      hideFill = false,
      thumbColor,
      thumbBorderColor,
      className,
      ...props
    },
    ref
  ) => {
    const isRange = Array.isArray(value);
    const values = toPrimitiveValue(value);
    const colorStyle = sliderColors[color];
    const ticks = variant === "ticks";
    const reduceMotion = useReducedMotion() ?? false;
    const positionTransition = useMemo(() => reduceMotion ? { duration: 0 } : spring.moderate, [reduceMotion]);
    const portalTooltip = ticks || renderTooltip !== undefined;
    const tooltipId = useId();
    const graduationCount = Number.isFinite(tickCount) ? Math.max(2, Math.min(101, Math.round(tickCount))) : 41;

    // Non-uniform step mode: sorted, deduped list of allowed values. Keyed on
    // the joined string so inline array literals don't recompute every render.
    const stepsKey = steps ? steps.join(",") : "";
    const stepValues = useMemo(() => {
      if (!stepsKey) return null;
      const parsed = Array.from(new Set(stepsKey.split(",").map(Number))).sort(
        (a, b) => a - b
      );
      return parsed.length > 1 ? parsed : null;
    }, [stepsKey]);
    const min = stepValues ? stepValues[0] : minProp;
    const max = stepValues ? stepValues[stepValues.length - 1] : maxProp;

    // --- Refs ---
    const trackRef = useRef<HTMLDivElement>(null);
    const trackWidthRef = useRef(0);
    const dragging = useRef(false);
    const activeDragThumb = useRef<number>(0);
    const valuesRef = useRef(values);
    const minRef = useRef(min);
    const maxRef = useRef(max);
    valuesRef.current = values;
    minRef.current = min;
    maxRef.current = max;

    // --- State ---
    const [isHovered, setIsHovered] = useState(false);
    const [isPressed, setIsPressed] = useState(false);
    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const [hoverPreview, setHoverPreview] = useState<{
      left: number;
      width: number;
      snappedValue: number;
      cursorX: number;
    } | null>(null);
    const [focusedThumb, setFocusedThumb] = useState<number | null>(null);
    const [showHoverTooltip, setShowHoverTooltip] = useState(false);
    const hoverDelayRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // Show hover tooltip after 100ms delay
    useEffect(() => {
      if (isHovered && showHoverPreview) {
        hoverDelayRef.current = setTimeout(() => setShowHoverTooltip(true), 100);
      } else {
        if (hoverDelayRef.current) clearTimeout(hoverDelayRef.current);
        setShowHoverTooltip(false);
      }
      return () => { if (hoverDelayRef.current) clearTimeout(hoverDelayRef.current); };
    }, [isHovered, showHoverPreview]);

    // --- Motion values ---
    const motionX0 = useMotionValue(0);
    const motionX1 = useMotionValue(0);

    // --- Derived motion values for fill ---
    const fillLeft = useTransform(motionX0, (x) =>
      isRange ? x + THUMB_SIZE / 2 - TRACK_INSET : 0
    );
    const fillWidthSingle = useTransform(motionX0, (x) => x + THUMB_SIZE / 2 - TRACK_INSET);
    const fillWidthRange = useTransform(
      [motionX0, motionX1] as MotionValue<number>[],
      ([x0, x1]) => (x1 as number) - (x0 as number)
    );
    const fillWidth = isRange ? fillWidthRange : fillWidthSingle;

    // --- Step dots mask (hides dots on filled side, like SliderComfortable pips) ---
    const stepDotsMaskSingle = useTransform(
      motionX0,
      (x) => {
        const edge = x + THUMB_SIZE / 2;
        return `linear-gradient(to right, transparent ${edge}px, black ${edge + 2}px)`;
      }
    );
    const stepDotsMaskRange = useTransform(
      [motionX0, motionX1] as MotionValue<number>[],
      ([x0, x1]) => {
        const left = (x0 as number) + THUMB_SIZE / 2;
        const right = (x1 as number) + THUMB_SIZE / 2;
        return `linear-gradient(to right, black ${left - 2}px, transparent ${left}px, transparent ${right}px, black ${right + 2}px)`;
      }
    );
    const stepDotsMask = isRange ? stepDotsMaskRange : stepDotsMaskSingle;
    const tickFillMaskSingle = useTransform(motionX0, (x) => `linear-gradient(to right, black ${x + THUMB_SIZE / 2}px, transparent ${x + THUMB_SIZE / 2 + 1}px)`);
    const tickFillMaskRange = useTransform([motionX0, motionX1] as MotionValue<number>[], ([x0, x1]) => `linear-gradient(to right, transparent ${(x0 as number) + THUMB_SIZE / 2 - 1}px, black ${(x0 as number) + THUMB_SIZE / 2}px, black ${(x1 as number) + THUMB_SIZE / 2}px, transparent ${(x1 as number) + THUMB_SIZE / 2 + 1}px)`);
    const tickFillMask = isRange ? tickFillMaskRange : tickFillMaskSingle;

    // --- Hover preview computation ---
    const computeHoverPreview = useCallback(
      (cursorX: number, trackWidth: number) => {
        // cursorX and trackWidth are in layout space (offsetWidth-relative),
        // unaffected by ancestor CSS transforms. THUMB_SIZE / TRACK_INSET are
        // also layout-space, so the math below is consistent end-to-end.
        const usable = trackWidth - THUMB_SIZE;
        const rawPx = cursorX - THUMB_SIZE / 2;
        const clampedPx = Math.max(0, Math.min(usable, rawPx));
        const rawVal = usable > 0 ? (clampedPx / usable) * (max - min) + min : min;
        const snappedVal = stepValues
          ? stepValues[nearestStepIndex(rawVal, stepValues)]
          : Math.max(
              min,
              Math.min(max, Math.round((rawVal - min) / step) * step + min)
            );
        const snappedPercent = max === min ? 0 : (snappedVal - min) / (max - min);
        const snappedX = THUMB_SIZE / 2 + snappedPercent * usable;

        // Find nearest thumb center
        const c0 = motionX0.get() + THUMB_SIZE / 2;
        const c1 = motionX1.get() + THUMB_SIZE / 2;
        const nearestIdx = isRange
          ? (Math.abs(snappedX - c0) <= Math.abs(snappedX - c1) ? 0 : 1)
          : 0;
        const nearest = nearestIdx === 0 ? c0 : c1;

        // Extend hover bar to track edges at extremes so there's no gap
        const edgeX = snappedVal === min ? 0 : snappedVal === max ? trackWidth : snappedX;
        const left = Math.min(nearest, edgeX);
        const width = Math.abs(edgeX - nearest);
        setHoverPreview({ left, width, snappedValue: snappedVal, cursorX: snappedX });
      },
      [min, max, step, stepValues, isRange, motionX0, motionX1]
    );

    // --- Initial sync (before paint) ---
    const initialSyncDone = useRef(false);
    const [ready, setReady] = useState(false);
    useLayoutEffect(() => {
      const el = trackRef.current;
      if (!el || initialSyncDone.current) return;
      const w = el.offsetWidth;
      trackWidthRef.current = w;
      const px0 = valueToPixel(values[0], min, max, w);
      motionX0.set(px0);
      if (isRange && values[1] !== undefined) {
        const px1 = valueToPixel(values[1], min, max, w);
        motionX1.set(px1);
      }
      initialSyncDone.current = true;
      setReady(true);
    }, []);

    // --- Track width measurement (resize only) ---
    useEffect(() => {
      const el = trackRef.current;
      if (!el) return;
      const ro = new ResizeObserver(([entry]) => {
        const w = entry.contentRect.width;
        trackWidthRef.current = w;
        if (!dragging.current && initialSyncDone.current) {
          const v = valuesRef.current;
          const mn = minRef.current;
          const mx = maxRef.current;
          const px0 = valueToPixel(v[0], mn, mx, w);
          animate(motionX0, px0, positionTransition);
          if (isRange && v[1] !== undefined) {
            const px1 = valueToPixel(v[1], mn, mx, w);
            animate(motionX1, px1, positionTransition);
          }
        }
      });
      ro.observe(el);
      return () => ro.disconnect();
    }, [isRange, motionX0, motionX1, positionTransition]);

    // --- Sync motion values on value change (keyboard, programmatic) ---
    // Depend on a primitive key rather than the `values` array — its identity
    // changes every render (toPrimitiveValue allocates), which would restart the
    // animation on unrelated re-renders (hover/tooltip state churn).
    const valuesKey = values.join(",");
    useEffect(() => {
      if (!initialSyncDone.current) return;
      if (dragging.current) return;
      const tw = trackWidthRef.current;
      if (tw <= 0) return;
      const v = valuesRef.current;
      const px0 = valueToPixel(v[0], min, max, tw);
      animate(motionX0, px0, positionTransition);
      if (isRange && v[1] !== undefined) {
        const px1 = valueToPixel(v[1], min, max, tw);
        animate(motionX1, px1, positionTransition);
      }
    }, [valuesKey, min, max, isRange, motionX0, motionX1, positionTransition]);

    // --- Range crossing prevention ---
    const clampForRange = useCallback(
      (px: number, thumbIndex: number): number => {
        if (!isRange) return px;
        if (thumbIndex === 0) {
          return Math.min(px, motionX1.get() - THUMB_SIZE * 0.5);
        } else {
          return Math.max(px, motionX0.get() + THUMB_SIZE * 0.5);
        }
      },
      [isRange, motionX0, motionX1]
    );

    // --- Emit value change ---
    const emitChange = useCallback(
      (thumbIndex: number, newValue: number) => {
        if (isRange) {
          const newValues: [number, number] = [...(values as [number, number])];
          newValues[thumbIndex] = newValue;
          onChange(newValues);
        } else {
          onChange(newValue);
        }
      },
      [isRange, values, onChange]
    );

    // --- Pointer handlers on track ---
    const handlePointerDown = useCallback(
      (e: React.PointerEvent<HTMLDivElement>) => {
        if (disabled) return;
        if (e.pointerType === "mouse" && e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation(); // Prevent Primitive from also handling the drag

        const trackEl = trackRef.current;
        if (!trackEl) return;
        const trackRect = trackEl.getBoundingClientRect();
        const layoutWidth = trackEl.offsetWidth;
        if (layoutWidth <= 0 || trackRect.width <= 0) return;
        // Normalize cursor to layout space so it matches motionX (which is
        // rendered as a CSS-pixel transform), even under ancestor CSS scale.
        const scale = trackRect.width / layoutWidth;
        const localX = (e.clientX - trackRect.left) / scale - THUMB_SIZE / 2;
        const clamped = Math.max(
          0,
          Math.min(layoutWidth - THUMB_SIZE, localX)
        );

        // Determine which thumb to drag
        if (isRange) {
          const dist0 = Math.abs(clamped - motionX0.get());
          const dist1 = Math.abs(clamped - motionX1.get());
          activeDragThumb.current = dist0 <= dist1 ? 0 : 1;
        } else {
          activeDragThumb.current = 0;
        }

        dragging.current = true;
        setIsPressed(true);

        const motionX =
          activeDragThumb.current === 0 ? motionX0 : motionX1;

        // Snap to step grid immediately
        const snappedValue = pixelToValue(
          clamped,
          min,
          max,
          step,
          layoutWidth,
          stepValues
        );
        const snappedPx = valueToPixel(snappedValue, min, max, layoutWidth);

        // Clamp for range crossing
        const finalPx = clampForRange(
          snappedPx,
          activeDragThumb.current
        );
        // Spring-animate thumb to clicked position
        animate(motionX, finalPx, positionTransition);

        // Update value
        const finalValue = pixelToValue(
          finalPx,
          min,
          max,
          step,
          layoutWidth,
          stepValues
        );
        emitChange(activeDragThumb.current, finalValue);

        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      },
      [disabled, isRange, min, max, step, stepValues, motionX0, motionX1, clampForRange, emitChange, positionTransition]
    );

    const handlePointerMove = useCallback(
      (e: React.PointerEvent<HTMLDivElement>) => {
        if (!dragging.current) return;
        e.stopPropagation();
        const trackEl = trackRef.current;
        if (!trackEl) return;
        const trackRect = trackEl.getBoundingClientRect();
        const layoutWidth = trackEl.offsetWidth;
        if (layoutWidth <= 0 || trackRect.width <= 0) return;
        const scale = trackRect.width / layoutWidth;
        const localX = (e.clientX - trackRect.left) / scale - THUMB_SIZE / 2;
        const clamped = Math.max(
          0,
          Math.min(layoutWidth - THUMB_SIZE, localX)
        );

        const motionX =
          activeDragThumb.current === 0 ? motionX0 : motionX1;

        // Snap to step grid during drag
        const snappedValue = pixelToValue(
          clamped,
          min,
          max,
          step,
          layoutWidth,
          stepValues
        );
        const snappedPx = valueToPixel(snappedValue, min, max, layoutWidth);
        const finalPx = clampForRange(
          snappedPx,
          activeDragThumb.current
        );
        motionX.stop();
        motionX.set(finalPx);

        const finalValue = pixelToValue(
          finalPx,
          min,
          max,
          step,
          layoutWidth,
          stepValues
        );
        emitChange(activeDragThumb.current, finalValue);
      },
      [min, max, step, stepValues, motionX0, motionX1, clampForRange, emitChange]
    );

    const handlePointerUp = useCallback(() => {
      if (!dragging.current) return;
      dragging.current = false;
      setIsPressed(false);
      setHoverPreview(null);

      // Spring settle to final quantized position
      const tw = trackWidthRef.current;
      const motionX =
        activeDragThumb.current === 0 ? motionX0 : motionX1;
      const currentPx = motionX.get();
      const snapped = pixelToValue(currentPx, min, max, step, tw, stepValues);
      const snappedPx = valueToPixel(snapped, min, max, tw);
      animate(motionX, snappedPx, positionTransition);
    }, [min, max, step, stepValues, motionX0, motionX1, positionTransition]);

    // --- Primitive keyboard handler ---
    // In steps mode the primitive runs on indices (0..len-1, step 1) so arrow
    // keys walk the list; map indices back to actual values on the way out.
    const handlePrimitiveChange = useCallback(
      (newValues: number[]) => {
        if (dragging.current) return;
        const mapped = stepValues
          ? newValues.map((i) => stepValues[Math.round(i)])
          : newValues;
        if (isRange) {
          onChange(mapped as [number, number]);
        } else {
          onChange(mapped[0]);
        }
      },
      [isRange, onChange, stepValues]
    );

    // --- Click-to-edit handlers ---
    const handleStartEdit = useCallback((index: number) => {
      setEditingIndex(index);
    }, []);

    const handleCommitEdit = useCallback(
      (index: number, v: number) => {
        emitChange(index, v);
        setEditingIndex(null);
      },
      [emitChange]
    );

    const handleCancelEdit = useCallback(() => {
      setEditingIndex(null);
    }, []);

    // --- Step dots ---
    const stepDots = useMemo(
      () =>
        showSteps && !ticks
          ? stepValues
            ? stepValues.map((v) => ({
                value: v,
                percent: max === min ? 0 : (v - min) / (max - min),
              }))
            : Array.from(
                { length: Math.round((max - min) / step) + 1 },
                (_, i) => {
                  const v = min + i * step;
                  const percent = (v - min) / (max - min);
                  return { value: v, percent };
                }
              )
          : [],
      [showSteps, ticks, min, max, step, stepValues]
    );

    // --- Interaction state for tooltip ---
    const isInteracting = isHovered || isPressed || focusedThumb !== null;
    const tooltipThumbIndex = isPressed ? activeDragThumb.current : focusedThumb ?? 0;
    const tooltipOpen = portalTooltip && showValue && valuePosition === "tooltip" && !disabled && isInteracting;
    const thumbDescription = (index: number) => [props["aria-describedby"], tooltipOpen && tooltipThumbIndex === index ? `${tooltipId}-${index}-tooltip` : undefined].filter(Boolean).join(" ") || undefined;

    // --- Per-thumb accessible names ---
    // aria-label on Root lands on a role-less div and never reaches the
    // thumb's input, so each Thumb gets its own label.
    const thumbAriaLabel = (index: number): string | undefined => {
      if (!isRange) return label;
      if (!label) return index === 0 ? "Minimum" : "Maximum";
      return index === 0 ? `${label} minimum` : `${label} maximum`;
    };

    // --- Value display component ---
    const valueDisplay = showValue && valuePosition !== "tooltip" && (
      <ValueDisplay
        values={values}
        editingIndex={editingIndex}
        onStartEdit={handleStartEdit}
        onCommitEdit={handleCommitEdit}
        onCancelEdit={handleCancelEdit}
        min={min}
        max={max}
        step={step}
        stepValues={stepValues}
        formatValue={formatValue}
        label={label}
        isRange={isRange}
        isInteracting={isInteracting}
      />
    );

    // --- Render visual thumb (not Primitive — purely visual) ---
    const renderVisualThumb = (index: number) => {
      const motionX = index === 0 ? motionX0 : motionX1;
      const thumb = (
        <motion.span
          data-slot="slider-thumb"
          id={portalTooltip ? `${tooltipId}-${index}` : undefined}
          aria-hidden="true"
          tabIndex={-1}
          key={`visual-thumb-${index}`}
          className="flex items-center justify-center pointer-events-none"
          style={{
            width: THUMB_SIZE,
            height: THUMB_SIZE,
            marginTop: -THUMB_SIZE / 2,
            x: motionX,
            position: "absolute",
            top: "50%",
            left: 0,
            zIndex: "var(--layer-content)",
          }}
          initial={false}
        >
          <motion.span
            className="block rounded-full"
            initial={false}
            animate={{
              width: ticks ? 8 : THUMB_SIZE_REST,
              height: ticks ? 24 : THUMB_SIZE_REST,
              scale: ticks && isPressed && activeDragThumb.current === index && !reduceMotion ? 1.08 : 1,
            }}
            transition={reduceMotion ? { duration: 0 } : spring.fast}
            style={{
              backgroundColor: thumbColor ?? (ticks ? "var(--surface-floating)" : "var(--fg-on-primary-action)"),
              boxShadow: "var(--shadow-knob)",
              border: thumbBorderColor
                ? `1px solid ${thumbBorderColor}`
                : ticks
                  ? "1px solid var(--border)"
                  : "var(--border-width-hairline) solid var(--border)",
            }}
          />
          {/* Focus ring */}
          <motion.span
            className="absolute rounded-full border-2 border-focus-ring pointer-events-none"
            initial={false}
            animate={{
              opacity: focusedThumb === index ? 1 : 0,
              width: ticks ? 14 : THUMB_SIZE + 4,
              height: ticks ? 30 : THUMB_SIZE + 4,
            }}
            transition={spring.fast}
          />
        </motion.span>
      );
      return portalTooltip && showValue && valuePosition === "tooltip" ? <Tooltip key={`thumb-tooltip-${index}`} forceOpen={tooltipOpen && tooltipThumbIndex === index} content={renderTooltip ? renderTooltip(values[index], index) : formatValue(values[index])}>{thumb}</Tooltip> : thumb;
    };

    return (
      <div
        ref={ref}
        data-slot="slider"
        data-variant={variant}
        className={cn(
          "flex flex-col gap-0 w-full select-none touch-none overflow-visible",
          valuePosition === "left" || valuePosition === "right"
            ? "flex-row items-center gap-2 mb-2"
            : "flex-col",
          disabled && "opacity-50 pointer-events-none",
          className
        )}
        {...props}
      >
        {/* Top / Left value */}
        {(valuePosition === "top" || valuePosition === "left") && valueDisplay}

        {/* Track area */}
        <div
          data-slot="slider-track-area"
          className="relative flex-1 overflow-visible"
          style={{
            height: (valuePosition === "left" || valuePosition === "right")
              ? THUMB_SIZE + 16
              : THUMB_SIZE + (valuePosition === "tooltip" ? 16 : 0),
            paddingTop: valuePosition === "tooltip" && !portalTooltip ? 16 : 0,
          }}
          onPointerEnter={() => setIsHovered(true)}
          onPointerLeave={() => {
            setIsHovered(false);
            setHoverPreview(null);
          }}
          onMouseMove={(e) => {
            if (!showHoverPreview || dragging.current) return;
            const trackEl = trackRef.current;
            if (!trackEl) return;
            const trackRect = trackEl.getBoundingClientRect();
            const layoutWidth = trackEl.offsetWidth;
            if (layoutWidth <= 0 || trackRect.width <= 0) return;
            // Normalize to layout space so the formula's THUMB_SIZE / TRACK_INSET
            // constants (layout px) match the cursor's coordinate space, even
            // when an ancestor applies a CSS scale transform (e.g. /demo).
            const scale = trackRect.width / layoutWidth;
            const layoutX = (e.clientX - trackRect.left) / scale;
            const clamped = Math.max(0, Math.min(layoutWidth, layoutX));
            computeHoverPreview(clamped, layoutWidth);
          }}
        >
          {/* Tooltip values */}
          {showValue && valuePosition === "tooltip" && !portalTooltip && (
            <AnimatePresence>
              {isInteracting && (
                <TooltipValue
                  key="tooltip-0"
                  value={values[0]}
                  formatValue={formatValue}
                  motionX={motionX0}
                />
              )}
              {isInteracting && isRange && values[1] !== undefined && (
                <TooltipValue
                  key="tooltip-1"
                  value={values[1]}
                  formatValue={formatValue}
                  motionX={motionX1}
                />
              )}
            </AnimatePresence>
          )}

          {/* Base UI Slider — invisible, provides ARIA + keyboard nav */}
          <SliderPrimitive.Root
            value={
              stepValues
                ? values.map((v) => nearestStepIndex(v, stepValues))
                : values
            }
            onValueChange={(v) => handlePrimitiveChange(v as number[])}
            min={stepValues ? 0 : min}
            max={stepValues ? stepValues.length - 1 : max}
            step={stepValues ? 1 : step}
            disabled={disabled}
            className="absolute inset-0 opacity-0 pointer-events-none"
            style={{ height: THUMB_SIZE }}
          >
            <SliderPrimitive.Control className="w-full h-full">
              <SliderPrimitive.Track className="w-full h-full">
                <SliderPrimitive.Indicator />
              </SliderPrimitive.Track>
              <SliderPrimitive.Thumb
                index={0}
                aria-label={thumbAriaLabel(0)}
                aria-describedby={thumbDescription(0)}
                getAriaValueText={
                  stepValues ? () => formatValue(values[0]) : undefined
                }
                className="block outline-none"
                style={{ width: THUMB_SIZE, height: THUMB_SIZE }}
                onFocus={() => setFocusedThumb(0)}
                onBlur={() => setFocusedThumb((prev) => prev === 0 ? null : prev)}
              />
              {isRange && (
                <SliderPrimitive.Thumb
                  index={1}
                  aria-label={thumbAriaLabel(1)}
                  aria-describedby={thumbDescription(1)}
                  getAriaValueText={
                    stepValues ? () => formatValue(values[1]) : undefined
                  }
                  className="block outline-none"
                  style={{ width: THUMB_SIZE, height: THUMB_SIZE }}
                  onFocus={() => setFocusedThumb(1)}
                  onBlur={() => setFocusedThumb((prev) => prev === 1 ? null : prev)}
                />
              )}
            </SliderPrimitive.Control>
          </SliderPrimitive.Root>

          {/* Visual track with pointer handlers */}
          <div
            ref={trackRef}
            data-slot="slider-track-control"
            className="relative w-full cursor-ew-resize py-2"
            style={{ height: THUMB_SIZE + 16, opacity: ready ? 1 : 0 }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          >
            {/* Extended hit area — 8px beyond each edge */}
            <div
              className="absolute cursor-ew-resize"
              style={{ left: -8, right: -8, top: 0, bottom: 0 }}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
            />
            {/* Hover value tooltip */}
            <AnimatePresence>
              {showHoverPreview && hoverPreview && showHoverTooltip && !isPressed && valuePosition !== "tooltip" && (
                <motion.div
                  key="hover-tooltip"
                  className="absolute -translate-x-1/2 pointer-events-none z-raised"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4, transition: spring.fast.exit }}
                  transition={spring.fast}
                  style={{
                    left: hoverPreview.cursorX,
                    top: -20,
                  }}
                >
                  <span
                    className={cn("text-label text-fg-on-inverse tabular-nums whitespace-nowrap bg-inverse-background px-2 py-1", "rounded-lg", "font-medium")}
                  >
                    {formatValue(hoverPreview.snappedValue)}
                  </span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Track background */}
            {!ticks && <>
            <motion.div
              data-slot="slider-track"
              className={cn("absolute border border-border overflow-hidden rounded-full", trackClassName)}
              initial={false}
              animate={{
                height: TRACK_BG_HEIGHT,
                top: 8 + (THUMB_SIZE - TRACK_BG_HEIGHT) / 2,
              }}
              transition={spring.fast}
              style={{
                left: TRACK_INSET,
                right: TRACK_INSET,
                backgroundColor: "transparent",
                ...trackStyle,
              }}
            >
              {/* Filled range */}
              {!hideFill && (
              <motion.div
                data-slot="slider-range"
                className={cn("absolute h-full", colorStyle.fillClassName, fillClassName)}
                style={{
                  left: fillLeft,
                  width: fillWidth,
                  ...fillStyle,
                }}
              />
              )}

              {/* Hover preview */}
              <motion.div
                className="absolute h-full pointer-events-none z-indicator"
                initial={false}
                animate={{
                  opacity: showHoverPreview && hoverPreview && !isPressed ? 1 : 0,
                }}
                transition={{
                  opacity: { duration: 0.15 },
                }}
                style={{
                  left: hoverPreview ? hoverPreview.left - TRACK_INSET : 0,
                  width: hoverPreview ? hoverPreview.width : 0,
                  borderRadius: hoverPreview && hoverPreview.cursorX > hoverPreview.left
                    ? "0 9999px 9999px 0"
                    : "9999px 0 0 9999px",
                  backgroundColor: "var(--emphasis)",
                }}
              />

            </motion.div>

            {/* Step dots — masked so filled side is hidden */}
            {stepDots.length > 0 && (
              <motion.div
                className="absolute left-0 right-0 pointer-events-none"
                style={{
                  top: 8 + (THUMB_SIZE - TRACK_BG_HEIGHT) / 2,
                  height: TRACK_BG_HEIGHT,
                  WebkitMaskImage: stepDotsMask,
                  maskImage: stepDotsMask,
                }}
              >
                {stepDots.map(({ value: v, percent }) => (
                  <div
                    key={v}
                    className="absolute pointer-events-none flex items-center justify-center"
                    style={{
                      left: `calc(${THUMB_SIZE / 2}px + ${percent} * (100% - ${THUMB_SIZE}px))`,
                      top: "50%",
                      width: 0,
                      height: 0,
                    }}
                  >
                    <motion.div
                      className="rounded-full flex-shrink-0"
                      initial={false}
                      animate={{
                        width: isHovered ? DOT_SIZE * 1.25 : DOT_SIZE,
                        height: isHovered ? DOT_SIZE * 1.25 : DOT_SIZE,
                      }}
                      transition={spring.moderate}
                      style={{
                        backgroundColor: "var(--fg-muted)",
                        opacity: 0.3,
                      }}
                    />
                  </div>
                ))}
              </motion.div>
            )}
            </>}

            {ticks && (hideFill ? [false] : [false, true]).map((filled) => <motion.div key={String(filled)} data-slot={filled ? "slider-ticks-fill" : "slider-ticks"} aria-hidden="true" className="absolute inset-0 pointer-events-none" style={filled ? { maskImage: tickFillMask, WebkitMaskImage: tickFillMask } : undefined} initial={false} animate={{ scaleY: isInteracting && !reduceMotion ? 1.08 : 1 }} transition={reduceMotion ? { duration: 0 } : spring.fast}>
              {Array.from({ length: graduationCount }, (_, index) => <span key={index} data-slot="slider-tick" data-major={index % 10 === 0 || index === graduationCount - 1 ? "" : undefined} className="absolute rounded-full" style={{ left: `calc(${THUMB_SIZE / 2}px + ${index / (graduationCount - 1)} * (100% - ${THUMB_SIZE}px))`, top: "50%", transform: "translate(-50%, -50%)", width: 2, height: index % 10 === 0 || index === graduationCount - 1 ? 18 : 12, backgroundColor: filled ? fillStyle?.backgroundColor ?? colorStyle.fill : "var(--fg-subtle)", opacity: filled ? 1 : 0.25 }} />)}
            </motion.div>)}

            {/* Visual thumbs */}
            {renderVisualThumb(0)}
            {isRange && renderVisualThumb(1)}
          </div>
        </div>

        {/* Bottom / Right value */}
        {(valuePosition === "bottom" || valuePosition === "right") &&
          valueDisplay}
      </div>
    );
  }
);

Slider.displayName = "Slider";

// ---------------------------------------------------------------------------
// SliderComfortable
// ---------------------------------------------------------------------------

interface SliderComfortableCommonProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "onChange" | "defaultValue" | "onDrag" | "onDragStart" | "onDragEnd" | "onDragOver" | "onAnimationStart"> {
  min?: number;
  max?: number;
  step?: number;
  variant?: "pips" | "scrubber";
  label?: string;
  formatValue?: (v: number) => string;
  /** Semantic color applied to the filled region. */
  color?: SliderColor;
  disabled?: boolean;
}

interface SliderComfortableSingleProps extends Omit<SliderComfortableCommonProps, "variant"> {
  /** Compact scrubber with an inline numeric field for exact values. */
  variant?: SliderComfortableCommonProps["variant"] | "inspector";
  value: number;
  onChange: (value: number) => void;
}

interface SliderComfortableRangeProps extends SliderComfortableCommonProps {
  value: [number, number];
  onChange: (value: [number, number]) => void;
  /** Called once after a pointer or keyboard interaction commits the range. */
  onValueCommit?: (value: [number, number]) => void;
  /** Keeps the label available to the thumbs while rendering only the range value. */
  showLabel?: boolean;
}

type SliderComfortableProps = SliderComfortableSingleProps | SliderComfortableRangeProps;

const SliderComfortableSingle = forwardRef<HTMLDivElement, SliderComfortableSingleProps>(
  (
    {
      value,
      onChange,
      min = 0,
      max = 100,
      step = 1,
      variant = "pips",
      label,
      formatValue = String,
      color = "brand",
      disabled = false,
      className,
      ...props
    },
    ref
  ) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const colorStyle = sliderColors[color];
    const inspector = variant === "inspector";
    const scrubber = variant !== "pips";
    const thumbInputRef = useRef<HTMLInputElement>(null);
    const numberInputRef = useRef<HTMLInputElement>(null);
    const skipNumberCommit = useRef(false);
    const [draft, setDraft] = useState<string | null>(null);
    const editing = draft !== null;
    useLayoutEffect(() => {
      if (editing) numberInputRef.current?.select();
    }, [editing]);

    function commitNumber(next: string) {
      setDraft(null);
      if (skipNumberCommit.current) {
        skipNumberCommit.current = false;
        return;
      }
      const input = next.trim();
      const numeric = Number(input);
      if (disabled || !input || !Number.isFinite(numeric)) return;
      const snapped = Number((min + Math.round((numeric - min) / step) * step).toPrecision(15));
      const bounded = Math.max(min, Math.min(max, snapped));
      if (bounded !== value) onChange(bounded);
    }
    const dragging = useRef(false);
    const handleDragging = useRef(false);
    const [isHovered, setIsHovered] = useState(false);
    const [isPressed, setIsPressed] = useState(false);
    const [isFocused, setIsFocused] = useState(false);
    const [hoverPreview, setHoverPreview] = useState<{
      left: number;
      width: number;
      snappedValue: number;
      cursorX: number;
    } | null>(null);
    const [showHoverTooltip, setShowHoverTooltip] = useState(false);
    const hoverDelayRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // Show hover tooltip after 100ms delay
    useEffect(() => {
      if (isHovered) {
        hoverDelayRef.current = setTimeout(() => setShowHoverTooltip(true), 100);
      } else {
        if (hoverDelayRef.current) clearTimeout(hoverDelayRef.current);
        setShowHoverTooltip(false);
      }
      return () => { if (hoverDelayRef.current) clearTimeout(hoverDelayRef.current); };
    }, [isHovered]);

    const mergedRef = useCallback(
      (el: HTMLDivElement | null) => {
        containerRef.current = el;
        if (typeof ref === "function") (ref as React.RefCallback<HTMLDivElement>)(el);
        else if (ref) (ref as React.RefObject<HTMLDivElement | null>).current = el;
      },
      [ref]
    );

    const pipSteps = useMemo(
      () => variant === "pips"
        ? Array.from(
            { length: Math.round((max - min) / step) + 1 },
            (_, i) => min + i * step
          )
        : [],
      [variant, min, max, step]
    );
    const pipCount = pipSteps.length;

    // Fill motion value
    const fillPercent = useMotionValue(
      max === min ? 0 : Math.max(0, Math.min(1, (value - min) / (max - min)))
    );
    // Small offset when value is at min so the handle line stays visible
    const zeroTarget = variant === "pips" ? 8 : 17;
    const zeroOffset = useMotionValue(value === min ? zeroTarget : 0);

    const fillWidthStyle = useTransform(fillPercent, (p) => `${p * 100}%`);
    const handleLeftStyle = useTransform(
      [fillPercent, zeroOffset] as MotionValue<number>[],
      ([p, zo]) => `calc(${(p as number) * 100}% - 8px + ${zo as number}px)`
    );
    const handleLineLeftStyle = useTransform(
      [fillPercent, zeroOffset] as MotionValue<number>[],
      ([p, zo]) => `calc(${(p as number) * 100}% - 9px + ${zo as number}px)`
    );
    // Pips-specific: offset by px-3 (12px) padding so fill edge aligns with active pip center
    const pipsFillWidthStyle = useTransform(
      [fillPercent, zeroOffset] as MotionValue<number>[],
      ([p, zo]) => `calc(${(p as number) * 100}% + ${20 - 20 * (p as number) - (zo as number) * 2.5}px)`
    );
    const pipsHandleLineLeftStyle = useTransform(
      fillPercent,
      (p) => `calc(${p * 100}% + ${11 - 24 * p}px)`
    );
    const pipsMaskStyle = useTransform(
      [fillPercent, zeroOffset] as MotionValue<number>[],
      ([p, zo]) => {
        const offset = 20 - 20 * (p as number) - (zo as number) * 2.5;
        return `linear-gradient(to right, transparent calc(${(p as number) * 100}% + ${offset}px), black calc(${(p as number) * 100}% + ${offset + 2}px))`;
      }
    );
    const pipsOnFillTextMaskStyle = useTransform(
      [fillPercent, zeroOffset] as MotionValue<number>[],
      ([p, zo]) => {
        const offset = 20 - 20 * (p as number) - (zo as number) * 2.5;
        const edge = `calc(${(p as number) * 100}% + ${offset}px)`;
        return `linear-gradient(to right, black ${edge}, transparent ${edge})`;
      }
    );
    const scrubberOnFillTextMaskStyle = useTransform(
      fillPercent,
      (p) => `linear-gradient(to right, black ${p * 100}%, transparent ${p * 100}%)`
    );

    // --- Hover preview computation ---
    const computeHoverPreview = useCallback(
      (clientX: number) => {
        const el = containerRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        // Use clientWidth (padding box) — CSS % and absolute left/width are relative to it
        const w = el.clientWidth;
        if (w <= 0 || rect.width <= 0) return;
        // Normalize cursor to layout space so it matches `w` (layout, padding
        // box). offsetWidth is the layout border-box; the difference vs `w` is
        // the horizontal border contribution split across both sides.
        const scale = rect.width / el.offsetWidth;
        const borderLeftLayout = (el.offsetWidth - w) / 2;
        const visualX = clientX - rect.left;
        const layoutX = visualX / scale - borderLeftLayout;
        const clamped = Math.max(0, Math.min(w, layoutX));

        // Snap to nearest step value
        let snappedVal: number;
        if (variant === "pips") {
          if (pipCount <= 1) return;
          const index = Math.max(0, Math.min(pipCount - 1, Math.round((clamped / w) * (pipCount - 1))));
          snappedVal = pipSteps[index];
        } else {
          const raw = min + (clamped / w) * (max - min);
          snappedVal = Math.max(min, Math.min(max, Math.round((raw - min) / step) * step + min));
        }
        const snappedPercent = max === min ? 0 : (snappedVal - min) / (max - min);
        const snappedX = snappedPercent * w;

        // Current handle position — for pips, match the visual fill edge offset
        const currentPercent = fillPercent.get();
        let handleX: number;
        if (variant === "pips") {
          const zo = zeroOffset.get();
          handleX = currentPercent * w + (20 - 20 * currentPercent - zo * 2.5);
        } else {
          handleX = currentPercent * w;
        }

        // Extend hover bar to container edges at extremes so there's no gap
        const edgeX = snappedVal === min ? 0 : snappedVal === max ? w : snappedX;
        const left = Math.min(handleX, edgeX);
        const width = Math.abs(edgeX - handleX);
        setHoverPreview({ left, width, snappedValue: snappedVal, cursorX: snappedX });
      },
      [variant, pipSteps, pipCount, min, max, step, fillPercent, zeroOffset]
    );

    // Sync fill on programmatic value change
    useEffect(() => {
      if (dragging.current || handleDragging.current) return;
      const percent = max === min ? 0 : Math.max(0, Math.min(1, (value - min) / (max - min)));
      animate(fillPercent, percent, spring.fast);
      animate(zeroOffset, value === min ? zeroTarget : 0, spring.fast);
    }, [value, min, max, variant, fillPercent, zeroOffset, zeroTarget]);

    const getValueFromX = useCallback(
      (clientX: number) => {
        const rect = containerRef.current?.getBoundingClientRect();
        if (!rect) return min;
        const x = clientX - rect.left;
        const clamped = Math.max(0, Math.min(rect.width, x));
        if (variant === "pips") {
          if (pipCount <= 1) return min;
          const index = Math.max(
            0,
            Math.min(pipCount - 1, Math.round((clamped / rect.width) * (pipCount - 1)))
          );
          return pipSteps[index];
        } else {
          const raw = min + (clamped / rect.width) * (max - min);
          const snapped = Math.round((raw - min) / step) * step + min;
          return Math.max(min, Math.min(max, snapped));
        }
      },
      [variant, pipSteps, pipCount, min, max, step]
    );

    const handlePointerDown = useCallback(
      (e: React.PointerEvent<HTMLDivElement>) => {
        if (disabled) return;
        if (e.pointerType === "mouse" && e.button !== 0) return;
        e.preventDefault();
        dragging.current = true;
        setIsPressed(true);
        const newVal = getValueFromX(e.clientX);
        onChange(newVal);
        const newPercent = Math.max(0, Math.min(1, (newVal - min) / (max - min)));
        animate(fillPercent, newPercent, spring.fast);
        animate(zeroOffset, newVal === min ? zeroTarget : 0, spring.fast);
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      },
      [disabled, getValueFromX, onChange, fillPercent, zeroOffset, zeroTarget, min, max]
    );

    const handlePointerMove = useCallback(
      (e: React.PointerEvent<HTMLDivElement>) => {
        if (!dragging.current) return;
        const newVal = getValueFromX(e.clientX);
        onChange(newVal);
        const newPercent = Math.max(0, Math.min(1, (newVal - min) / (max - min)));
        if (variant !== "pips") {
          fillPercent.set(newPercent);
        } else {
          animate(fillPercent, newPercent, spring.fast);
        }
        animate(zeroOffset, newVal === min ? zeroTarget : 0, spring.fast);
      },
      [getValueFromX, onChange, variant, fillPercent, zeroOffset, zeroTarget, min, max]
    );

    const handlePointerUp = useCallback(() => {
      dragging.current = false;
      setIsPressed(false);
      setHoverPreview(null);
    }, []);

    // Resize handle drag handlers (direct cursor position)
    const handleResizePointerDown = useCallback(
      (e: React.PointerEvent<HTMLDivElement>) => {
        if (disabled) return;
        if (e.pointerType === "mouse" && e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        handleDragging.current = true;
        setIsPressed(true);
        const newVal = getValueFromX(e.clientX);
        onChange(newVal);
        fillPercent.set(Math.max(0, Math.min(1, (newVal - min) / (max - min))));
        animate(zeroOffset, newVal === min ? zeroTarget : 0, spring.fast);
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      },
      [disabled, getValueFromX, onChange, fillPercent, zeroOffset, zeroTarget, min, max]
    );

    const handleResizePointerMove = useCallback(
      (e: React.PointerEvent<HTMLDivElement>) => {
        if (!handleDragging.current) return;
        const newVal = getValueFromX(e.clientX);
        onChange(newVal);
        fillPercent.set(Math.max(0, Math.min(1, (newVal - min) / (max - min))));
        animate(zeroOffset, newVal === min ? zeroTarget : 0, spring.fast);
      },
      [getValueFromX, onChange, fillPercent, zeroOffset, zeroTarget, min, max]
    );

    const handleResizePointerUp = useCallback(() => {
      handleDragging.current = false;
      setIsPressed(false);
      setHoverPreview(null);
    }, []);

    const handlePrimitiveChange = useCallback(
      (newValues: number[]) => {
        onChange(newValues[0]);
      },
      [onChange]
    );

    const isActive = isHovered || isFocused;

    return (
      <div
        className="relative w-full touch-none"
        onPointerEnter={() => { if (!disabled) setIsHovered(true); }}
        onPointerLeave={() => {
          if (!disabled) {
            setIsHovered(false);
            setHoverPreview(null);
          }
        }}
        onMouseMove={(e) => {
          if (disabled || inspector || dragging.current || handleDragging.current) return;
          computeHoverPreview(e.clientX);
        }}
      >
        {/* Extended hit area — 8px beyond each edge */}
        <div
          className="absolute cursor-ew-resize"
          style={{ left: -8, right: -8, top: 0, bottom: 0 }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        />
        {/* Hover value tooltip — outside overflow-hidden container */}
        <AnimatePresence>
          {hoverPreview && showHoverTooltip && !isPressed && (
            <motion.div
              key="hover-tooltip"
              className="absolute -translate-x-1/2 pointer-events-none z-raised"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4, transition: spring.fast.exit }}
              transition={spring.fast}
              style={{
                left: hoverPreview.cursorX,
                top: -30,
              }}
            >
              <span
                className={cn("text-label text-fg-on-inverse tabular-nums whitespace-nowrap bg-inverse-background px-2 py-1", "rounded-lg", "font-medium")}
              >
                {formatValue(hoverPreview.snappedValue)}
              </span>
            </motion.div>
          )}
        </AnimatePresence>

      <motion.div
        ref={mergedRef}
        data-variant={variant}
        className={cn(
          "relative w-full h-control-md select-none touch-none border border-border overflow-hidden outline-offset-2",
          scrubber
            ? "flex items-center gap-3 px-4 cursor-ew-resize"
            : "cursor-ew-resize",
          "rounded-lg",
          inspector && "h-control-sm gap-2 rounded-md bg-surface-base px-2.5 focus-within:border-focus-ring",
          disabled && "opacity-50 pointer-events-none",
          className
        )}
        initial={false}
        animate={{
          outline: isFocused ? "1px solid var(--focus-ring)" : "1px solid transparent",
        }}
        transition={spring.fast}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        {...props}
      >
        {/* Invisible Base UI Slider for keyboard nav + a11y */}
        <SliderPrimitive.Root
          value={[value]}
          onValueChange={(v) => handlePrimitiveChange(v as number[])}
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          onKeyDownCapture={(event) => {
            if (!inspector || event.key !== "Enter" || event.target !== thumbInputRef.current) return;
            event.preventDefault();
            numberInputRef.current?.focus();
          }}
          className="absolute inset-0 opacity-0 pointer-events-none [&_*]:pointer-events-none"
        >
          <SliderPrimitive.Control className="w-full h-full">
            <SliderPrimitive.Track className="w-full h-full">
              <SliderPrimitive.Indicator />
            </SliderPrimitive.Track>
            <SliderPrimitive.Thumb
              index={0}
              inputRef={thumbInputRef}
              getAriaLabel={label ? () => label : undefined}
              getAriaValueText={inspector ? (_, number) => formatValue(number) : undefined}
              className="block outline-none"
              onFocus={() => {
                if (thumbInputRef.current?.matches(":focus-visible")) setIsFocused(true);
              }}
              onBlur={() => setIsFocused(false)}
            />
          </SliderPrimitive.Control>
        </SliderPrimitive.Root>

        {/* Hover preview */}
        <motion.div
          className="absolute inset-y-0 pointer-events-none z-control"
          initial={false}
          animate={{
            opacity: hoverPreview && !isPressed ? 1 : 0,
          }}
          transition={{ opacity: { duration: 0.15 } }}
          style={{
            left: hoverPreview ? hoverPreview.left : 0,
            width: hoverPreview ? hoverPreview.width : 0,
            backgroundColor: "var(--emphasis)",
          }}
        />

        {/* Pips: dots layer — z-decoration */}
        {variant === "pips" && (
          <motion.div
            className="absolute inset-0 flex justify-between items-center px-3 pointer-events-none z-decoration"
            style={{ WebkitMaskImage: pipsMaskStyle, maskImage: pipsMaskStyle }}
          >
            {pipSteps.map((pipValue) => {
              const isActivePip = pipValue === value;
              return (
                <div
                  key={pipValue}
                  className="relative flex items-center justify-center"
                  style={{ width: PIP_SIZE, height: PIP_SIZE }}
                >
                  <motion.div
                    className="rounded-full"
                    initial={false}
                    animate={{
                      backgroundColor: isActivePip ? "var(--fg-default)" : "var(--fg-muted)",
                      opacity: isActivePip ? 1 : 0.3,
                    }}
                    transition={spring.fast}
                    style={{ width: PIP_SIZE, height: PIP_SIZE }}
                  />
                </div>
              );
            })}
          </motion.div>
        )}

        {/* Pips: label + value BG layer — z-indicator (occludes dots behind text) */}
        {variant === "pips" && (
          <div className="absolute inset-0 flex items-center px-2 z-indicator pointer-events-none" aria-hidden>
            {label && (
              <span className="text-body px-2 bg-surface-base text-transparent select-none">
                {label}
              </span>
            )}
            <span
              className="text-body tabular-nums ml-auto px-2 bg-surface-base text-transparent select-none"
              style={{ minWidth: `${String(formatValue(max)).length}ch` }}
            >
              {formatValue(value)}
            </span>
          </div>
        )}

        {/* Pips: fill — z-control */}
        {variant === "pips" && (
          <motion.div
            className="absolute left-0 top-0 bottom-0 pointer-events-none z-control"
            style={{
              width: pipsFillWidthStyle,
              backgroundColor: colorStyle.fill,
            }}
          />
        )}

        {/* Pips: handle line — z-control */}
        {variant === "pips" && (
          <motion.div
            className="absolute rounded-full pointer-events-none z-control"
            initial={false}
            animate={{
              top: isActive ? 7 : 8,
              bottom: isActive ? 7 : 8,
              backgroundColor: isFocused
                ? "var(--fg-default)"
                : isHovered
                ? "var(--fg-muted)"
                : "var(--input)",
            }}
            transition={spring.fast}
            style={{
              left: pipsHandleLineLeftStyle,
              width: 2,
            }}
          />
        )}

        {/* Pips: label + value text layer — z-foreground */}
        {variant === "pips" && (
          <div className="absolute inset-0 flex items-center px-2 z-foreground pointer-events-none">
            {label && (
              <motion.span
                className="text-body px-2"
                initial={false}
                animate={{ color: isActive ? "var(--fg-default)" : "var(--fg-muted)" }}
                transition={spring.fast}
              >
                {label}
              </motion.span>
            )}
            <motion.span
              className="text-body tabular-nums ml-auto px-2"
              initial={false}
              animate={{ color: isActive ? "var(--fg-default)" : "var(--fg-muted)" }}
              transition={spring.fast}
              style={{ minWidth: `${String(formatValue(max)).length}ch`, textAlign: "right" }}
            >
              {formatValue(value)}
            </motion.span>
          </div>
        )}

        {/* Pips: contrasting text, clipped to the filled region */}
        {variant === "pips" && (
          <motion.div
            className="absolute inset-0 flex items-center px-2 z-foreground pointer-events-none"
            style={{
              WebkitMaskImage: pipsOnFillTextMaskStyle,
              maskImage: pipsOnFillTextMaskStyle,
              color: colorStyle.onFill,
            }}
            aria-hidden
          >
            {label && <span className="text-body px-2">{label}</span>}
            <span
              className="text-body tabular-nums ml-auto px-2"
              style={{ minWidth: `${String(formatValue(max)).length}ch`, textAlign: "right" }}
            >
              {formatValue(value)}
            </span>
          </motion.div>
        )}

        {/* Scrubber: fill */}
        {scrubber && (
          <motion.div
            className={cn("absolute left-0 top-0 bottom-0 pointer-events-none", inspector && "opacity-15")}
            style={{
              width: fillWidthStyle,
              backgroundColor: colorStyle.fill,
            }}
          />
        )}

        {/* Scrubber: handle line */}
        {variant === "scrubber" && (
          <motion.div
            className="absolute rounded-full pointer-events-none z-content"
            initial={false}
            animate={{
              top: isActive ? 7 : 8,
              bottom: isActive ? 7 : 8,
              backgroundColor: isFocused
                ? "var(--fg-default)"
                : isHovered
                ? "var(--fg-muted)"
                : "var(--input)",
            }}
            transition={spring.fast}
            style={{
              left: handleLineLeftStyle,
              width: 2,
            }}
          />
        )}

        {/* Scrubber: label */}
        {scrubber && label && (
          <motion.span
            className={cn(
              "text-body shrink-0 z-content",
              inspector && "min-w-0 shrink truncate text-label"
            )}
            initial={false}
            animate={{ color: isActive ? "var(--fg-default)" : "var(--fg-muted)" }}
            transition={spring.fast}
          >
            {label}
          </motion.span>
        )}

        {inspector && (
          <input
            ref={numberInputRef}
            type="text"
            inputMode="decimal"
            aria-label={label ? `Edit ${label}` : "Edit slider value"}
            value={draft ?? formatValue(value)}
            disabled={disabled}
            className="z-content ml-auto w-20 min-w-0 shrink-0 cursor-text rounded-sm bg-transparent px-1 text-right text-label text-fg-default tabular-nums outline-none focus-visible:bg-surface-floating"
            onPointerDown={(event) => event.stopPropagation()}
            onFocus={() => setDraft(String(value))}
            onChange={(event) => setDraft(event.currentTarget.value)}
            onBlur={(event) => commitNumber(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter" && event.key !== "Escape") return;
              event.preventDefault();
              event.stopPropagation();
              skipNumberCommit.current = event.key === "Escape";
              thumbInputRef.current?.focus();
            }}
          />
        )}

        {/* Scrubber: flex-1 spacer + value */}
        {variant === "scrubber" && (
          <>
            <div className="flex-1" />
            <motion.span
              className="text-body shrink-0 tabular-nums text-right z-content"
              initial={false}
              animate={{ color: isActive ? "var(--fg-default)" : "var(--fg-muted)" }}
              transition={spring.fast}
              style={{ minWidth: `${String(formatValue(max)).length}ch` }}
            >
              {formatValue(value)}
            </motion.span>
          </>
        )}

        {/* Scrubber: contrasting text, clipped to the filled region */}
        {variant === "scrubber" && (
          <motion.div
            className="absolute inset-0 flex items-center gap-3 px-4 pointer-events-none z-content"
            style={{
              WebkitMaskImage: scrubberOnFillTextMaskStyle,
              maskImage: scrubberOnFillTextMaskStyle,
              color: colorStyle.onFill,
            }}
            aria-hidden
          >
            {label && <span className="text-body shrink-0">{label}</span>}
            <div className="flex-1" />
            <span
              className="text-body shrink-0 tabular-nums text-right"
              style={{ minWidth: `${String(formatValue(max)).length}ch` }}
            >
              {formatValue(value)}
            </span>
          </motion.div>
        )}

        {/* Resize handle (scrubber only) */}
        {variant === "scrubber" && (
          <motion.div
            className="absolute top-0 bottom-0 w-2 cursor-ew-resize z-raised"
            style={{ left: handleLeftStyle }}
            onPointerDown={handleResizePointerDown}
            onPointerMove={handleResizePointerMove}
            onPointerUp={handleResizePointerUp}
            onPointerCancel={handleResizePointerUp}
          />
        )}
      </motion.div>
      </div>
    );
  }
);

SliderComfortableSingle.displayName = "SliderComfortableSingle";

const SliderComfortableRange = forwardRef<HTMLDivElement, SliderComfortableRangeProps>(
  (
    {
      value,
      onChange,
      onValueCommit,
      min = 0,
      max = 100,
      step = 1,
      variant = "scrubber",
      label,
      showLabel = true,
      formatValue = String,
      color = "brand",
      disabled = false,
      className,
      ...props
    },
    ref
  ) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const activeThumb = useRef<0 | 1 | null>(null);
    const [focusedThumb, setFocusedThumb] = useState<0 | 1 | null>(null);
    const colorStyle = sliderColors[color];
    const lower = Math.max(min, Math.min(max, Math.min(value[0], value[1])));
    const upper = Math.max(min, Math.min(max, Math.max(value[0], value[1])));
    const span = Math.max(max - min, 1);
    const lowerPercent = ((lower - min) / span) * 100;
    const upperPercent = ((upper - min) / span) * 100;
    const rangeText = lower === upper
      ? formatValue(lower)
      : `${formatValue(lower)}–${formatValue(upper)}`;

    const mergedRef = useCallback((element: HTMLDivElement | null) => {
      containerRef.current = element;
      if (typeof ref === "function") ref(element);
      else if (ref) ref.current = element;
    }, [ref]);

    const valueFromX = useCallback((clientX: number) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0) return min;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const raw = min + ratio * (max - min);
      const snapped = Math.round((raw - min) / step) * step + min;
      return Math.max(min, Math.min(max, snapped));
    }, [max, min, step]);

    const rangeForThumb = useCallback((index: 0 | 1, nextValue: number): [number, number] => (
      index === 0
        ? [Math.min(nextValue, upper), upper]
        : [lower, Math.max(nextValue, lower)]
    ), [lower, upper]);

    const updateThumb = useCallback((index: 0 | 1, nextValue: number) => {
      onChange(rangeForThumb(index, nextValue));
    }, [onChange, rangeForThumb]);

    const handlePointerDown = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
      if (disabled || (event.pointerType === "mouse" && event.button !== 0)) return;
      event.preventDefault();
      const nextValue = valueFromX(event.clientX);
      const index: 0 | 1 = Math.abs(nextValue - lower) <= Math.abs(nextValue - upper) ? 0 : 1;
      activeThumb.current = index;
      updateThumb(index, nextValue);
      event.currentTarget.setPointerCapture(event.pointerId);
    }, [disabled, lower, updateThumb, upper, valueFromX]);

    const handlePointerMove = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
      if (activeThumb.current === null) return;
      updateThumb(activeThumb.current, valueFromX(event.clientX));
    }, [updateThumb, valueFromX]);

    const handlePointerUp = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
      const index = activeThumb.current;
      if (index === null) return;
      const committedRange = rangeForThumb(index, valueFromX(event.clientX));
      activeThumb.current = null;
      onChange(committedRange);
      onValueCommit?.(committedRange);
    }, [onChange, onValueCommit, rangeForThumb, valueFromX]);

    const handlePointerCancel = useCallback(() => {
      activeThumb.current = null;
    }, []);

    return (
      <div className="relative w-full touch-none">
        <div
          {...props}
          className={cn(
            "relative flex h-control-md w-full cursor-ew-resize select-none touch-none items-center gap-3 overflow-hidden rounded-lg border border-border px-4 outline-offset-2",
            disabled && "pointer-events-none opacity-50",
            className,
          )}
          onPointerCancel={handlePointerCancel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          ref={mergedRef}
        >
          <SliderPrimitive.Root
            className="absolute inset-0 opacity-0 pointer-events-none [&_*]:pointer-events-none"
            disabled={disabled}
            max={max}
            min={min}
            onValueChange={(next) => onChange([next[0] ?? lower, next[1] ?? upper])}
            onValueCommitted={(next) => onValueCommit?.([next[0] ?? lower, next[1] ?? upper])}
            step={step}
            value={[lower, upper]}
          >
            <SliderPrimitive.Control className="h-full w-full">
              <SliderPrimitive.Track className="h-full w-full">
                <SliderPrimitive.Indicator />
              </SliderPrimitive.Track>
              <SliderPrimitive.Thumb
                aria-label={label ? `${label} minimum` : "Minimum"}
                className="block outline-none"
                getAriaValueText={() => formatValue(lower)}
                index={0}
                onBlur={() => setFocusedThumb((current) => current === 0 ? null : current)}
                onFocus={() => setFocusedThumb(0)}
              />
              <SliderPrimitive.Thumb
                aria-label={label ? `${label} maximum` : "Maximum"}
                className="block outline-none"
                getAriaValueText={() => formatValue(upper)}
                index={1}
                onBlur={() => setFocusedThumb((current) => current === 1 ? null : current)}
                onFocus={() => setFocusedThumb(1)}
              />
            </SliderPrimitive.Control>
          </SliderPrimitive.Root>

          {variant === "pips" && (
            <div aria-hidden className="absolute inset-x-3 inset-y-0 flex items-center justify-between opacity-30">
              {Array.from({ length: Math.min(21, Math.floor((max - min) / step) + 1) }, (_, index) => (
                <span className="size-1 rounded-full bg-fg-muted" key={index} />
              ))}
            </div>
          )}

          <div
            aria-hidden
            className="absolute inset-y-0"
            style={{
              backgroundColor: colorStyle.fill,
              left: `${lowerPercent}%`,
              width: `${upperPercent - lowerPercent}%`,
            }}
          />
          {[lowerPercent, upperPercent].map((position, index) => (
            <span
              aria-hidden
              className="absolute inset-y-2 z-control w-0.5 rounded-full"
              key={index}
              style={{
                backgroundColor: focusedThumb === index ? "var(--fg-default)" : "var(--input)",
                left: `calc(${position}% - 1px)`,
              }}
            />
          ))}

          <div className="relative z-content flex min-w-0 flex-1 items-center gap-3 text-body text-fg-muted pointer-events-none">
            {showLabel && label && <span className="min-w-0 flex-1 truncate">{label}</span>}
            <span className="ml-auto shrink-0 tabular-nums">{rangeText}</span>
          </div>
          <div
            aria-hidden
            className="absolute inset-0 z-content flex items-center gap-3 px-4 text-body pointer-events-none"
            style={{
              clipPath: `inset(0 ${100 - upperPercent}% 0 ${lowerPercent}%)`,
              color: colorStyle.onFill,
            }}
          >
            {showLabel && label && <span className="min-w-0 flex-1 truncate">{label}</span>}
            <span className="ml-auto shrink-0 tabular-nums">{rangeText}</span>
          </div>
        </div>
      </div>
    );
  }
);

SliderComfortableRange.displayName = "SliderComfortableRange";

const SliderComfortable = forwardRef<HTMLDivElement, SliderComfortableProps>((props, ref) => (
  Array.isArray(props.value)
    ? <SliderComfortableRange {...props as SliderComfortableRangeProps} ref={ref} />
    : <SliderComfortableSingle {...props as SliderComfortableSingleProps} ref={ref} />
));

SliderComfortable.displayName = "SliderComfortable";

export { Slider, SliderComfortable };
export type {
  SliderColor,
  SliderProps,
  SliderValue,
  ValuePosition,
  SliderComfortableProps,
};
