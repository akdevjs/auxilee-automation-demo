import { notFound } from "next/navigation";
import { EventDocumentPage } from "@/components/event-document-page";
import { createPageMetadata } from "@/lib/seo";
import { newsEventHref, newsEventDocumentUrl } from "@/lib/news-events";
import { getPublishedNewsEvent } from "@/lib/news-events-db";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const event = await getPublishedNewsEvent((await params).slug);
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
  const event = await getPublishedNewsEvent((await params).slug);
  if (!event) notFound();
  return (
    <EventDocumentPage
      title={event.title}
      pdfUrl={newsEventDocumentUrl(event)}
      downloadUrl={event.downloadUrl}
      downloadFilename={event.downloadFilename}
      eyebrow={event.eyebrow}
      description={event.documentDescription}
    />
  );
}
