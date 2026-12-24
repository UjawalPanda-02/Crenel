# Vakil Setu · A product of Crenel

**V1.0 Sprint 1** — [Windows installation, Supabase configuration and account checks](docs/SPRINT-1.md). The V1 apps run separately from the local v0.6 workspace below.

## v0.6 · Case workspace

A local, single-advocate website for a case register, hearing calendar, PDFs and versioned case notes. The database starts empty. No example records are added when the server starts. Existing records are preserved, including any examples previously saved by a user.

## Start on Windows

1. Install Node.js 24. Extract the ZIP completely, or use the current Git checkout.
2. Double-click **start.cmd** in the folder containing server.js. In PowerShell, the equivalent command is `.\start.cmd`. Keep the window open.
3. Visit [http://127.0.0.1:8418](http://127.0.0.1:8418). Enter only the characters after **Next one-time code**. The terminal prints the next code whenever you sign in. The server allows one advocate session at a time for 30 minutes.
4. Click **New case**. Enter a unique case number, title, court and optional hearing date. Choose **Save case**. Upcoming hearings use the date in India and exclude closed matters.
5. Open **Case notebook**. Add client information, hearing purpose, prior orders, arguments, authorities, compliance instructions, dated events and tasks. Choose **Save notebook** and wait for a version number. This is separate from **Save case**, which saves the public-facing case fields.
6. Use **Export hearing notes** to download a text draft. Only approved events enter the chronology section. Verify the entire draft before use. Unapproved AI or keyword excerpts in the separate hearing-preparation draft are clearly review material.
7. Sign out, stop with Ctrl+C and restart. Reopen the record from My cases. Earlier notebook versions can be read in the version selector. A stale save is refused rather than overwriting a newer revision. The selector shows the last 100 snapshots.

## Storage and backups

A fresh Windows install uses `%LOCALAPPDATA%\VakilSetu\workspace.sqlite`. On other systems the default is `~/.local/share/VakilSetu`. If the existing checkout has `.local/workspace.sqlite`, that file still takes priority for compatibility. Set VS_DATA_DIR to override either location. The terminal prints the actual directory. Do not delete an old checkout containing a legacy database.

Run `node backup.js` in the same folder and environment to create an integrity-checked SQLite copy under the data directory's backups folder. Supply an alternate destination with `node backup.js "D:\PrivateBackups"`. Keep a second protected copy off the laptop. To test a restore, stop the server, copy a backup into a new empty directory as workspace.sqlite, point VS_DATA_DIR to that directory, restart and inspect the case register. Do not overwrite your current database.

SQLite, PDF data and downloaded exports are unencrypted. Anyone with access to the user account or database can read them. The terminal code is local access control, not a hosted identity system. Use only non-sensitive records and trusted files until there has been a security and privacy review. Do not expose this server to the internet or serve the folder as a static website. No separate staff accounts, encryption at rest, retention enforcement, or production availability guarantees are included.

## Files and hearing preparation

Add trusted PDFs up to 5 MiB each on the case page. Basic format checks do not scan for malware. Uploaded documents are private unless explicitly shared. A client code grants read-only access to the title, case number, court, status, hearing date and selected documents on this computer for 15 minutes. Use a separate private window on the same laptop. The private notebook, tasks and review feedback are excluded. Revocation cannot recall downloaded copies.

No Python installation is needed to save records, upload PDFs, record events manually or use the notebook. For automated extraction, use Python 3.12 and run from PowerShell:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\start.cmd
```

Stop the previous server before restarting. Choose **Prepare hearing**, select documents and prepare the brief. Add a date mention to the notebook as pending. Review its date, wording, page and classification there before approving. Saved working notes are versioned in the notebook. Review checklist and feedback have a separate Save review button.

PDFium handles text layers. Optional Tesseract OCR requires English and Telugu packs. Set VS_TESSERACT if the executable is outside PATH. Python is a child process without an isolation sandbox. Up to eight selected files, 40 pages per file, 12,000 characters per page and 150 date mentions are shown. Extraction cache is in memory. Rebuild after sign-in. Evidence checks compare selected INR amounts for advance, loan, deposit and rent. They can miss evidence or join unrelated transactions. Check original pages. Keyword search is local. Setting VS_MODEL opts into local Ollama passage ranking on port 11434. No legal database or comprehensive legal advice is provided.

## Optional Supabase test storage

Only configure this for a dedicated test project. Apply supabase.sql, review.sql and notebook.sql in order. Existing v0.5 installations need only notebook.sql. Set VS_STORAGE to supabase and supply SUPABASE_URL and SUPABASE_SECRET_KEY on the server. Never commit credentials. This mode stores records and PDF data in that database, does not migrate local records and does not provide hosted login. It uses a single results page and is unsuitable for large registers. Use provider-side backups in this mode.

## Verification

Run `node --test`. Set VS_PYTHON to the interpreter containing requirements.txt to include PDF tests. The PDF fixture is test-only and cannot be loaded from the website. Set TEST_HTTP to 1 for live loopback login checks on a machine that permits sockets. Check browser rendering separately.
