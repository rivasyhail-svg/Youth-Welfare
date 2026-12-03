BEGIN;
ALTER TABLE youth_leader_accounts ADD COLUMN IF NOT EXISTS access_disabled_at timestamptz,
  ADD COLUMN IF NOT EXISTS sessions_revoked_at timestamptz;
COMMIT;
