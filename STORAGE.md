# Demo storage and publishing preparation

## Resources and cost boundaries

Use only the separate auxilee-automation-demo Vercel project under akdevjsgmailcoms-projects.

- Vercel Blob store: auxilee-automation-demo-pdfs, public PDFs, region iad1.
- Postgres: Neon Free, preferably in US East near iad1, connected only to this project.
- No paid upgrades or extra paid branches are needed.
- Neon is hosted PostgreSQL, offered through Vercel's Marketplace. Vercel no longer provisions its original first-party Postgres product.
- Free quotas are limited. Small metadata fits easily, but database compute, PDF size, download traffic and operations also consume allowances.
- Vercel Hobby is restricted to personal, non-commercial use. Do not promise this hosting tier for Auxilee's company website. Neon Free can be evaluated separately for the later company deployment.
- Sources: https://neon.com/docs/introduction/plans ; https://vercel.com/docs/vercel-blob/usage-and-pricing ; https://vercel.com/docs/plans/hobby

## Connect Neon

Open Vercel → auxilee-automation-demo → Storage → Create Database → Neon. Select the $0 Free plan and connect only this demo project. Keep any paid upgrade disabled. The integration should provide DATABASE_URL. Never paste that value into chat or commit it.

If using a standalone Neon Free account, create one demo project, select US East, and add its pooled connection string as DATABASE_URL to this Vercel project and the ignored local .env.local.

## Environment

- DATABASE_URL: server-only demo Postgres connection.
- BLOB_READ_WRITE_TOKEN: server-only credential created by the demo Blob connection.
- DEMO_STORAGE_PROJECT=auxilee-automation-demo: explicit guard for the import script.
- Existing demo-only ZOHO_* settings stay intact.
- NEXT_PUBLIC_SITE_URL=https://auxilee-automation-demo.vercel.app on Vercel, localhost:3010 locally.

Do not replace the entire local environment when pulling storage values. Preserve the existing demo refresh token.

## Migration and initial import

Run `npm run storage:setup` from this folder. It creates the one metadata table and index, uploads the two existing PDFs and inserts their metadata. Re-running preserves existing records, including later edits. A failed import can be safely retried.

The schema is `database/001-event-summaries.sql`. Only rows with publication_status='published' are visible. Drafts and unknown slugs return 404.

The website no longer imports a static event array. It queries Postgres on request, so publishing a new row enables its URL without rebuilding. Metadata and page rendering share one request-scoped query.

PDFs use public Blob URLs so the PDF viewer reads directly from Blob. Download controls use Blob's attachment URL to support downloads across origins. Never upload confidential documents to this public store.

## Prepared Zoho contract for the next phase

Personal organization only: DreamXtechnology, 952439464.

Module label: Event Summaries. Required input: Title, Description, Event Date, PDF Document. Optional: Location, Category. Publication Status values: Draft, Ready to Publish, Processing, Published, Failed. Default Draft. Output fields: Website URL, Publication Error.

Have the CRM operator report actual module and field API names. Do not guess them.

Planned endpoint: POST /api/zoho/publish-summary
Planned body: {"recordId":"<Zoho record ID>"}
Planned authentication header: X-Publish-Secret

The authenticated webhook endpoint and durable Workflow are implemented (see PUBLISHING.md); campaign delivery is not implemented. Keep the Zoho workflow inactive until the backend is implemented, the extra demo OAuth scopes are granted, and a shared server secret is configured.

The publishing backend reads the CRM record and PDF using server-side OAuth, validate the PDF, upload it using src/lib/event-pdf-storage.ts and upsert metadata by unique zoho_record_id. Keep a stable slug when titles change. Store both the Blob url and downloadUrl. Use the supplied generic event artwork when no event image exists. Write Published and Website URL back to Zoho only after successful publication.

Saving Processing/Published/Failed must not retrigger Ready to Publish. Campaign idempotency, retries, unsubscribe support and delivery records are a separate next step. Do not infer email delivery from a published database row.
