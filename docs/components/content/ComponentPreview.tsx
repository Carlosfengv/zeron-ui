"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
} from "react";
import { useIcon } from "@zeron/icons/context";
import { Tabs, TabsList, TabItem } from "@zeron/ui/tabs";
import { Tooltip } from "@zeron/ui/tooltip";
import { Switch } from "@zeron/ui/switch";
import { Button } from "@zeron/ui/button";
import { AnimatePresence } from "motion/react";
import { useTranslations } from "next-intl";
import { figmaCaptureToast } from "@docs/components/content/FigmaCaptureToaster";
import { InspectOverlay } from "@docs/components/playground/InspectOverlay";
import { PreviewSpacing } from "@docs/components/playground/PreviewSpacing";
import {
  copyElementToFigma,
  getFigmaCaptureBusy,
  preloadFigmaCapture,
  resolveFigmaCaptureTarget,
  subscribeFigmaCaptureBusy,
} from "@docs/lib/figma-capture";
import { PortalContainerProvider } from "@zeron/ui/system/portal-container-context";
import { cn } from "@zeron/ui/system/utils";
import type { CodeBlock as CodeBlockType } from "@zeron/ui/code-block";
import type { PreviewCode } from "@docs/lib/preview-source";
import { usePreviewSource } from "@docs/components/content/use-preview-source";
import { PreviewCodeFallback } from "@docs/components/content/PreviewCodeFallback";
import { PreviewToolbarProvider, PreviewToolbarSlot } from "./PreviewToolbar";

function FigmaIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="currentColor"
      className={className}
    >
      <path d="M5.5 1a2.5 2.5 0 0 0 0 5H8V1H5.5Z" />
      <path d="M5.5 6a2.5 2.5 0 0 0 0 5H8V6H5.5Z" opacity=".8" />
      <path d="M5.5 11a2.5 2.5 0 1 0 2.5 2.5V11H5.5Z" opacity=".6" />
      <path d="M8 1v5h2.5a2.5 2.5 0 0 0 0-5H8Z" opacity=".7" />
      <circle cx="10.5" cy="8.5" r="2.5" opacity=".9" />
    </svg>
  );
}

export interface PlaybackButton {
  icon: ReactNode;
  tooltip: string;
  onClick: () => void;
}

interface ComponentPreviewProps {
  className?: string;
  title?: string;
  code: PreviewCode;
  /** Keep stateful live demos mounted while reading Code. */
  preservePreview?: boolean;
  /** Legacy replay callback */
  onReplay?: () => void;
  /** Custom playback button (overrides onReplay) */
  playbackButton?: PlaybackButton;
  /** Padding around the preview content. Use "compact" when the demo
   *  is a self-contained block that already supplies its own breathing
   *  room (dialogs, full-bleed cards). "responsive" is compact on mobile
   *  and default on desktop — for big demos that feel cramped on phones.
   *  "none" removes the padding entirely so the demo bleeds to the
   *  preview frame (full-width tables, scroll areas).
   *  Defaults to "default". */
  padding?: "default" | "compact" | "responsive" | "none";
  /** Override the minimum height of the preview area. Accepts any Tailwind
   *  min-height class (e.g. `min-h-[280px]`). Defaults to `min-h-[120px]`.
   *  Useful when a demo opens floating UI (popovers, dropdowns) that needs
   *  vertical room. */
  minHeightClass?: string;
  /** Vertical alignment of the preview content. Defaults to "center". */
  align?: "center" | "top" | "bottom";
  /** Show the Inspect toggle (pixel rulers + box-model inspector). Defaults to
   *  true; set false for previews where an overlay would get in the way. */
  inspectable?: boolean;
  /** Let the live preview expand to the browser's native full-screen mode. */
  fullScreenable?: boolean;
  /** A dedicated, chrome-free preview URL. When provided, the preview action
   *  opens this URL in a separate tab instead of requesting native fullscreen. */
  standaloneHref?: string;
  /** Stretch the preview and its active panel to fill the available height. */
  fill?: boolean;
  /** Allow wheel or trackpad scrolling to continue to the document after the
   *  live preview reaches its top or bottom edge. */
  allowScrollChaining?: boolean;
  /** Render the preview in a browser-like frame. Intended for full block demos. */
  browserFrame?: boolean;
  /** Explicit DOM target for Figma capture. Use for portaled components whose
   *  rendered layer is not a descendant of the preview content. */
  figmaCaptureTargetRef?: RefObject<Element | null>;
  /** Marks this preview as the canonical static cover source for its component. */
  coverSource?: boolean;
  children: ReactNode;
}

export function ComponentPreview({
  className,
  title,
  code,
  preservePreview = false,
  onReplay,
  playbackButton,
  padding = "default",
  minHeightClass = "min-h-[120px]",
  align = "center",
  inspectable = true,
  fullScreenable = false,
  standaloneHref,
  fill = false,
  allowScrollChaining = false,
  browserFrame = false,
  figmaCaptureTargetRef,
  coverSource = false,
  children,
}: ComponentPreviewProps) {
  const t = useTranslations("preview");
  const [tab, setTab] = useState(0);
  const [codePointerIntent, setCodePointerIntent] = useState(false);
  const [codeFocusIntent, setCodeFocusIntent] = useState(false);
  const source = usePreviewSource(code, tab === 1 || codePointerIntent || codeFocusIntent);
  const codeIntentProps = {
    onPointerEnter: () => setCodePointerIntent(true),
    onPointerLeave: () => setCodePointerIntent(false),
    onFocus: () => setCodeFocusIntent(true),
    onBlur: () => setCodeFocusIntent(false),
  };
  const [inspect, setInspect] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [figmaCopyState, setFigmaCopyState] = useState<
    "idle" | "copying" | "copied" | "error"
  >("idle");
  const figmaCaptureBusy = useSyncExternalStore(
    subscribeFigmaCaptureBusy,
    getFigmaCaptureBusy,
    () => false,
  );
  const isFigmaCopying =
    figmaCopyState === "copying" || figmaCaptureBusy;
  const [CodeBlock, setCodeBlock] = useState<typeof CodeBlockType | null>(null);
  const [codeBlockLoadFailed, setCodeBlockLoadFailed] = useState(false);
  const [codeBlockRetryKey, setCodeBlockRetryKey] = useState(0);
  const ReplayIcon = useIcon("rotate-ccw");
  const SearchIcon = useIcon("search");
  const previewRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [frameElement, setFrameElement] = useState<HTMLDivElement | null>(null);
  const setFrameRef = useCallback((node: HTMLDivElement | null) => {
    frameRef.current = node;
    setFrameElement(node);
  }, []);

  const toggleFullscreen = () => {
    const frame = frameRef.current;
    if (!frame) return;

    if (document.fullscreenElement === frame) {
      void document.exitFullscreen().catch(() => {});
      return;
    }

    void frame.requestFullscreen().catch(() => {});
  };

  const prewarmFigmaCapture = useCallback(() => {
    void preloadFigmaCapture().catch(() => {
      // The click retries the request and surfaces an actionable error.
    });
  }, []);

  const copyToFigma = async () => {
    if (isFigmaCopying) return;

    let captureTarget: Element;
    try {
      if (!previewRef.current) {
        throw new Error("The component preview is not mounted");
      }
      captureTarget = resolveFigmaCaptureTarget(
        previewRef.current,
        figmaCaptureTargetRef?.current,
      );
    } catch (error) {
      console.error("Unable to resolve the Figma capture target", error);
      setFigmaCopyState("error");
      const toastId = figmaCaptureToast.loading(t("copyingToFigma"));
      figmaCaptureToast.update(toastId, {
        title: t("copyToFigmaFailed"),
        status: "error",
        duration: 4_000,
      });
      return;
    }

    let copyPromise: Promise<void>;
    try {
      copyPromise = copyElementToFigma(captureTarget);
    } catch {
      return;
    }

    setFigmaCopyState("copying");
    const toastId = figmaCaptureToast.loading(t("copyingToFigma"));
    try {
      await copyPromise;
      setFigmaCopyState("copied");
      figmaCaptureToast.update(toastId, {
        title: t("copiedToFigma"),
        status: "success",
        duration: 3_000,
      });
    } catch (error) {
      console.error("Unable to copy component preview to Figma", error);
      setFigmaCopyState("error");
      figmaCaptureToast.update(toastId, {
        title: t("copyToFigmaFailed"),
        status: "error",
        duration: 4_000,
      });
    }
  };

  // Keep the code engine out of the initial preview bundle. The module is
  // fetched only after someone opens the Code tab.
  useEffect(() => {
    if (tab !== 1 || CodeBlock) return;

    let cancelled = false;

    import("@zeron/ui/code-block")
      .then(({ CodeBlock: LoadedCodeBlock }) => {
        if (!cancelled) {
          setCodeBlock(() => LoadedCodeBlock);
          setCodeBlockLoadFailed(false);
        }
      })
      .catch(() => {
        if (!cancelled) setCodeBlockLoadFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [tab, CodeBlock, codeBlockRetryKey]);

  useEffect(() => {
    const syncFullscreenState = () => setIsFullscreen(document.fullscreenElement === frameRef.current);
    document.addEventListener("fullscreenchange", syncFullscreenState);
    return () => document.removeEventListener("fullscreenchange", syncFullscreenState);
  }, []);

  const showButton = !!playbackButton || !!onReplay;
  // Inspect only applies to the live Preview tab. When on, reserve a strip at
  // the top/left of the frame for the rulers (so they sit above the toggles and
  // fit the outer border without overlapping the header or content).
  const inspecting = inspectable && inspect && tab === 0;

  return (
    <PreviewToolbarProvider floating={isFullscreen}>
    <PortalContainerProvider value={isFullscreen ? frameElement : null}>
      <div
        ref={setFrameRef}
        className={cn(
          "relative isolate flex w-full flex-col gap-0 duration-moderate ease-out has-[:focus-visible]:ring-1 has-[:focus-visible]:ring-inset has-[:focus-visible]:ring-fg-default/40",
          browserFrame
            ? "overflow-hidden rounded-xl border-hairline border-border bg-surface-floating shadow-control"
            : "rounded-3xl bg-surface-raised p-2",
          fill && "h-full min-h-0",
          className,
          isFullscreen && "h-svh w-screen rounded-none p-0",
        )}
      >
      {/* Tab bar — min-height reserves the playback button's height (h-10 + pt-3)
          so the header doesn't shift when the button mounts/unmounts. A hairline
          along the bottom separates it from the preview/code below. Its own
          opaque background sits above the inspect overlay (z-overlay > z-action) so the
          ruler ticks tuck cleanly under it. */}
      <div
        style={isFullscreen ? { display: "none" } : undefined}
        className={cn(
          "relative z-overlay flex shrink-0 items-center justify-between gap-1",
          browserFrame
            ? "@container/preview-bar h-11 border-b border-border-subtle bg-surface-floating px-2 sm:grid sm:grid-cols-[minmax(3.5rem,1fr)_minmax(0,auto)_minmax(max-content,1fr)] sm:px-4"
            : "px-1.5 py-1",
        )}
      >
        <div className={cn("flex min-w-0 items-center gap-1", browserFrame && "sm:justify-self-start")}>
          {browserFrame && (
            <div aria-hidden="true" className="hidden shrink-0 items-center gap-2 @md/preview-bar:flex">
              <span className="size-2.5 rounded-full bg-[#ff5f57]" />
              <span className="size-2.5 rounded-full bg-[#ffbd2e]" />
              <span className="size-2.5 rounded-full bg-[#28c840]" />
            </div>
          )}
          {title && !browserFrame && (
            <span className="truncate px-4 py-2.5 text-fg-default font-semibold">
              {title}
            </span>
          )}
          {!browserFrame && (
            <Tabs value={String(tab)} onValueChange={(value) => setTab(Number(value))} variant="segment">
              <TabsList activationMode="manual">
                <TabItem value="0" label={t("preview")} />
                <TabItem value="1" label={t("code")} {...codeIntentProps} />
              </TabsList>
            </Tabs>
          )}
        </div>
        {browserFrame && title && (
          <div className="hidden max-w-[24rem] items-center gap-2 truncate rounded-full bg-surface-raised px-3 py-1.5 text-label text-fg-muted sm:flex">
            <SearchIcon aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={1.5} />
            <span className="truncate">block preview / {title.replace(/\.tsx$/, "")}</span>
          </div>
        )}
        <div className={cn("ml-auto flex shrink-0 items-center gap-1", browserFrame && "max-w-full overflow-x-auto [scrollbar-width:none] @max-xs/preview-bar:gap-0 sm:ml-0 sm:justify-self-end")}>
          {browserFrame && (
            <Tabs value={String(tab)} onValueChange={(value) => setTab(Number(value))} variant="segment" className="shrink-0">
              <TabsList activationMode="manual">
                <TabItem value="0" label={t("preview")} className="@max-xs/preview-bar:px-1.5" />
                <TabItem value="1" label={t("code")} className="@max-xs/preview-bar:px-1.5" {...codeIntentProps} />
              </TabsList>
            </Tabs>
          )}
          {!isFullscreen && <PreviewToolbarSlot className="flex items-center empty:hidden @xs/preview-bar:gap-1" />}
          {inspectable && tab === 0 && (
            <Switch
              label={t("inspect")}
              checked={inspect}
              onToggle={() => setInspect((v) => !v)}
              className="h-8 px-2 rounded-lg"
            />
          )}
          {tab === 0 && (
            <Tooltip
              content={
                isFigmaCopying
                  ? t("copyingToFigma")
                  : figmaCopyState === "copied"
                    ? t("copiedToFigma")
                    : figmaCopyState === "error"
                      ? t("retryCopyToFigma")
                      : t("copyToFigma")
              }
              side="top"
            >
              <Button
                variant="ghost"
                iconOnly
                size="sm"
                className="h-8 w-8"
                aria-label={
                  isFigmaCopying
                    ? t("copyingToFigma")
                    : figmaCopyState === "error"
                      ? t("retryCopyToFigma")
                      : t("copyToFigma")
                }
                disabled={isFigmaCopying}
                loading={isFigmaCopying}
                onClick={copyToFigma}
                onFocus={prewarmFigmaCapture}
                onPointerDown={prewarmFigmaCapture}
                onPointerEnter={prewarmFigmaCapture}
              >
                <FigmaIcon className="size-4" />
              </Button>
            </Tooltip>
          )}
          {standaloneHref && (
            <Tooltip content={t("openStandalone")} side="top">
              <Button
                asChild
                variant="ghost"
                iconOnly
                size="sm"
                className="h-8 w-8"
              >
                <a
                  aria-label={t("openStandalone")}
                  href={standaloneHref}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 3h7v7M21 3l-9 9M11 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6" />
                  </svg>
                </a>
              </Button>
            </Tooltip>
          )}
          {fullScreenable && !standaloneHref && tab === 0 && (
            <Tooltip content={isFullscreen ? t("exitFullscreen") : t("fullscreen")} side="top">
              <Button
                variant="ghost"
                iconOnly
                size="sm"
                className="h-8 w-8"
                aria-label={isFullscreen ? t("exitFullscreen") : t("fullscreen")}
                onClick={toggleFullscreen}
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M8 3H3v5M16 3h5v5M21 16v5h-5M3 16v5h5" />
                </svg>
              </Button>
            </Tooltip>
          )}
          {showButton && (
            <Tooltip content={playbackButton?.tooltip ?? t("replayAnimation")} side="top">
              <Button
                variant="ghost"
                iconOnly
                size="lg"
                onClick={playbackButton?.onClick ?? onReplay}
                className="h-10 w-10 text-fg-muted/60"
                aria-label={playbackButton?.tooltip ?? t("replayAnimation")}
              >
                {playbackButton?.icon ?? <ReplayIcon size={16} strokeWidth={1.5} />}
              </Button>
            </Tooltip>
          )}
        </div>
      </div>
      {isFullscreen && <PreviewToolbarSlot />}

      {/* Content. Wrapped so its rectangular bottom corners get clipped
          to the outer container's rounded shape (rounded-xl / rounded-3xl
          depending on shape). overflow-hidden alone on the outer would
          re-clip the Tabs focus ring above; this scoped clipper
          uses `border-bottom-*-radius: inherit` so it adopts whichever
          shape is active, and leaves the top corners square (the tab
          bar sits above, well below the outer's curved top edge). */}
      <div
        className={cn(
          "overflow-hidden",
          browserFrame && "relative",
          browserFrame || isFullscreen ? "rounded-none border-0" : "rounded-2xl border-hairline border-border",
          (isFullscreen || fill) && "flex min-h-0 flex-1 flex-col",
        )}
      >
        {(tab === 0 || preservePreview) && (
          <div
            ref={previewRef}
            hidden={tab !== 0}
            style={tab !== 0 ? { display: "none" } : undefined}
            data-component-cover-source={coverSource ? "true" : undefined}
            data-slot="component-preview-content"
            data-fullscreen={isFullscreen || undefined}
            className={cn(
              "group/preview-content relative flex justify-center bg-surface-floating",
              isFullscreen || fill
                ? cn(
                  "min-h-0 flex-1 overflow-y-auto [&>*]:min-h-full [&>*]:w-full [&>*]:min-w-0",
                  !allowScrollChaining && "overscroll-contain",
                )
                : minHeightClass,
              align === "bottom" ? "items-end" : align === "top" ? "items-start" : "items-center",
              isFullscreen || padding === "none"
                ? "p-0"
                : padding === "compact"
                  ? "px-3 py-3"
                  : padding === "responsive"
                    ? "px-4 py-4 sm:px-8 sm:py-12"
                    : "px-8 py-12"
            )}
          >
            {children}
          </div>
        )}
        {browserFrame && (
          <PreviewSpacing
            key={title}
            contentRef={previewRef}
            active={tab === 0}
            inspecting={inspecting}
            onActivate={() => setInspect(false)}
          />
        )}
        {tab === 1 && (CodeBlock && source.source !== undefined ? (
          <div
            className={cn(
              "min-w-0 overflow-auto bg-surface-floating text-label",
              isFullscreen || fill ? "min-h-0 flex-1" : minHeightClass,
            )}
          >
            <CodeBlock
              file={{ name: title ?? "example.tsx", lang: "tsx", contents: source.source.trim() }}
              className="min-h-full rounded-none border-0"
              messages={{
                copy: t("copy"),
                copied: t("copied"),
                copyFailed: t("copyFailed"),
                wrap: t("wrap"),
                scroll: t("scroll"),
                highlightLoading: t("highlighting"),
                highlightFailed: t("highlightFailed"),
                highlightRetry: t("highlightRetry"),
              }}
            />
          </div>
        ) : (
          <div
            className={cn("min-w-0 overflow-auto bg-surface-floating", isFullscreen || fill ? "min-h-0 flex-1" : minHeightClass)}
          >
            <PreviewCodeFallback
              key={typeof code === "string" ? code : code.url}
              source={source.source}
              sourceFailed={source.failed === true}
              highlightFailed={codeBlockLoadFailed}
              onSourceRetry={source.retry}
              onHighlightRetry={() => {
                setCodeBlockLoadFailed(false);
                setCodeBlockRetryKey((current) => current + 1);
              }}
            />
          </div>
        ))}
      </div>

      {/* Inspector — sits over the whole frame so its rulers reach the outer
          border and clear the header toggles. Fades in/out with the toggle. */}
      <AnimatePresence>
        {inspecting && (
          <InspectOverlay key="inspect" frameRef={frameRef} contentRef={previewRef} />
        )}
      </AnimatePresence>
      </div>
    </PortalContainerProvider>
    </PreviewToolbarProvider>
  );
}
