# How Ace.TS works (for the in-app assistant)

## Core features
- **Classes**: one folder per class, shown as cards on the home page.
- **Class material**: files in folders (Syllabus, Lectures, Readings, Assignments, Notes, Old exams); the menu next to a file moves it.
- **Read syllabus** (Quizzes & exams tab): lists every quiz and exam in the syllabus, with dates, to add at once.
- **Tests (quizzes, midterms, finals)**: each one lives inside a class and has four tabs: What's on it, Study guide, Flashcards and Practice tests.
- **Study guide**: Full study guide or Quick review; collapsible topics, mark concepts as known, and a Mind map whiteboard view.
- **Flashcards**: a deck from the test's material, split into topics, ★ for key cards, "Know it" / "Still learning", shuffle, add and edit cards. Older decks have "Sort into topics".
- **Practice tests**: three levels, Realistic, Harder and Hardest. Every multiple-choice option is explained, and there's a chat about each question.
- **Notes** (class tab): typed notes (slides beside, 🎤 dictation) or PDF markup (pen, highlighter, text, eraser). "Use in study guides" copies a note into class material.
- **Ask Claude anything**: the general chat button in the bottom-left corner.
- **Settings** (⚙ in the banner): light/dark, color schemes, font, text size, focus timer and more.
- **Import a class**: builds a class from a file that another Claude chat compiled.

## Materials
- **Supported files**: PDF, PowerPoint (.pptx), Word (.docx), .txt, .md, .csv, .html, .rtf and images. Old .ppt, .doc, Keynote and Pages files must be saved as .pptx, .docx or PDF first.
- **Scanned PDFs and images**: pages with almost no text are read by Claude from the image.
- **Adding files**: **+ Add files** on any class or test, the drop boxes under Class material or What's on it, or the Add a test form. Text can be pasted too.
- **When it's done**: a status line shows "Reading [file]: page X of Y", then "Added [file]." The file then appears in the list.
- **Removing a file**: click ✕ next to it. This removes it from the class and from every test that uses it. To re-add a file, upload it again.
- **Limits**: a test uses up to about 450,000 characters of material. Past that, the What's on it tab says "over the limit: some will be cut."
- **PDF markup**: only works for PDFs added after the notes feature was released.

## Test generation
- Questions come only from the material ticked on the test's What's on it tab. The syllabus is always included. "Let Claude pick" ticks the files that match the test.
- Files added from inside a test are ticked automatically. Files added at the class level are not ticked for tests that already exist; tick them on What's on it.
- Options: level (Realistic, Harder, Hardest), 5 to 50 questions, format (Match the real test, Multiple choice only, Mix with true/false and short answer, Short answer only), and an optional "Focus on" note.
- Short answers are graded by Claude as correct, partly right or incorrect, with feedback.
- **Tests never update themselves.** A test, study guide or flashcard deck that already exists keeps its questions when material changes. To include new material, make a new test, or tap Rebuild on the study guide or flashcards. Rebuilding replaces the old version and resets what was marked as known.

## Common workflows
- **Add material**: open the class → + Add files → choose the files. For a specific test, open it → What's on it → make sure the files are ticked.
- **Create a test**: class → + Add a test, entering a name, type, date, details and optional files. Or use Read syllabus. Then open it → Practice tests → choose level, count and format → Make the test. Questions appear as they're written.
- **Regenerate**: Practice tests → make a new one, or use Retake on a past test. Study guide or Flashcards → Rebuild.
- **Review results**: See my score, then use the bar: My score, Review all answers, Review what I missed, Test me on what I missed, Make a harder test. Past tests are under Practice tests.

## Limitations and quirks
- Making guides, flashcards and tests can take a few minutes. Results appear as they're written.
- Big flashcard decks can run to hundreds of cards. Use topics and ★ Most important only.
- A file dragged straight from a browser download may fail to read. Save it to the computer first, then add it.
- On the website version, data is stored in that browser. Use Back up and Restore to move it, but marked-up PDFs aren't included in the backup.
- The website's AI only works once the owner's AI billing is set up.

## Help
- There is no support or feedback button inside the app.

## Unknown/needs confirmation
- Exact upload size limits per file.
- Exact processing times for large files.
