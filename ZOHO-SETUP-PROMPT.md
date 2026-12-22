# Zoho setup prompt for the demo

Copy the following into ChatGPT in Chrome while the developer finishes the website:

```text
Configure only my personal DreamXtechnology Zoho CRM organization, ID 952439464. Never modify Auxilee production.

Create a custom module named Event Summaries, accessible to the demo administrator, with:
- Title: required single-line text. Reuse the module record-name field if possible.
- Description: required multiline text.
- Event Date: required date.
- Location: optional single-line text.
- Category: local picklist with Industry Events, Construction & Infrastructure, Federal Contracting. Default Industry Events.
- PDF Document: required File Upload field, one PDF only, maximum 10 MB if configurable.
- Publication Status: local picklist: Draft, Ready to Publish, Processing, Published, Failed. Default Draft.
- Website URL: URL.
- Publication Error: multiline text.

Save the module. Inspect and report the actual module API name and every field API name from Zoho's API Names screen. Do not assume names.

Prepare a workflow on record create/edit, triggered when Publication Status becomes Ready to Publish. Require the title, description, event date and PDF to be present. Saving the record with Processing, Published or Failed must not trigger publication again.

Planned webhook:
POST https://auxilee-automation-demo.vercel.app/api/zoho/publish-summary
Content-Type: application/json
Body: {"recordId":"<this record's ID>"}
Authentication header: X-Publish-Secret

Do not activate or test the webhook yet: the endpoint and server secret will be implemented by the developer in the next phase. Do not invent a secret, send email campaigns, generate a short-lived OAuth code, or publish a record.

Do not change the existing Leads newsletter fields, tag or subscriber view.
Do not start paid upgrades or trials. If a feature is unavailable on the current edition, report the restriction.

Finish with a report listing module API name, field labels/API names/types, picklist values and workflow behavior. Keep credentials out of the report.
```
