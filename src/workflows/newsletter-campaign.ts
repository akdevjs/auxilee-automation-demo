import { sleep } from "workflow";

async function initialize(recordId:string) {
  "use step";
  console.info("[newsletter] preparing campaign",{recordId});
  const api=await import("@/lib/newsletter-campaign");
  return api.initializeCampaign(recordId);
}
async function send(recordId:string,key:string) {
  "use step";
  console.info("[newsletter] processing delivery",{recordId,key});
  const api=await import("@/lib/newsletter-campaign");
  return api.sendCampaignDelivery(recordId,key);
}
send.maxRetries=35;
async function finish(recordId:string) {
  "use step";
  const api=await import("@/lib/newsletter-campaign");
  const result=await api.finishCampaign(recordId);
  console.info("[newsletter] campaign finished",{recordId,...result});
  return result;
}
export async function newsletterCampaign(recordId:string) {
  "use workflow";
  const keys=await initialize(recordId);
  if (keys === null) return {status:"disabled"};
  for (const key of keys) {
    await send(recordId,key);
    await sleep("1s");
  }
  return finish(recordId);
}
