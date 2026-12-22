export interface NewsletterInput {
  name: string;
  email: string;
  source: "home" | "news-events" | "event-summary";
  requestId: string;
}
