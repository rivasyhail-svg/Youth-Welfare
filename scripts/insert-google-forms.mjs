import { randomUUID } from 'node:crypto';
import { neon } from '@neondatabase/serverless';

if (!process.env.DATABASE_URL) {
  console.error('Set DATABASE_URL for the intended private Neon database.');
  process.exit(1);
}

try {
  let input = '';
  for await (const chunk of process.stdin) input += chunk;
  const records = JSON.parse(input);
  const sql = neon(process.env.DATABASE_URL);
  const batch = records.map(record => ({
    id: randomUUID(),
    submitted_at: record.submittedAt,
    answers: record.answers,
    source_key: record.sourceKey,
  }));
  const [result] = await sql`
    WITH imported AS (
      INSERT INTO youth_check_ins (id, submitted_at, answers, source, source_key)
      SELECT row.id, row.submitted_at, row.answers, 'google_forms', row.source_key
      FROM jsonb_to_recordset(${JSON.stringify(batch)}::jsonb)
        AS row(id uuid, submitted_at timestamptz, answers jsonb, source_key text)
      ON CONFLICT (source, source_key) DO NOTHING
      RETURNING 1
    )
    SELECT count(*)::integer AS count FROM imported
  `;
  console.log(`Imported ${result.count} rows; ${records.length - result.count} already existed.`);
} catch {
  console.error('Import failed. Verify the database connection and apply database/google-forms-import.sql first.');
  process.exitCode = 1;
}
