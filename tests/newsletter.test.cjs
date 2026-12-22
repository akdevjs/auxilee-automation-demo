const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm"),
  ts = require("typescript");
function setup(configured = true) {
  const calls = [],
    records = [],
    cache = new Map();
  const env = configured
    ? {
        ZOHO_NEWSLETTER_SYNC_ENABLED: "true",
        ZOHO_CLIENT_ID: "demo-id",
        ZOHO_CLIENT_SECRET: "demo-secret",
        ZOHO_REFRESH_TOKEN: "demo-refresh",
        ZOHO_ACCOUNTS_URL: "https://accounts.example.com",
        ZOHO_API_URL: "https://crm.example.com",
      }
    : {};
  const context = vm.createContext({
    process: { env },
    Date,
    URL,
    URLSearchParams,
    Request,
    Response,
    AbortSignal,
    console: { info() {}, error() {} },
    fetch: async (url, init = {}) => {
      calls.push(url);
      if (url.includes("oauth/v2/token")) return Response.json({ access_token: "test-access" });
      if (url.includes("settings/fields"))
        return Response.json({
          fields: [
            ["Newsletter_Status", "picklist"],
            ["Newsletter_Signup_Date", "datetime"],
            ["Newsletter_Consent", "boolean"],
            ["Newsletter_Consent_Date", "datetime"],
            ["Newsletter_Source", "text"],
          ].map(([api_name, data_type]) => ({
            api_name,
            data_type,
            pick_list_values: [{ actual_value: "Subscribed" }, { actual_value: "Unsubscribed" }],
          })),
        });
      if (url.includes("/search?")) return Response.json({ data: [] });
      if (url.endsWith("/Leads/demo-lead") && !init.method) return Response.json({ data: records });
      const data = JSON.parse(init.body);
      if (url.includes("add_tags")) {
        records[0].Tag = data.tags;
        return Response.json({ data: [{ code: "SUCCESS", details: { id: "demo-lead" } }] });
      }
      if (url.endsWith("/Leads") && init.method === "POST") {
        records.push({ ...data.data[0], id: "demo-lead" });
        return Response.json({ data: [{ code: "SUCCESS", details: { id: "demo-lead" } }] });
      }
      throw new Error("Unexpected network destination: " + url);
    },
  });
  function load(file) {
    if (cache.has(file)) return cache.get(file).exports;
    const m = { exports: {} };
    cache.set(file, m);
    const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    vm.runInContext("(function(require,module,exports){" + code + "\n})", context)(
      (id) =>
        id === "server-only"
          ? {}
          : id.startsWith("@/")
            ? load(path.resolve("src", id.slice(2) + ".ts"))
            : require(id),
      m,
      m.exports,
    );
    return m.exports;
  }
  return { api: load(path.resolve("src/app/api/newsletter/route.ts")), calls, records };
}
const payload = {
  name: "Jane Reader",
  email: "reader@example.com",
  consent: true,
  source: "home",
  requestId: "b4630bd2-3452-4230-854b-c1cf1111a415",
  website: "",
};
const request = (value = payload, origin = "https://demo.example.com") =>
  new Request("https://demo.example.com/api/newsletter", {
    method: "POST",
    headers: { "Content-Type": "application/json", origin },
    body: JSON.stringify(value),
  });
test("demo registration saves the name and consent to Zoho, tags once, and never sends email", async () => {
  const { api, calls, records } = setup();
  assert.equal((await api.POST(request())).status, 200);
  assert.equal(records.length, 1);
  assert.equal(records[0].First_Name, "Jane");
  assert.equal(records[0].Last_Name, "Reader");
  assert.equal(records[0].Newsletter_Consent, true);
  assert.equal(records[0].Tag[0].name, "Newsletter Subscriber");
  const r = await api.POST(request());
  assert.equal((await r.json()).alreadySubscribed, true);
  assert.equal(records.length, 1);
  assert.ok(
    calls.every(
      (url) =>
        url.startsWith("https://accounts.example.com/") ||
        url.startsWith("https://crm.example.com/"),
    ),
  );
});
test("invalid names, emails, missing consent and foreign origins never reach CRM", async () => {
  const { api, calls } = setup();
  for (const invalid of [{ name: "" }, { name: " " }, { email: "bad" }, { consent: false }])
    assert.equal((await api.POST(request({ ...payload, ...invalid }))).status, 400);
  assert.equal((await api.POST(request(payload, "https://other.example.com"))).status, 403);
  assert.equal(calls.length, 0);
});
test("unconfigured demo reports failure without claiming a successful subscription", async () => {
  const { api, calls } = setup(false);
  const r = await api.POST(request());
  assert.equal(r.status, 503);
  assert.equal((await r.json()).code, "CRM_NOT_CONFIGURED");
  assert.equal(calls.length, 0);
});

test("simultaneous duplicate submissions share one CRM registration", async () => {
  const { api, records, calls } = setup();
  const results = await Promise.all([api.POST(request()), api.POST(request())]);
  assert.ok(results.every((r) => r.status === 200));
  assert.equal(records.length, 1);
  assert.equal(calls.filter((url) => url.includes("add_tags")).length, 1);
});
