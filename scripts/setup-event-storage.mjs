import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { neon } from "@neondatabase/serverless";
import { put } from "@vercel/blob";
import { createHash } from "node:crypto";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// Preserve explicitly supplied deployment values; fill missing local values only.
try {
  const raw = await fs.readFile(path.join(root, ".env.local"), "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^"|"$/g, "");
  }
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
if (process.env.DEMO_STORAGE_PROJECT !== "auxilee-automation-demo") {
  throw new Error("Set DEMO_STORAGE_PROJECT=auxilee-automation-demo to confirm this is the demo.");
}
if (!process.env.DATABASE_URL || !process.env.BLOB_READ_WRITE_TOKEN) {
  throw new Error("Configure demo DATABASE_URL and BLOB_READ_WRITE_TOKEN before running this script.");
}
const sql = neon(process.env.DATABASE_URL);
const schema = await fs.readFile(path.join(root, "database/001-event-summaries.sql"), "utf8");
for (const statement of schema.split(";").map((part) => part.trim()).filter(Boolean)) {
  await sql.query(statement);
}
console.log("Demo event metadata table is ready.");

const initialEvents = JSON.parse(await fs.readFile(path.join(root, "database/initial-events.json"), "utf8"));
for (const event of initialEvents) {
  const existing = await sql`SELECT slug FROM event_summaries WHERE slug = ${event.slug}`;
  if (existing.length) {
    console.log("Preserved existing event:", event.slug);
    continue;
  }
  const bytes = await fs.readFile(path.join(root, "public/News and Events Page", event.document));
  if (bytes.length > 10 * 1024 * 1024 || bytes.subarray(0, 5).toString() !== "%PDF-") {
    throw new Error("Invalid initial event PDF: " + event.slug);
  }
  const digest = createHash("sha256").update(bytes).digest("hex").slice(0, 24);
  const blob = await put(`event-summaries/${event.slug}/${digest}.pdf`, bytes, {
    access: "public", contentType: "application/pdf", addRandomSuffix: false,
    allowOverwrite: true, cacheControlMaxAge: 31536000,
  });
  await sql`
    INSERT INTO event_summaries (
      slug, title, description, event_date, location, categories, image, image_alt,
      card_title, card_subtitle, eyebrow, document_description, pdf_url,
      download_url, download_filename, publication_status
    ) VALUES (
      ${event.slug}, ${event.title}, ${event.description}, ${event.date}::date,
      ${event.location}, ${event.categories}::text[], ${event.image}, ${event.imageAlt},
      ${event.cardTitle}, ${event.cardSubtitle}, ${event.eyebrow},
      ${event.documentDescription}, ${blob.url}, ${blob.downloadUrl},
      ${event.downloadFilename}, 'published'
    ) ON CONFLICT (slug) DO NOTHING
  `;
  console.log("Imported event and PDF:", event.slug);
}
console.log("Finished. Existing pages can now read their metadata from Postgres and PDFs from Blob.");
