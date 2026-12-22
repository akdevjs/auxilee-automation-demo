import "server-only";
import sharp from "sharp";
import { createHash } from "node:crypto";
import { put } from "@vercel/blob";

export const MAX_EVENT_BANNER_BYTES = 5 * 1024 * 1024;

export async function uploadEventBanner(slug: string, bytes: Uint8Array) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || bytes.byteLength > MAX_EVENT_BANNER_BYTES) {
    throw new Error("Invalid banner upload.");
  }
  const input=Buffer.from(bytes);
  const jpeg=input[0]===0xff && input[1]===0xd8;
  const png=input.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  const webpInput=input.subarray(0,4).toString()==="RIFF" && input.subarray(8,12).toString()==="WEBP";
  if (!jpeg && !png && !webpInput) throw new Error("Upload a JPEG, PNG or WebP banner.");
  const image = sharp(Buffer.from(bytes), { limitInputPixels: 25000000, animated: false });
  const metadata = await image.metadata();
  if (!["jpeg", "png", "webp"].includes(metadata.format || "") || !metadata.width || !metadata.height) {
    throw new Error("Upload a JPEG, PNG or WebP banner.");
  }
  const webp = await image.rotate().resize(1600, 1200, {
    fit: "cover", position: "centre", withoutEnlargement: true,
  }).webp({ quality: 80, effort: 4 }).toBuffer();
  const digest = createHash("sha256").update(webp).digest("hex").slice(0, 24);
  return put(`event-summaries/${slug}/banner-${digest}.webp`, webp, {
    access: "public", contentType: "image/webp", addRandomSuffix: false,
    allowOverwrite: true, cacheControlMaxAge: 31536000,
  });
}
