BEGIN;

CREATE TABLE IF NOT EXISTS youth_leader_accounts (
  email text PRIMARY KEY CHECK (email = lower(email) AND length(email) <= 254),
  status text NOT NULL CHECK (status IN ('pending', 'approved')),
  created_at timestamptz NOT NULL DEFAULT now(),
  approved_at timestamptz
);

REVOKE ALL ON TABLE youth_leader_accounts FROM PUBLIC;

COMMIT;
