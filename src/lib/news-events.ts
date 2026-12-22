/** Add one entry and a PDF in public/News and Events Page to publish a new summary. */
export interface NewsEvent {
  slug: string;
  title: string;
  description: string;
  date: string; // YYYY-MM-DD
  location: string;
  categories: readonly string[];
  image: string;
  imageAlt: string;
  cardTitle: string;
  cardSubtitle: string;
  eyebrow: string;
  documentDescription: string;
  document: string; // Filename inside public/News and Events Page
  downloadFilename: string;
}

export const newsEvents: readonly NewsEvent[] = [
  {
    slug: "fort-hunter-liggett",
    title: "Fort Hunter Liggett Barracks: Key Takeaways",
    description:
      "Five new barracks, five demolitions and one progressive design-build OTA. Key takeaways from the USACE Fort Hunter Liggett Industry Day.",
    date: "2026-11-17",
    location: "Fort Hunter Liggett, California",
    categories: ["Industry Events", "Construction & Infrastructure", "Federal Contracting"],
    image: "/newsAndEvents/fort-hunter-liggett.jpg",
    imageAlt: "Existing Fort Hunter Liggett barracks photographed during the site walk",
    cardTitle: "Fort Hunter Liggett",
    cardSubtitle: "Barracks project & OTA selection takeaways",
    eyebrow: "USACE LOUISVILLE · NOVEMBER 2026",
    documentDescription:
      "A four-page summary of the November 17, 2026 Industry Day covering the CTE and AST barracks project, progressive design-build OTA selection, upcoming work and contractor action items.",
    document: "Fort_Hunter_Liggett_Industry_Day_Summary.pdf",
    downloadFilename: "Fort_Hunter_Liggett_Industry_Day_Summary.pdf",
  },
  {
    slug: "vandenberg",
    title: "Vandenberg Industry Day: Key Takeaways",
    description:
      "A concise summary of upcoming Vandenberg projects and practical takeaways for contractors following the USACE Los Angeles District Industry Day.",
    date: "2026-10-22",
    location: "Vandenberg Space Force Base",
    categories: ["Industry Events", "Construction & Infrastructure", "Federal Contracting"],
    image: "/newsAndEvents/vandenberg.png",
    imageAlt: "Vandenberg Industry Day",
    cardTitle: "Vandenberg",
    cardSubtitle: "Project outlook & contractor takeaways",
    eyebrow: "USACE LOS ANGELES DISTRICT · OCTOBER 2026",
    documentDescription:
      "A three-page summary of the October 22, 2026 Industry Day covering upcoming Vandenberg projects and key contractor takeaways.",
    document: "vandenberg-industry-day-summary.pdf",
    downloadFilename: "vandenberg-industry-day-summary.pdf",
  },
];

export const newsEventHref = (event: NewsEvent) => `/news-events/${event.slug}`;
export const newsEventDocumentUrl = (event: NewsEvent) =>
  `/News%20and%20Events%20Page/${encodeURIComponent(event.document)}`;
export const findNewsEvent = (slug: string) => newsEvents.find((event) => event.slug === slug);
export const formatEventDate = (date: string) =>
  new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));
