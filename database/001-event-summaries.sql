-- Only run against the isolated demo database.
-- PDFs live in Blob, and this single table stores metadata and publication state.
CREATE TABLE IF NOT EXISTS event_summaries (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  zoho_record_id text UNIQUE,
  slug varchar(160) NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 250),
  description text NOT NULL CHECK (length(description) BETWEEN 1 AND 5000),
  event_date date NOT NULL,
  location text NOT NULL DEFAULT '',
  categories text[] NOT NULL DEFAULT ARRAY['Industry Events'],
  image text NOT NULL DEFAULT '/newsAndEvents/event-summary.svg',
  image_alt text NOT NULL DEFAULT 'Event summary',
  card_title text NOT NULL,
  card_subtitle text NOT NULL DEFAULT '',
  eyebrow text NOT NULL DEFAULT 'EVENT SUMMARY',
  document_description text NOT NULL,
  pdf_url text NOT NULL CHECK (pdf_url ~ '^https://[^/]+[.]public[.]blob[.]vercel-storage[.]com/'),
  download_url text NOT NULL CHECK (download_url ~ '^https://[^/]+[.]public[.]blob[.]vercel-storage[.]com/'),
  download_filename text NOT NULL,
  publication_status text NOT NULL DEFAULT 'draft'
    CHECK (publication_status IN ('draft', 'published')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS event_summaries_published_date_idx
  ON event_summaries (event_date DESC, created_at DESC)
  WHERE publication_status = 'published';

-- Persistent delivery state for each event, without another application table.
ALTER TABLE event_summaries ADD COLUMN IF NOT EXISTS newsletter_campaign jsonb;
