# Page override — Professor console (cohorts, grading, analytics)

> Overrides `MASTER.md` only where stated.

**Goal:** monitor many students fast and stay in control of AI assessment.

## Overrides
- Density: **dense** — spacing scale 8–32px, table rows 44px, card padding 16–20.
- Default view is a **data table** (cohort roster): name, CEFR level, last activity, skill scores, flags. Sort, filter chips, search, saved views, CSV export.
- Right rail (≥1440px) or drawer: selected student detail without leaving the table (state preserved on back).
- Charts: cohort progress (line, weekly granularity labelled), skill distribution (stacked horizontal bar). Each with "View as table".

## AI review queue
- Queue list of AI-scored submissions: student, task, AI score, confidence label (High / Medium / Low — text, not just color), status.
- Detail view: student work left, AI annotations right. Actions: `Approve`, `Edit score`, `Rewrite feedback`. Edited items show "Reviewed by Prof. {name}".
- Low-confidence items sorted first and marked with `TriangleAlert` icon + "Needs review".

## Assignment builder
- Multi-step (Details → Content → AI settings → Publish) with step indicator and back navigation; autosave drafts.
- AI settings in plain language: which agent, what it may grade, whether students see AI feedback before professor approval.
