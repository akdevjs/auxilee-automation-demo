import { unsubscribeNewsletter } from "@/lib/newsletter-unsubscribe";
export const runtime="nodejs";
export async function POST(request:Request) {
  const url=new URL(request.url),token=url.searchParams.get("token")||"";
  const browserConfirmation=url.searchParams.get("confirm")==="1";
  try { await unsubscribeNewsletter(token); }
  catch { return Response.json({error:"Unable to process this unsubscribe link. Please try again."},{status:400}); }
  if (browserConfirmation) return Response.redirect(new URL("/newsletter/unsubscribe?done=1",url),303);
  return Response.json({unsubscribed:true});
}
export async function GET(request:Request) {
  const url=new URL(request.url),target=new URL("/newsletter/unsubscribe",url);
  target.searchParams.set("token",url.searchParams.get("token")||"");
  return Response.redirect(target,303);
}
