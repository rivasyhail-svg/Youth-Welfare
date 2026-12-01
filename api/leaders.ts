import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { neon } from '@neondatabase/serverless';

const statuses = ['New', 'In Follow-up', 'Completed'];
const sessionAge = 8 * 60 * 60;
const cookie = (key: string, value: string, age: number) =>
  `${key}=${value}; Path=/api/leaders; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;

function sameValue(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

function seal(value: string, age: number, secret: string) {
  const data = Buffer.from(JSON.stringify({ value, expires: Date.now() + age * 1000 })).toString('base64url');
  return `${data}.${createHmac('sha256', secret).update(data).digest('base64url')}`;
}

function unseal(token: string | undefined, secret: string) {
  if (!token || token.length > 1024) return undefined;
  const [data, signature, extra] = token.split('.');
  if (!data || !signature || extra !== undefined) return undefined;
  if (!sameValue(signature, createHmac('sha256', secret).update(data).digest('base64url'))) return undefined;
  try {
    const { value, expires } = JSON.parse(Buffer.from(data, 'base64url').toString());
    if (typeof value === 'string' && expires > Date.now()) return value as string;
  } catch { return undefined; }
}

export default async function leaders(req: IncomingMessage & { body?: unknown }, res: ServerResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  const reply = (status: number, data: object) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(data));
  };
  const redirect = (url: string) => {
    res.writeHead(303, { Location: url });
    res.end();
  };

  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, LEADER_SESSION_SECRET, LEADER_EMAILS, DATABASE_URL } = process.env;
  const origin = process.env.LEADER_ORIGIN ?? 'https://youth-welfare.vercel.app';
  const url = new URL(req.url ?? '/api/leaders', origin);
  const action = url.searchParams.get('action');
  const approved = new Set((LEADER_EMAILS ?? '').split(',').map(email => email.trim().toLowerCase()).filter(Boolean));
  const configReady = GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET && LEADER_SESSION_SECRET &&
    LEADER_SESSION_SECRET.length >= 32 && approved.size > 0;

  if (!configReady || !LEADER_SESSION_SECRET) {
    return reply(503, { error: 'Leader sign-in has not been configured.' });
  }

  const cookies = Object.fromEntries((req.headers.cookie ?? '').split(';').map(item => item.trim().split('=', 2)));
  const callback = origin + '/api/leaders?action=callback';
  const session = unseal(cookies.leader_session, 'session:' + LEADER_SESSION_SECRET);

  if (req.method === 'GET' && action === 'login') {
    const verifier = randomBytes(32).toString('base64url');
    const state = randomBytes(32).toString('base64url');
    res.setHeader('Set-Cookie', cookie('leader_oauth', seal(state + ':' + verifier, 600, 'oauth:' + LEADER_SESSION_SECRET), 600));
    const query = new URLSearchParams({
      client_id: GOOGLE_CLIENT_ID!, redirect_uri: callback, response_type: 'code',
      scope: 'openid email', state, prompt: 'select_account', code_challenge_method: 'S256',
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    });
    return redirect('https://accounts.google.com/o/oauth2/v2/auth?' + query);
  }

  if (req.method === 'GET' && action === 'callback') {
    res.setHeader('Set-Cookie', cookie('leader_oauth', '', 0));
    const [state, verifier] = (unseal(cookies.leader_oauth, 'oauth:' + LEADER_SESSION_SECRET) ?? '').split(':');
    const code = url.searchParams.get('code');
    if (!state || !verifier || !code || !sameValue(state, url.searchParams.get('state') ?? '')) {
      return redirect('/leaders?error=signin');
    }
    try {
      const token = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        body: new URLSearchParams({
          code, code_verifier: verifier, grant_type: 'authorization_code', redirect_uri: callback,
          client_id: GOOGLE_CLIENT_ID!, client_secret: GOOGLE_CLIENT_SECRET!,
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!token.ok) return redirect('/leaders?error=signin');
      const { access_token } = await token.json();
      if (typeof access_token !== 'string') return redirect('/leaders?error=signin');
      const profile = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { Authorization: 'Bearer ' + access_token },
        signal: AbortSignal.timeout(8000),
      });
      if (!profile.ok) return redirect('/leaders?error=signin');
      const { email, email_verified } = await profile.json();
      const address = typeof email === 'string' ? email.toLowerCase() : '';
      if (email_verified !== true || !approved.has(address)) return redirect('/leaders?error=access');
      res.setHeader('Set-Cookie', [
        cookie('leader_oauth', '', 0),
        cookie('leader_session', seal(address, sessionAge, 'session:' + LEADER_SESSION_SECRET), sessionAge),
      ]);
      return redirect('/leaders');
    } catch {
      return redirect('/leaders?error=signin');
    }
  }

  if (!session || !approved.has(session)) return reply(401, { error: 'Sign in as an approved leader.' });
  if (req.method !== 'GET' && req.headers.origin !== origin) return reply(403, { error: 'Invalid origin.' });
  if (req.method === 'POST' && action === 'logout') {
    res.setHeader('Set-Cookie', cookie('leader_session', '', 0));
    return reply(200, { ok: true });
  }
  if (!DATABASE_URL) return reply(503, { error: 'Submission storage is unavailable.' });

  try {
    const sql = neon(DATABASE_URL);
    if (req.method === 'GET' && !action) {
      const rows = await sql`SELECT c.id, c.submitted_at, c.answers,
        COALESCE(f.status, 'New') AS status, COALESCE(f.assigned_to, '') AS assigned_to,
        f.follow_up_on::text AS follow_up_on, f.updated_at
        FROM youth_check_ins c LEFT JOIN youth_follow_ups f ON f.check_in_id = c.id
        ORDER BY c.submitted_at DESC, c.id DESC LIMIT 101`;
      return reply(200, { rows: rows.slice(0, 100), limited: rows.length > 100 });
    }

    if (req.method === 'PATCH' && !action) {
      if (req.headers['content-type']?.split(';')[0] !== 'application/json') return reply(415, { error: 'Use JSON.' });
      if (Number(req.headers['content-length']) > 4096) return reply(413, { error: 'Request too large.' });
      let body: Record<string, unknown>;
      try {
        body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body) as Record<string, unknown>;
      } catch {
        return reply(400, { error: 'Invalid JSON.' });
      }
      const { id, status, assignedTo, followUpOn, updatedAt } = body ?? {};
      if (typeof id !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id) ||
          typeof status !== 'string' || !statuses.includes(status) || typeof assignedTo !== 'string' || assignedTo.length > 150 ||
          (followUpOn !== null && (typeof followUpOn !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(followUpOn) ||
            !Number.isFinite(Date.parse(followUpOn)) || new Date(followUpOn).toISOString().slice(0, 10) !== followUpOn)) ||
          (updatedAt !== null && (typeof updatedAt !== 'string' || !Number.isFinite(Date.parse(updatedAt))))) {
        return reply(400, { error: 'Invalid follow-up details.' });
      }
      const rows = updatedAt === null
        ? await sql`INSERT INTO youth_follow_ups (check_in_id, status, assigned_to, follow_up_on, updated_by)
          SELECT id, ${status}, ${assignedTo.trim()}, ${followUpOn}::date, ${session}
          FROM youth_check_ins WHERE id = ${id}
          ON CONFLICT DO NOTHING RETURNING updated_at`
        : await sql`UPDATE youth_follow_ups SET status = ${status}, assigned_to = ${assignedTo.trim()},
          follow_up_on = ${followUpOn}::date, updated_by = ${session}, updated_at = date_trunc('milliseconds', clock_timestamp())
          WHERE check_in_id = ${id} AND updated_at = ${updatedAt}::timestamptz RETURNING updated_at`;
      if (!rows.length) return reply(409, { error: 'This follow-up changed. Reload the submissions and try again.' });
      return reply(200, { updatedAt: rows[0].updated_at });
    }
    return reply(405, { error: 'Method unavailable.' });
  } catch {
    return reply(503, { error: 'The dashboard could not reach submission storage.' });
  }
}
