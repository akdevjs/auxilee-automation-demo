import "server-only";

let accessTokenCache: { token: string; expiresAt: number } | null = null;

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function getAccessToken(): Promise<string> {
  if (accessTokenCache && accessTokenCache.expiresAt > Date.now()) {
    console.info("[contact] zoho token cache hit");
    return accessTokenCache.token;
  }

  const accountsUrl = requiredEnv("ZOHO_ACCOUNTS_URL");
  const refreshToken = requiredEnv("ZOHO_REFRESH_TOKEN");
  const clientId = requiredEnv("ZOHO_CLIENT_ID");
  const clientSecret = requiredEnv("ZOHO_CLIENT_SECRET");
  console.info("[contact] zoho token request:", {
    method: "POST",
    endpoint: `${new URL(accountsUrl).origin}/oauth/v2/token`,
    bodyFields: ["grant_type", "refresh_token", "client_id", "client_secret"],
  });
  const response = await fetch(`${accountsUrl}/oauth/v2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
      client_id: clientId,
      client_secret: clientSecret,
    }),
    cache: "no-store",
  });

  const responseBody = await response.text();
  let json: unknown;
  try {
    json = JSON.parse(responseBody) as unknown;
  } catch {
    console.info("[contact] zoho token response:", {
      status: response.status,
      ok: response.ok,
      body: "[unparseable response omitted]",
    });
    throw new Error("Zoho token request failed: unparseable provider response");
  }

  const redactSecrets = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(redactSecrets);
    if (!isRecord(value)) return value;
    return Object.fromEntries(
      Object.entries(value).map(([key, nested]) => [
        key,
        /token|secret|authorization/i.test(key) ? "[redacted]" : redactSecrets(nested),
      ]),
    );
  };
  const safeJson = redactSecrets(json);
  console.info("[contact] zoho token response:", {
    status: response.status,
    ok: response.ok,
    body: safeJson,
  });

  if (
    !response.ok ||
    !isRecord(json) ||
    typeof json.access_token !== "string" ||
    !json.access_token
  ) {
    throw new Error(`Zoho token request failed: ${JSON.stringify(safeJson)}`);
  }

  accessTokenCache = {
    token: json.access_token,
    expiresAt: Date.now() + 50 * 60 * 1000,
  };
  return json.access_token;
}
