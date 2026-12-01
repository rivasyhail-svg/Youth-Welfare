CREATE TABLE IF NOT EXISTS youth_check_ins (
  id uuid PRIMARY KEY,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  answers jsonb NOT NULL
);

REVOKE ALL ON TABLE youth_check_ins FROM PUBLIC;
