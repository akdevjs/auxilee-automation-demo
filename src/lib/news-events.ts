export interface NewsEvent {
  slug: string;
  title: string;
  description: string;
  date: string;
  location: string;
  categories: readonly string[];
  image: string;
  imageAlt: string;
  cardTitle: string;
  cardSubtitle: string;
  eyebrow: string;
  documentDescription: string;
  documentUrl: string;
  downloadUrl: string;
  downloadFilename: string;
}

export const newsEventHref = (event: NewsEvent) => `/news-events/${event.slug}`;
export const newsEventDocumentUrl = (event: NewsEvent) => event.documentUrl;
export const formatEventDate = (date: string) =>
  new Intl.DateTimeFormat("en-US", {
    month: "long", day: "numeric", year: "numeric", timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));
