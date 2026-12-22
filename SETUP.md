# Personal Zoho setup

Use only the new personal/demo CRM organization.

1. In CRM, confirm the Leads layout includes Newsletter Status (local picklist: Subscribed, Unsubscribed, default None), Newsletter Signup Date (Date/Time), Newsletter Consent (checkbox, unchecked), Newsletter Consent Date (Date/Time), Newsletter Source (Single Line).
2. Create the Newsletter Subscriber tag. Create Active Newsletter Subscribers view with ALL criteria: status Subscribed; consent checked; Email Opt Out unchecked; email not empty. Include First Name, Last Name and Email columns.
3. Open the Zoho API Console in the same account. Open/create Self Client. Its Client Secret tab supplies Client ID and Client Secret. Put them in this project's ignored .env.local. Keep the Accounts/API URLs for your Zoho region.
4. Once the developer is ready, use Generate Code with these comma-separated scopes: ZohoCRM.modules.leads.ALL,ZohoSearch.securesearch.READ,ZohoCRM.settings.fields.READ . Select the demo CRM organization under Production (Production here means your demo organization's normal environment, not Auxilee's account).
5. Put the short-lived code into ZOHO_AUTHORIZATION_CODE in .env.local and run npm run zoho:exchange immediately. It saves ZOHO_REFRESH_TOKEN and clears the temporary code, without printing secrets. If expired, generate a fresh code. Never use the temporary code as the refresh token.
6. Restart npm run dev. Submit your own name/email/consent and check the Leads view. Repeat signup should show already subscribed. Established Lead names and opt-outs are preserved; old generic subscriber names are filled.
7. When deploying a separate Vercel project, copy the ZOHO_* values into its environment variables and set NEXT_PUBLIC_SITE_URL to its demo URL. Redeploy after environment changes. Do not deploy with production credentials.

## Needed now
The personal Zoho credentials remain required. The event pages now also require the demo DATABASE_URL and BLOB_READ_WRITE_TOKEN; follow STORAGE.md. The website does not send emails.

## Needed for the later publishing automation
A demo Vercel Blob store, a demo Postgres database (e.g. Neon), a CRM Event Summaries module with a PDF, title, description and publish status, appropriate record/file-read and status-update scopes, and a shared webhook credential. Configure those only when that phase is built; a redeploy per content publication will not be required.

## Connection verified

OAuth exchange is complete in the ignored local environment. The local production server has been restarted with the demo credentials. A real registration saved the supplied name, email, status, both timestamps, consent, source and Newsletter Subscriber tag. Browser testing confirmed the already-subscribed card for the existing test email. No emails were sent.

Zoho email-search indexing can lag after a new record. The demo reuses recently saved IDs and coalesces simultaneous requests in the running server. Before deploying multiple instances, enable unique Email values in CRM after resolving existing duplicates; instance memory is not a distributed uniqueness guarantee.
