BEGIN;

ALTER TABLE youth_leader_accounts
  ADD COLUMN IF NOT EXISTS password_hash text,
  ADD COLUMN IF NOT EXISTS failed_signins integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS retry_after timestamptz;

CREATE TABLE IF NOT EXISTS youth_leader_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_email text NOT NULL,
  event text NOT NULL,
  reference text,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

REVOKE ALL ON TABLE youth_leader_audit FROM PUBLIC;

COMMIT;
