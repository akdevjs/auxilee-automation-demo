"use client";

import { useEffect, useRef, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import type { PDFDocumentProxy } from "pdfjs-dist";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

interface EventPdfRendererProps {
  pdfUrl: string;
  downloadUrl: string;
  title: string;
  downloadFilename: string;
}

export function EventPdfRenderer({ pdfUrl, downloadUrl, title, downloadFilename }: EventPdfRendererProps) {
  const pageContainerRef = useRef<HTMLDivElement>(null);
  const [pageWidth, setPageWidth] = useState(0);
  const [pageCount, setPageCount] = useState(0);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    const container = pageContainerRef.current;
    if (!container) return;

    const observer = new ResizeObserver(([entry]) => {
      if (entry) setPageWidth(Math.floor(entry.contentRect.width));
    });

    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  const handleLoadSuccess = ({ numPages }: PDFDocumentProxy) => {
    setPageCount(numPages);
  };

  const handleLoadError = (error: Error) => {
    console.error("Unable to load the event PDF.", error);
    setHasError(true);
  };

  const handleRenderError = (error: Error) => {
    console.error("Unable to render an event PDF page.", error);
    setHasError(true);
  };

  if (hasError) {
    return (
      <div className="bg-white p-6 text-[#17243b]" role="alert">
        <p>Unable to display the document. You can open or download the PDF directly.</p>
        <div className="mt-3 flex flex-wrap gap-3">
          <a
            className="text-[#173b73] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8eadd9]"
            href={pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open PDF
          </a>
          <a
            className="text-[#173b73] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8eadd9]"
            href={downloadUrl}
            download={downloadFilename}
          >
            Download PDF
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0" ref={pageContainerRef} aria-label={`${title} document pages`}>
      <Document
        file={pdfUrl}
        onLoadSuccess={handleLoadSuccess}
        onLoadError={handleLoadError}
        onSourceError={handleLoadError}
        loading={
          <p className="px-4 py-7 text-center text-sm text-[#536176]" role="status">
            Loading document...
          </p>
        }
        error={null}
      >
        {pageCount > 0 && pageWidth > 0 ? (
          <div className="flex flex-col gap-3 sm:gap-5">
            {Array.from({ length: pageCount }, (_, index) => (
              <Page
                key={`${pdfUrl}-${index + 1}`}
                className="mx-auto block w-fit max-w-full overflow-hidden bg-white shadow-sm"
                pageNumber={index + 1}
                width={pageWidth}
                onRenderError={handleRenderError}
                aria-label={`Page ${index + 1} of ${pageCount}`}
              />
            ))}
          </div>
        ) : (
          <p className="px-4 py-7 text-center text-sm text-[#536176]" role="status">
            Loading document...
          </p>
        )}
      </Document>
    </div>
  );
}
