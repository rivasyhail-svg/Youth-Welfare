import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { neon } from '@neondatabase/serverless';
import { schemaPackage } from '../database/schema-package.js';
import { publicCopyKeys, publicImageKeys } from '../src/lib/public-site-copy.js';
import { customPagePhotoKeyPattern, pageSlugPattern, sanitizeCustomPage, sanitizeNavigation, sanitizePagesMap } from '../src/lib/public-site-navigation.js';
import { sections } from '../src/lib/check-in-fields.js';

const publicEditors = new Set(['rivasyhail@gmail.com', 'jobmatthewbernardo@gmail.com']);
const systemOwner = 'jobmatthewbernardo@gmail.com';

const validLeaderEmail = (email: string) => email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const validPublicImage = (value: unknown): value is string => typeof value === 'string' && value.length <= 700000 && (
  /^data:image\/webp;base64,UklGR[A-Za-z0-9+/]+={0,2}$/.test(value) ||
  /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(value) ||
  /^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+={0,2}$/.test(value)
);

const passwordKey = (password: string, salt: string) => new Promise<Buffer>((resolve, reject) => {
  scrypt(password, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 160 * 1024 * 1024 },
    (error, key) => error ? reject(error) : resolve(key));
});

async function audit(sql: ReturnType<typeof neon>, email: string, event: string, reference: string | null = null) {
  await sql`INSERT INTO youth_leader_audit (actor_email, event, reference) VALUES (${email}, ${event}, ${reference})`;
}

const statuses = ['New', 'In Follow-up', 'Completed'];
const summaryOptions = Object.fromEntries(sections.flatMap(({ fields }) =>
  fields.filter(field => field.options).map(field => [field.name, field.options])));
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

function unseal(token: string | undefined, secret: string, revokeBefore?: number) {
  if (!token || token.length > 1024) return undefined;
  const [data, signature, extra] = token.split('.');
  if (!data || !signature || extra !== undefined) return undefined;
  if (!sameValue(signature, createHmac('sha256', secret).update(data).digest('base64url'))) return undefined;
  try {
    const { value, expires } = JSON.parse(Buffer.from(data, 'base64url').toString());
    if (typeof value === 'string' && expires > Date.now() &&
        (revokeBefore === undefined || expires - sessionAge * 1000 > revokeBefore)) return value as string;
  } catch { return undefined; }
}

function googlePicture(value: unknown) {
  if (typeof value !== 'string' || value.length > 500) return undefined;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.port && !url.username && !url.password &&
      /^(?:lh[0-9]+\.)?googleusercontent\.com$/.test(url.hostname)) return url.href;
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

  if (req.method === 'GET' && action === 'publicCopy') {
    if (!DATABASE_URL) return reply(503, { error: 'Public site copy is unavailable.' });
    try {
      const sql = neon(DATABASE_URL);
      const [rows, imageRows, configRows] = await Promise.all([
        sql`SELECT key, value FROM youth_public_site_copy`,
        sql`SELECT key, value FROM youth_public_site_images`.catch(() => [] as { key: string; value: string }[]),
        sql`SELECT key, value FROM youth_public_site_config WHERE key IN ('navigation', 'pages')`.catch(() => [] as { key: string; value: unknown }[]),
      ]);
      const config = Object.fromEntries(configRows.map(({ key, value }) => [key, value]));
      const navigation = sanitizeNavigation(config.navigation);
      const pages = sanitizePagesMap(config.pages);
      return reply(200, {
        copy: Object.fromEntries(rows.map(({ key, value }) => [key, value])),
        images: Object.fromEntries(imageRows.map(({ key, value }) => [key, value])),
        navigation,
        pages,
      });
    } catch {
      return reply(503, { error: 'Public site copy is unavailable.' });
    }
  }

  if (!configReady || !LEADER_SESSION_SECRET) {
    return reply(503, { error: 'Leader sign-in has not been configured.' });
  }

  const cookies = Object.fromEntries((req.headers.cookie ?? '').split(';').map(item => item.trim().split('=', 2)));
  const callback = origin + '/api/leaders?action=callback';
  const editorOnlyAction = action === 'publicCopyEditor' || action === 'publicImageEditor' || action === 'publicNavigationEditor' || action === 'publicPageEditor' || action === 'publicCopyEditorLogout';
  const editorSessionSecret = 'public-editor:' + LEADER_SESSION_SECRET;
  const editorIdentity = editorOnlyAction ? unseal(cookies.public_editor, editorSessionSecret) : undefined;
  const sessionSecret = editorIdentity ? editorSessionSecret : 'session:' + LEADER_SESSION_SECRET;
  const sessionToken = editorIdentity ? cookies.public_editor : cookies.leader_session;
  const session = unseal(sessionToken, sessionSecret);


  if (req.method === 'GET' && (action === 'login' || action === 'publicEditorLogin')) {
    const verifier = randomBytes(32).toString('base64url');
    const state = randomBytes(32).toString('base64url');
    res.setHeader('Set-Cookie', cookie('leader_oauth', seal(state + ':' + verifier + ':' + action, 600, 'oauth:' + LEADER_SESSION_SECRET), 600));
    const query = new URLSearchParams({
      client_id: GOOGLE_CLIENT_ID!, redirect_uri: callback, response_type: 'code',
      scope: 'openid email profile', state, prompt: 'select_account', code_challenge_method: 'S256',
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    });
    return redirect('https://accounts.google.com/o/oauth2/v2/auth?' + query);
  }

  if (req.method === 'GET' && action === 'callback') {
    res.setHeader('Set-Cookie', cookie('leader_oauth', '', 0));
    const [state, verifier, intent] = (unseal(cookies.leader_oauth, 'oauth:' + LEADER_SESSION_SECRET) ?? '').split(':');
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
      const { email, email_verified, picture } = await profile.json();
      const address = typeof email === 'string' ? email.toLowerCase() : '';
      if (email_verified !== true || !validLeaderEmail(address)) return redirect('/leaders?error=access');
      if (!DATABASE_URL) return redirect('/leaders?error=signin');
      const sql = neon(DATABASE_URL);
      const [account] = await sql`SELECT status, access_disabled_at IS NOT NULL AS disabled FROM youth_leader_accounts WHERE email = ${address}`;
      if (account?.disabled) return redirect('/leaders?error=access');
      if (intent === 'publicEditorLogin') {
        if (!publicEditors.has(address)) return redirect('/leaders?error=access');
        await audit(sql, address, 'Signed in to public website editor');
        res.setHeader('Set-Cookie', [
          cookie('leader_oauth', '', 0),
          cookie('public_editor', seal(address, sessionAge, editorSessionSecret), sessionAge),
        ]);
        return redirect('/');
      }
      const pending = !approved.has(address) && address !== systemOwner && account?.status !== 'approved';
      if (pending && !account) {
        await sql`WITH created AS (
          INSERT INTO youth_leader_accounts (email, status) VALUES (${address}, 'pending')
          ON CONFLICT (email) DO NOTHING RETURNING email
        )
        INSERT INTO youth_leader_audit (actor_email, event)
        SELECT email, 'Requested leader access with Google' FROM created`;
      }
      if (!pending) await audit(sql, address, 'Signed in with Google');
      const avatar = googlePicture(picture);
      res.setHeader('Set-Cookie', [
        cookie('leader_oauth', '', 0),
        cookie('public_editor', '', 0),
        cookie('leader_session', seal(address, sessionAge, 'session:' + LEADER_SESSION_SECRET), sessionAge),
        avatar
          ? cookie('leader_avatar', seal(avatar, sessionAge, 'avatar:' + address + ':' + LEADER_SESSION_SECRET), sessionAge)
          : cookie('leader_avatar', '', 0),
      ]);
      return redirect(pending ? '/leaders?registration=pending' : '/leaders');
    } catch {
      return redirect('/leaders?error=signin');
    }
  }

  if (req.method !== 'GET' && req.headers.origin !== origin) return reply(403, { error: 'Invalid origin.' });
  if (req.method === 'POST' && (action === 'passwordSignup' || action === 'passwordLogin')) {
    if (!DATABASE_URL) return reply(503, { error: 'Account storage is unavailable.' });
    let body: { email?: unknown; password?: unknown };
    try {
      body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body) ?? {};
    } catch {
      return reply(400, { error: 'Invalid account details.' });
    }
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    if (!validLeaderEmail(email) || password.length < 12 || password.length > 128) {
      return reply(400, { error: 'Enter a valid email and a password of 12–128 characters.' });
    }
    const sql = neon(DATABASE_URL);
    try {
      if (action === 'passwordSignup') {
        if (email === systemOwner || approved.has(email)) return reply(409, { error: 'This account uses Google sign-in.' });
        const salt = randomBytes(24).toString('hex');
        const hash = salt + ':' + (await passwordKey(password, salt)).toString('hex');
        const [inserted] = await sql`WITH registration AS (
          INSERT INTO youth_leader_accounts (email, status, password_hash)
          VALUES (${email}, 'pending', ${hash}) ON CONFLICT (email) DO NOTHING RETURNING email
        )
        INSERT INTO youth_leader_audit (actor_email, event)
        SELECT email, 'Requested account access' FROM registration RETURNING id`;
        return inserted ? reply(201, { pending: true }) : reply(409, { error: 'This email is already registered. Try logging in.' });
      }
      if (email === systemOwner || approved.has(email)) return reply(401, { error: 'Use Google to sign in to this account.' });
      const [account] = await sql`UPDATE youth_leader_accounts SET
        failed_signins = CASE WHEN retry_after > now() THEN failed_signins + 1 ELSE 1 END,
        retry_after = CASE WHEN retry_after > now() THEN retry_after ELSE now() + interval '15 minutes' END
        WHERE email = ${email} AND password_hash IS NOT NULL AND access_disabled_at IS NULL AND (retry_after IS NULL OR retry_after <= now() OR failed_signins < 8)
        RETURNING status, password_hash`;
      if (!account) return reply(401, { error: 'Unable to sign in. Check your credentials or try again later.' });
      const [salt, hash] = String(account.password_hash).split(':');
      if (!hash || !sameValue((await passwordKey(password, salt)).toString('hex'), hash)) {
        await audit(sql, email, 'Password sign-in failed');
        return reply(401, { error: 'Unable to sign in. Check your credentials or try again later.' });
      }
      await sql`UPDATE youth_leader_accounts SET failed_signins = 0, retry_after = NULL WHERE email = ${email}`;
      if (account.status !== 'approved') return reply(403, { error: 'Your account is pending superadmin approval.' });
      await audit(sql, email, 'Signed in with password');
      res.setHeader('Set-Cookie', [
        cookie('leader_session', seal(email, sessionAge, 'session:' + LEADER_SESSION_SECRET), sessionAge),
        cookie('leader_avatar', '', 0),
      ]);
      return reply(200, { ok: true });
    } catch {
      return reply(503, { error: 'Account storage is unavailable. Please try again later.' });
    }
  }

  if (!session) return reply(401, { error: 'Sign in as an approved leader.' });
  if (session !== systemOwner) {
    if (!DATABASE_URL) return reply(503, { error: 'Account storage is unavailable.' });
    try {
      const [account] = await neon(DATABASE_URL)`SELECT status, access_disabled_at, sessions_revoked_at FROM youth_leader_accounts WHERE email = ${session}`;
      if (account?.access_disabled_at || (account?.sessions_revoked_at && !unseal(sessionToken, sessionSecret, Date.parse(account.sessions_revoked_at))) || (!approved.has(session) && account?.status !== 'approved' && !(editorIdentity && publicEditors.has(session)))) return reply(401, { error: 'Sign in as an approved leader.' });
    } catch {
      return reply(503, { error: 'Account storage is unavailable.' });
    }
  }

  const canAccessSystem = session === systemOwner;
  if (req.method === 'GET' && action === 'schemaZip') {
    if (!canAccessSystem) return reply(403, { error: 'System access is restricted.' });
    const archive = Buffer.from(schemaPackage, 'base64');
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="lifegen-schema.zip"');
    res.setHeader('Content-Length', archive.length);
    res.end(archive);
    return;
  }

  if (req.method === 'POST' && action === 'publicCopyEditorLogout') {
    res.setHeader('Set-Cookie', cookie('public_editor', '', 0));
    return reply(200, { ok: true });
  }

  if (req.method === 'POST' && action === 'logout') {
    res.setHeader('Set-Cookie', [cookie('leader_session', '', 0), cookie('leader_avatar', '', 0), cookie('public_editor', '', 0)]);
    if (DATABASE_URL) {
      try { await audit(neon(DATABASE_URL), session, 'Signed out'); } catch { /* Always sign out. */ }
    }
    return reply(200, { ok: true });
  }
  if (!DATABASE_URL) return reply(503, { error: 'Submission storage is unavailable.' });

  try {
    const sql = neon(DATABASE_URL);
    if (action === 'publicCopyEditor') {
      if (!publicEditors.has(session)) return reply(403, { error: 'You do not have public editing access.' });
      if (req.method === 'GET') return reply(200, { canEdit: true, editorOnly: Boolean(editorIdentity) });
      if (req.method !== 'POST') return reply(405, { error: 'Method unavailable.' });
      let body: { key?: unknown; value?: unknown; previous?: unknown } | null;
      try {
        body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body as typeof body;
      } catch {
        return reply(400, { error: 'Invalid edit.' });
      }
      const key = body?.key;
      const value = typeof body?.value === 'string' ? body.value.trim() : '';
      const previous = body?.previous;
      if (typeof key !== 'string' || !publicCopyKeys.includes(key) || !value || value.length > 1200 ||
          (previous !== null && (typeof previous !== 'string' || previous.length > 1200))) {
        return reply(400, { error: 'Choose a valid text field and enter 1–1200 characters.' });
      }
      const [entry] = await sql`WITH saved AS (
        INSERT INTO youth_public_site_copy (key, value)
        SELECT ${key}, ${value} WHERE ${previous}::text IS NULL OR EXISTS (
          SELECT 1 FROM youth_public_site_copy WHERE key = ${key}
        )
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()
        WHERE youth_public_site_copy.value = ${previous}::text
        RETURNING key, value
      ), logged AS (
        INSERT INTO youth_leader_audit (actor_email, event, reference)
        SELECT ${session}, 'Updated public website text', key FROM saved
      )
      SELECT key, value FROM saved`;
      if (!entry) return reply(409, { error: 'This text changed since you opened it. Reload the page and try again.' });
      return reply(200, { entry });
    }
    if (action === 'publicImageEditor') {
      if (!publicEditors.has(session)) return reply(403, { error: 'You do not have public editing access.' });
      if (req.method !== 'POST') return reply(405, { error: 'Method unavailable.' });
      let body: { key?: unknown; value?: unknown } | null;
      try {
        body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body as typeof body;
      } catch {
        return reply(400, { error: 'Invalid photo update.' });
      }
      const key = body?.key;
      const value = body?.value;
      const validKey = typeof key === 'string' && (publicImageKeys.includes(key) || customPagePhotoKeyPattern.test(key));
      if (!validKey || (value !== null && !validPublicImage(value))) {
        return reply(400, { error: 'Choose a valid JPG, PNG, or WebP photo.' });
      }
      await sql`CREATE TABLE IF NOT EXISTS youth_public_site_images (
        key text PRIMARY KEY,
        value text NOT NULL CHECK (char_length(value) BETWEEN 1 AND 700000),
        updated_at timestamptz NOT NULL DEFAULT now()
      )`.catch(() => {});
      if (value === null) {
        await sql`DELETE FROM youth_public_site_images WHERE key = ${key}`;
        await audit(sql, session, 'Reset public website photo', key);
        return reply(200, { entry: { key, value: null } });
      }
      const [entry] = await sql`WITH saved AS (
        INSERT INTO youth_public_site_images (key, value)
        VALUES (${key}, ${value})
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()
        RETURNING key, value
      ), logged AS (
        INSERT INTO youth_leader_audit (actor_email, event, reference)
        SELECT ${session}, 'Updated public website photo', key FROM saved
      )
      SELECT key, value FROM saved`;
      if (!entry) return reply(503, { error: 'Could not save this photo.' });
      return reply(200, { entry });
    }
    if (action === 'publicNavigationEditor') {
      if (!publicEditors.has(session)) return reply(403, { error: 'You do not have public editing access.' });
      if (req.method !== 'POST') return reply(405, { error: 'Method unavailable.' });
      let body: { navigation?: unknown } | null;
      try {
        body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body as typeof body;
      } catch {
        return reply(400, { error: 'Invalid navigation update.' });
      }
      await sql`CREATE TABLE IF NOT EXISTS youth_public_site_config (
        key text PRIMARY KEY,
        value jsonb NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now()
      )`.catch(() => {});
      if (body?.navigation === null) {
        await sql`DELETE FROM youth_public_site_config WHERE key = 'navigation'`;
        await audit(sql, session, 'Reset public website navigation');
        return reply(200, { navigation: null });
      }
      const clean = sanitizeNavigation(body?.navigation);
      if (!clean) return reply(400, { error: 'Provide 1–6 valid menu items, each with valid links or destination.' });
      await sql`INSERT INTO youth_public_site_config (key, value)
        VALUES ('navigation', ${JSON.stringify(clean)}::jsonb)
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`;
      await audit(sql, session, 'Updated public website navigation');
      return reply(200, { navigation: clean });
    }
    if (action === 'publicPageEditor') {
      if (!publicEditors.has(session)) return reply(403, { error: 'You do not have public editing access.' });
      if (req.method !== 'POST') return reply(405, { error: 'Method unavailable.' });
      let body: { op?: unknown; slug?: unknown; page?: unknown } | null;
      try {
        body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body as typeof body;
      } catch {
        return reply(400, { error: 'Invalid page update.' });
      }
      await sql`CREATE TABLE IF NOT EXISTS youth_public_site_config (
        key text PRIMARY KEY,
        value jsonb NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now()
      )`.catch(() => {});
      const [existingRow] = await sql`SELECT value FROM youth_public_site_config WHERE key = 'pages'`.catch(() => [] as { value: unknown }[]);
      const pages = sanitizePagesMap(existingRow?.value);

      if (body?.op === 'delete') {
        const slug = typeof body.slug === 'string' ? body.slug.trim().toLowerCase() : '';
        if (!pageSlugPattern.test(slug)) return reply(400, { error: 'Invalid page address.' });
        delete pages[slug];
        await sql`INSERT INTO youth_public_site_config (key, value)
          VALUES ('pages', ${JSON.stringify(pages)}::jsonb)
          ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`;
        await sql`DELETE FROM youth_public_site_images
          WHERE key = ${`page.${slug}.photo`} OR key LIKE ${`page.${slug}.block.%.photo`}`.catch(() => {});
        await audit(sql, session, 'Deleted custom public page', slug);
        return reply(200, { pages });
      }

      if (body?.op === 'reorder') {
        const order = Array.isArray((body as { order?: unknown }).order)
          ? (body as { order: unknown[] }).order.filter((item): item is string => typeof item === 'string' && pageSlugPattern.test(item))
          : [];
        order.forEach((slug, index) => {
          if (pages[slug]) pages[slug] = { ...pages[slug], homeOrder: index + 1 };
        });
        await sql`INSERT INTO youth_public_site_config (key, value)
          VALUES ('pages', ${JSON.stringify(pages)}::jsonb)
          ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`;
        await audit(sql, session, 'Reordered public website sections');
        return reply(200, { pages });
      }

      const clean = sanitizeCustomPage(body?.page);
      if (!clean) return reply(400, { error: 'Enter a valid page address, title, and at least one text or photo block.' });
      if (!pages[clean.slug] && Object.keys(pages).length >= 20) {
        return reply(400, { error: 'You can create up to 20 custom pages.' });
      }
      if (!pages[clean.slug] && clean.showOnHome && clean.homeOrder === 0) {
        const maxOrder = Object.values(pages).reduce((max, item) => Math.max(max, item.homeOrder), 0);
        clean.homeOrder = maxOrder + 1;
      }
      pages[clean.slug] = clean;
      await sql`INSERT INTO youth_public_site_config (key, value)
        VALUES ('pages', ${JSON.stringify(pages)}::jsonb)
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`;
      await audit(sql, session, 'Saved custom public page', clean.slug);
      return reply(200, { page: clean, pages });
    }
    if (req.method === 'POST' && action === 'profilePhoto') {
      let body: { photo?: unknown } | null;
      try {
        body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body as typeof body;
      } catch {
        return reply(400, { error: 'Invalid profile photo.' });
      }
      const photo = body?.photo;
      if (photo !== null && (typeof photo !== 'string' || photo.length > 140000 ||
          !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(photo))) {
        return reply(400, { error: 'Choose a valid profile photo.' });
      }
      const [updated] = await sql`UPDATE youth_leader_accounts SET profile_photo = ${photo as string | null}
        WHERE email = ${session} AND password_hash IS NOT NULL AND status = 'approved' AND access_disabled_at IS NULL
        RETURNING profile_photo`;
      if (!updated) return reply(403, { error: 'Photo uploads are available for manual accounts.' });
      return reply(200, { picture: updated.profile_photo });
    }
    if (req.method === 'GET' && action === 'notifications') {
      const submissions = await sql`SELECT c.id, c.submitted_at,
        NULLIF(btrim(c.answers -> 'name' ->> 0), '') AS name, count(*) OVER ()::int AS total
        FROM youth_check_ins c LEFT JOIN youth_follow_ups f ON f.check_in_id = c.id
        WHERE COALESCE(f.status, 'New') = 'New'
        ORDER BY c.submitted_at DESC, c.id DESC LIMIT 5`;
      const requests = canAccessSystem ? await sql`SELECT email, created_at, count(*) OVER ()::int AS total
        FROM youth_leader_accounts WHERE status = 'pending'
        ORDER BY created_at DESC, email LIMIT 5` : [];
      return reply(200, {
        newSubmissions: submissions[0]?.total ?? 0,
        pendingAccounts: requests[0]?.total ?? 0,
        submissions: submissions.map(({ id, submitted_at, name }) => ({ id, submitted_at, name })),
        requests: requests.map(({ email, created_at }) => ({ email, created_at })),
      });
    }
    if (req.method === 'GET' && action === 'checkIn') {
      const id = url.searchParams.get('id');
      if (!id || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)) {
        return reply(400, { error: 'Invalid check-in reference.' });
      }
      const [row] = await sql`SELECT c.id, c.submitted_at, c.answers, COALESCE(f.status, 'New') AS status,
        COALESCE(f.assigned_to, '') AS assigned_to, f.follow_up_on::text AS follow_up_on, f.updated_at,
        COALESCE(f.status <> 'Completed' AND f.follow_up_on < (now() AT TIME ZONE 'Asia/Manila')::date, false) AS overdue
        FROM youth_check_ins c LEFT JOIN youth_follow_ups f ON f.check_in_id = c.id WHERE c.id = ${id}::uuid`;
      if (!row) return reply(404, { error: 'Check-in not found.' });
      await audit(sql, session, 'Opened check-in review', id);
      return reply(200, { row });
    }
    if (req.method === 'POST' && action === 'auditActivity') {
      let body: { activity?: unknown; reference?: unknown } | null;
      try {
        body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body as typeof body;
      } catch {
        return reply(400, { error: 'Invalid activity.' });
      }
      if (body?.activity === 'review' && typeof body.reference === 'string' &&
          /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(body.reference)) {
        await audit(sql, session, 'Opened check-in review', body.reference);
      } else if (body?.activity === 'analyticsExport' || body?.activity === 'submissionExport') {
        await audit(sql, session, body.activity === 'analyticsExport' ? 'Started analytics export' : 'Started submission export');
      } else {
        return reply(400, { error: 'Invalid activity.' });
      }
      return reply(200, { ok: true });
    }
    if (req.method === 'GET' && action === 'audit') {
      const events = await sql`SELECT id::text, actor_email, event, reference, occurred_at
        FROM youth_leader_audit WHERE ${canAccessSystem} OR actor_email = ${session} ORDER BY id DESC LIMIT 100`;
      return reply(200, { events });
    }
    if (action === 'accounts') {
      if (!canAccessSystem) return reply(403, { error: 'Superadmin access is required.' });
      const googleEmails = JSON.stringify([...approved, systemOwner]);
      if (req.method === 'GET') {
        const accounts = await sql`WITH configured_google AS (
          SELECT jsonb_array_elements_text(${googleEmails}::jsonb) AS email
        ), emails AS (
          SELECT email FROM youth_leader_accounts
          UNION SELECT email FROM configured_google
        ), signins AS (
          SELECT actor_email, max(occurred_at) AS last_sign_in,
            bool_or(event = 'Signed in with Google') AS used_google
          FROM youth_leader_audit WHERE event IN ('Signed in with Google', 'Signed in with password')
          GROUP BY actor_email
        )
        SELECT emails.email,
          (emails.email IN (SELECT email FROM configured_google) OR
            (a.email IS NOT NULL AND a.password_hash IS NULL) OR COALESCE(signins.used_google, false)) AS google,
          a.password_hash IS NOT NULL AS manual,
          a.access_disabled_at IS NULL AND (COALESCE(a.status = 'approved', false)
            OR emails.email IN (SELECT email FROM configured_google)) AS enabled,
          signins.last_sign_in
        FROM emails LEFT JOIN youth_leader_accounts a USING (email)
        LEFT JOIN signins ON signins.actor_email = emails.email
        ORDER BY emails.email`;
        return reply(200, { accounts });
      }
      if (req.method === 'POST' || req.method === 'PATCH') {
        let body: { email?: unknown; password?: unknown; enabled?: unknown } | null;
        try {
          body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body as typeof body;
        } catch {
          return reply(400, { error: 'Invalid account details.' });
        }
        const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
        if (!validLeaderEmail(email)) return reply(400, { error: 'Enter a valid email address.' });
        if (email === systemOwner) return reply(403, { error: 'The superadmin account is protected.' });
        if (req.method === 'POST') {
          if (approved.has(email)) return reply(409, { error: 'This email already has portal access.' });
          const password = typeof body?.password === 'string' ? body.password : '';
          if (password.length < 12 || password.length > 128) return reply(400, { error: 'Use a password of 12–128 characters.' });
          const salt = randomBytes(24).toString('hex');
          const hash = salt + ':' + (await passwordKey(password, salt)).toString('hex');
          const [entry] = await sql`WITH created AS (
            INSERT INTO youth_leader_accounts (email, status, password_hash, approved_at)
            VALUES (${email}, 'approved', ${hash}, now()) ON CONFLICT (email) DO NOTHING RETURNING email
          )
          INSERT INTO youth_leader_audit (actor_email, event, reference)
          SELECT ${session}, 'Created manual account', email FROM created RETURNING id`;
          return entry ? reply(201, { ok: true }) : reply(409, { error: 'This email already has an account.' });
        }
        if (typeof body?.enabled !== 'boolean') return reply(400, { error: 'Choose an account status.' });
        const enabled = body.enabled;
        const auditEvent = enabled ? 'Enabled leader account' : 'Disabled leader account';
        const [entry] = await sql`WITH changed AS (
          INSERT INTO youth_leader_accounts (email, status, approved_at, access_disabled_at, sessions_revoked_at)
          SELECT ${email}, 'approved', now(), CASE WHEN ${enabled} THEN NULL ELSE now() END, CASE WHEN ${enabled} THEN NULL ELSE now() END
          WHERE ${approved.has(email)} OR EXISTS (SELECT 1 FROM youth_leader_accounts WHERE email = ${email})
          ON CONFLICT (email) DO UPDATE SET
            status = CASE WHEN ${enabled} THEN 'approved' ELSE youth_leader_accounts.status END,
            approved_at = CASE WHEN ${enabled} THEN COALESCE(youth_leader_accounts.approved_at, now()) ELSE youth_leader_accounts.approved_at END,
            access_disabled_at = EXCLUDED.access_disabled_at,
            sessions_revoked_at = COALESCE(EXCLUDED.sessions_revoked_at, youth_leader_accounts.sessions_revoked_at)
          RETURNING email
        )
        INSERT INTO youth_leader_audit (actor_email, event, reference)
        SELECT ${session}, ${auditEvent}, email FROM changed RETURNING id`;
        return entry ? reply(200, { ok: true }) : reply(404, { error: 'Account not found.' });
      }
      return reply(405, { error: 'Method unavailable.' });
    }
    if (req.method === 'GET' && action === 'history') {
      const id = url.searchParams.get('id');
      if (!id || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)) {
        return reply(400, { error: 'Invalid check-in reference.' });
      }
      const history = await sql`SELECT id::text, changed_by, changed_at, changes
        FROM youth_follow_up_history WHERE check_in_id = ${id}::uuid
        ORDER BY changed_at DESC, id DESC LIMIT 51`;
      await audit(sql, session, 'Opened follow-up history', id);
      return reply(200, { events: history.slice(0, 50), limited: history.length > 50 });
    }

    if (req.method === 'GET' && (action === 'summary' || action === 'stage' || action === 'respondents')) {
      const range = url.searchParams.get('range') ?? 'all';
      const start = url.searchParams.get('start');
      const end = url.searchParams.get('end');
      const validDate = (value: string | null): value is string => Boolean(
        value && /^[1-9]\d{3}-\d{2}-\d{2}$/.test(value) &&
        Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value
      );
      if (!['all', 'current', 'previous', 'custom'].includes(range) ||
          (range === 'custom' && (!validDate(start) || !validDate(end) || start > end))) {
        return reply(400, { error: 'Choose a valid date range.' });
      }
      const currentMonth = new Date(new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' }).slice(0, 7) + '-01T00:00:00Z');
      const monthBoundary = (offset: number) => new Date(Date.UTC(
        currentMonth.getUTCFullYear(), currentMonth.getUTCMonth() + offset, 1
      )).toISOString().slice(0, 10);
      const from = range === 'custom' ? start : range === 'current' ? monthBoundary(0) : range === 'previous' ? monthBoundary(-1) : null;
      const through = range === 'custom' ? end : range === 'current' || range === 'previous'
        ? new Date(Date.parse(monthBoundary(range === 'current' ? 1 : 0)) - 86400000).toISOString().slice(0, 10)
        : null;
      if (action === 'stage' || action === 'respondents') {
        const field = action === 'stage' ? 'lcsolStatus' : url.searchParams.get('field') ?? '';
        const option = url.searchParams.get(action === 'stage' ? 'stage' : 'option') ?? '';
        const bucketFrom = url.searchParams.get('bucketFrom');
        const bucketThrough = url.searchParams.get('bucketThrough');
        const choices: string[] | undefined = Object.hasOwn(summaryOptions, field) ? summaryOptions[field] : undefined;
        const validOption = choices?.includes(option) || option === 'Other answers from previous forms'
          || (field === 'consent' && option === 'Explicitly declined consent')
          || (['consent', 'sex', 'schoolStatus', 'lcsolStatus', 'lcsolEnrolled'].includes(field) && ['Answered', 'Unanswered'].includes(option));
        if ((field !== '' && (!choices || !validOption)) || (field === '' && (!bucketFrom || option)) ||
            ((bucketFrom !== null || bucketThrough !== null) &&
              (!validDate(bucketFrom) || !validDate(bucketThrough) || bucketFrom > bucketThrough))) {
          return reply(400, { error: 'Choose a valid chart category or date.' });
        }
        const rows = await sql`
          SELECT NULLIF(btrim(answers -> 'name' ->> 0), '') AS name, submitted_at
          FROM youth_check_ins
          WHERE (${from}::date IS NULL OR submitted_at >= (${from}::date::timestamp AT TIME ZONE 'Asia/Manila'))
            AND (${through}::date IS NULL OR submitted_at < ((${through}::date + 1)::timestamp AT TIME ZONE 'Asia/Manila'))
            AND (${bucketFrom}::date IS NULL OR submitted_at >= (${bucketFrom}::date::timestamp AT TIME ZONE 'Asia/Manila'))
            AND (${bucketThrough}::date IS NULL OR submitted_at < ((${bucketThrough}::date + 1)::timestamp AT TIME ZONE 'Asia/Manila'))
            AND (${field} = '' OR (${option} <> 'Unanswered') = EXISTS (
              SELECT 1 FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(answers -> ${field}::text) = 'array'
                THEN answers -> ${field}::text ELSE '[]'::jsonb END) AS answer(value)
              CROSS JOIN LATERAL (SELECT CASE WHEN ${JSON.stringify(choices ?? [])}::jsonb ? answer.value THEN answer.value
                WHEN ${field} = 'consent' AND lower(regexp_replace(btrim(replace(answer.value, '–', '-')), '[[:space:]]+', ' ', 'g')) =
                  lower(replace(${JSON.stringify(choices ?? [])}::jsonb ->> 0, '–', '-'))
                  THEN ${JSON.stringify(choices ?? [])}::jsonb ->> 0
                WHEN ${field} = 'consent' AND lower(btrim(answer.value)) IN ('i do not consent', 'i do not agree')
                  THEN 'Explicitly declined consent' END AS normalized) choice
              WHERE btrim(answer.value) <> '' AND (
                ${option} IN ('Answered', 'Unanswered') OR choice.normalized = ${option} OR
                (choice.normalized IS NULL AND ${option} = 'Other answers from previous forms'))
            ))
          ORDER BY submitted_at DESC, id DESC LIMIT 101
        `;
        return reply(200, { rows: rows.slice(0, 100), limited: rows.length > 100 });
      }
      const countsQuery = sql`
        WITH scoped AS (
          SELECT id, answers, (submitted_at AT TIME ZONE 'Asia/Manila')::date AS day FROM youth_check_ins
          WHERE (${from}::date IS NULL OR submitted_at >= (${from}::date::timestamp AT TIME ZONE 'Asia/Manila'))
            AND (${through}::date IS NULL OR submitted_at < ((${through}::date + 1)::timestamp AT TIME ZONE 'Asia/Manila'))
        ), choices AS (
          SELECT c.id, question.field,
            CASE WHEN question.options ? answer.value THEN answer.value
              WHEN question.field = 'consent' AND
                lower(regexp_replace(btrim(replace(answer.value, '–', '-')), '[[:space:]]+', ' ', 'g')) =
                lower(replace(question.options ->> 0, '–', '-'))
                THEN question.options ->> 0
              WHEN question.field = 'consent' AND lower(btrim(answer.value)) IN ('i do not consent', 'i do not agree')
                THEN 'Explicitly declined consent'
            END AS option
          FROM scoped c
          CROSS JOIN jsonb_each(${JSON.stringify(summaryOptions)}::jsonb) AS question(field, options)
          CROSS JOIN LATERAL jsonb_array_elements_text(
            CASE WHEN jsonb_typeof(c.answers -> question.field) = 'array'
              THEN c.answers -> question.field ELSE '[]'::jsonb END
          ) answer(value)
          WHERE btrim(answer.value) <> ''
          UNION ALL
          SELECT id, NULL, NULL FROM scoped
        )
        SELECT field, option, GROUPING(option) = 1 AS subtotal, count(DISTINCT id)::int AS count
        FROM choices
        GROUP BY GROUPING SETS ((field, option), (field))
        UNION ALL
        SELECT 'consentDate', to_char(scoped.day, 'YYYY-MM-DD'), false, count(DISTINCT scoped.id)::int
        FROM scoped JOIN choices USING (id)
        WHERE choices.field = 'consent'
        GROUP BY scoped.day
        UNION ALL
        SELECT 'verifiedConsent', NULL, true, count(*)::int
        FROM (
          SELECT id FROM choices WHERE field = 'consent' GROUP BY id
          HAVING bool_and(option IS NOT NULL AND option <> 'Explicitly declined consent')
        ) verified
      `;
      const monthsQuery = sql`
        SELECT to_char(months.month, 'YYYY-MM') AS month, count(c.id)::int AS count
        FROM (SELECT date_trunc('month', COALESCE(${through}::date::timestamp, now() AT TIME ZONE 'Asia/Manila')) AS last_month) period
        CROSS JOIN LATERAL generate_series(
          greatest(date_trunc('month', ${from}::date::timestamp), period.last_month - interval '11 months'),
          period.last_month,
          interval '1 month'
        ) AS months(month)
        LEFT JOIN youth_check_ins c ON c.submitted_at >= (months.month AT TIME ZONE 'Asia/Manila')
          AND c.submitted_at < ((months.month + interval '1 month') AT TIME ZONE 'Asia/Manila')
          AND (${from}::date IS NULL OR c.submitted_at >= (${from}::date::timestamp AT TIME ZONE 'Asia/Manila'))
          AND (${through}::date IS NULL OR c.submitted_at < ((${through}::date + 1)::timestamp AT TIME ZONE 'Asia/Manila'))
        GROUP BY months.month ORDER BY months.month
      `;
      const educationQuery = sql`
        WITH scoped AS (
          SELECT answers, CASE
            WHEN jsonb_typeof(answers -> 'schoolStatus') = 'array' THEN
              CASE WHEN jsonb_array_length(answers -> 'schoolStatus') = 1 THEN answers -> 'schoolStatus' ->> 0 END
          END AS status
          FROM youth_check_ins
          WHERE (${from}::date IS NULL OR submitted_at >= (${from}::date::timestamp AT TIME ZONE 'Asia/Manila'))
            AND (${through}::date IS NULL OR submitted_at < ((${through}::date + 1)::timestamp AT TIME ZONE 'Asia/Manila'))
        ), classified AS (
          SELECT field,
            CASE WHEN field = 'grade' THEN status = 'Out-of-school youth/stopped schooling' OR status = 'Graduated'
              ELSE status IN ('Currently studying', 'Currently in ALS', 'Working Student', 'Graduated')
            END AS inapplicable,
            EXISTS (
              SELECT FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(answers -> field) = 'array'
                THEN answers -> field ELSE '[]'::jsonb END) AS answer(value)
              WHERE btrim(answer.value) <> ''
            ) AS answered
          FROM scoped CROSS JOIN unnest(ARRAY['grade', 'stopped', 'reasons', 'continueSchool']) AS question(field)
        )
        SELECT field, count(*) FILTER (WHERE inapplicable AND NOT answered)::int AS "notApplicable",
          count(*) FILTER (WHERE inapplicable AND answered)::int AS conflicts
        FROM classified GROUP BY field
      `;
      const [counts, months, education] = await sql.transaction([countsQuery, monthsQuery, educationQuery], {
        isolationLevel: 'RepeatableRead', readOnly: true,
      });
      const total = counts.find(row => row.field === null && row.subtotal)?.count ?? 0;
      return reply(200, {
        total, counts: counts.filter(row => row.field !== null && row.field !== 'consentDate' && row.field !== 'verifiedConsent'),
        consentDates: counts.filter(row => row.field === 'consentDate').map(row => ({ date: row.option, count: row.count })),
        verifiedConsent: counts.find(row => row.field === 'verifiedConsent')?.count ?? 0,
        months, education, period: { from, through },
      });
    }

    if (req.method === 'GET' && (action === 'workspace' || action === 'workspaceExport')) {
      const exporting = action === 'workspaceExport';
      const params = url.searchParams;
      const queue = params.get('queue') ?? 'all';
      const status = params.get('status') ?? 'All';
      const sex = params.get('sex') ?? 'All';
      const range = params.get('range') ?? 'all';
      const trend = params.get('trend') ?? '30';
      const sort = params.get('sort') ?? 'newest';
      const page = Number(params.get('page') ?? '1');
      const size = Number(params.get('size') ?? '10');
      const search = (params.get('search') ?? '').trim().slice(0, 150);
      const start = params.get('start');
      const end = params.get('end');
      const validDay = (day: string | null) => day && /^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}$/.test(day) &&
        Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0, 10) === day;
      if (!['all', 'unassigned', 'today', 'overdue'].includes(queue) || (status !== 'All' && !statuses.includes(status)) ||
        !['All', 'Female', 'Male', 'Not specified'].includes(sex) || !['all', 'today', '7', '30', 'custom'].includes(range) ||
        !['7', '10', '30', '90', 'year', 'all'].includes(trend) || !['newest', 'oldest'].includes(sort) ||
        !Number.isSafeInteger(page) || page < 1 || page > 1000000 || ![10, 25, 50].includes(size) ||
        (range === 'custom' && (!validDay(start) || !validDay(end) || start! > end!))) {
        return reply(400, { error: 'Choose valid submission filters.' });
      }
      const [result] = await sql`
        WITH calendar AS (SELECT (now() AT TIME ZONE 'Asia/Manila')::date AS today),
        records AS (
          SELECT c.id, c.submitted_at, c.answers, COALESCE(f.status, 'New') AS status,
            COALESCE(f.assigned_to, '') AS assigned_to, f.follow_up_on::text AS follow_up_on, f.updated_at,
            (c.submitted_at AT TIME ZONE 'Asia/Manila')::date AS day, today,
            COALESCE(f.status IS DISTINCT FROM 'Completed' AND f.follow_up_on < today, false) AS overdue,
            f.status IS DISTINCT FROM 'Completed' AND btrim(COALESCE(f.assigned_to, '')) = '' AS unassigned,
            COALESCE(f.status IS DISTINCT FROM 'Completed' AND f.follow_up_on = today, false) AS due_today,
            CASE lower(btrim(c.answers -> 'sex' ->> 0)) WHEN 'male' THEN 'Male'
              WHEN 'female' THEN 'Female' ELSE 'Not specified' END AS sex
          FROM youth_check_ins c LEFT JOIN youth_follow_ups f ON f.check_in_id = c.id CROSS JOIN calendar
        ), filtered AS (
          SELECT * FROM records WHERE (CASE ${queue} WHEN 'unassigned' THEN unassigned WHEN 'today' THEN due_today
            WHEN 'overdue' THEN overdue ELSE true END)
          AND (${status} = 'All' OR status = ${status}) AND (${sex} = 'All' OR sex = ${sex})
          AND (CASE ${range} WHEN 'today' THEN day = today WHEN '7' THEN day BETWEEN today - 6 AND today
            WHEN '30' THEN day BETWEEN today - 29 AND today
            WHEN 'custom' THEN day BETWEEN ${range === 'custom' ? start : null}::date AND ${range === 'custom' ? end : null}::date ELSE true END)
          AND (${search} = '' OR strpos(lower(COALESCE(answers -> 'name' ->> 0, '')), lower(${search})) > 0
            OR strpos(lower(assigned_to), lower(${search})) > 0 OR strpos(id::text, lower(${search})) > 0)
        ), page_rows AS (
          SELECT id, submitted_at,
            CASE WHEN ${exporting} THEN jsonb_build_object('name', answers -> 'name', 'sex', answers -> 'sex')
              ELSE answers END AS answers,
            status, assigned_to, follow_up_on, updated_at, overdue,
            row_number() OVER (ORDER BY CASE WHEN ${sort} = 'oldest' THEN submitted_at END ASC, submitted_at DESC, id DESC) AS sequence
          FROM filtered ORDER BY sequence LIMIT CASE WHEN ${exporting} THEN NULL ELSE ${size}::int END OFFSET CASE WHEN ${exporting} THEN 0 ELSE ${(page - 1) * size}::int END
        ), bounds AS (
          SELECT CASE WHEN ${trend} = 'year' THEN date_trunc('year', today::timestamp)
              WHEN ${trend} = 'all' THEN COALESCE(date_trunc('month', (SELECT min(day) FROM records)::timestamp), date_trunc('month', today::timestamp))
              ELSE today - ${Number(trend) ? Number(trend) - 1 : 0}::int END AS first_day, today,
            CASE WHEN ${trend} IN ('year','all') THEN 'month' ELSE 'day' END AS bucket FROM calendar
        ), daily AS (
          SELECT date_trunc(bounds.bucket, day::timestamp) AS bucket_date, count(*)::int AS count
          FROM records CROSS JOIN bounds GROUP BY 1
        ), timeline AS (
          SELECT to_char(tick, 'YYYY-MM-DD') AS date, COALESCE(daily.count, 0) AS count
          FROM bounds CROSS JOIN LATERAL generate_series(first_day, today::timestamp,
            CASE WHEN bucket = 'month' THEN interval '1 month' ELSE interval '1 day' END) tick
          LEFT JOIN daily ON daily.bucket_date = tick
        )
        SELECT (SELECT count(*)::int FROM filtered) AS "filteredTotal",
          COALESCE((SELECT jsonb_agg(to_jsonb(page_rows) - 'sequence' ORDER BY sequence) FROM page_rows), '[]'::jsonb) AS rows,
          COALESCE((SELECT jsonb_agg(timeline ORDER BY date) FROM timeline), '[]'::jsonb) AS trend,
          (SELECT jsonb_build_object('total', count(*), 'new', count(*) FILTER (WHERE status = 'New'),
            'followUp', count(*) FILTER (WHERE status = 'In Follow-up'), 'completed', count(*) FILTER (WHERE status = 'Completed'),
            'overdue', count(*) FILTER (WHERE overdue), 'unassigned', count(*) FILTER (WHERE unassigned),
            'dueToday', count(*) FILTER (WHERE due_today),
            'recent', count(*) FILTER (WHERE day BETWEEN today - 29 AND today),
            'previous', count(*) FILTER (WHERE day BETWEEN today - 59 AND today - 30)) FROM records) AS metrics
      `;
      if (exporting) {
        await audit(sql, session, 'Exported matching submissions');
        return reply(200, { rows: result.rows });
      }
      const picture = googlePicture(unseal(cookies.leader_avatar, 'avatar:' + session + ':' + LEADER_SESSION_SECRET));
      const [manual] = await sql`SELECT profile_photo FROM youth_leader_accounts
        WHERE email = ${session} AND password_hash IS NOT NULL AND status = 'approved' AND access_disabled_at IS NULL`;
      return reply(200, { ...result, profile: {
        email: session, picture: manual ? manual.profile_photo : picture ?? null, manual: Boolean(manual), canAccessSystem,
      } });
    }

    if (req.method === 'GET' && !action) {
      const queue = url.searchParams.get('queue') ?? 'all';
      if (!['all', 'unassigned', 'today', 'overdue'].includes(queue)) {
        return reply(400, { error: 'Invalid follow-up queue.' });
      }
      const rows = await sql`SELECT c.id, c.submitted_at, c.answers,
        COALESCE(f.status, 'New') AS status, COALESCE(f.assigned_to, '') AS assigned_to,
        f.follow_up_on::text AS follow_up_on, f.updated_at
        FROM youth_check_ins c LEFT JOIN youth_follow_ups f ON f.check_in_id = c.id
        CROSS JOIN (SELECT (now() AT TIME ZONE 'Asia/Manila')::date AS today) calendar
        WHERE CASE ${queue}
          WHEN 'unassigned' THEN f.status IS DISTINCT FROM 'Completed' AND btrim(COALESCE(f.assigned_to, '')) = ''
          WHEN 'today' THEN f.status IS DISTINCT FROM 'Completed' AND f.follow_up_on = calendar.today
          WHEN 'overdue' THEN f.status IS DISTINCT FROM 'Completed' AND f.follow_up_on < calendar.today
          ELSE true
        END
        ORDER BY CASE WHEN ${queue} = 'overdue' THEN f.follow_up_on END, c.submitted_at DESC, c.id DESC LIMIT 101`;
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
      await audit(sql, session, 'Updated follow-up', id).catch(() => {});
      return reply(200, { updatedAt: rows[0].updated_at });
    }
    return reply(405, { error: 'Method unavailable.' });
  } catch {
    return reply(503, { error: 'The dashboard could not reach submission storage.' });
  }
}
