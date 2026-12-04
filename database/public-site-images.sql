BEGIN;
CREATE TABLE IF NOT EXISTS youth_public_site_images (
  key text PRIMARY KEY,
  value text NOT NULL CHECK (char_length(value) BETWEEN 1 AND 700000),
  updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON TABLE youth_public_site_images FROM PUBLIC;
COMMIT;
