const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const { PDFDocument } = require("pdf-lib");

function load(file, dependencies, env) {
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext("(function(require,module,exports){" + code + "\n})", {
    Buffer, URL, AbortSignal, TextDecoder, Request, Response,
    process: { env }, fetch: dependencies.fetch,
    console: { info() {}, error() {} },
  })((key) => key === "server-only" ? {} : dependencies[key] ?? require(key), module, module.exports);
  return module.exports;
}
const env = {
  DEMO_STORAGE_PROJECT: "auxilee-automation-demo", ZOHO_PUBLISH_ORG_ID: "952439464",
  DATABASE_URL: "postgresql://demo.invalid/test", BLOB_READ_WRITE_TOKEN: "demo-blob",
  NEXT_PUBLIC_SITE_URL: "https://auxilee-automation-demo.vercel.app",
  ZOHO_API_URL: "https://www.zohoapis.com",
};
async function setup(org = "952439464") {
  const id = "7725720000000999999", attachment = "7725720000000888888";
  const pdf = await PDFDocument.create(); pdf.addPage();
  let pdfBytes = await pdf.save();
  const calls = [], writes = [], uploads = [], rows = [];
  const record = {
    id, Name: "New industry briefing", Description: "Key event notes", Event_Date: "2026-12-01",
    Location: "California", Category: "Industry Events", Publication_Status: "Ready to Publish",
    PDF_Document: [{ id: attachment, File_Name__s: "briefing.pdf", Size__s: 1024 }],
  };
  const sql = async (strings, ...values) => {
    const query = strings.join("?");
    if (query.includes("SELECT")) return rows;
    if (query.includes("INSERT")) {
      if (!rows.length) rows.push({ slug: values[1] });
      return rows;
    }
    throw new Error("Unexpected SQL");
  };
  const api = load("src/lib/zoho-event-publisher.ts", {
    "@neondatabase/serverless": { neon: () => sql },
    "./zoho": { getAccessToken: async () => "demo-access" },
    "./event-image-storage": { MAX_EVENT_BANNER_BYTES: 5 * 1024 * 1024, uploadEventBanner: async () => ({url:"https://demo.public.blob.vercel-storage.com/banner.webp"}) },
    "./event-pdf-storage": {
      MAX_EVENT_PDF_BYTES: 10 * 1024 * 1024,
      uploadEventPdf: async (slug, bytes) => {
        uploads.push({ slug, bytes });
        return { url: "https://demo.public.blob.vercel-storage.com/" + slug + ".pdf",
          downloadUrl: "https://demo.public.blob.vercel-storage.com/" + slug + ".pdf?download=1" };
      },
    },
    fetch: async (url, init) => {
      calls.push(url);
      assert.ok(url.startsWith("https://www.zohoapis.com/crm/v8/"));
      if (url.endsWith("/org")) return Response.json({ org: [{ zgid: org }] });
      if (url.includes("download_fields_attachment")) return new Response(pdfBytes);
      if (init.method === "PUT") {
        const data = JSON.parse(init.body);
        assert.deepEqual(data.trigger, []);
        writes.push(data.data[0]); Object.assign(record, data.data[0]);
        return Response.json({ data: [{ code: "SUCCESS" }] });
      }
      return Response.json({ data: [record] });
    },
  }, { ...env });
  return { api, id, record, calls, writes, uploads, rows, setPdf(bytes) { pdfBytes = bytes; } };
}
test("publishing reads verified Zoho fields, validates the PDF, saves one stable page and writes its URL", async () => {
  const s = await setup();
  const input = await s.api.prepareSummary(s.id);
  assert.equal(input.title, s.record.Name);
  assert.equal(s.record.Publication_Status, "Processing");
  const result = await s.api.storeSummary(input);
  await s.api.finishSummary(s.id, result.url);
  assert.equal(s.record.Publication_Status, "Published");
  assert.equal(s.record.Website_URL, result.url);
  assert.equal(s.uploads.length, 1);
  assert.ok(s.calls.some((url) => url.includes("fields_attachment_id=7725720000000888888")));
  assert.equal((await s.api.prepareSummary(s.id)).reason, "already-published");
  assert.equal(s.uploads.length, 1);
  s.record.Name = "Updated briefing title"; s.record.Publication_Status = "Ready to Publish";
  const updated = await s.api.storeSummary(await s.api.prepareSummary(s.id));
  assert.equal(updated.url, result.url);
  assert.equal(s.rows.length, 1);
});
test("wrong organizations and drafts cannot publish", async () => {
  const wrong = await setup("other-organization");
  await assert.rejects(wrong.api.prepareSummary(wrong.id), /not the DreamXtechnology/);
  assert.equal(wrong.writes.length, 0);
  assert.equal(wrong.uploads.length, 0);
  const draft = await setup(); draft.record.Publication_Status = "Draft";
  assert.equal((await draft.api.prepareSummary(draft.id)).reason, "not-ready");
  assert.equal(draft.writes.length, 0);
});
test("missing files, invalid dates and unreadable PDFs never upload", async () => {
  const s = await setup();
  s.record.Event_Date = "2026-02-31";
  await assert.rejects(s.api.prepareSummary(s.id), /valid event date/);
  s.record.Event_Date = "2026-12-01"; s.record.PDF_Document = [];
  await assert.rejects(s.api.prepareSummary(s.id), /exactly one PDF/);
  s.record.PDF_Document = [{ attachment_Id: "7725720000000888888", file_Name: "briefing.pdf" }];
  s.setPdf(Buffer.from("%PDF-broken"));
  await assert.rejects(s.api.storeSummary(await s.api.prepareSummary(s.id)), /readable, unencrypted PDF/);
  assert.equal(s.uploads.length, 0);
  await s.api.failSummary(s.id);
  assert.equal(s.record.Publication_Status, "Failed");
});
test("webhook authenticates, limits input and durably enqueues with a duplicate-start key", async () => {
  const calls = [], secret = "x".repeat(64);
  let duplicate = false;
  const route = load("src/app/api/zoho/publish-summary/route.ts", {
    "workflow/api": { start: async (...args) => {
      calls.push(args);
      if (duplicate) throw { conflict: true, conflictingRunId: "existing-run" };
      return { runId: "demo-run" };
    } },
    "workflow/errors": { HookConflictError: { is: (error) => error.conflict === true } },
    "@/workflows/publish-summary": { publishSummaryWorkflow: async () => {} },
    "@/lib/zoho-event-publisher": { assertDemoPublishingConfig() {} },
  }, { ...env, ZOHO_PUBLISH_SECRET: secret, ZOHO_PUBLISH_ENABLED: "true" });
  function request(body, key = secret) {
    return new Request("https://auxilee-automation-demo.vercel.app/api/zoho/publish-summary", {
      method: "POST", headers: { "Content-Type": "application/json", "X-Publish-Secret": key }, body,
    });
  }
  assert.equal((await route.POST(request('{"recordId":"7725720000000999999"}', "wrong"))).status, 401);
  assert.equal((await route.POST(request('{"recordId":"invalid"}'))).status, 400);
  assert.equal((await route.POST(request("x".repeat(3000)))).status, 413);
  assert.equal(calls.length, 0);
  const response = await route.POST(request('{"recordId":"7725720000000999999"}'));
  assert.equal(response.status, 202);
  assert.equal(calls[0][2].hook.token, "zoho-publish:7725720000000999999");
  duplicate = true;
  assert.equal((await (await route.POST(request('{"recordId":"7725720000000999999"}'))).json()).duplicate, true);
});
