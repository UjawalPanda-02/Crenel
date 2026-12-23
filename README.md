# Crenel

## Vakil Setu · Advocate workspace

Explore a fictional civil case from hearing preparation to source review. All excerpts, dates, translations and findings are prewritten. Never add client documents, credentials or real personal data to this public repo.

### Quick preview

Extract the branch ZIP and open `index.html`. Choose **Open demo dashboard**. Static mode has no access controls. Checklist persistence depends on browser support for session storage on local files.

### Local advocate sign-in

With Node.js 22 or later, run `node server.js` from the project folder. Open http://127.0.0.1:8418 and enter the one-time code printed in your terminal. Each login prints a fresh code and replaces the previous session. Select **Sign out** on the dashboard to revoke it. Stop the server with Ctrl+C.

This local demo trusts access to the terminal. It uses a single 30-minute in-memory session. It does not provide hosted identity, registration, multi-user isolation or production data protection. Static copies of this public demo remain accessible without sign-in. Do not expose the server to the internet.

### Walkthrough

1. Find Rao v. Mehta by party, case number or court. Check off a hearing task.
2. Choose **Review sources**. Search for `రసీదు` to find the Telugu receipt.
3. Compare the written statement on page 7 with the agreement on page 4.
4. Follow a timeline citation, mark the discrepancy reviewed and download the notes.
5. Return to the dashboard. Checklist state is per tab. Document review state resets on reload.

### Tests

Run `node --test` for the request handler and view logic. To exercise real HTTP sockets, set `TEST_HTTP=1` in the environment and rerun the suite. On PowerShell use `$env:TEST_HTTP='1'` before running the tests. Check layout, keyboard navigation and downloads separately in a browser.

### Code map

- `portal.js` and `portal.css` support the home page and dashboard.
- `case.html`, `app.js` and `style.css` provide the reader and review panel.
- `matter.js` contains fictional excerpts, search and export.
- `server.js` serves the optional local sign-in flow using only Node built-ins.
