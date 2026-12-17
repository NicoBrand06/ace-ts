# Ace.dat

Study tool: classes with syllabus and material, study guides, and practice tests (realistic, harder, hardest) with explanations for every option.

- `claude-page/index.html` is the app page (also published as a Claude artifact).
- `python3 build.py` makes the site's `index.html` from it plus `shim.js` (AI via `/api/ask`, data in the browser's IndexedDB, Canvas import via `/api/canvas`).
- `api/` holds Vercel Functions. AI goes through Vercel AI Gateway, or the Anthropic API if `ANTHROPIC_API_KEY` is set.
- Set `ACE_PASSWORD` in Vercel. Every API call needs it.

## Accounts, cloud saving and stats

- Sign-in uses Ace.dat accounts (username + password, stored as salted scrypt hashes) in a private Vercel Blob store (`ace-ts-data`, connected to this project). Anyone can create an account. New accounts get a daily AI limit (100 points a day: chat = 1, study guide or practice test = 5; 600 a day across all new accounts), counted in `api/_usage.js`, so strangers can't use up the AI credit. Accounts made with the site password (`ACE_PASSWORD`) have no limit.
- Each account's data syncs as one compressed snapshot (`data/<user>/snapshot.json.gz`); PDFs up to 4 MB go to `files/<user>/`.
- Usage stats: `/stats.html` (needs the site password, or sign in with an unlimited account). Feedback comes from the ✉ Feedback button.
- Page views: enable Web Analytics in the Vercel dashboard.

## Tests

Page-load checks run in Playwright on a desktop browser and an iPhone 13 screen.

```
npm install
npx playwright install chromium   # first time only
npm test                          # local copy of the site
npm run test:live                 # the live site
```
