# Crenel · Vakil Setu v0.5

A single-advocate case workspace with a read-only client dashboard. Use **fictional data and trusted test PDFs only**. Do not commit case records or credentials.

## Windows quick start · No Python required for the guided demo

1. Install Node.js 24 from [nodejs.org](https://nodejs.org/). Download the v0.5 branch as a ZIP, choose **Extract All**, and open the folder containing `server.js`. If working from Git, check out the v0.5 branch before starting.
2. Double-click `demo-start.cmd` or open PowerShell in that folder and run `.\demo-start.cmd`. The launcher selects local SQLite and keyword ranking. No API key or npm install is needed. Leave the terminal open.
3. Open [http://127.0.0.1:8418](http://127.0.0.1:8418) in Edge or Chrome. Click **Open workspace**. Paste only the characters after **Next one-time code** and sign in. Use the newest code for each subsequent login.
4. Click **Start guided demo**. Each click creates a new fictional Iyer v. Nair case with three private PDFs. Two are selected. Leave OCR off and click **Prepare brief**.
5. Confirm a **₹50,000** difference between ₹2,00,000 and ₹1,50,000. Open both evidence cards. Check the receipt gap and expand **Explore evidence map** to follow a topic, role, date or amount to its original page.
6. Ask “Who disputed the advance?” Check the statement excerpt. Tick a checklist item, choose a feedback rating, and click **Save review**. Wait for the confirmation.
7. Select **Receipt.pdf** and click **Prepare brief** again. Expect **Added to review: Receipt.pdf**. The receipt gap clears. The amount difference remains because the statement still disagrees. Checklist items reset when the bundle changes. Save again to replace the baseline.
8. Add hearing notes and click **Export draft**. Open the downloaded text file. It contains references, checklist and notes. The feedback stays separate. Return via **Case file** to try document sharing and the client portal.
9. Stop with Ctrl+C. Next time, start the launcher in the same folder and open the saved case from **My cases**. Select the same bundle and prepare again to recover the saved checklist.

The guided PDFs use their known text only when the file bytes match the fixtures. To test actual extraction, follow the Python instructions below. Opening index.html directly only runs the old static preview. If port 8418 is in use, stop your previous server first. To retain existing SQLite records when switching from an older version, use the same Git working folder or back up its private .local directory with the server stopped.

### What the review checks

- The comparison looks for different INR amounts on distinct pages associated with one supported topic (advance, loan, deposit, rent). It skips passages with ambiguous amounts or multiple supported topics. The displayed difference is the range in the first 20 distinct entries per topic. Similar words may describe different transactions. Always verify.
- The evidence map groups mentions, not proven identities. It shows up to 80 groups with 12 source pages each. Document gaps use limited filename and first-heading hints for agreements, receipts and referenced orders. They are prompts for review.
- Changes compare the IDs of successfully processed documents with the last saved set. This is not a line-by-line diff. Only the latest checklist, baseline and feedback per case are saved. Notes are export-only. Feedback is stored with the chosen database and not exposed via the client API.

## Start locally

Use Node.js 24. No package installation is needed. From the extracted project folder run

```sh
node server.js
```

Open http://127.0.0.1:8418 and sign in with the one-time code printed in the terminal. Stop with Ctrl+C. Each successful login rotates the code and replaces the previous advocate session. Sessions last 30 minutes. Static `index.html` still opens the v0.2 sample without persistence.

## Prepare a hearing brief

The server still runs without Python. For document analysis use Python 3.12 and Node.js 24. From the repository root in PowerShell, stop any previous server and run

```powershell
python -m venv .venv
$env:VS_PYTHON = (Resolve-Path .venv/Scripts/python.exe).Path
& $env:VS_PYTHON -m pip install -r requirements.txt
node demo.js
node server.js
```

The optional demo command creates a fictional two-page PDF and refuses to overwrite it. Keep VS_PYTHON set when restarting the server. On Linux or macOS set it to the absolute path of your Python interpreter in the virtual environment.

1. Create a fictional case. Upload `fictional-bundle.pdf` and select **Prepare hearing**.
2. Choose the PDFs and click **Prepare brief**. Check coverage and the date list. The fixture mentions 12 February and 20 April 2026.
3. Ask “Who disputed the advance?” and open the source on page 2. The viewer uses the PDF page number, which may differ from the printed page label. Some browsers ignore the page hint.
4. Change the court level and edit the notes. Export the draft before navigating away. Court prompts are editable interview aids, never filing rules.
5. For a pilot, ask the advocate to verify a date and an amount, record time to find each source, and ask which step they would change. Use anonymised observations only.

### Processing limits

- Only the advocate can analyse PDFs. A brief can include eight PDFs, the first 40 pages of each and 12,000 characters per page. Check page warnings and omitted pages. Each worker times out after two minutes. The eight most recent documents are cached in server memory. Logout, a new login or restart clears the cache. Rebuild after a change or eviction.
- PDFium extracts native text. Scans or sparse pages attempt local Tesseract with both English and Telugu language packs installed. Set `VS_TESSERACT` to the full executable path if needed. Use **Try OCR on every page** for bad text layers. Failed OCR may leave native text only. Verify names, numerals, dates and Telugu glyphs in the PDF. No translation is performed.
- Local ranking selects passages using keyword overlap and date or payment signals. Questions are independent. Try terms present in the document. Dates use day-first numeric, ISO or English and Telugu month formats. Dates may repeat or refer to historical events. Up to 150 mentions are displayed.
- Optional model selection uses a locally installed Ollama model specified by `VS_MODEL` before server startup. Only enable this with a trusted offline model. The question and up to 16 candidate excerpts go to the local model endpoint on port 11434. Only validated passage indices are accepted. Timeout or malformed output falls back to local ranking. Always review the excerpts. No free-form answers or generated legal advice.
- Uploaded PDFs and extracted text are untrusted. Use only trusted fictional files. The Python subprocess is not an isolation sandbox.

## Walkthrough

1. Select **New case**, enter a fictional title, case number and court, then save. The hearing date is optional. Search on the dashboard by party, number or court. Open a saved case to edit or close it.
2. Attach a trusted PDF up to 5 MiB. Select its filename for browser preview or download. New PDFs are private. **Share with client** makes a file visible to anyone holding a valid code for this case.
3. Issue a 15-minute code. On the same machine, open http://127.0.0.1:8418/client.html in a **separate private browser window** and enter it. The client can see the case details and shared documents. A tab in the advocate browser shares the advocate cookie.
4. Try **Stop sharing**, **Revoke**, or sign out. These block subsequent access, and cannot recall downloaded or previously displayed content. A new code replaces the previous code for that case. Restarting clears all codes.
5. Restart the server to confirm cases and PDFs persist. The built-in Rao v. Mehta example and preparation checklist are separate from saved records. The checklist uses per-tab browser storage.

## Storage

SQLite defaults to `.local/workspace.sqlite` in this folder. Records and base64 PDFs are unencrypted on disk. Keep this directory private and outside shared hosting. File checks cover size, name, header and EOF markers only. No malware scanning, production identity, remote client access or multi-firm isolation is provided.

### Optional Supabase adapter

Use a dedicated empty test project. Apply `supabase.sql` for a fresh project and then `review.sql` once (existing v0.3/v0.4 projects need only `review.sql`) in its SQL editor. Set these environment variables in your local server environment and restart.

- `VS_STORAGE` set to `supabase`
- `SUPABASE_URL` set to your project origin without a trailing slash
- `SUPABASE_SECRET_KEY` set to a server-only Supabase secret key

Never place the key in frontend code or source control. The server uses the REST API with the secret in the apikey header. Enabling this mode writes new records and PDF data to the selected cloud project. It does not copy existing SQLite records. The three prototype tables have row-level security enabled with no direct client policies. Use small datasets only. The adapter uses a single results page and stores base64 documents in table rows. Verify in a disposable project before relying on it.

## Source manifest

**View source manifest** reports cached page coverage and extraction methods. The built-in static example remains prewritten.

## Checks

Set VS_PYTHON as above to include the real PDF tests. Run `node --test` for request-handler tests, database persistence, adapter mocks and view logic. For live login HTTP tests on PowerShell, run `$env:TEST_HTTP='1'` and then `node --test server.test.js` where loopback is allowed. Check PDF rendering, download and mobile layout separately in a browser.
