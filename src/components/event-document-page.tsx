import Link from "next/link";
import { NewsletterSignup } from "@/components/newsletter-signup";
import { Logo } from "@/components/site-content";
import { EventPdfViewer } from "@/components/event-pdf-viewer";

interface EventDocumentPageProps {
  title: string;
  pdfUrl: string;
  downloadUrl: string;
  downloadFilename: string;
  eyebrow: string;
  description: string;
}

export function EventDocumentPage({
  title,
  pdfUrl,
  downloadUrl,
  downloadFilename,
  eyebrow,
  description,
}: EventDocumentPageProps) {
  return (
    <main className="min-h-svh bg-[#f7f8fa] text-[#17243b]">
      <header className="flex min-h-[68px] items-center justify-between gap-5 border-b border-[#e1e5eb] bg-white px-3 py-2.5 sm:px-4 md:px-10 lg:px-12">
        <Logo />
        <nav className="flex shrink-0 items-center gap-1.5 sm:gap-2.5" aria-label="PDF actions">
          <a
            className="inline-flex min-h-10 items-center justify-center border border-[#173b73] px-2.5 text-xs font-medium text-[#173b73] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8eadd9] sm:min-h-[42px] sm:px-4 sm:text-sm"
            href={pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open PDF
          </a>
          <a
            className="inline-flex min-h-10 items-center justify-center bg-[#173b73] px-2.5 text-xs font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8eadd9] sm:min-h-[42px] sm:px-4 sm:text-sm"
            href={downloadUrl}
            download={downloadFilename}
          >
            Download PDF
          </a>
        </nav>
      </header>

      <article className="!m-0 !w-auto !transform-none !rounded-none !border-0 !bg-transparent !p-0 !shadow-none !transition-none hover:!transform-none hover:!rounded-none hover:!border-0 hover:!shadow-none">
        <div className="mx-auto w-[calc(100%-20px)] max-w-[1320px] pb-12 pt-6 sm:w-[96%] sm:pt-[34px]">
          <div className="mb-[18px] sm:mb-6">
            <p className="mb-2.5 text-[10px] font-semibold tracking-[0.1em] text-[#59697f] sm:text-xs">
              {eyebrow}
            </p>
            <h1 className="max-w-[900px] text-[clamp(24px,7vw,28px)] font-semibold leading-[1.15] tracking-[-0.025em] sm:text-[clamp(26px,3vw,36px)]">
              {title}
            </h1>
            <p className="mt-3 max-w-[760px] text-sm leading-[1.55] text-[#536176] sm:text-[15px]">
              {description}
            </p>
            <p className="mt-3.5 text-[13px] leading-6 text-[#697587]">
              Sample briefing from Auxilee · Demonstration site.{" "}
              <Link
                className="text-[#173b73] underline-offset-2 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8eadd9]"
                href="/news-events"
                rel="noopener noreferrer"
              >
                Back to News & Events.
              </Link>
            </p>
          </div>
          <EventPdfViewer pdfUrl={pdfUrl} downloadUrl={downloadUrl} title={title} downloadFilename={downloadFilename} />
        </div>
      </article>
      <NewsletterSignup source="event-summary" />
    </main>
  );
}
