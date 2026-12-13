"use client";

import { useEffect, useState } from "react";
import { cn } from "#system/utils";

// ─── Lazy pdfjs loader ────────────────────────────────────────────────────
// Keep the host's PDF.js configuration. Bundle a matching local worker for
// consumers without their own worker URL. The legacy build also supports
// browsers without the Map helpers used by the current PDF.js renderer.
type PdfjsModule = typeof import("pdfjs-dist");
const needsLegacyRenderer = !("getOrInsertComputed" in Map.prototype) || !("getOrInsertComputed" in WeakMap.prototype);
let pdfjsPromise: Promise<PdfjsModule> | null = null;

async function loadPdfjs(): Promise<PdfjsModule> {
  if (!pdfjsPromise) {
    pdfjsPromise = import("pdfjs-dist").then((mod) => {
      if (!mod.GlobalWorkerOptions.workerPort && !mod.GlobalWorkerOptions.workerSrc) {
        mod.GlobalWorkerOptions.workerSrc = new URL(
          "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
          import.meta.url,
        ).href;
      }
      return mod;
    }).catch((error) => {
      pdfjsPromise = null;
      throw error;
    });
  }
  return pdfjsPromise;
}

async function renderPdfFirstPage(file: File, targetWidth: number, signal?: AbortSignal): Promise<string> {
  const host = await loadPdfjs();
  signal?.throwIfAborted();
  const pdfjs = needsLegacyRenderer ? await import("pdfjs-dist/legacy/build/pdf.mjs") : host;
  signal?.throwIfAborted();
  const buffer = await file.arrayBuffer();
  signal?.throwIfAborted();
  // Passing the host's shared worker explicitly keeps ownership out of the loading task.
  const { workerPort: port, workerSrc } = host.GlobalWorkerOptions;
  if (!port && pdfjs !== host) pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;
  const worker = port ? pdfjs.PDFWorker.create({ port }) : undefined;
  const task = pdfjs.getDocument({ data: buffer, worker });
  let renderTask: { cancel(): void } | undefined;
  let released: Promise<void> | undefined;
  const release = () => (released ??= task.destroy());
  const abort = () => {
    renderTask?.cancel();
    void release().catch(() => {});
  };
  signal?.addEventListener("abort", abort, { once: true });
  try {
    const pdf = await task.promise;
    signal?.throwIfAborted();
    const page = await pdf.getPage(1);
    signal?.throwIfAborted();
    const scale = (targetWidth * 2) / page.getViewport({ scale: 1 }).width;
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const rendering = page.render({ canvas, viewport });
    renderTask = rendering;
    await rendering.promise;
    signal?.throwIfAborted();
    return canvas.toDataURL("image/png");
  } finally {
    signal?.removeEventListener("abort", abort);
    await release();
  }
}

// ─── File thumbnail ───────────────────────────────────────────────────────
// Read-only square preview of a File. Images use object-cover via
// `URL.createObjectURL`; PDFs render the first page via pdfjs; while either is
// resolving a spinner is shown. Self-contained (border + surface + sizing) so
// it can be reused both inside the composer's preview row and to render
// already-sent attachments in a chat transcript.
interface FileThumbnailProps {
  file: File;
  /** Side length of the square thumbnail in pixels. */
  size: number;
  /** Disable the thumbnail border when a containing attachment card owns it. */
  bordered?: boolean;
  className?: string;
}

function FileThumbnail({ file, size, bordered = true, className }: FileThumbnailProps) {
  const isImage = file.type.startsWith("image/");
  const isPdf = file.type === "application/pdf";

  const [preview, setPreview] = useState<{ file: File; size: number; url: string | null }>();
  useEffect(() => {
    if (isImage) {
      const url = URL.createObjectURL(file);
      setPreview({ file, size, url });
      return () => URL.revokeObjectURL(url);
    }
    if (!isPdf) {
      setPreview(undefined);
      return;
    }

    const controller = new AbortController();
    renderPdfFirstPage(file, size, controller.signal)
      .catch(() => null)
      .then((url) => {
        if (!controller.signal.aborted) setPreview({ file, size, url });
      });
    return () => controller.abort();
  }, [file, size, isImage, isPdf]);

  // File names are not unique. Hide stale results even before the next effect runs.
  const current = preview?.file === file && preview.size === size ? preview : undefined;
  const previewUrl = current?.url;
  const isPending = (isImage || isPdf) && !current;

  return (
    <div
      data-slot="file-thumbnail"
      className={cn(
        "relative shrink-0 overflow-hidden bg-muted",
        bordered && "border border-border",
        "rounded-lg",
        className
      )}
      style={{ width: size, height: size }}
    >
      {previewUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={previewUrl}
          src={previewUrl}
          onError={() => setPreview((previous) => previous === current ? { file, size, url: null } : previous)}
          alt={file.name}
          className="absolute inset-0 w-full h-full object-cover"
        />
      ) : isPending ? (
        // Circular spinner while we wait for the preview to be ready.
        // Used for both images (brief URL-creation gap) and PDFs (longer
        // pdfjs render). The thin ring is mostly subtle (border-border)
        // with one quadrant accented (border-t-fg-muted) so the
        // `animate-spin` rotation reads as a moving arc.
        <div className="absolute inset-0 flex items-center justify-center">
          <div
            className="w-6 h-6 rounded-full border-2 border-border border-t-fg-muted animate-spin motion-reduce:animate-none"
            aria-label="Loading preview"
            role="status"
          />
        </div>
      ) : (
        // Generic document glyph for files with no renderable preview.
        // Inline SVG (not the icon system) so the thumbnail stays
        // self-contained for registry consumers.
        <div
          className="absolute inset-0 flex items-center justify-center text-fg-muted"
          role="img"
          aria-label={file.name}
        >
          <svg
            width={Math.max(16, size * 0.35)}
            height={Math.max(16, size * 0.35)}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
            <path d="M14 3v5h5" />
          </svg>
        </div>
      )}
    </div>
  );
}

export { FileThumbnail, loadPdfjs, renderPdfFirstPage };
export type { FileThumbnailProps };
