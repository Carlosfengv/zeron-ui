// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { FileThumbnail } from "@zeron/ui/file-thumbnail";
import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";

vi.mock("pdfjs-dist", () => ({
  getDocument: vi.fn(),
  GlobalWorkerOptions: { workerSrc: "/local-worker.mjs" },
}));
vi.mock("pdfjs-dist/legacy/build/pdf.mjs", () => import("pdfjs-dist"));

const destroy = vi.fn(async () => {});
const cancel = vi.fn();
const renderPage = vi.fn(() => ({ promise: Promise.resolve(), cancel }));
function pdf() {
  const file = new File(["pdf"], "same.pdf", { type: "application/pdf" });
  file.arrayBuffer = async () => new ArrayBuffer(1);
  return file;
}

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/png;base64,AAA");
  vi.mocked(getDocument).mockReturnValue({
    destroy,
    promise: Promise.resolve({
      getPage: async () => ({ getViewport: () => ({ width: 100, height: 100 }), render: renderPage }),
    }),
  } as unknown as ReturnType<typeof getDocument>);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

it("never reuses a previous thumbnail for a different file with the same name", async () => {
  const { rerender } = render(<FileThumbnail file={pdf()} size={40} />);
  await screen.findByAltText("same.pdf");
  const broken = pdf();
  broken.arrayBuffer = async () => { throw new Error("unreadable"); };
  rerender(<FileThumbnail file={broken} size={40} />);
  expect(screen.queryByAltText("same.pdf")).toBeNull();
  expect((await screen.findByRole("img")).tagName).toBe("DIV");
  expect(GlobalWorkerOptions.workerSrc).toBe("/local-worker.mjs");
  expect(destroy).toHaveBeenCalledTimes(1);
});

it("cancels active PDF work and releases the document on unmount", async () => {
  let finish!: () => void;
  renderPage.mockReturnValueOnce({ cancel, promise: new Promise<void>((resolve) => { finish = resolve; }) });
  const { unmount } = render(<FileThumbnail file={pdf()} size={40} />);
  await waitFor(() => expect(renderPage).toHaveBeenCalled());
  unmount();
  finish();
  await waitFor(() => expect(destroy).toHaveBeenCalledTimes(1));
  expect(cancel).toHaveBeenCalledTimes(1);
});

it("shows the file placeholder when an image cannot be decoded", () => {
  const revoke = vi.fn();
  vi.stubGlobal("URL", class extends URL {
    static createObjectURL = () => "blob:test";
    static revokeObjectURL = revoke;
  });
  try {
    const { unmount } = render(<FileThumbnail file={new File([], "image.png", { type: "image/png" })} size={40} />);
    fireEvent.error(screen.getByAltText("image.png"));
    expect(screen.getByRole("img", { name: "image.png" }).tagName).toBe("DIV");
    unmount();
    expect(revoke).toHaveBeenCalledWith("blob:test");
  } finally {
    vi.unstubAllGlobals();
  }
});
