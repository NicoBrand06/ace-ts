# Ace.TS

**An AI study partner that turns a class's real material into a study guide, flashcards, and practice tests that get harder until you can't miss.**

Live: [ace-ts.vercel.app](https://ace-ts.vercel.app) (password protected) · Product owner: Nico

![Ace.TS home: every class as a card, with the next test and its countdown](docs/screenshots/01-home.png)

---

## The problem

I already studied with Claude, and it worked: give it all the material, ask for a study guide, then ask for practice tests. But the workflow lived in long chat threads, and it broke down in the same places every time:

- **Practice tests didn't feel like the real test.** Generic questions, not my professor's format, length or difficulty.
- **Getting a question right didn't mean I understood it.** I wanted to know why each wrong option was wrong, and to ask follow-up questions about that exact question.
- **Study guides were walls of text.** No way to fold away what I already knew and focus on what I didn't.
- **Gathering material was manual.** Slides live in Canvas. Downloading and re-uploading them for every test is friction.
- **Nothing was kept.** Every exam meant starting a new chat from scratch.

## Who it's for

**Primary user:** a college student studying for quizzes, midterms and finals across 3 to 5 classes, who already uses AI to study and wants a repeatable system instead of ad-hoc chats. (The first user is me. Every feature below came from a real study session.)

**Jobs to be done**
1. *When a test is coming up,* I want to know exactly what's on it and what matters most, so I don't waste time on low-value topics.
2. *When I'm practicing,* I want questions that look like the real test, then harder ones, so the real thing feels easy.
3. *When I miss a question,* I want to understand the misconception behind my answer, so I don't miss it twice.
4. *Right before the test,* I want a fast skim of everything, so I walk in confident.

## The product

A class is a folder. Inside it are the syllabus, the material, and every quiz and exam. Each test gets a four-step flow: **What's on it → Study guide → Flashcards → Practice tests.**

| | |
|---|---|
| ![Class view with tests created from the syllabus](docs/screenshots/02-class.png) **Read the syllabus once.** Ace.TS finds every quiz, midterm and final with its date, and creates them in one click. | ![Study guide grouped by topic](docs/screenshots/03-study-guide.png) **Study guides grouped by topic.** Topics start collapsed, concepts are weighted by how likely they are to be tested, and topics you've learned turn green and move out of the way. |
| ![Mind map whiteboard view of the study guide](docs/screenshots/04-mind-map.png) **Mind map view.** The whole guide laid out on a whiteboard, so everything is in view at once. | ![Practice test with an explanation for every option](docs/screenshots/05-test-explanations.png) **Every option explained.** Right or wrong, each answer says why, and names the misconception behind the wrong ones. |
| ![Asking a follow-up about one question](docs/screenshots/06-ask-about-question.png) **Ask about the question.** One-tap prompts like "Give me an easy way to remember it" or "How could this be asked differently?" | ![Flashcards split by topic](docs/screenshots/07-flashcards.png) **Flashcards by topic.** Study one topic at a time, or just the ★ key cards. |

Practice tests come in three levels (**Realistic**, **Harder**, **Hardest**), 5 to 50 questions, and a format that can match the real test. After a test: review what you missed, get re-tested on only what you missed, or jump a level.

Also: typed lecture notes with slides beside them and an audio recording, PDF markup, Canvas import, a general "Ask Claude anything" chat, and settings for theme, font and a focus timer.

## Key product decisions

The full reasoning, with the alternatives I rejected, is in the [decision log](docs/DECISIONS.md). The short version:

1. **Quality is non-negotiable; speed comes from streaming, not a weaker model.** Study guides were slow. Instead of downgrading the model, results now appear section by section as they're written, so you can start studying in seconds.
2. **Spend AI budget where accuracy matters.** On the website (where each call costs money) chats and flashcards use a smaller, cheaper model. Study guides, practice tests and grading stay on the strongest one, because a wrong answer key does real damage.
3. **Two study guides, not one.** A full guide to lock everything in, and a quick review for the first look and the night before.
4. **Structure follows how school actually works.** Classes hold the material; tests pick which files they cover. This replaced an early "one set per test" model that forced re-uploading the same slides.
5. **Ship on two surfaces from one codebase.** The app runs free inside Claude, and as a standalone website, built from the same page with a thin adapter.
6. **Your data stays in your browser.** No accounts or database to run. Backup and restore cover moving devices.

## How I'd measure success

| Goal | Metric | Why |
|---|---|---|
| It actually helps people learn | Score improvement from first practice test to last, per test | The core promise: harder practice, better real scores |
| Students come back | % of classes with a second test created | A system, not a one-off |
| Explanations are useful | Questions with a follow-up chat after a wrong answer | Shows the "understand the miss" loop is working |
| AI cost stays sustainable | Cost per practice test generated | Guides the model-tier choice above |
| Long-term (needs users) | Self-reported real exam grade vs. last practice score | The only metric that truly matters |

There's no analytics today (it's a single-user beta), so these are the instrumentation plan, not results.

## Roadmap

See [ROADMAP.md](docs/ROADMAP.md). Next up: trimming flashcard decks that run to hundreds of cards, and making the website's backup include marked-up PDFs.

## How it was built

I owned the product: the problem, the requirements, prioritization, and testing every build against my own real classes. Engineering was done in pair with Claude Code (Anthropic's AI coding agent), which wrote the implementation to my specs. The [changelog](docs/CHANGELOG.md) shows each iteration and the user feedback that drove it.

**Stack:** a single-page app (HTML/JS, no framework), Vercel Functions for the API, the Vercel AI SDK with Claude models, IndexedDB for storage, the Canvas LMS API for imports.

### Repo layout

- `claude-page/index.html` is the app page (also published as a Claude artifact).
- `python3 build.py` makes the site's `index.html` from it plus `shim.js` (AI via `/api/ask`, data in the browser's IndexedDB, Canvas import via `/api/canvas`).
- `api/` holds Vercel Functions. AI goes through Vercel AI Gateway, or the Anthropic API if `ANTHROPIC_API_KEY` is set.
- Set `ACE_PASSWORD` in Vercel. Every API call needs it.
- `docs/` holds the product docs and screenshots. `docs/screenshots/make/` regenerates the screenshots with demo data.
