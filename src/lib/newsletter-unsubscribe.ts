import "server-only";
import { createHmac, createHash, timingSafeEqual } from "node:crypto";
import { crm, verifyDemoOrganization } from "./zoho-event-publisher";

const emailHash = (email: string) => createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
function secret() {
  const value = process.env.NEWSLETTER_UNSUBSCRIBE_SECRET;
  if (!value || value.length < 32) throw new Error("Newsletter unsubscribe signing is not configured.");
  return value;
}
export function createUnsubscribeToken(leadId: string, email: string) {
  const payload = Buffer.from(JSON.stringify({v:1,id:leadId,mail:emailHash(email)})).toString("base64url");
  return payload + "." + createHmac("sha256", secret()).update(payload).digest("base64url");
}
export function verifyUnsubscribeToken(token: string): { id: string; mail: string } | undefined {
  if (token.length > 1000) return;
  const parts = token.split(".");
  if (parts.length !== 2) return;
  const expected = createHmac("sha256", secret()).update(parts[0]).digest();
  const actual = Buffer.from(parts[1], "base64url");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return;
  try {
    const value = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    if (value.v === 1 && /^\d{10,25}$/.test(value.id) && /^[a-f0-9]{64}$/.test(value.mail)) return value;
  } catch { return; }
}
export async function unsubscribeNewsletter(token: string) {
  const identity = verifyUnsubscribeToken(token);
  if (!identity) throw new Error("Invalid unsubscribe link.");
  await verifyDemoOrganization();
  const result = await (await crm("/Leads/" + identity.id)).json();
  const record = result.data?.[0];
  if (!record || typeof record.Email !== "string" || emailHash(record.Email) !== identity.mail) {
    throw new Error("This unsubscribe link no longer matches the subscriber.");
  }
  const email = record.Email.trim().toLowerCase();
  const searchResponse = await crm("/Leads/search?" + new URLSearchParams({email}));
  const search = searchResponse.status === 204 ? {data:[]} : await searchResponse.json();
  const ids = new Set<string>([identity.id]);
  for (const item of search.data || []) {
    if (typeof item.Email === "string" && item.Email.trim().toLowerCase() === email && /^\d{10,25}$/.test(String(item.id))) ids.add(String(item.id));
  }
  const response = await (await crm("/Leads", {
    method:"PUT", headers:{"Content-Type":"application/json"},
    body:JSON.stringify({data:[...ids].map(id=>({id,Newsletter_Status:"Unsubscribed",Newsletter_Consent:false})),trigger:[]}),
  })).json();
  if (!Array.isArray(response.data) || response.data.some((item: {code?:string})=>item.code !== "SUCCESS")) {
    throw new Error("Could not save the unsubscribe request.");
  }
}
