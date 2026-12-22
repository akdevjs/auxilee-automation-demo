# Demo Zoho PDF publisher

Only DreamXtechnology (ZGID 952439464) and the isolated auxilee-automation-demo website are supported. The publisher checks the organization before reading or changing Event Summaries. After publication, the configured demo newsletter Workflow sends the briefing automatically. See EMAIL-AUTOMATION.md.

## What is implemented

- POST /api/zoho/publish-summary, JSON body {"recordId":"<Zoho record ID>"}.
- Authentication: X-Publish-Secret must match server-only ZOHO_PUBLISH_SECRET.
- Publishing remains disabled unless ZOHO_PUBLISH_ENABLED=true.
- Vercel Workflow acknowledges a durable run with HTTP 202 and runs retryable steps.
- A start-hook token coalesces concurrent starts for the same Zoho record. Completed duplicate notifications see Published and reuse its page.
- Verified module Event_Summaries and fields Name, Description, Event_Date, Location, Category, PDF_Document, Publication_Status, Website_URL, Publication_Error.
- Draft/Failed records are not published until set to Ready to Publish. Processing is accepted for retry recovery.
- Exactly one PDF, at most 10 MB, readable and unencrypted, with 1–100 pages.
- The backend downloads only from the official configured Zoho field-attachment endpoint, not an arbitrary webhook URL.
- Blob paths are content-based. A unique zoho_record_id upsert prevents duplicate event rows; the initial slug stays stable when the title changes.
- Successful publication writes Published and Website_URL back to CRM. API updates use trigger:[] to avoid workflow loops.
- Failed workflows attempt to write Failed and a safe retry message to Zoho. Detailed errors are in the demo Vercel Workflow logs.

## OAuth permissions

Retain the existing newsletter scopes and add custom-module read/update and organization read:

ZohoCRM.modules.leads.ALL,ZohoSearch.securesearch.READ,ZohoCRM.settings.fields.READ,ZohoCRM.modules.custom.READ,ZohoCRM.modules.custom.UPDATE,ZohoCRM.org.READ

Generate a new short-lived code under the existing personal Self Client. Select only DreamXtechnology. Save it in the ignored local ZOHO_AUTHORIZATION_CODE and immediately run npm run zoho:exchange.

The existing client ID and client secret remain the same. Update the demo Vercel ZOHO_REFRESH_TOKEN with the new refresh token, then redeploy. Do not use the temporary authorization code as a refresh token.

## Private publication secret

The secret is generated locally in ignored .env.local and .vercel/publish-secret.local. It is uploaded directly via CLI stdin as a Vercel Secret, without printing the value. The CRM operator must copy the local value into the staged webhook X-Publish-Secret header. Keep the secret out of screenshots, chat and Git.

## Activation checklist

1. Demo Postgres table and existing PDFs are imported and live pages work.
2. The expanded OAuth token can read the demo org, custom module fields and PDF attachments.
3. The publishing secret matches the Zoho webhook header.
4. Vercel exposes its standard System Environment Variables to Workflow; the managed Vercel World must be selected, not filesystem storage.
5. Enable ZOHO_PUBLISH_ENABLED only on the demo, deploy and verify.
6. Save and associate the webhook, then save the workflow.
7. Test with one demo record: fill required content, upload a PDF, set Ready to Publish and save.
8. Check Workflow logs, Published status, Website_URL, card, PDF display/download and newsletter placement.
9. Repeating the webhook must not create another page. Changing title/PDF and returning to Ready to Publish updates the same page.
10. Test a missing/invalid PDF; correct it and return to Ready to Publish to retry.

Do not activate the workflow before the developer confirms these prerequisites. Campaigns run only when NEWSLETTER_SENDING_ENABLED=true and demo sender credentials are configured.
