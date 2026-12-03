BEGIN;
ALTER TABLE youth_leader_accounts ADD COLUMN IF NOT EXISTS profile_photo text;
COMMIT;
