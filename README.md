# Crenel

## Vakil Setu · Advocate case review

Download and extract this branch, then open `index.html` in a modern browser. No installation or account is needed.

1. Search for `రసీదు` to find the Telugu receipt.
2. Open the written statement from the discrepancy panel. Compare page 7 with page 4 of the agreement.
3. Select Timeline to inspect the events and follow a citation.
4. Return to Discrepancy, mark it reviewed and download the notes.

All excerpts, translations, dates and findings are fictional and prewritten. Refreshing resets review status. The demo has no upload, AI service, account system or database. Never commit client records or credentials to this public repository.

## Development

Run `node --test matter.test.js` with Node.js 22 or later. The tests cover the sample data, search, export and view logic with a minimal DOM stub. Check layout, keyboard navigation and file downloads in a browser separately.

- `matter.js` contains the sample pages, text search and export.
- `app.js` connects the data to the document reader and review controls.
- `style.css` contains the desktop and mobile layouts.
