# Decision log

Product decisions for Ace.TS, with the context, the options considered, and why I chose what I did. Newest first.

---

### 9. Notes are a timeline next to the slides, not a document editor
**Date:** Dec 14, 2026

**Context.** I wanted lecture note-taking inside the app. My first instinct was a Google Docs-style editor.

**Options.** (a) A rich document editor. (b) A note timeline in the style of Genio Notes: type a short note, press Enter, and it becomes a card tied to the current slide and the current moment of the lecture recording.

**Decision.** (b). During a lecture you don't format a document, you capture fragments fast. Tying each card to a slide and an audio timestamp makes the notes useful later ("what did the professor say here?"). Notes can then be fed into study guides like any other material.

---

### 8. Cheaper model for chat and flashcards, strongest model for everything graded
**Date:** Dec 14, 2026

**Context.** On the website each AI call is billed. The first round of real use used up the free monthly AI credit much faster than expected.

**Options.** (a) Use the smaller model everywhere. (b) Keep the strongest model everywhere and add billing. (c) Split by task.

**Decision.** (c). Chats ("explain this", "give me a way to remember it") and flashcards are short, low-risk tasks, and I checked that the smaller model's answers were accurate. They now use it, at a fraction of the cost. Study guides, practice tests, answer explanations and grading stay on the strongest model: a wrong answer key teaches the wrong thing, which is worse than no tool at all. The version that runs inside Claude keeps the strongest model everywhere, since it costs nothing there.

**Trade-off.** Two model tiers to maintain and test. Worth it for staying inside the free tier.

---

### 7. Learned topics get out of the way
**Date:** Dec 14, 2026

**Context.** Marking concepts as known was useful, but known topics still took up the same space.

**Decision.** When every concept in a topic is marked known, the topic turns green and moves to a collapsed "✓ Learned" section at the bottom. I rejected a "hide" button: hiding loses the sense of progress, and a Learned section shows how much is done.

---

### 6. One codebase, two surfaces
**Date:** Dec 14, 2026

**Context.** The app started as a page that runs inside Claude, where AI calls are free on my plan and data saves to my account. But that limits who can use it, and Canvas import needs a server.

**Options.** (a) Rewrite as a standalone web app. (b) Keep one page and add a small adapter that supplies AI, storage and file handling on the website.

**Decision.** (b). A build step injects an adapter (`shim.js`) that routes AI through a server function, stores data in the browser, and adds Canvas import with the student's own access token. Every feature ships to both surfaces at once.

**Trade-off.** Website data lives in one browser, so I added Backup and Restore instead of building accounts and a database.

---

### 5. Classes are folders; tests choose their material
**Date:** Dec 14, 2026

**Context.** The first version had one "set" per test, each with its own uploads. Real classes don't work that way: Midterm 2 reuses half the slides from Midterm 1, and the final covers everything.

**Decision.** A class holds the syllabus and all its material, in folders (Lectures, Readings, Old exams). Each test picks which files it covers, and "Let Claude pick" ticks the right ones from the test description. Reading the syllabus creates every quiz and exam with its date in one step.

---

### 4. Two study guides: full and quick review
**Date:** Dec 14, 2026

**Context.** I study in phases: a first skim, deep work, then a fast brush-up right before the test. One guide can't serve all three.

**Decision.** A **Full study guide** (everything, in depth, to lock it in) and a **Quick review** (skim at the start, or right before the test). Topics start collapsed in both, so the page is scannable.

---

### 3. Speed through streaming, never a weaker model
**Date:** Dec 14, 2026

**Context.** Making a study guide or test took minutes, which felt broken. The easy fix was a faster, smaller model. My requirement: faster must not mean worse.

**Decision.** Keep the strongest model, and stream results: topics and questions appear as soon as each one is written, so you can start the first questions while the rest are still being made. Perceived wait dropped from minutes to seconds, without touching quality.

---

### 2. Explain every option, and let the student ask about the question
**Date:** Dec 14, 2026

**Context.** Knowing the right answer isn't the same as understanding it, and a wrong pick usually comes from a specific misconception.

**Decision.** Each multiple-choice option says why it's right or wrong, naming the misconception behind it. Every question has its own chat with one-tap prompts ("Why is my answer wrong?", "Give me an easy way to remember it", "How could this be asked differently?").

---

### 1. Three difficulty levels anchored to the real test
**Date:** Dec 14, 2026

**Context.** Generic practice questions don't prepare you for a specific professor.

**Decision.** Tests are generated only from the class material, shaped by the syllabus and any old exams. Three levels: **Realistic** (like the real test), **Harder** (apply it, closer distractors), **Hardest** (edge cases, multi-step, traps). If you can beat Hardest, the real test feels easy.
