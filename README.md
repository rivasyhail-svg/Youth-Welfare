# LifeGen Youth Welfare

A standalone LifeGen check-in form and sample follow-up dashboard. The check-in
form sends new submissions to the app's own API and does not use Google Forms.

## Vercel setup

1. Import this repository as a Vite project in Vercel.
2. Connect a dedicated Neon database. Run `database/schema.sql` in its SQL editor.
3. Set `DATABASE_URL` to the Neon connection string as a server-side Vercel
   environment variable for Production. Use a separate test database for previews.
   Keep the connection string out of Git and do not add a `VITE_` prefix.
4. Deploy. Open `/check-in` and submit a fictional response. Confirm that
   `youth_check_ins` contains the new row before sharing the form.

Submissions are private database rows. This version has no public read endpoint,
and the homepage follow-up dashboard uses sample data. Review actual submissions
through the database console with access limited to authorized staff.

## Local development

Run `npm ci` and `npm run dev` for the interface. Use `vercel dev` with a
configured test database to exercise the API locally. `npm run build` builds
the production frontend.

## Leader dashboard

1. Run `database/leader-dashboard.sql` on the same Neon database after the original schema.
2. Create a Google OAuth **Web application** client with authorized redirect URI
   `https://youth-welfare.vercel.app/api/leaders?action=callback`.
   If the Google consent screen is in testing, add the approved account as a test user.
3. Set the server-only Production variables `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`,
   `LEADER_SESSION_SECRET` (at least 32 characters, generate with `openssl rand -hex 32`),
   and `LEADER_EMAILS` (comma-separated approved Google email addresses).
   For a custom hostname, set `LEADER_ORIGIN` to its HTTPS origin and update the redirect URI.
4. Redeploy and open `/leaders`. Verify an approved account can read and edit a
   fictional submission and an unapproved account cannot access the API.

## Historical Google Forms responses

Run `database/google-forms-import.sql` after the original schema. Export the
original **Form Responses 1** tab as CSV into a private location outside Git.
Run `python3 scripts/import-google-forms.py /path/to/responses.csv` to validate
locally. With the intended Neon database configured as `DATABASE_URL`, rerun
with `--apply` to import in one statement. Only responses with recorded consent
are imported. Identical exports can be replayed without adding duplicate rows.
Keep the original export unchanged for any retry.
