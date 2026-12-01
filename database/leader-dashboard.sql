CREATE TABLE IF NOT EXISTS youth_follow_ups (
  check_in_id uuid PRIMARY KEY REFERENCES youth_check_ins(id),
  status text NOT NULL CHECK (status IN ('New', 'In Follow-up', 'Completed')),
  assigned_to text NOT NULL DEFAULT '',
  follow_up_on date,
  updated_by text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT date_trunc('milliseconds', clock_timestamp())
);
REVOKE ALL ON TABLE youth_follow_ups FROM PUBLIC;
