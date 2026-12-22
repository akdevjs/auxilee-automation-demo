import Link from "next/link";
import { verifyUnsubscribeToken } from "@/lib/newsletter-unsubscribe";
export const dynamic="force-dynamic";
export default async function UnsubscribePage({searchParams}:{searchParams:Promise<{token?:string;done?:string}>}) {
  const {token,done}=await searchParams;
  let valid=false;
  try { valid=!!token && !!verifyUnsubscribeToken(token); } catch { valid=false; }
  return (
    <main className="flex min-h-svh items-center justify-center bg-background px-5 py-16 text-foreground">
      <section className="w-full max-w-lg rounded-3xl border border-border bg-card p-8 shadow-xl">
        <p className="text-xs font-semibold uppercase tracking-widest text-action">The Auxilee briefing · Demo</p>
        <h1 className="mt-5 font-display text-3xl">{done==="1"?"You’re unsubscribed.":valid?"Unsubscribe from updates?":"This link is unavailable."}</h1>
        <p className="mt-5 leading-7 text-muted-foreground">{done==="1"?"We’ve updated your newsletter preference. You can subscribe again on the demo website.":valid?"Confirm below to stop receiving event briefings from this demonstration.":"Use the unsubscribe link in your most recent briefing email."}</p>
        {valid && done!=="1" && <form method="post" action={"/api/newsletter/unsubscribe?token="+encodeURIComponent(token!)+"&confirm=1"} className="mt-7">
          <button className="rounded-full bg-action px-7 py-3 text-sm font-medium text-primary">Confirm unsubscribe</button>
        </form>}
        <Link href="/" className="mt-7 inline-block text-sm text-foreground underline underline-offset-4">Back to the demo</Link>
      </section>
    </main>
  );
}
