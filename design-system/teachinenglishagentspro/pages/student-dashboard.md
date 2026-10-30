# Page override — Student dashboard

> Overrides `MASTER.md` only where stated. Everything else follows Master.

**Goal:** answer "where am I, what next?" in under 5 seconds.

## Layout (12-col, ≥1280px)
1. **Header row** — h1 "Welcome back, {firstName}" + one-line status ("B2 · 3 lessons this week").
2. **Continue card** (8 cols) — the single primary CTA of the page: current lesson, skill tag, progress bar, `Resume lesson` primary button.
   **Level card** (4 cols) — CEFR badge large, target level, "x points to C1" with bar.
3. **Skill breakdown** (8 cols) — horizontal bars per skill (skill colors + labels + score). No radar.
   **AI tutor teaser** (4 cols) — `--ai-soft` panel, 2 suggested prompts as chips, opens the tutor drawer.
4. **Due & upcoming** (12 cols) — list of assignments from professors with due date badges.

## Overrides
- Density: standard → **comfortable** (card gap 24, section gap 40).
- Only one `primary` button on the page (Continue). All other actions are secondary/ghost.
- Achievements: max one milestone banner at a time, gold accent, dismissible; no confetti.

## Empty state (new student)
Illustration (Lucide `ClipboardCheck`, 32px) + "Start with a 15-minute placement test" + primary `Take placement test`.
