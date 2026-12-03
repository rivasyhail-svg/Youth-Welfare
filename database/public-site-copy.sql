BEGIN;
CREATE TABLE IF NOT EXISTS youth_public_site_copy (
  key text PRIMARY KEY,
  value text NOT NULL CHECK (char_length(value) BETWEEN 1 AND 1200),
  updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON TABLE youth_public_site_copy FROM PUBLIC;
COMMIT;
