import { NewsletterSignup } from "@/components/newsletter-signup";
import { Header } from "@/components/site";
import { Footer, Label } from "@/components/site-content";
import { createPageMetadata } from "@/lib/seo";
import { getPublishedNewsEvents } from "@/lib/news-events-db";
import NewsEventsIndex from "@/views/news-events-index";

export const metadata = createPageMetadata({
  title: "News & Events | Auxilee",
  description:
    "Industry events, construction and infrastructure updates, and federal contracting takeaways for real estate and construction businesses.",
  path: "/news-events",
});

export const dynamic = "force-dynamic";

export default async function NewsEventsPage() {
  const events = await getPublishedNewsEvents();
  return (
    <main className="bg-background text-foreground">
      <Header />
      <section className="px-5 pb-24 pt-40 md:px-10 md:pb-32 md:pt-52 lg:px-16">
        <div className="mx-auto max-w-[1280px]">
          <Label>News & Events</Label>
          <h1 className="max-w-3xl font-display text-4xl leading-tight md:text-6xl">
            Industry updates and events that move your business forward.
          </h1>
          <p className="mt-7 max-w-2xl text-base leading-7 text-muted-foreground md:text-lg">
            Timely perspectives for construction companies, real estate investors, and contractors
            navigating what comes next.
          </p>
        </div>
      </section>
      <NewsEventsIndex events={events} />
      <NewsletterSignup source="news-events" />
      <Footer />
    </main>
  );
}
