-- Stores editable public website navigation menu and custom pages.
CREATE TABLE IF NOT EXISTS youth_public_site_config (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

REVOKE ALL ON TABLE youth_public_site_config FROM PUBLIC;
