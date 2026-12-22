import type { Metadata } from "next";

const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3010";
export const siteUrl = configuredSiteUrl.replace(/\/+$/, "");
export const absoluteUrl = (path: string) =>
  path === "/" ? siteUrl : new URL(path, `${siteUrl}/`).toString();

const defaultImage = "/newsAndEvents/fort-hunter-liggett.jpg";

type PageMetadataOptions = {
  title: string;
  description: string;
  path: string;
  image?: string;
  imageAlt?: string;
  noIndex?: boolean;
  publishedTime?: string;
};

export function createPageMetadata({
  title,
  description,
  path,
  image = defaultImage,
  imageAlt = title,

  publishedTime,
}: PageMetadataOptions): Metadata {
  const url = absoluteUrl(path);
  const imageUrl = absoluteUrl(image);
  const sharedOpenGraph = {
    title,
    description,
    url,
    siteName: "Auxilee",
    locale: "en_US",
    images: [{ url: imageUrl, alt: imageAlt }],
  };

  return {
    title,
    description,
    alternates: { canonical: url },
    robots: { index: false, follow: false },
    openGraph: publishedTime
      ? { ...sharedOpenGraph, type: "article", publishedTime }
      : { ...sharedOpenGraph, type: "website" },
    twitter: { card: "summary_large_image", title, description, images: [imageUrl] },
  };
}

export function jsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
