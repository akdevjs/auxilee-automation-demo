import "server-only";
import { getAccessToken } from "@/lib/zoho";
import type { NewsletterInput } from "@/lib/newsletter-types";

type RecordData = Record<string, unknown>;
type Module = "Leads" | "Contacts";
type NewsletterSubscription = { module: Module; id: string; alreadySubscribed: boolean };
const tag = "Newsletter Subscriber";
// Zoho search indexing can lag after an insert. Read newly saved records by ID
// during that window so an immediate retry cannot create another Lead.
const recentRecords = new Map<string, { id: string; until: number }>();
let validatedConfig: { key: string; until: number } | undefined;

export class NewsletterCRMError extends Error {
  constructor(
    public readonly code: string,
    public readonly step: "fields" | "search" | "save" | "tag",
  ) {
    super(`Newsletter CRM ${code} during ${step}`);
  }
}

function config() {
  const crmModule = process.env.ZOHO_NEWSLETTER_MODULE || "Leads";
  if (crmModule !== "Leads" && crmModule !== "Contacts")
    throw new Error("Invalid newsletter CRM module");
  const fields = {
    status: process.env.ZOHO_NEWSLETTER_STATUS_FIELD || "Newsletter_Status",
    signup: process.env.ZOHO_NEWSLETTER_SIGNUP_DATE_FIELD || "Newsletter_Signup_Date",
    consent: process.env.ZOHO_NEWSLETTER_CONSENT_FIELD || "Newsletter_Consent",
    consentDate: process.env.ZOHO_NEWSLETTER_CONSENT_DATE_FIELD || "Newsletter_Consent_Date",
    source: process.env.ZOHO_NEWSLETTER_SOURCE_FIELD || "Newsletter_Source",
  };
  if (
    Object.values(fields).some((name) => !/^[A-Za-z][A-Za-z0-9_]*$/.test(name)) ||
    new Set(Object.values(fields)).size !== 5
  ) {
    throw new Error("Invalid newsletter field mapping");
  }
  return { module: crmModule as Module, fields };
}

function object(value: unknown): value is RecordData {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function api(path: string, init: RequestInit = {}, allowDuplicate = false) {
  const step = path.startsWith("settings/fields")
    ? "fields"
    : path.includes("/search?")
      ? "search"
      : path.includes("/actions/add_tags")
        ? "tag"
        : "save";
  const base = process.env.ZOHO_API_URL;
  if (!base) throw new Error("Missing ZOHO_API_URL");
  const token = await getAccessToken();
  const response = await fetch(`${base.replace(/\/+$/, "")}/crm/v8/${path}`, {
    ...init,
    headers: { Authorization: `Zoho-oauthtoken ${token}`, "Content-Type": "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (response.status === 204) return { data: [] };
  const body: unknown = await response.json();
  if (
    allowDuplicate &&
    response.status === 400 &&
    object(body) &&
    Array.isArray(body.data) &&
    object(body.data[0]) &&
    body.data[0].code === "DUPLICATE_DATA"
  )
    return body;
  if (!response.ok || !object(body)) {
    const code =
      object(body) && typeof body.code === "string" && /^[A-Z_]{1,64}$/.test(body.code)
        ? body.code
        : "REQUEST_FAILED";
    throw new NewsletterCRMError(code, step);
  }
  return body;
}

function result(body: RecordData) {
  const first = Array.isArray(body.data) ? body.data[0] : undefined;
  if (!object(first)) throw new Error("Invalid newsletter CRM response");
  return first;
}

function success(body: RecordData, step: "save" | "tag" = "save"): string {
  const item = result(body);
  if (item.code !== "SUCCESS" || !object(item.details) || !item.details.id) {
    const code =
      typeof item.code === "string" && /^[A-Z_]{1,64}$/.test(item.code)
        ? item.code
        : "INVALID_RESPONSE";
    throw new NewsletterCRMError(code, step);
  }
  return String(item.details.id);
}

async function validateFields(settings: ReturnType<typeof config>) {
  const key = JSON.stringify(settings);
  if (validatedConfig?.key === key && validatedConfig.until > Date.now()) return;
  const body = await api(`settings/fields?module=${settings.module}`);
  if (!Array.isArray(body.fields)) throw new Error("Cannot read newsletter CRM fields");
  const expected = {
    status: "picklist",
    signup: "datetime",
    consent: "boolean",
    consentDate: "datetime",
    source: "text",
  };
  for (const [name, type] of Object.entries(expected)) {
    const apiName = settings.fields[name as keyof typeof expected];
    const field = body.fields.find((entry) => object(entry) && entry.api_name === apiName);
    if (!object(field) || field.data_type !== type || field.field_read_only === true) {
      throw new Error(`Newsletter CRM field missing or incompatible: ${apiName}`);
    }
    if (
      name === "status" &&
      (!Array.isArray(field.pick_list_values) ||
        !["Subscribed", "Unsubscribed"].every((value) =>
          (field.pick_list_values as unknown[]).some(
            (entry) => object(entry) && entry.actual_value === value,
          ),
        ))
    ) {
      throw new Error("Newsletter CRM status must include Subscribed and Unsubscribed");
    }
  }
  validatedConfig = { key, until: Date.now() + 5 * 60 * 1000 };
}

async function findByEmail(
  settings: ReturnType<typeof config>,
  email: string,
): Promise<RecordData | undefined> {
  const cacheKey = `${settings.module}:${email}`;
  const recent = recentRecords.get(cacheKey);
  if (recent && recent.until > Date.now()) {
    const saved = await api(`${settings.module}/${encodeURIComponent(recent.id)}`);
    const record = Array.isArray(saved.data) ? saved.data[0] : undefined;
    if (object(record) && typeof record.Email === "string" && record.Email.toLowerCase() === email)
      return record;
  }
  recentRecords.delete(cacheKey);
  const body = await api(`${settings.module}/search?${new URLSearchParams({ email })}`);
  if (!Array.isArray(body.data)) throw new Error("Invalid newsletter CRM search response");
  const matches = body.data.filter(
    (entry) =>
      object(entry) && typeof entry.Email === "string" && entry.Email.toLowerCase() === email,
  );
  // Historical enquiry duplicates must not prevent newsletter signup. Only newsletter
  // fields are updated; never merge/delete leads or overwrite their sales identities.
  // Prefer a suppressed record so another duplicate cannot bypass an email opt-out.
  const priority = (record: RecordData) =>
    record.Email_Opt_Out === true
      ? 0
      : record[settings.fields.signup] ||
          ["Subscribed", "Unsubscribed"].includes(String(record[settings.fields.status]))
        ? 1
        : 2;
  const created = (record: RecordData) => {
    const time = Date.parse(String(record.Created_Time));
    return Number.isFinite(time) ? time : Infinity;
  };
  return matches.sort(
    (a, b) =>
      priority(a) - priority(b) ||
      created(a) - created(b) ||
      String(a.id).localeCompare(String(b.id), "en", { numeric: true }),
  )[0];
}

/** Stores subscribers in the selected module; existing sales/customer fields are never overwritten. */
export async function syncNewsletterSubscriber(
  input: NewsletterInput,
): Promise<NewsletterSubscription | undefined> {
  if (process.env.ZOHO_NEWSLETTER_SYNC_ENABLED !== "true") return;
  const settings = config();
  await validateFields(settings);
  const email = input.email.trim().toLowerCase();
  const existing = await findByEmail(settings, email);
  const parts = input.name.trim().split(/\s+/);
  const firstName = parts.slice(0, -1).join(" ");
  const names: RecordData =
    parts.length > 1 && firstName.length <= 40
      ? { First_Name: firstName, Last_Name: parts.at(-1)! }
      : { Last_Name: input.name.trim() };
  const needsName = (record: RecordData) =>
    !record.Last_Name || record.Last_Name === "Newsletter subscriber";
  // Fill names collected before this field existed without replacing established identities.
  if (existing?.id && needsName(existing)) {
    await api(`${settings.module}/${encodeURIComponent(String(existing.id))}`, {
      method: "PUT",
      body: JSON.stringify({ data: [names], trigger: [] }),
    }).then((body) => success(body));
  }
  // Demo subscriptions are complete when the CRM tag has been added. No emails are sent.
  if (
    existing?.id &&
    existing[settings.fields.status] === "Subscribed" &&
    existing[settings.fields.consent] === true &&
    Array.isArray(existing.Tag) &&
    existing.Tag.some((entry) => object(entry) && entry.name === tag)
  ) {
    return { module: settings.module, id: String(existing.id), alreadySubscribed: true };
  }
  const now = new Date().toISOString().replace(/\.\d{3}Z$/, "+00:00");
  const values: RecordData = {
    [settings.fields.status]: "Subscribed",
    [settings.fields.consent]: true,
    [settings.fields.consentDate]: now,
    [settings.fields.source]: {
      home: "Home page",
      "news-events": "News & Events",
      "event-summary": "Event summary",
    }[input.source],
  };
  if (!existing?.[settings.fields.signup]) values[settings.fields.signup] = now;
  let id: string;
  if (existing?.id) {
    id = success(
      await api(`${settings.module}/${encodeURIComponent(String(existing.id))}`, {
        method: "PUT",
        body: JSON.stringify({ data: [values], trigger: [] }),
      }),
    );
  } else {
    // Email must be unique in CRM. Insert rather than upsert so a race can never replace a real name.
    const created = await api(
      settings.module,
      {
        method: "POST",
        body: JSON.stringify({
          data: [{ ...values, Email: email, ...names }],
          trigger: [],
        }),
      },
      true,
    );
    const item = result(created);
    if (item.code === "DUPLICATE_DATA") {
      const duplicate = await findByEmail(settings, email);
      if (!duplicate?.id)
        throw new Error("Subscriber email exists but could not be matched safely");
      const update = { ...values, ...(needsName(duplicate) ? names : {}) };
      if (duplicate[settings.fields.signup]) delete update[settings.fields.signup];
      id = success(
        await api(`${settings.module}/${encodeURIComponent(String(duplicate.id))}`, {
          method: "PUT",
          body: JSON.stringify({ data: [update], trigger: [] }),
        }),
      );
    } else id = success(created);
  }
  if (recentRecords.size >= 1000) recentRecords.delete(recentRecords.keys().next().value!);
  recentRecords.set(`${settings.module}:${email}`, { id, until: Date.now() + 10 * 60 * 1000 });
  return { module: settings.module, id, alreadySubscribed: false };
}

export async function completeNewsletterSubscription(
  subscription: NewsletterSubscription | undefined,
) {
  if (!subscription || subscription.alreadySubscribed) return;
  success(
    await api(`${subscription.module}/${encodeURIComponent(subscription.id)}/actions/add_tags`, {
      method: "POST",
      body: JSON.stringify({ tags: [{ name: tag }], over_write: false }),
    }),
    "tag",
  );
}
