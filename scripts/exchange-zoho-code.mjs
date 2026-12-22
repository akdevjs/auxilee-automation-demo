import fs from "node:fs";
import nextEnv from "@next/env";
nextEnv.loadEnvConfig(process.cwd());
const names = [
  "ZOHO_ACCOUNTS_URL",
  "ZOHO_CLIENT_ID",
  "ZOHO_CLIENT_SECRET",
  "ZOHO_AUTHORIZATION_CODE",
];
if (names.some((key) => !process.env[key])) {
  console.error(
    "Fill the demo .env.local Client ID, Client Secret, regional Accounts URL and temporary authorization code first.",
  );
  process.exit(1);
}
try {
  const result = await fetch(
    process.env.ZOHO_ACCOUNTS_URL.replace(/\/+$/, "") + "/oauth/v2/token",
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        client_id: process.env.ZOHO_CLIENT_ID,
        client_secret: process.env.ZOHO_CLIENT_SECRET,
        code: process.env.ZOHO_AUTHORIZATION_CODE,
      }),
      signal: AbortSignal.timeout(25000),
    },
  );
  const body = await result.json();
  if (!result.ok || !body.refresh_token) {
    console.error(
      "Exchange failed:",
      typeof body.error === "string"
        ? body.error
        : "No refresh token returned. Check the code, account region and client.",
    );
    process.exit(1);
  }
  let text = fs.readFileSync(".env.local", "utf8");
  for (const [key, value] of Object.entries({
    ZOHO_REFRESH_TOKEN: body.refresh_token,
    ZOHO_API_URL: body.api_domain || process.env.ZOHO_API_URL,
    ZOHO_AUTHORIZATION_CODE: "",
  })) {
    const re = new RegExp("^" + key + "=.*$", "m");
    text = re.test(text)
      ? text.replace(re, () => key + "=" + value)
      : text + "\n" + key + "=" + value + "\n";
  }
  fs.writeFileSync(".env.local", text);
  console.log(
    "Demo refresh token saved in ignored .env.local; temporary code cleared. Restart the dev server. No secrets displayed.",
  );
} catch {
  console.error("Could not complete token exchange. No secrets displayed.");
  process.exitCode = 1;
}
