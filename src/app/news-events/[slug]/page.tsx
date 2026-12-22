import { notFound } from "next/navigation";
import { EventDocumentPage } from "@/components/event-document-page";
import { createPageMetadata } from "@/lib/seo";
import { newsEvents, findNewsEvent, newsEventHref, newsEventDocumentUrl } from "@/lib/news-events";

export const dynamicParams = false;
export function generateStaticParams() {
  return newsEvents.map((event) => ({ slug: event.slug }));
}
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const event = findNewsEvent((await params).slug);
  if (!event) notFound();
  return createPageMetadata({
    title: `${event.title} | Auxilee`,
    description: event.description,
    path: newsEventHref(event),
    image: event.image,
    imageAlt: event.imageAlt,
  });
}
export default async function NewsEventPage({ params }: { params: Promise<{ slug: string }> }) {
  const event = findNewsEvent((await params).slug);
  if (!event) notFound();
  return (
    <EventDocumentPage
      title={event.title}
      pdfUrl={newsEventDocumentUrl(event)}
      downloadFilename={event.downloadFilename}
      eyebrow={event.eyebrow}
      description={event.documentDescription}
    />
  );
}
