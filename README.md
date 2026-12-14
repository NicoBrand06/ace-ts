# Ace.TS

Study tool: classes with syllabus and material, study guides, and practice tests (realistic, harder, hardest) with explanations for every option.

- `claude-page/index.html` is the app page (also published as a Claude artifact).
- `python3 build.py` makes the site's `index.html` from it plus `shim.js` (AI via `/api/ask`, data in the browser's IndexedDB, Canvas import via `/api/canvas`).
- `api/` holds Vercel Functions. AI goes through Vercel AI Gateway, or the Anthropic API if `ANTHROPIC_API_KEY` is set.
- Set `ACE_PASSWORD` in Vercel. Every API call needs it.
