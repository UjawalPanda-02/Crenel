# Vakil Setu V1.0 · Sprint 1

This release covers identity and profile enrollment. The separate v0.6 case workspace and its SQLite data stay where they are. No records are imported or seeded. Keep client files out of this development environment.

## Windows setup

Use Node 24 and Python 3.14. Open PowerShell in the repository root. For an existing checkout with no local edits, run `git fetch origin` and `git switch feature/v1-sprint-1` before merge. After merge use the updated main branch.

```powershell
node --version
python --version
python -m venv apps/api/.venv
.\apps\api\.venv\Scripts\python.exe -m pip install -r apps/api/requirements.txt
npm --prefix apps/web install
if (!(Test-Path apps/api/.env)) { Copy-Item apps/api/.env.example apps/api/.env }
if (!(Test-Path apps/web/.env.local)) { Copy-Item apps/web/.env.example apps/web/.env.local }
```

## Connect a development project

1. In a fresh Supabase project, run [001_foundation.sql](../supabase/migrations/001_foundation.sql) once in the SQL editor. Leave the Data API enabled for public. Never run supabase/test.sql on Supabase. It creates a substitute authentication schema in disposable CI databases.
2. Put the same project URL and **publishable** key (sb_publishable_…) into both files, keeping the variable names from each template. Keep API_ORIGIN at its default. Never use a service role key, database password or OAuth secret here. Keep local environment files out of Git.
3. In Supabase Authentication, set the site URL to http://localhost:3000 and allow http://localhost:3000/account and http://localhost:3000/reset as redirects. Use localhost consistently. Enable email and password, confirmation links and a minimum password length of 12. Configure custom SMTP before testing with external recipients.
4. In Google Cloud, create a web OAuth client. Add http://localhost:3000 as the JavaScript origin and the exact callback shown in Supabase's Google provider settings as an authorized redirect URI (normally https://PROJECT_REF.supabase.co/auth/v1/callback). Add test users if required by the consent screen. Enter the Google client ID and secret only in the Supabase provider settings and enable Google.
5. Restart both processes after changing configuration. Without project settings, public pages and health work and sign-in explains what is missing.

## Run both services

In the first PowerShell terminal from the repository root run

```powershell
.\apps\api\.venv\Scripts\python.exe -m uvicorn main:app --app-dir apps/api --env-file apps/api/.env --host 127.0.0.1 --port 8000
```

In a second terminal from the same root run

```powershell
npm --prefix apps/web run dev -- --hostname localhost --port 3000
```

Open [Vakil Setu](http://localhost:3000) and [API health](http://localhost:3000/api/health). Health should show "ok". It checks the proxy and API only. Stop each process with Ctrl+C.

## Acceptance checks

- Register via email, open the confirmation link in the original browser profile for PKCE, select Client and reload. Confirm the name persists and the status is active. Sign out and check that /account no longer shows the profile.
- Request a recovery link in that browser, reset the password, sign out and sign in with the new password.
- Use a separate Google account, choose Advocate and verify pending status after reload. Repeat for Law firm with another account. No public registration path grants administrator access. Professional approval tooling is planned for a later sprint.
- Check that /api/me returns 401 without a token. The API verifies identity through Supabase Auth and queries PostgREST with that user's token. Database policies independently restrict access to the caller's own profile.
- Run the commands below before submitting changes. GitHub also exercises the migration against disposable PostgreSQL and starts both servers for a smoke test. HTTP tests use mocked Supabase responses. Live provider checks require the project above.

```powershell
.\apps\api\.venv\Scripts\python.exe -m unittest discover -s apps/api
npm --prefix apps/web run build
node --test
```

Mobile sign-in, full role dashboards, case storage and legal AI are outside Sprint 1. Before production, verify live authentication, review session handling, pin resolved dependencies and test provider failure and recovery paths.
