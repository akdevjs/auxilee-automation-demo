const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

function load(file, dependencies, env = {}) {
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext("(function(require,module,exports){" + code + "\n})", {
    Buffer, TextDecoder, process: { env },
  })((name) => name === "server-only" ? {} : dependencies[name] ?? require(name), module, module.exports);
  return module.exports;
}

test("event queries expose published metadata, bind slugs and reject unsafe paths without querying", async () => {
  const calls = [];
  const row = {
    slug: "new-briefing", title: "A new briefing", description: "Overview",
    event_date: "2026-12-01", location: "", categories: ["Industry Events"],
    image: "/newsAndEvents/event-summary.svg", image_alt: "Event summary",
    card_title: "A new briefing", card_subtitle: "", eyebrow: "EVENT SUMMARY",
    document_description: "Full overview", pdf_url: "https://demo.public.blob.vercel-storage.com/report.pdf",
    download_url: "https://demo.public.blob.vercel-storage.com/report.pdf?download=1",
    download_filename: "report.pdf",
  };
  const api = load("src/lib/news-events-db.ts", {
    react: { cache: (fn) => fn },
    "@neondatabase/serverless": { neon: () => async (strings, ...values) => {
      const query = strings.join("?");
      calls.push({ query, values });
      return values[0] === "missing" ? [] : [row];
    } },
  }, { DATABASE_URL: "postgresql://demo.invalid/test" });
  assert.equal((await api.getPublishedNewsEvents())[0].documentUrl, row.pdf_url);
  assert.equal((await api.getPublishedNewsEvent("new-briefing")).title, row.title);
  assert.equal(await api.getPublishedNewsEvent("missing"), undefined);
  const count = calls.length;
  for (const slug of ["../secret", "x' OR 1=1 --", "", "A".repeat(200)]) {
    assert.equal(await api.getPublishedNewsEvent(slug), undefined);
  }
  assert.equal(calls.length, count);
  assert.ok(calls.every((call) => call.query.includes("publication_status = 'published'")));
  assert.deepEqual(calls[1].values, ["new-briefing"]);
});

test("event storage fails clearly when the database is not configured", async () => {
  const api = load("src/lib/news-events-db.ts", { react: { cache: (fn) => fn } });
  await assert.rejects(api.getPublishedNewsEvents(), /has not been configured/);
});

test("only PDFs within the size limit upload and retries use a content-based path", async () => {
  const uploads = [];
  const api = load("src/lib/event-pdf-storage.ts", {
    "@vercel/blob": { put: async (pathname, bytes, options) => {
      uploads.push({ pathname, bytes, options });
      return { url: "https://demo.public.blob.vercel-storage.com/" + pathname };
    } },
  });
  await assert.rejects(api.uploadEventPdf("../invalid", Buffer.from("%PDF-1.7")), /slug/);
  await assert.rejects(api.uploadEventPdf("valid", Buffer.from("<html>")), /not a PDF/);
  await assert.rejects(api.uploadEventPdf("valid", Buffer.alloc(api.MAX_EVENT_PDF_BYTES + 1)), /10 MB/);
  assert.equal(uploads.length, 0);
  await api.uploadEventPdf("valid", Buffer.from("%PDF-1.7 original"));
  await api.uploadEventPdf("valid", Buffer.from("%PDF-1.7 original"));
  await api.uploadEventPdf("valid", Buffer.from("%PDF-1.7 revised"));
  assert.equal(uploads[0].pathname, uploads[1].pathname);
  assert.notEqual(uploads[0].pathname, uploads[2].pathname);
  assert.equal(uploads[0].options.access, "public");
  assert.equal(uploads[0].options.contentType, "application/pdf");
});
