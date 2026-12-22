# Automatic briefing emails — isolated demo

Publishing queues a durable newsletter Workflow after the page and CRM Website URL are saved. Zoho's built-in Send Email button is not used.

## Configuration

RESEND_API_KEY, NEWSLETTER_FROM_EMAIL, optional NEWSLETTER_REPLY_TO_EMAIL, NEWSLETTER_SENDING_ENABLED, NEWSLETTER_TEST_RECIPIENT, NEWSLETTER_UNSUBSCRIBE_SECRET and optional NEWSLETTER_FOOTER_ADDRESS are server-side settings.

The resend.dev test sender can send only to its account owner. Keep NEWSLETTER_TEST_RECIPIENT set to that address. Verify a sending domain before sending to other subscribers. No paid upgrades are configured.

## Sending and persistence

All paginated demo Leads are considered. Only Subscribed + consent true + Email Opt Out false are eligible. Email addresses are deduplicated; opt-outs suppress duplicate records too. Consent is checked again before each send.

Each recipient gets an individual navy/gold Hi [Name] email, its event-page link, a plain-text version and signed unsubscribe link. The template is src/lib/briefing-email.ts.

The event_summaries row stores a newsletter_campaign JSONB snapshot and delivery receipts. There is still one application table. A recorded Resend message ID means provider acceptance; the Resend dashboard shows delivery status.

Edits keep the existing campaign and page URL. Recipients already processed are not emailed again. Resend idempotency keys cover retries for 24 hours. Ambiguous attempts older than 23 hours are marked for review instead of risking duplicates. Rate/quota rejections retry automatically, within the provider's free limits.

GET unsubscribe links show a confirmation page. Confirmed POST and provider one-click POST update matching demo Leads to Newsletter_Status=Unsubscribed and Newsletter_Consent=false, while preserving general Email Opt Out preferences.

## Event cards

Verified demo API names: Banner_Image, Categories, Card_Title, Card_Subtitle.

Banner uploads accept one JPEG/PNG/WebP under 5 MB. Images are validated, resized, stripped of metadata and compressed to WebP in demo Blob storage. Categories supports the site's three category values, with legacy Category as a fallback. Short card text is separate from the full page title and description.

To update a published card, change its CRM fields and set Ready to Publish again. Its URL stays the same. Without an uploaded banner, the generic fallback remains.
