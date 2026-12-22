# Auxilee newsletter demonstration

Isolated replica of the News & Events listing, original PDF viewer and newsletter registration. Only two main navigation pages: demo home and News & Events. Individual summary URLs remain available for reading PDFs. This project has no live chat, analytics, contact form or email delivery. Nothing is connected to Auxilee production.

## Run locally

1. `npm install`
2. Fill the ignored `.env.local` with your personal/demo Zoho credentials (see `SETUP.md`).
3. `npm run dev` → http://localhost:3010
4. `npm test`, `npm run lint`, `npm run build` for validation.

The initial two PDF summaries and their presentation are copied from Auxilee. Content currently lives in `src/lib/news-events.ts` and `public/News and Events Page`. CRM-triggered publishing, Blob, Postgres and newsletter email campaigns are a later phase, not implemented in this scaffold.

This is a separate repository with no production remote. Never copy production .env files. On deployment set NEXT_PUBLIC_SITE_URL to the demo deployment origin and configure the demo-only Zoho variables. Search indexing is disabled.
