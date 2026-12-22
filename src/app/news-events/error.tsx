"use client";
import Link from "next/link";

export default function NewsEventsError({ reset }: { reset: () => void }) {
  return (
    <main className="flex min-h-svh items-center justify-center bg-background px-6 text-foreground">
      <div className="max-w-lg rounded-2xl border border-border bg-card p-8 shadow-xl">
        <p className="text-xs font-semibold uppercase tracking-widest text-action">News & Events</p>
        <h1 className="mt-4 font-display text-3xl">The briefings are temporarily unavailable.</h1>
        <p className="mt-4 leading-7 text-muted-foreground">Please try again in a moment.</p>
        <div className="mt-6 flex flex-wrap gap-4">
          <button onClick={reset} className="rounded-full bg-action px-6 py-3 text-sm text-primary">Try again</button>
          <Link href="/" className="px-2 py-3 text-sm underline">Back to demo home</Link>
        </div>
      </div>
    </main>
  );
}
