Regenerates the README screenshots with demo data (no real AI calls; `/api/*` is mocked by `mock.js`).

```
python3 build.py
node docs/screenshots/make/run.js . /tmp/shots   # needs Playwright
```
Then resize the PNGs to 1600px wide into `docs/screenshots/`.
