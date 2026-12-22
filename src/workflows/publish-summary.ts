import { FatalError } from "workflow";
import type { PreparedSummary } from "@/lib/zoho-event-publisher";

async function prepare(recordId: string) {
  "use step";
  console.info("[publish] preparing", { recordId });
  const api = await import("@/lib/zoho-event-publisher");
  try { return await api.prepareSummary(recordId); }
  catch (error) {
    if (error instanceof api.PublicationError) throw new FatalError(error.message);
    throw error;
  }
}
async function publish(summary: PreparedSummary) {
  "use step";
  console.info("[publish] uploading and saving", { recordId: summary.recordId });
  const api = await import("@/lib/zoho-event-publisher");
  try { return await api.storeSummary(summary); }
  catch (error) {
    if (error instanceof api.PublicationError) throw new FatalError(error.message);
    throw error;
  }
}
async function finish(recordId: string, url: string) {
  "use step";
  console.info("[publish] syncing published URL", { recordId });
  const api = await import("@/lib/zoho-event-publisher");
  try { await api.finishSummary(recordId, url); }
  catch (error) {
    if (error instanceof api.PublicationError) throw new FatalError(error.message);
    throw error;
  }
}
async function fail(recordId: string) {
  "use step";
  console.info("[publish] recording failure", { recordId });
  const api = await import("@/lib/zoho-event-publisher");
  await api.failSummary(recordId);
}
export async function publishSummaryWorkflow(recordId: string) {
  "use workflow";
  try {
    const summary = await prepare(recordId);
    if (summary.kind === "skip") return summary;
    const result = await publish(summary);
    await finish(recordId, result.url);
    console.info("[publish] complete", { recordId });
    return { kind: "published", ...result };
  } catch (error) {
    try { await fail(recordId); } catch { console.error("[publish] could not sync failure status", { recordId }); }
    throw error;
  }
}
