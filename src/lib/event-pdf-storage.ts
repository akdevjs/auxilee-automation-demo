import "server-only";
import { createHash } from "node:crypto";
import { put } from "@vercel/blob";

export const MAX_EVENT_PDF_BYTES = 10 * 1024 * 1024;

export function validateEventPdf(bytes: Uint8Array): void {
  if (bytes.byteLength < 5 || bytes.byteLength > MAX_EVENT_PDF_BYTES) {
    throw new Error("Event PDFs must be between 5 bytes and 10 MB.");
  }
  if (new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") {
    throw new Error("The uploaded file is not a PDF.");
  }
}

export async function uploadEventPdf(slug: string, bytes: Uint8Array) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 160) {
    throw new Error("Invalid event slug.");
  }
  validateEventPdf(bytes);
  // A content-based path makes retries reuse the same file; edits get a new URL.
  const digest = createHash("sha256").update(bytes).digest("hex").slice(0, 24);
  return put(`event-summaries/${slug}/${digest}.pdf`, Buffer.from(bytes), {
    access: "public",
    contentType: "application/pdf",
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 31536000,
  });
}
