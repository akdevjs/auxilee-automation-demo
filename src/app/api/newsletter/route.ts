import { z } from "zod";
import {
  syncNewsletterSubscriber,
  completeNewsletterSubscription,
  NewsletterCRMError,
} from "@/lib/zoho-newsletter";

export const runtime = "nodejs";
const schema = z.object({
  name: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .regex(/^[^\u0000-\u001f\u007f]+$/),
  email: z.string().trim().toLowerCase().email().max(254),
  consent: z.literal(true),
  source: z.enum(["home", "news-events", "event-summary"]),
  requestId: z.string().uuid(),
  website: z.string().max(200).optional(),
});
const inFlight = new Map<string, Promise<Response>>();
const attempts = new Map<string, { time: number }[]>();
const windowMs = 10 * 60 * 1000;
const json = (body: object, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
export async function POST(request: Request) {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return json(
      { error: "Please enter your name, a valid email address and confirm your signup." },
      400,
    );
  }
  const result = schema.safeParse(raw);
  if (!result.success)
    return json(
      { error: "Please enter your name, a valid email address and confirm your signup." },
      400,
    );
  if (result.data.website) return json({ ok: true });
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin)
    return json({ error: "Please sign up using the form on our website." }, 403);
  if (process.env.ZOHO_NEWSLETTER_SYNC_ENABLED !== "true")
    return json(
      { error: "Demo CRM connection is not configured yet.", code: "CRM_NOT_CONFIGURED" },
      503,
    );
  // Best-effort per-instance protection; Zoho stores subscribers when syncing is enabled.
  const now = Date.now();
  for (const [key, values] of attempts)
    if (!values.some(({ time }) => now - time < windowMs)) attempts.delete(key);
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  const recent = (attempts.get(ip) ?? []).filter(({ time }) => now - time < windowMs);
  if (recent.length >= 5)
    return json({ error: "Too many signup attempts. Please try again in 10 minutes." }, 429);
  const attempt = { time: now };
  attempts.set(ip, [...recent, attempt]);
  const stage = "crm";
  try {
    const email = result.data.email;
    const current = inFlight.get(email);
    if (current) return (await current).clone();
    const saving = (async () => {
      const subscription = await syncNewsletterSubscriber(result.data);
      if (subscription?.alreadySubscribed) return json({ ok: true, alreadySubscribed: true });
      await completeNewsletterSubscription(subscription);
      return json({ ok: true });
    })();
    inFlight.set(email, saving);
    try {
      return (await saving).clone();
    } finally {
      inFlight.delete(email);
    }
  } catch (cause) {
    const remaining = (attempts.get(ip) ?? []).filter((entry) => entry !== attempt);
    if (remaining.length) attempts.set(ip, remaining);
    else attempts.delete(ip);
    const message = cause instanceof Error ? cause.message : "";
    const code =
      cause instanceof NewsletterCRMError
        ? `CRM_${cause.code}`
        : message.startsWith("Missing")
          ? "CRM_NOT_CONFIGURED"
          : message.startsWith("Zoho token request failed")
            ? "CRM_AUTH_ERROR"
            : /field|status must include|module/.test(message)
              ? "CRM_FIELD_CONFIGURATION_ERROR"
              : "CRM_PROVIDER_ERROR";
    const step = cause instanceof NewsletterCRMError ? cause.step : stage;
    console.error("[newsletter] Signup failed", { code, step, requestId: result.data.requestId });
    return json(
      { error: "We couldn’t complete your signup. Please try again shortly.", code, step },
      503,
    );
  }
}
