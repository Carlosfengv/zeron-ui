import { useState } from "react";
import { createRoot } from "react-dom/client";
import { GlobalWorkerOptions } from "pdfjs-dist";
import { FileThumbnail } from "@zeron/ui/file-thumbnail";

GlobalWorkerOptions.workerSrc = new URL("/pdf.worker.min.mjs", location.href).href;

function PdfThumbnailFixture() {
  const [file, setFile] = useState<File>();
  return (
    <>
      <input type="file" aria-label="PDF" onChange={(event) => {
        setFile(event.currentTarget.files?.[0]);
        event.currentTarget.value = "";
      }} />
      <button type="button" onClick={() => setFile(undefined)}>Unmount</button>
      <button type="button" onClick={() => {
        GlobalWorkerOptions.workerPort = new Worker(GlobalWorkerOptions.workerSrc, { type: "module" });
      }}>Start host worker</button>
      <button type="button" onClick={() => {
        GlobalWorkerOptions.workerPort?.terminate();
        GlobalWorkerOptions.workerPort = null;
      }}>Stop host worker</button>
      {file && <FileThumbnail file={file} size={96} />}
    </>
  );
}

createRoot(document.getElementById("root")!).render(<PdfThumbnailFixture />);
