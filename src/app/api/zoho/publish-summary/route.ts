import { timingSafeEqual } from "node:crypto";
import { start } from "workflow/api";
import { HookConflictError } from "workflow/errors";
import { publishSummaryWorkflow } from "@/workflows/publish-summary";
import { assertDemoPublishingConfig } from "@/lib/zoho-event-publisher";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  const secret = process.env.ZOHO_PUBLISH_SECRET;
  if (!secret || secret.length < 32) return Response.json({ error: "Publishing is not configured." }, { status: 503 });
  const supplied = request.headers.get("x-publish-secret") || "";
  const expectedBytes = Buffer.from(secret), suppliedBytes = Buffer.from(supplied);
  if (expectedBytes.length !== suppliedBytes.length || !timingSafeEqual(expectedBytes, suppliedBytes)) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (process.env.ZOHO_PUBLISH_ENABLED !== "true") {
    return Response.json({ error: "Publishing is not enabled yet." }, { status: 503 });
  }
  try { assertDemoPublishingConfig(); }
  catch { return Response.json({ error: "Demo storage is not ready." }, { status: 503 }); }
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return Response.json({ error: "Send a JSON request." }, { status: 415 });
  }
  const reader = request.body?.getReader();
  let text = "";
  if (!reader) return Response.json({ error: "A recordId is required." }, { status: 400 });
  const parts: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const next = await reader.read();
      if (next.done) break;
      size += next.value.byteLength;
      if (size > 2048) { await reader.cancel(); return Response.json({ error: "Request too large." }, { status: 413 }); }
      parts.push(next.value);
    }
    text = Buffer.concat(parts).toString("utf8");
  } finally { reader.releaseLock(); }
  let body: unknown;
  try { body = JSON.parse(text); }
  catch { return Response.json({ error: "Invalid JSON." }, { status: 400 }); }
  const recordId = body && typeof body === "object" && "recordId" in body ? body.recordId : undefined;
  if (typeof recordId !== "string" || !/^\d{10,25}$/.test(recordId)) {
    return Response.json({ error: "A valid Zoho recordId is required." }, { status: 400 });
  }
  try {
    const run = await start(publishSummaryWorkflow, [recordId], {
      hook: { token: "zoho-publish:" + recordId },
    });
    return Response.json({ accepted: true, runId: run.runId }, { status: 202 });
  } catch (error) {
    if (HookConflictError.is(error)) {
      return Response.json({ accepted: true, duplicate: true, runId: error.conflictingRunId }, { status: 202 });
    }
    console.error("[publish] unable to enqueue", { recordId });
    return Response.json({ error: "Unable to start publication. Retry shortly." }, { status: 503 });
  }
}
