"use client";

import dynamic from "next/dynamic";
import { Component, type ErrorInfo, type ReactNode } from "react";

interface EventPdfRendererProps {
  pdfUrl: string;
  downloadUrl: string;
  title: string;
  downloadFilename: string;
}

const EventPdfRenderer = dynamic<EventPdfRendererProps>(
  () => import("./event-pdf-renderer").then((module) => module.EventPdfRenderer),
  {
    ssr: false,
    loading: () => (
      <p className="px-4 py-7 text-center text-sm text-[#536176]" role="status">
        Loading document...
      </p>
    ),
  },
);

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class RendererErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Unable to load the PDF viewer.", error, errorInfo);
  }

  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

export function EventPdfViewer({ pdfUrl, downloadUrl, title, downloadFilename }: EventPdfRendererProps) {
  return (
    <RendererErrorBoundary
      fallback={
        <div className="my-6 bg-white p-5 text-sm leading-6 text-[#17243b]" role="alert">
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
      }
    >
      <EventPdfRenderer pdfUrl={pdfUrl} downloadUrl={downloadUrl} title={title} downloadFilename={downloadFilename} />
    </RendererErrorBoundary>
  );
}
