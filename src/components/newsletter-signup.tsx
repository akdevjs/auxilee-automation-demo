"use client";
import { useId, useRef, useState, type FormEvent } from "react";
import { Mail, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function NewsletterSignup({ source }: { source: "home" | "news-events" | "event-summary" }) {
  const id = useId();
  const requestId = useRef<string | null>(null);
  const previousSubmission = useRef("");
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "already" | "error">(
    "idle",
  );
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending") return;
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "")
      .trim()
      .toLowerCase();
    const name = String(data.get("name") ?? "").trim();
    const submission = JSON.stringify({ name, email });
    if (submission !== previousSubmission.current || !requestId.current) {
      requestId.current = crypto.randomUUID();
      previousSubmission.current = submission;
    }
    setStatus("sending");
    setError("");
    try {
      const response = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          source,
          consent: data.get("consent") === "on",
          website: data.get("website"),
          requestId: requestId.current,
        }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(body.error || "We couldn’t complete your signup. Please try again.");
      }
      setStatus(body.alreadySubscribed ? "already" : "success");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Something went wrong. Please try again.");
      setStatus("error");
    }
  }
  return (
    <section className="px-5 py-16 md:px-10 md:py-20 lg:px-16" aria-labelledby={`${id}-title`}>
      <div className="dark-card mx-auto grid max-w-[1280px] gap-10 rounded-3xl border border-white/15 bg-primary p-7 text-primary-foreground shadow-lg md:p-12 lg:grid-cols-2 lg:gap-16">
        <div>
          <span className="mb-6 inline-flex size-12 items-center justify-center rounded-full border border-white/20 text-action">
            <Mail aria-hidden="true" className="size-6" />
          </span>
          <p className="mb-3 text-sm font-medium text-action">The Auxilee briefing · Demo</p>
          <h2 id={`${id}-title`} className="font-display text-3xl leading-tight md:text-4xl">
            Stay connected to the next briefing.
          </h2>
          <p className="mt-5 text-base leading-8 text-white/75">
            Try the same newsletter registration used on Auxilee. Your details are saved in this
            demo’s Zoho CRM account.
          </p>
        </div>
        <div className="flex flex-col justify-center">
          {status === "success" || status === "already" ? (
            <div role="status" className="rounded-2xl border border-white/20 bg-white/5 p-7">
              <CheckCircle2 className="mb-4 size-8 text-action" aria-hidden="true" />
              <h3 className="font-display text-2xl">
                {status === "already" ? "You’re already subscribed." : "Thanks for subscribing."}
              </h3>
              <p className="mt-3 leading-7 text-white/80">
                {status === "already"
                  ? "This email address is already subscribed in the demo CRM."
                  : "Your name and email have been saved in the demo Zoho CRM. No email has been sent."}
              </p>
            </div>
          ) : (
            <form onSubmit={submit} aria-busy={status === "sending"}>
              <label htmlFor={`${id}-name`} className="mb-3 block text-sm font-medium">
                Your name
              </label>
              <input
                id={`${id}-name`}
                name="name"
                type="text"
                autoComplete="name"
                placeholder="Your full name"
                required
                maxLength={80}
                pattern=".*\S.*"
                disabled={status === "sending"}
                className="mb-5 min-h-12 w-full rounded-full border border-white/30 bg-white px-5 py-3 text-base text-primary placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
              />
              <label htmlFor={`${id}-email`} className="mb-3 block text-sm font-medium">
                Your email address
              </label>
              <div className="flex flex-col gap-3 sm:flex-row">
                <input
                  id={`${id}-email`}
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@company.com"
                  required
                  maxLength={254}
                  disabled={status === "sending"}
                  className="min-h-12 min-w-0 flex-1 rounded-full border border-white/30 bg-white px-5 py-3 text-base text-primary placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
                />
                <Button
                  variant="action"
                  size="callout"
                  type="submit"
                  disabled={status === "sending"}
                  className="min-h-12 shrink-0 rounded-full px-6"
                >
                  {status === "sending" ? "Signing up…" : "Subscribe"}
                </Button>
              </div>
              <div className="hidden" aria-hidden="true">
                <label htmlFor={`${id}-website`}>Leave this field empty</label>
                <input id={`${id}-website`} name="website" tabIndex={-1} autoComplete="off" />
              </div>
              <label className="mt-5 flex items-start gap-3 text-sm leading-6 text-white/80">
                <input
                  type="checkbox"
                  name="consent"
                  required
                  disabled={status === "sending"}
                  className="mt-1 size-4 shrink-0 accent-amber-500"
                />
                <span>I’d like to receive Auxilee news, event summaries and updates by email.</span>
              </label>
              <p className="mt-3 text-sm leading-6 text-white/60">
                Demonstration only. This version records consent in the demo CRM and does not send
                emails.
              </p>
              {error && (
                <p role="alert" className="mt-4 text-sm leading-6 text-amber-200">
                  {error}
                </p>
              )}
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
