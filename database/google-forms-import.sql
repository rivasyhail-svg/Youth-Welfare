BEGIN;

ALTER TABLE youth_check_ins
  ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'lifegen_web',
  ADD COLUMN IF NOT EXISTS source_key text;

CREATE UNIQUE INDEX IF NOT EXISTS youth_check_ins_source_key
  ON youth_check_ins (source, source_key);

COMMIT;
