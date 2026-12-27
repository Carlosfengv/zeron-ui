"use client";

import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { useTranslations } from "next-intl";
import { useIcon } from "@zeron/icons/context";
import { Button } from "@zeron/ui/button";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@zeron/ui/popover";
import { Slider } from "@zeron/ui/slider";
import { Switch } from "@zeron/ui/switch";
import { cn } from "@zeron/ui/system/utils";
import { PreviewToolbarPortal } from "../content/PreviewToolbar";
import { observeSpacing, spacingTargets, type SpacingBand } from "./preview-spacing";

const presets = [
  { key: "compact", value: 75 },
  { key: "default", value: 100 },
  { key: "relaxed", value: 125 },
] as const;

interface PreviewSpacingProps {
  contentRef: RefObject<HTMLElement | null>;
  active: boolean;
  inspecting: boolean;
  onActivate: () => void;
}

function SpacingIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 3v14M18 3v14M5 10h10M8 7l-3 3 3 3m4-6 3 3-3 3" />
    </svg>
  );
}

export function PreviewSpacing({ contentRef, active, inspecting, onActivate }: PreviewSpacingProps) {
  const t = useTranslations("preview.spacing");
  const Reset = useIcon("rotate-ccw");
  const [open, setOpen] = useState(false);
  const [show, setShow] = useState(false);
  const [available, setAvailable] = useState(true);
  const [scale, setScale] = useState(100);
  const [snap, setSnap] = useState(true);
  const [scope, setScope] = useState<HTMLElement | null>(null);
  const [picking, setPicking] = useState(false);
  const [bands, setBands] = useState<SpacingBand[]>([]);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const guides = show && !inspecting && !picking;
  const changed = scale !== 100 || show || !!scope || !snap;
  const formatScale = (value: number) => `${snap && value !== 100 ? "≈" : ""}${value}%`;

  const enabled = active && (open || guides || scope !== null || scale !== 100);
  const observer = useRef<ReturnType<typeof observeSpacing> | null>(null);

  useLayoutEffect(() => {
    if (!active || inspecting) {
      setOpen(false);
      setPicking(false);
    }
  }, [active, inspecting]);

  useLayoutEffect(() => {
    const root = contentRef.current;
    if (!enabled || !root) return;

    observer.current = observeSpacing(root, scope, guides ? setBands : null, () => {
      // Never turn a removed local selection into a global adjustment.
      setScope(null);
      setScale(100);
    }, setAvailable);
    return () => {
      observer.current?.disconnect();
      observer.current = null;
    };
  }, [contentRef, enabled, guides, scope]);

  // Sync both newly attached observers and slider changes before paint.
  useLayoutEffect(() => { observer.current?.setScale(scale, snap); });

  if (!active) return null;

  return (
    <>
      <PreviewToolbarPortal>
        <Popover
          open={open}
          onOpenChange={(next) => {
            if (next) {
              onActivate();
              setPicking(false);
            }
            setOpen(next);
          }}
        >
          <PopoverTrigger render={
            <Button ref={triggerRef} size="sm" variant="ghost" active={open || changed || picking}
              aria-label={t("title")} title={t("title")} className="order-first"
              labelClassName="flex items-center gap-1.5">
              <SpacingIcon />
              <span className="hidden tabular-nums @2xl/preview-bar:inline">{!available || scale === 100 ? t("title") : formatScale(scale)}</span>
            </Button>
          } />
          <PopoverContent
            align="end"
            anchor={() => ({
              contextElement: triggerRef.current ?? undefined,
              getBoundingClientRect: () => {
                // Re-evaluate on resize, including while the panel is open.
                const preview = contentRef.current?.getBoundingClientRect();
                if (preview && preview.height < 320 && window.innerHeight - preview.bottom >= 310) return preview;
                return triggerRef.current?.getBoundingClientRect() ?? new DOMRect();
              },
            })}
            className="w-72 p-0"
          >
            <div className="grid max-h-[var(--available-height)] gap-3 overflow-y-auto p-4">
              <div className="flex items-center justify-between">
                <PopoverTitle>{t("title")}</PopoverTitle>
                <Button size="xs" variant="ghost" iconOnly aria-label={t("reset")} title={t("reset")} disabled={!changed}
                  onClick={() => { setScope(null); setScale(100); setSnap(true); setShow(false); }}>
                  <Reset aria-hidden="true" />
                </Button>
              </div>
              {!available ? (
                <p role="status" className="text-label text-fg-muted">{t("noLayout")}</p>
              ) : (
                <>
                  <Switch label={t("show")} checked={show} onCheckedChange={setShow} className="flex-row-reverse justify-between p-0" />
                  <Switch label={t("snap")} checked={snap} onCheckedChange={setSnap} className="flex-row-reverse justify-between p-0" />
                  <div className="border-t border-border-subtle pt-3">
                    <div className="flex items-center justify-between text-label">
                      <span className="text-fg-muted">{t("scale")}</span>
                      <output className="font-medium tabular-nums">{formatScale(scale)}</output>
                    </div>
                    <Slider label={t("scale")} value={scale} min={50} max={150} step={5} variant="ticks" tickCount={21}
                      showValue={false} showHoverPreview={false} onChange={(value) => { if (typeof value === "number") setScale(value); }} />
                    <div className="mt-1 flex rounded-lg bg-surface-raised p-0.5" role="group" aria-label={t("presets")}>
                      {presets.map(({ key, value }) => (
                        <Button key={key} size="sm" variant={scale === value ? "tertiary" : "ghost"} className="flex-1"
                          aria-pressed={scale === value} title={formatScale(value)} onClick={() => setScale(value)}>
                          {t(key)}
                        </Button>
                      ))}
                    </div>
                  </div>
                </>
              )}
              {(available || scope) && <div className="flex items-center justify-between gap-2 border-t border-border-subtle pt-3 text-label">
                <span className="text-fg-muted">{scope ? t("selection") : t("all")}</span>
                <Button size="sm" variant="tertiary" onClick={() => {
                  if (scope) setScope(null);
                  else { setOpen(false); setPicking(true); }
                }}>{scope ? t("clearSelection") : t("pick")}</Button>
              </div>}
            </div>
          </PopoverContent>
        </Popover>
      </PreviewToolbarPortal>
      {guides && <SpacingGuides contentRef={contentRef} bands={bands} />}
      {picking && contentRef.current && (
        <RegionPicker root={contentRef.current} onFinish={(node) => {
          setPicking(false);
          if (node) {
            setScope(node);
            setShow(true);
            setOpen(true);
          } else triggerRef.current?.focus();
        }} />
      )}
    </>
  );
}

function SpacingGuides({ contentRef, bands }: { contentRef: PreviewSpacingProps["contentRef"]; bands: SpacingBand[] }) {
  const [hovered, setHovered] = useState<SpacingBand>();
  useLayoutEffect(() => {
    const root = contentRef.current;
    if (!root) return;
    // Listen on the live demo so guides never swallow clicks or wheel events.
    const move = (event: PointerEvent) => {
      const frame = root.getBoundingClientRect();
      const x = event.clientX - frame.left, y = event.clientY - frame.top;
      setHovered(bands.find((b) =>
        Math.abs(x - b.left - b.width / 2) <= Math.max(8, b.width / 2) &&
        Math.abs(y - b.top - b.height / 2) <= Math.max(8, b.height / 2)));
    };
    const leave = () => setHovered(undefined);
    root.addEventListener("pointermove", move);
    root.addEventListener("pointerleave", leave);
    return () => {
      root.removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", leave);
    };
  }, [contentRef, bands]);
  return (
    <div data-slot="spacing-overlay" aria-hidden="true" className="pointer-events-none absolute inset-0 z-action overflow-hidden">
      {bands.map((band, index) => {
        const { kind, top, left, width, height, vertical, utility, label, text } = band;
        return (
          <div key={index} data-spacing={kind} data-utility={utility} style={{ top, left, width, height }}
            className={cn("absolute flex items-center justify-center border-danger-border/40",
              kind === "gap" ? "bg-danger-border/12" : "bg-danger-border/7", vertical ? "border-x" : "border-y")}>
            {(label || hovered === band) && <span className={cn(
              "relative z-indicator shrink-0 whitespace-nowrap rounded bg-danger-surface px-1 font-mono text-label font-medium leading-4 text-fg-danger ring-1 ring-danger-border/45",
              vertical && "-rotate-90",
              hovered === band && "z-action",
            )}>{hovered === band ? utility : text}</span>}
          </div>
        );
      })}
    </div>
  );
}

function RegionPicker({ root, onFinish }: { root: HTMLElement; onFinish: (node: HTMLElement | null) => void }) {
  const t = useTranslations("preview.spacing");
  const [regions] = useState(() => {
    const frame = root.getBoundingClientRect();
    const visible = Array.from(spacingTargets(root).keys()).filter((node) => {
      const r = node.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.bottom > frame.top && r.top < frame.bottom && r.left < frame.right && r.right > frame.left;
    });
    const groups = visible.filter((node) => node.offsetHeight >= 48 && node.offsetWidth >= 80);
    return groups.length ? groups : visible;
  });
  const [current, setCurrent] = useState<HTMLElement | null>(null);
  const picker = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => { picker.current?.focus({ preventScroll: true }); }, []);
  function hit(x: number, y: number) {
    let element = document.elementsFromPoint(x, y).find((item) => root.contains(item));
    while (element && element !== root) {
      if (element instanceof HTMLElement && regions.includes(element)) return element;
      element = element.parentElement ?? undefined;
    }
    return null;
  }
  const frame = root.getBoundingClientRect();
  const rect = current?.getBoundingClientRect();
  return (
    <button type="button" ref={picker} data-slot="spacing-picker"
      className="absolute inset-0 z-action cursor-crosshair overflow-hidden bg-fg-default/5"
      onPointerMove={(event) => setCurrent(hit(event.clientX, event.clientY))}
      onClick={(event) => onFinish(event.detail ? hit(event.clientX, event.clientY) : current)}
      onKeyDown={(event) => {
        if (event.key === "Escape") onFinish(null);
        if (event.key.startsWith("Arrow") && regions.length) {
          event.preventDefault();
          event.stopPropagation();
          const direction = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1;
          const index = current ? regions.indexOf(current) : direction === 1 ? -1 : 0;
          setCurrent(regions[(index + direction + regions.length) % regions.length]);
        }
      }}>
      {rect && <span aria-hidden="true" className="absolute bg-danger-border/10 ring-2 ring-inset ring-danger-border"
        style={{ left: rect.left - frame.left, top: rect.top - frame.top, width: rect.width, height: rect.height }} />}
      <span className="absolute inset-x-0 top-3 mx-auto w-fit rounded-lg bg-inverse-background px-3 py-1.5 text-label text-fg-on-inverse shadow-control">
        {regions.length ? t("pickHint") : t("noRegions")}
      </span>
    </button>
  );
}
