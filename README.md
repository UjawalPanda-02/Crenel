# Crenel · Vakil Setu v0.3

A single-advocate case workspace with a read-only client dashboard. Use **fictional data and trusted test PDFs only**. Do not commit case records or credentials.

## Start locally

Use Node.js 24. No package installation is needed. From the extracted project folder run

```sh
node server.js
```

Open http://127.0.0.1:8418 and sign in with the one-time code printed in the terminal. Stop with Ctrl+C. Each successful login rotates the code and replaces the previous advocate session. Sessions last 30 minutes. Static `index.html` still opens the v0.2 sample without persistence.

## Walkthrough

1. Select **New case**, enter a fictional title, case number and court, then save. The hearing date is optional. Search on the dashboard by party, number or court. Open a saved case to edit or close it.
2. Attach a trusted PDF up to 5 MiB. Select its filename for browser preview or download. New PDFs are private. **Share with client** makes a file visible to anyone holding a valid code for this case.
3. Issue a 15-minute code. On the same machine, open http://127.0.0.1:8418/client.html in a **separate private browser window** and enter it. The client can see the case details and shared documents. A tab in the advocate browser shares the advocate cookie.
4. Try **Stop sharing**, **Revoke**, or sign out. These block subsequent access, and cannot recall downloaded or previously displayed content. A new code replaces the previous code for that case. Restarting clears all codes.
5. Restart the server to confirm cases and PDFs persist. The built-in Rao v. Mehta example and preparation checklist are separate from saved records. The checklist uses per-tab browser storage.

## Storage

SQLite defaults to `.local/workspace.sqlite` in this folder. Records and base64 PDFs are unencrypted on disk. Keep this directory private and outside shared hosting. File checks cover size, name, header and EOF markers only. No malware scanning, production identity, remote client access or multi-firm isolation is provided.

### Optional Supabase adapter

Use a dedicated empty test project. Apply `supabase.sql` once in its SQL editor. Set these environment variables in your local server environment and restart.

- `VS_STORAGE` set to `supabase`
- `SUPABASE_URL` set to your project origin without a trailing slash
- `SUPABASE_SECRET_KEY` set to a server-only Supabase secret key

Never place the key in frontend code or source control. The server uses the REST API with the secret in the apikey header. Enabling this mode writes new records and PDF data to the selected cloud project. It does not copy existing SQLite records. The two prototype tables have row-level security enabled with no direct client policies. Use small datasets only. The adapter uses a single results page and stores base64 documents in table rows. Verify in a disposable project before relying on it.

## AI handoff

**View source manifest** returns case and document IDs, file names and extraction status for a future ingestion worker. It sends no documents to an AI provider. OCR, page extraction, translation and live model answers are not implemented. The sample discrepancy and Telugu excerpts are prewritten.

## Checks

Run `node --test` for request-handler tests, database persistence, adapter mocks and view logic. For live login HTTP tests on PowerShell, run `$env:TEST_HTTP='1'` and then `node --test server.test.js` where loopback is allowed. Check PDF rendering, download and mobile layout separately in a browser.
