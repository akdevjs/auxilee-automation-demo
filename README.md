# Auxilee automation demonstration

An isolated Next.js demo of Auxilee's News & Events listing, PDF reader and Zoho newsletter signup. It uses only the personal DreamXtechnology CRM and separate demo storage.

- Live demo: https://auxilee-automation-demo.vercel.app
- Repository: https://github.com/akdevjs/auxilee-automation-demo
- Local folder: F:\\Auxilee\\test
- Production Auxilee is not connected to this project.

## Run locally

1. Run `npm install`.
2. Configure the ignored `.env.local` using `.env.example` and `SETUP.md`.
3. Connect the demo Postgres database and Blob store, then run `npm run storage:setup` once.
4. Run `npm run dev` and open http://localhost:3010.
5. Validate with `npm test`, `npm run lint` and `npm run build`.

## Events and PDFs

The single `event_summaries` Postgres table stores event metadata. PDFs are stored in Vercel Blob. The event listing and individual slug pages query published rows at request time, preserving the original presentation. New published slugs do not require a deployment.

`database/initial-events.json` is a one-time import source for the two existing briefings, not the website's runtime content source. The setup script preserves existing records and uploads PDFs under repeatable content-based Blob paths.

See `STORAGE.md` for provisioning, migration and publishing preparation.

Newsletter registration still records name, email and consent in the demo Zoho Leads module. The authenticated Zoho publishing webhook and durable publishing Workflow are implemented; activation requires the expanded demo OAuth token and private webhook secret. Automatic demo email campaigns and unsubscribe handling are implemented; see EMAIL-AUTOMATION.md. See PUBLISHING.md. The site remains excluded from search indexing. Never copy production credentials into this project.
