import { neon } from '@neondatabase/serverless';
import { sections } from '../src/lib/check-in-fields.ts';

const maxBytes = 24000;
const fields = sections.flatMap(section => section.fields);

function json(status: number, body: object) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

export default {
  async fetch(request: Request) {
    if (request.method !== 'POST') return json(405, { error: 'Use POST.' });
    if (request.headers.get('origin') !== new URL(request.url).origin) {
      return json(403, { error: 'Invalid origin.' });
    }
    if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
      return json(415, { error: 'Use JSON.' });
    }
    if (Number(request.headers.get('content-length')) > maxBytes) {
      return json(413, { error: 'Submission too large.' });
    }
    let body;
    try {
      const raw = await request.text();
      if (Buffer.byteLength(raw) > maxBytes) return json(413, { error: 'Submission too large.' });
      body = JSON.parse(raw);
    } catch {
      return json(400, { error: 'Invalid JSON.' });
    }

    const id = body?.submissionId;
    const answers = body?.answers;
    if (typeof id !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id) ||
        !answers || typeof answers !== 'object' || Array.isArray(answers)) {
      return json(400, { error: 'Invalid submission.' });
    }
    const clean: Record<string, string[]> = {};
    for (const field of fields) {
      const values = Object.hasOwn(answers, field.name) ? answers[field.name] : [];
      if (!Array.isArray(values) || values.some(value => typeof value !== 'string' || value.length > 2000)) {
        return json(400, { error: 'Invalid answer.' });
      }
      const cleaned = values.map(value => value.trim()).filter(Boolean);
      const maxChoices = field.type === 'checks' ? (field.options?.length ?? 0) : 1;
      if ((field.required && cleaned.length === 0) || cleaned.length > maxChoices ||
          new Set(cleaned).size !== cleaned.length ||
          (field.options && cleaned.some(value => !field.options!.includes(value))) ||
          (field.type === 'number' && !/^\d{1,3}$/.test(cleaned[0] ?? '')) ||
          (field.type === 'date' && (!/^\d{4}-\d{2}-\d{2}$/.test(cleaned[0] ?? '') ||
            !Number.isFinite(Date.parse(cleaned[0])) ||
            new Date(cleaned[0]).toISOString().slice(0, 10) !== cleaned[0]))) {
        return json(400, { error: 'Missing or invalid answer.' });
      }
      clean[field.name] = cleaned;
    }

    const url = process.env.DATABASE_URL;
    if (!url) return json(503, { error: 'Submission storage is unavailable.' });
    try {
      const sql = neon(url);
      await sql`INSERT INTO youth_check_ins (id, answers)
        VALUES (${id}, ${JSON.stringify(clean)}::jsonb)
        ON CONFLICT (id) DO NOTHING`;
      return json(201, { received: true });
    } catch {
      console.error('Youth check-in storage failed');
      return json(503, { error: 'Submission storage is unavailable.' });
    }
  },
};
