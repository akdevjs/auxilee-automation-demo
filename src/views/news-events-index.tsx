"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { ArrowRight, CalendarDays, MapPin } from "lucide-react";

import { type NewsEvent, newsEventHref, formatEventDate } from "@/lib/news-events";


export default function NewsEventsIndex({ events }: { events: readonly NewsEvent[] }) {
  const categories = ["All", ...new Set(events.flatMap((event) => event.categories))];
  const [category, setCategory] = useState<string>("All");
  const visibleEvents =
    category === "All"
      ? events
      : events.filter((event) => event.categories.includes(category));

  return (
    <section className="px-5 pb-24 md:px-10 md:pb-32 lg:px-16">
      <div className="mx-auto max-w-[1280px]">
        <div
          className="flex flex-wrap gap-x-8 gap-y-3 border-b border-border"
          role="tablist"
          aria-label="Filter news and events by category"
        >
          {categories.map((item) => (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={category === item}
              onClick={() => setCategory(item)}
              className={`relative pb-3 text-[11px] font-medium uppercase tracking-[0.1em] transition-colors ${
                category === item
                  ? "text-foreground after:absolute after:inset-x-0 after:bottom-[-1px] after:h-px after:bg-action"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        {visibleEvents.length === 0 && <p className="mt-12 text-muted-foreground">No event summaries are available in this category yet.</p>}
        <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {visibleEvents.map((event) => (
            <article
              key={event.slug}
              id={event.slug}
              className="flex flex-col overflow-hidden border border-border bg-card shadow-[0_12px_30px_rgba(15,23,42,0.08)]"
            >
              <Link
                href={newsEventHref(event)}
                aria-label={`Read ${event.title}`}
                className="group relative flex aspect-[4/3] flex-col justify-between overflow-hidden bg-primary p-6 text-primary-foreground"
              >
                <Image
                  src={event.image}
                  alt={event.imageAlt}
                  fill
                  sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-primary/90 via-primary/30 to-primary/10"
                />
                <div className="relative flex items-start justify-between gap-4">
                  <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-primary-foreground/70">
                    Industry briefing
                  </span>
                </div>
                <div className="relative pr-12">
                  <p className="line-clamp-2 font-display text-3xl leading-tight">{event.cardTitle}</p>
                  <p className="mt-2 line-clamp-2 text-sm text-primary-foreground/70">{event.cardSubtitle}</p>
                </div>
                <span className="absolute bottom-6 right-6 z-10 inline-flex size-10 items-center justify-center rounded-full border border-primary-foreground/25 transition-transform group-hover:translate-x-1">
                  <ArrowRight aria-hidden="true" className="size-4" />
                </span>
              </Link>

              <div className="flex flex-1 flex-col px-6 pb-6 pt-5">
                <div className="flex flex-wrap gap-2">
                  {event.categories.map((item) => (
                    <span
                      key={item}
                      className="border border-border px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground"
                    >
                      {item}
                    </span>
                  ))}
                </div>
                <h2 className="mt-4 font-display text-2xl leading-snug">{event.title}</h2>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">{event.description}</p>
                <div className="mt-5 space-y-2 text-xs text-muted-foreground">
                  <p className="flex items-center gap-2">
                    <CalendarDays aria-hidden="true" className="size-4 text-action" />
                    <time dateTime={event.date}>{formatEventDate(event.date)}</time>
                  </p>
                  {event.location && <p className="flex items-center gap-2">
                    <MapPin aria-hidden="true" className="size-4 text-action" />
                    {event.location}
                  </p>}
                </div>
                <Link
                  href={newsEventHref(event)}
                  className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-foreground"
                >
                  View event summary <ArrowRight className="size-4 text-action" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
