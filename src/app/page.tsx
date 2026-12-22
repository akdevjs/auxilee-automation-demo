import Link from "next/link";
import { ArrowUpRight, FileText, Users, Check } from "lucide-react";
import { Header } from "@/components/site";
import { Footer, Label } from "@/components/site-content";
import { NewsletterSignup } from "@/components/newsletter-signup";
export default function Home() {
  return (
    <main className="overflow-hidden bg-background text-foreground">
      <Header />
      <section className="bg-primary px-5 pb-20 pt-40 text-white md:px-10 md:pb-28 md:pt-48 lg:px-16">
        <div className="mx-auto grid max-w-[1280px] items-center gap-12 lg:grid-cols-[1.1fr_.9fr] lg:gap-20">
          <div>
            <Label dark>Auxilee demonstration</Label>
            <h1 className="max-w-3xl font-display text-5xl leading-[1.08] tracking-tight md:text-6xl">
              Good insights.
              <br />A longer reach.
            </h1>
            <p className="mt-7 max-w-xl text-lg leading-8 text-white/75">
              Explore the event briefings you know, and see how a reader becomes a newsletter
              subscriber in Zoho CRM.
            </p>
            <Link
              href="/news-events"
              className="mt-8 inline-flex items-center gap-3 rounded-full bg-action px-7 py-4 text-sm font-medium text-primary"
            >
              Explore News & Events
              <ArrowUpRight className="size-4" />
            </Link>
            <p className="mt-6 text-xs leading-6 text-white/55">
              A separate demo environment, prepared for William.
            </p>
          </div>
          <div className="rounded-3xl border border-white/15 bg-linear-to-br from-[#193b58] to-[#0b1725] p-7 shadow-2xl md:p-10">
            <p className="text-xs font-semibold uppercase tracking-widest text-action">
              The reader journey
            </p>
            <div className="my-8 flex size-14 items-center justify-center rounded-2xl border border-white/15 bg-white/5">
              <FileText className="size-7 text-action" />
            </div>
            <h2 className="font-display text-3xl">From the event to their inbox.</h2>
            <ol className="mt-7 space-y-5">
              {[
                "Open an event summary and read the PDF.",
                "Subscribe with a name, email and consent.",
                "Find the subscriber in the demo Zoho CRM.",
              ].map((line, i) => (
                <li key={line} className="flex gap-4 text-sm leading-7 text-white/75">
                  <span className="font-medium text-action">0{i + 1}</span>
                  {line}
                </li>
              ))}
            </ol>
            <div className="mt-8 flex items-center gap-3 border-t border-white/15 pt-6 text-xs text-white/60">
              <Users className="size-4 text-action" />
              Live CRM registration
              <Check className="ml-auto size-4 text-action" />
            </div>
          </div>
        </div>
      </section>
      <NewsletterSignup source="home" />
      <Footer />
    </main>
  );
}
