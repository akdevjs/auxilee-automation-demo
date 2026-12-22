import "server-only";
import { neon } from "@neondatabase/serverless";
import { PDFDocument } from "pdf-lib";
import { getAccessToken } from "./zoho";
import { MAX_EVENT_PDF_BYTES, uploadEventPdf } from "./event-pdf-storage";
import { MAX_EVENT_BANNER_BYTES, uploadEventBanner } from "./event-image-storage";

const MODULE = "Event_Summaries";
const DEMO_ORG = "952439464";

export class PublicationError extends Error {}
export interface PreparedSummary {
  kind: "publish";
  recordId: string;
  title: string;
  description: string;
  date: string;
  location: string;
  categories: string[];
  cardTitle: string;
  cardSubtitle: string;
  bannerAttachmentId: string | null;
  attachmentId: string;
  filename: string;
}
export type Preparation = PreparedSummary | { kind: "skip"; reason: string; url?: string };

export function assertDemoPublishingConfig() {
  if (process.env.DEMO_STORAGE_PROJECT !== "auxilee-automation-demo" ||
      process.env.ZOHO_PUBLISH_ORG_ID !== DEMO_ORG) {
    throw new PublicationError("The demo publishing guard is not configured.");
  }
  const site = new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3010");
  if (!["auxilee-automation-demo.vercel.app", "localhost", "127.0.0.1"].includes(site.hostname)) {
    throw new PublicationError("Publishing is restricted to the demonstration website.");
  }
  if (!process.env.DATABASE_URL || !process.env.BLOB_READ_WRITE_TOKEN) {
    throw new PublicationError("Demo storage is not connected.");
  }
}
function database() {
  assertDemoPublishingConfig();
  return neon(process.env.DATABASE_URL!);
}
function apiRoot() {
  const url = new URL(process.env.ZOHO_API_URL || "");
  if (url.origin !== "https://www.zohoapis.com") {
    throw new PublicationError("The demo must use its configured US Zoho API.");
  }
  return url.origin + "/crm/v8";
}
export async function crm(path: string, init: RequestInit = {}) {
  const token = await getAccessToken();
  const response = await fetch(apiRoot() + path, {
    ...init, cache: "no-store", redirect: "error",
    signal: AbortSignal.timeout(45000),
    headers: { Authorization: "Zoho-oauthtoken " + token, ...init.headers },
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new PublicationError("The demo Zoho token needs custom-module and organization permissions.");
    }
    if (response.status === 404) throw new PublicationError("The event record or its PDF could not be found.");
    throw new Error("Zoho publishing request failed with HTTP " + response.status);
  }
  return response;
}
export async function verifyDemoOrganization() {
  assertDemoPublishingConfig();
  const json = await (await crm("/org")).json();
  if (String(json.org?.[0]?.zgid) !== DEMO_ORG) {
    throw new PublicationError("The connected Zoho account is not the DreamXtechnology demo organization.");
  }
}
async function readRecord(recordId: string): Promise<Record<string, unknown>> {
  const json = await (await crm("/" + MODULE + "/" + recordId)).json();
  const record = json.data?.[0];
  if (!record || String(record.id) !== recordId) throw new PublicationError("The event record could not be found.");
  return record;
}
async function updateRecord(recordId: string, fields: Record<string, unknown>) {
  const json = await (await crm("/" + MODULE + "/" + recordId, {
    method: "PUT", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ data: [{ id: recordId, ...fields }], trigger: [] }),
  })).json();
  if (json.data?.[0]?.code !== "SUCCESS") {
    throw new Error("Zoho did not confirm the event status update.");
  }
}
function requiredText(record: Record<string, unknown>, key: string, maximum: number) {
  const value = typeof record[key] === "string" ? record[key].trim() : "";
  if (!value || value.length > maximum) throw new PublicationError("Complete the event title, description and date before publishing.");
  return value;
}
export function parseSummary(recordId: string, record: Record<string, unknown>): PreparedSummary {
  const title = requiredText(record, "Name", 250);
  const description = requiredText(record, "Description", 5000);
  const date = requiredText(record, "Event_Date", 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date) {
    throw new PublicationError("Choose a valid event date before publishing.");
  }
  const files = record.PDF_Document;
  if (!Array.isArray(files) || files.length !== 1 || !files[0] || typeof files[0] !== "object") {
    throw new PublicationError("Upload exactly one PDF in PDF Document before publishing.");
  }
  const file = files[0] as Record<string, unknown>;
  const attachmentId = String(file.attachment_Id || file.id || "");
  const filename = String(file.File_Name__s || file.file_Name || file.File_Name || file.name || "");
  if (!/^\d{10,25}$/.test(attachmentId) || !/\.pdf$/i.test(filename)) {
    throw new PublicationError("PDF Document must contain a PDF file.");
  }
  const allowed = ["Industry Events", "Construction & Infrastructure", "Federal Contracting"];
  const selected = Array.isArray(record.Categories) && record.Categories.length
    ? record.Categories : [record.Category || "Industry Events"];
  if (selected.some((value) => typeof value !== "string" || !allowed.includes(value))) {
    throw new PublicationError("Select valid event categories.");
  }
  const banner = record.Banner_Image;
  let bannerAttachmentId: string | null = null;
  if (Array.isArray(banner) && banner.length) {
    if (banner.length !== 1 || !banner[0] || typeof banner[0] !== "object") {
      throw new PublicationError("Upload one banner image.");
    }
    const image = banner[0] as Record<string, unknown>;
    bannerAttachmentId = String(image.attachment_Id || image.id || "");
    const name = String(image.File_Name__s || image.file_Name || image.File_Name || image.name || "");
    if (!/^\d{10,25}$/.test(bannerAttachmentId) || !/\.(jpe?g|png|webp)$/i.test(name)) {
      throw new PublicationError("Banner Image must be a JPEG, PNG or WebP file.");
    }
  }
  return {
    kind: "publish", recordId, title, description, date,
    location: String(record.Location || "").slice(0, 300),
    categories: [...new Set(selected as string[])],
    cardTitle: String(record.Card_Title || title).trim().slice(0, 120),
    cardSubtitle: String(record.Card_Subtitle || description).trim().slice(0, 160),
    bannerAttachmentId,
    attachmentId, filename: filename.replace(/[^a-zA-Z0-9._ -]/g, "-").slice(-150),
  };
}
export async function prepareSummary(recordId: string): Promise<Preparation> {
  await verifyDemoOrganization();
  const record = await readRecord(recordId);
  if (record.Publication_Status === "Published") {
    const sql = database();
    const rows = await sql`SELECT slug FROM event_summaries WHERE zoho_record_id = ${recordId} AND publication_status = 'published'`;
    if (rows[0]) return { kind: "skip", reason: "already-published", url: websiteUrl(String(rows[0].slug)) };
    throw new PublicationError("This record has no published page. Set Ready to Publish to publish it.");
  }
  if (!["Ready to Publish", "Processing"].includes(String(record.Publication_Status))) {
    return { kind: "skip", reason: "not-ready" };
  }
  const summary = parseSummary(recordId, record);
  if (record.Publication_Status !== "Processing") {
    await updateRecord(recordId, { Publication_Status: "Processing", Publication_Error: null });
  }
  return summary;
}
export function websiteUrl(slug: string) {
  return new URL("/news-events/" + slug, process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3010").href;
}
async function readAttachment(recordId: string, attachmentId: string, maximum: number) {
  const response = await crm("/" + MODULE + "/" + recordId +
    "/actions/download_fields_attachment?fields_attachment_id=" + encodeURIComponent(attachmentId));
  if (Number(response.headers.get("content-length")) > maximum || !response.body) {
    throw new PublicationError("The attachment exceeds its allowed size (PDF 10 MB, banner 5 MB).");
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const next = await reader.read();
      if (next.done) break;
      size += next.value.byteLength;
      if (size > maximum) {
        await reader.cancel();
        throw new PublicationError("The attachment exceeds its allowed size (PDF 10 MB, banner 5 MB).");
      }
      chunks.push(next.value);
    }
  } finally { reader.releaseLock(); }
  return Buffer.concat(chunks);
}
async function readPdf(recordId: string, attachmentId: string) {
  const bytes = await readAttachment(recordId, attachmentId, MAX_EVENT_PDF_BYTES);
  try {
    if (bytes.subarray(0, 5).toString() !== "%PDF-") throw new Error("Invalid PDF header");
    const pdf = await PDFDocument.load(bytes, { throwOnInvalidObject: true });
    if (pdf.getPageCount() < 1 || pdf.getPageCount() > 100) throw new Error("Invalid page count");
  } catch {
    throw new PublicationError("Upload a readable, unencrypted PDF containing between 1 and 100 pages.");
  }
  return bytes;
}
export async function storeSummary(summary: PreparedSummary) {
  await verifyDemoOrganization();
  const current = await readRecord(summary.recordId);
  if (!["Processing", "Ready to Publish"].includes(String(current.Publication_Status))) {
    throw new PublicationError("The event is no longer marked for publication.");
  }
  const latest = parseSummary(summary.recordId, current);
  if (JSON.stringify(latest) !== JSON.stringify(summary)) {
    throw new PublicationError("The event changed during publication. Set Ready to Publish again to retry.");
  }
  const sql = database();
  const existing = await sql`SELECT slug FROM event_summaries WHERE zoho_record_id = ${summary.recordId}`;
  const base = summary.title.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 100).replace(/-$/g, "") || "event-summary";
  const slug = existing[0] ? String(existing[0].slug) : base + "-" + summary.recordId;
  const bytes = await readPdf(summary.recordId, summary.attachmentId);
  const blob = await uploadEventPdf(slug, bytes);
  let imageUrl = "/newsAndEvents/event-summary.svg";
  if (summary.bannerAttachmentId) {
    const bannerBytes = await readAttachment(summary.recordId, summary.bannerAttachmentId, MAX_EVENT_BANNER_BYTES);
    try { imageUrl = (await uploadEventBanner(slug, bannerBytes)).url; }
    catch { throw new PublicationError("Upload a valid JPEG, PNG or WebP banner under 5 MB."); }
  }
  const rows = await sql`
    INSERT INTO event_summaries (
      zoho_record_id, slug, title, description, event_date, location, categories, image, image_alt,
      card_title, card_subtitle, eyebrow, document_description, pdf_url,
      download_url, download_filename, publication_status
    ) VALUES (
      ${summary.recordId}, ${slug}, ${summary.title}, ${summary.description}, ${summary.date}::date,
      ${summary.location}, ${summary.categories}::text[], ${imageUrl}, ${summary.cardTitle},
      ${summary.cardTitle}, ${summary.cardSubtitle},
      'EVENT SUMMARY', ${summary.description}, ${blob.url}, ${blob.downloadUrl},
      ${summary.filename}, 'published'
    ) ON CONFLICT (zoho_record_id) DO UPDATE SET
      title = EXCLUDED.title, description = EXCLUDED.description, event_date = EXCLUDED.event_date,
      location = EXCLUDED.location, categories = EXCLUDED.categories, image = EXCLUDED.image,
      image_alt = EXCLUDED.image_alt, card_title = EXCLUDED.card_title,
      card_subtitle = EXCLUDED.card_subtitle, document_description = EXCLUDED.document_description,
      pdf_url = EXCLUDED.pdf_url, download_url = EXCLUDED.download_url,
      download_filename = EXCLUDED.download_filename, publication_status = 'published', updated_at = now()
    RETURNING slug
  `;
  return { url: websiteUrl(String(rows[0].slug)), slug: String(rows[0].slug) };
}
export async function finishSummary(recordId: string, url: string) {
  await verifyDemoOrganization();
  await updateRecord(recordId, { Publication_Status: "Published", Website_URL: url, Publication_Error: null });
}
export async function failSummary(recordId: string) {
  await verifyDemoOrganization();
  const record = await readRecord(recordId);
  if (!["Ready to Publish", "Processing"].includes(String(record.Publication_Status))) return;
  await updateRecord(recordId, {
    Publication_Status: "Failed",
    Publication_Error: "Publishing failed. Check the demo Vercel Workflow logs, correct the record and set Ready to Publish to retry.",
  });
}
