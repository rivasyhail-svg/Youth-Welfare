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
