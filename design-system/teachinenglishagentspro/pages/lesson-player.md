# Page override — Lesson player / exercises

> Overrides `MASTER.md` only where stated.

**Goal:** focused, distraction-free learning.

## Layout
- **Focus mode:** sidebar collapses to the 72px rail automatically; top bar shows breadcrumb (Course › Module › Lesson), step indicator ("Step 3 of 7") and `Exit` (confirms if answers unsaved).
- Content column `max-width: 68ch`, centred. AI tutor available as right drawer (420px), closed by default.
- Sticky footer action bar (64px): `Back` (secondary, left) · `Check answer` / `Continue` (primary, right). Content gets bottom padding so nothing hides under it.

## Overrides
- Reading text uses `--fs-body-lg` (18px / 1.7) — larger than Master body.
- Optional reader controls: text size (S/M/L), line spacing, "Show glossary" toggle. Persist per user.
- Vocabulary hover/focus: dotted underline in `--ai`; definition in a popover reachable by keyboard (Enter), not hover-only.
- Answer feedback: correct = `--success` icon + "Correct" + explanation; incorrect = `--danger` icon + "Not quite" + hint + retry. Never color alone, never shake animation.
- Audio/video: transcript panel and captions on by default, speed 0.75×/1×/1.25×, 10s back.
- Drag-to-order exercises must also offer up/down buttons and keyboard reordering.
- Autosave every answer; show "Saved" status text in the footer.
