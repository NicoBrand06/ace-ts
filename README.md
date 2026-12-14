# Ace.TS

Study tool: classes with syllabus and material, study guides, and practice tests (realistic, harder, hardest) with explanations for every option.

- `claude-page/index.html` is the app page (also published as a Claude artifact).
- `python3 build.py` makes the site's `index.html` from it plus `shim.js` (AI via `/api/ask`, data in the browser's IndexedDB, Canvas import via `/api/canvas`).
- `api/` holds Vercel Functions. AI goes through Vercel AI Gateway, or the Anthropic API if `ANTHROPIC_API_KEY` is set.
- Set `ACE_PASSWORD` in Vercel. Every API call needs it.

## Accounts, cloud saving and stats

- Sign-in uses Ace.TS accounts (username + password, stored as salted scrypt hashes) in a private Vercel Blob store (`ace-ts-data`, connected to this project). Creating an account needs the site password (`ACE_PASSWORD`) once.
- Each account's data syncs as one compressed snapshot (`data/<user>/snapshot.json.gz`); PDFs up to 4 MB go to `files/<user>/`.
- Usage stats: `/stats.html` (needs the site password). Feedback comes from the ✉ Feedback button.
- Page views: enable Web Analytics in the Vercel dashboard.
