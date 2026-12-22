import "server-only";
import { cache } from "react";
import { neon } from "@neondatabase/serverless";
import type { NewsEvent } from "./news-events";

function database() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("The demo event database has not been configured.");
  return neon(url);
}

function toEvent(row: Record<string, unknown>): NewsEvent {
  return {
    slug: String(row.slug),
    title: String(row.title),
    description: String(row.description),
    date: String(row.event_date),
    location: String(row.location),
    categories: row.categories as string[],
    image: String(row.image),
    imageAlt: String(row.image_alt),
    cardTitle: String(row.card_title),
    cardSubtitle: String(row.card_subtitle),
    eyebrow: String(row.eyebrow),
    documentDescription: String(row.document_description),
    documentUrl: String(row.pdf_url),
    downloadUrl: String(row.download_url),
    downloadFilename: String(row.download_filename),
  };
}

// Request-scoped memoization shares one query between metadata and page rendering.
// No build-time event list: newly published slugs work without another deployment.
export const getPublishedNewsEvents = cache(async (): Promise<NewsEvent[]> => {
  const sql = database();
  const rows = await sql`
    SELECT slug, title, description, to_char(event_date, 'YYYY-MM-DD') AS event_date,
      location, categories, image, image_alt, card_title, card_subtitle, eyebrow,
      document_description, pdf_url, download_url, download_filename
    FROM event_summaries
    WHERE publication_status = 'published'
    ORDER BY event_summaries.event_date DESC, created_at DESC, slug ASC
  `;
  return rows.map(toEvent);
});

export const getPublishedNewsEvent = cache(async (slug: string): Promise<NewsEvent | undefined> => {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 160) return undefined;
  const sql = database();
  const rows = await sql`
    SELECT slug, title, description, to_char(event_date, 'YYYY-MM-DD') AS event_date,
      location, categories, image, image_alt, card_title, card_subtitle, eyebrow,
      document_description, pdf_url, download_url, download_filename
    FROM event_summaries
    WHERE slug = ${slug} AND publication_status = 'published'
    LIMIT 1
  `;
  return rows[0] ? toEvent(rows[0]) : undefined;
});
