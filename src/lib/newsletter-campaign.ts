import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import { RetryableError, FatalError } from "workflow";
import { crm, verifyDemoOrganization, websiteUrl, assertDemoPublishingConfig } from "./zoho-event-publisher";
import { createUnsubscribeToken } from "./newsletter-unsubscribe";
import { renderBriefingEmail } from "./briefing-email";

type Lead = Record<string, unknown>;
export interface Delivery {
  leadIds: string[]; email: string; name: string;
  state: "pending" | "attempting" | "accepted" | "skipped" | "unknown";
  attemptedAt?: string; providerId?: string;
}
interface Campaign {
  version:1; id:string; status:"running"|"complete"|"needs-review"|"failed";
  createdAt:string; title:string; description:string; date:string; url:string; image:string;
  from:string; replyTo?:string; footer:string; deliveries:Record<string,Delivery>;
}
function database() { assertDemoPublishingConfig(); return neon(process.env.DATABASE_URL!); }
function email(value:unknown) {
  return typeof value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? value.trim().toLowerCase() : "";
}
function eligible(record:Lead) {
  return record.Newsletter_Status === "Subscribed" && record.Newsletter_Consent === true &&
    record.Email_Opt_Out === false && !!email(record.Email);
}
export function selectAudience(records:Lead[]): Record<string,Delivery> {
  const grouped = new Map<string,Lead[]>();
  for (const record of records) {
    const address = email(record.Email);
    if (address) grouped.set(address,[...(grouped.get(address)||[]),record]);
  }
  const recipients:Record<string,Delivery> = {};
  for (const [address,group] of grouped) {
    if (group.some(record=>record.Email_Opt_Out === true || record.Newsletter_Status === "Unsubscribed")) continue;
    const active = group.find(eligible);
    if (!active) continue;
    const leadIds = group.map(record=>String(record.id)).filter(id=>/^\d{10,25}$/.test(id));
    const activeId = String(active.id);
    if (!leadIds.includes(activeId)) continue;
    const key = createHash("sha256").update(address).digest("hex");
    recipients[key] = {
      leadIds:[activeId,...leadIds.filter(id=>id!==activeId)], email:address,
      name:String(active.First_Name || active.Last_Name || "there").trim().slice(0,100),
      state:"pending",
    };
  }
  return recipients;
}
async function audience() {
  const records:Lead[] = [];
  let page = 1, token:string|undefined;
  while (true) {
    const query = new URLSearchParams({
      fields:"First_Name,Last_Name,Email,Newsletter_Status,Newsletter_Consent,Email_Opt_Out",per_page:"200",
      ...(token ? {page_token:token} : {page:String(page)}),
    });
    const response = await crm("/Leads?" + query);
    if (response.status === 204) break;
    const body = await response.json();
    if (!Array.isArray(body.data)) throw new Error("Invalid subscriber list response.");
    records.push(...body.data);
    if (!body.info?.more_records) break;
    if (body.info.next_page_token) token = body.info.next_page_token;
    else if (page < 10) page += 1;
    else throw new Error("Subscriber pagination did not provide its next-page token.");
  }
  return selectAudience(records);
}
function sendingConfig() {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.NEWSLETTER_FROM_EMAIL?.trim();
  const signing = process.env.NEWSLETTER_UNSUBSCRIBE_SECRET;
  const testRecipient = email(process.env.NEWSLETTER_TEST_RECIPIENT);
  if (!apiKey || !from || /[\r\n]/.test(from) || !signing || signing.length < 32) throw new FatalError("Configure the demo Resend sender and unsubscribe signing before enabling campaigns.");
  if (from.includes("@resend.dev") && !testRecipient) throw new FatalError("The resend.dev test sender requires NEWSLETTER_TEST_RECIPIENT.");
  return {apiKey,from,testRecipient,replyTo:email(process.env.NEWSLETTER_REPLY_TO_EMAIL)||undefined};
}
export async function shouldQueueCampaign(recordId:string, resumeOnly:boolean) {
  if (process.env.NEWSLETTER_SENDING_ENABLED !== "true") return false;
  sendingConfig();
  const sql=database();
  const rows=await sql`SELECT newsletter_campaign FROM event_summaries WHERE zoho_record_id=${recordId} AND publication_status='published'`;
  const campaign=rows[0]?.newsletter_campaign as Campaign|undefined;
  if (campaign?.status === "complete" || campaign?.status === "needs-review") return false;
  return !resumeOnly || !!campaign;
}
export async function initializeCampaign(recordId:string) {
  if (process.env.NEWSLETTER_SENDING_ENABLED !== "true") return null;
  const config=sendingConfig();
  await verifyDemoOrganization();
  const sql=database();
  let rows=await sql`SELECT *, to_char(event_date,'YYYY-MM-DD') AS date_string FROM event_summaries WHERE zoho_record_id=${recordId} AND publication_status='published'`;
  if (!rows[0]) throw new FatalError("The event must be published before emailing.");
  if (!rows[0].newsletter_campaign) {
    let deliveries=await audience();
    if (config.testRecipient) deliveries=Object.fromEntries(Object.entries(deliveries).filter(([,d])=>d.email===config.testRecipient));
    const row=rows[0];
    const campaign:Campaign={
      version:1,id:randomUUID(),status:"running",createdAt:new Date().toISOString(),
      title:String(row.title),description:String(row.description),date:String(row.date_string),
      url:websiteUrl(String(row.slug)),image:String(row.image),from:config.from,replyTo:config.replyTo,
      footer:process.env.NEWSLETTER_FOOTER_ADDRESS || "",deliveries,
    };
    await sql`UPDATE event_summaries SET newsletter_campaign=${JSON.stringify(campaign)}::jsonb WHERE zoho_record_id=${recordId} AND newsletter_campaign IS NULL`;
    rows=await sql`SELECT newsletter_campaign FROM event_summaries WHERE zoho_record_id=${recordId}`;
  }
  const campaign=rows[0].newsletter_campaign as Campaign;
  if (campaign.status === "complete" || campaign.status === "needs-review") return [];
  return Object.entries(campaign.deliveries).filter(([,d])=>d.state==="pending"||d.state==="attempting").map(([key])=>key);
}
async function campaign(recordId:string):Promise<Campaign> {
  const sql=database();
  const rows=await sql`SELECT newsletter_campaign FROM event_summaries WHERE zoho_record_id=${recordId}`;
  if (!rows[0]?.newsletter_campaign) throw new FatalError("Newsletter campaign not initialized.");
  return rows[0].newsletter_campaign;
}
async function saveDelivery(recordId:string,c:Campaign,key:string,delivery:Delivery) {
  const sql=database();
  await sql`UPDATE event_summaries SET newsletter_campaign=jsonb_set(newsletter_campaign,ARRAY['deliveries',${key}],${JSON.stringify(delivery)}::jsonb) WHERE zoho_record_id=${recordId} AND newsletter_campaign->>'id'=${c.id}`;
}
export async function sendCampaignDelivery(recordId:string,key:string) {
  const config=sendingConfig();
  await verifyDemoOrganization();
  const c=await campaign(recordId), delivery=c.deliveries[key];
  if (!delivery || !["pending","attempting"].includes(delivery.state)) return;
  if (delivery.attemptedAt && Date.now()-Date.parse(delivery.attemptedAt)>23*60*60*1000) {
    await saveDelivery(recordId,c,key,{...delivery,state:"unknown"});
    return;
  }
  const current:Lead[]=[];
  for (const id of delivery.leadIds) {
    const json=await(await crm("/Leads/"+id)).json();
    if (json.data?.[0]) current.push(json.data[0]);
  }
  if (!Object.values(selectAudience(current)).some(item=>item.email===delivery.email) ||
      (config.testRecipient && delivery.email!==config.testRecipient)) {
    await saveDelivery(recordId,c,key,{...delivery,state:"skipped"}); return;
  }
  const pending:Delivery={...delivery,state:"attempting",attemptedAt:delivery.attemptedAt||new Date().toISOString()};
  await saveDelivery(recordId,c,key,pending);
  const token=createUnsubscribeToken(delivery.leadIds[0],delivery.email);
  const unsubscribeUrl=new URL("/newsletter/unsubscribe",c.url);
  unsubscribeUrl.searchParams.set("token",token);
  const oneClick=new URL("/api/newsletter/unsubscribe",c.url);
  oneClick.searchParams.set("token",token);
  const content=renderBriefingEmail({...c,name:delivery.name,unsubscribeUrl:unsubscribeUrl.href});
  let response:Response;
  try {
    response=await fetch("https://api.resend.com/emails",{
      method:"POST",signal:AbortSignal.timeout(20000),
      headers:{"Authorization":"Bearer "+config.apiKey,"Content-Type":"application/json",
        "Idempotency-Key":"briefing/"+c.id+"/"+key},
      body:JSON.stringify({
        from:c.from,to:[delivery.email],reply_to:c.replyTo,
        subject:"[Demo] New briefing: "+c.title,...content,
        headers:{"List-Unsubscribe":"<"+oneClick.href+">","List-Unsubscribe-Post":"List-Unsubscribe=One-Click"},
      }),
    });
  } catch { throw new RetryableError("The email provider response was interrupted.",{retryAfter:"30s"}); }
  const body=await response.json();
  if (!response.ok) {
    if (response.status===429 || (/quota|daily.*limit|monthly.*limit/i.test(String(body.message)) && response.status===403)) {
      await saveDelivery(recordId,c,key,{...delivery,state:"pending",attemptedAt:undefined});
      throw new RetryableError("The email provider limit was reached.",{retryAfter:/daily|monthly|quota/i.test(String(body.message))?"24h":"30s"});
    }
    if (response.status>=500) throw new RetryableError("The email provider is temporarily unavailable.",{retryAfter:"1m"});
    await saveDelivery(recordId,c,key,{...delivery,state:"pending",attemptedAt:undefined});
    throw new FatalError("The email provider rejected the sender, key or recipient. Check the demo Resend dashboard.");
  }
  if (typeof body.id!=="string") throw new RetryableError("The provider did not confirm its message ID.",{retryAfter:"30s"});
  await saveDelivery(recordId,c,key,{...pending,state:"accepted",providerId:body.id});
}
export async function finishCampaign(recordId:string) {
  const c=await campaign(recordId), sql=database();
  const deliveries=Object.values(c.deliveries);
  const status=deliveries.some(d=>d.state==="unknown")?"needs-review":"complete";
  if (deliveries.some(d=>["pending","attempting"].includes(d.state))) throw new Error("Campaign still has pending recipients.");
  await sql`UPDATE event_summaries SET newsletter_campaign=jsonb_set(newsletter_campaign,'{status}',${JSON.stringify(status)}::jsonb) WHERE zoho_record_id=${recordId} AND newsletter_campaign->>'id'=${c.id}`;
  return {accepted:deliveries.filter(d=>d.state==="accepted").length,skipped:deliveries.filter(d=>d.state==="skipped").length,status};
}
