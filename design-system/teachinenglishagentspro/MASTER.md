# TeachInEnglishAgentsPro — Design System (MASTER)

> **Source of truth.** Every page follows these rules unless a file in `pages/` overrides them.
> Retrieval: read this file → check `pages/<page>.md` → page rules win where they conflict.

| | |
|---|---|
| **Product** | AI-powered English learning platform (EMI: English-Medium Instruction) |
| **Audiences** | Students (learners, B1–C1), Professors (teach in English, monitor cohorts), Institutions (admins, licences) |
| **Platform** | Desktop web app first (≥1280px primary), graceful down to 1024px; marketing pages responsive to 375px |
| **Stack** | React 19 + TypeScript + Vite, plain CSS with custom properties (`frontend/src/styles/tokens.css`) |
| **Version** | 2.0 — 2026-10-30 (premium editorial redesign; supersedes v1) |

---

## 1. Design principles

1. **Premium academic.** Editorial confidence (serif display, generous white space, restrained color) with SaaS precision. Adults in a university context — never childish, never "edtech candy".
2. **Readability is the product.** Learners read in a second language. Hyper-legible type, generous line-height, 60–75 character measure, no text on busy backgrounds.
3. **AI is visible and accountable.** Anything produced by an agent is labelled, attributable and correctable. Never disguise AI output as human or authoritative fact.
4. **One primary action per screen.** Students should always know "what do I do next".
5. **Progress is evidence, not decoration.** Show CEFR level, skills and scores with real numbers and plain language; color is never the only signal.
6. **Accessible by default.** WCAG 2.2 AA is the floor (institutions procure against it).

## 2. Visual style

**Style: Bento Box Grid (app) + Editorial Grid (landing, lessons, reports)** — UI UX Pro Max `--domain style`.
The generator also proposed "Liquid Glass" and "Claymorphism"; both were rejected (Apple system chrome / children's apps).

| Do | Don't |
|---|---|
| Warm ivory canvas, white tiles, 1px hairline borders, one soft shadow on hover | Glassmorphism, claymorphism, neumorphism, heavy gradients, glows |
| Bento dashboard: tiles of varied spans (1x1, 2x1, 2x2) on a 12-col grid | Uniform card walls where every card has its own primary button |
| Editorial accents: serif display titles, overlines, pull quotes, hairline rules | Serif under 24px, all-caps paragraphs |
| Deep ink sidebar as the institutional anchor | Decorative illustrations competing with content |
| Gradients only on the landing hero band and certificate artwork | Emoji or text glyphs (♫ ⚛ ✦) as icons |

## 3. Color — palette "Ink & Ivory"

All text pairs measured (WCAG 2.x). Tokens live in `frontend/src/styles/tokens.css`.

### 3.1 Light (default)

| Token | Hex | Use | Contrast |
|---|---|---|---|
| `--bg` | `#F7F6F2` | App canvas (warm ivory) | — |
| `--surface` | `#FFFFFF` | Tiles, panels, inputs | — |
| `--surface-raised` | `#FAF9F6` | Table header, nested panels | — |
| `--surface-sunken` | `#F0EEE8` | Wells, tracks, skeletons | — |
| `--surface-selected` | `#EEF1FD` | Selected row / active choice | — |
| `--line` | `#E7E4DC` | Hairline borders (decorative) | — |
| `--line-strong` | `#D6D2C7` | Separators, hovered tile border | — |
| `--line-input` | `#7E8494` | Control boundaries | 3.7:1 |
| `--text` | `#0E1A33` | Headings, primary text | 17.3 (16.0 on bg) |
| `--text-soft` | `#2E3A52` | Body copy | 10.5 on bg |
| `--text-muted` | `#5A6478` | Secondary text, captions | 5.95 (5.5 on bg) |
| `--text-faint` | `#9A9FAB` | **Non-text only** | — |
| `--ink` | `#0E1A33` | Sidebar, dark bands | white 17.3 |
| `--ink-800` | `#16244A` | Sidebar hover, ink tiles | white 15.2 |
| `--on-ink` | `#B7C3E0` | Text on ink | 9.8 |
| `--primary` | `#2F4BD8` | Primary actions, links, focus | 6.7 (white on it 6.7) |
| `--primary-hover` | `#253CB0` | Hover / pressed | 8.9 |
| `--primary-soft` | `#EEF1FD` | Tints (primary text on it 6.0) | — |
| `--gold` | `#C9A24A` | Milestones, certificates (fill; on ink 7.2) | — |
| `--gold-text` | `#7A5B14` | Gold as text | 6.3 (5.5 on `--gold-soft`) |
| `--gold-soft` | `#F7F0DE` | Achievement backgrounds | — |
| `--ai` / `--ai-soft` / `--ai-line` | `#6D28D9` / `#F3EEFF` / `#DCCFFB` | **AI content only** | 7.1 / 6.3 |
| `--success` / `--warning` / `--danger` / `--info` | `#15803D` / `#B45309` / `#C62828` / `#0369A1` | Feedback (+ `-soft`, `-line`) | ≥4.6 on soft |

Skills: `--skill-lecture #2F4BD8`, `--skill-vocab #7C3AED`, `--skill-interaction #0F7A5A`, `--skill-research #B45309`, `--skill-pronunciation #BE185D`, `--skill-listening #0E7490` (all ≥5:1 on white; always paired with a label).
CEFR scale A1→C2: `#DCE2FB #B9C6F6 #8FA4F0 #4A63E0 #2F4BD8 #0E1A33` (dark text on A1–B1, white on B2–C2; lowest pair 5.06).

### 3.2 Dark (opt-in `[data-theme="dark"]`)

`--bg #0B1120`, `--surface #141B2E`, `--text #E8EAF0` (14.2), `--text-muted #A1AABE` (7.4), `--primary #8EA2FF` (7.2; ink text on it 7.8), `--gold #D9B866` (9.0), `--ai #B39DFF`.

## 4. Typography

**Pairing: Playfair Display (display) + Inter (UI & body)** — UI UX Pro Max "Classic Elegant" (`--domain typography`).

```html
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Playfair+Display:ital,wght@0,500;0,600;0,700;1,500&display=swap" rel="stylesheet">
```

| Role | Token | Family |
|---|---|---|
| Display, page titles, hero | `--font-display` | Playfair Display 600, fallback Georgia |
| UI, h3–h6, body | `--font-body` (alias `--font-heading`) | Inter, fallback system-ui |
| Mono (IPA, timecodes) | `--font-mono` | ui-monospace, Cascadia Code |

| Token | Size / LH | Family / weight | Use |
|---|---|---|---|
| `--fs-display` | clamp(2.75rem, 4.5vw, 4rem) / 1.05 | Playfair 600, −0.02em | Landing hero |
| `--fs-h1` | 2.25rem / 1.15 | Playfair 600 | Page title (one per page) |
| `--fs-h2` | 1.625rem / 1.2 | Playfair 600 | Section titles |
| `--fs-h3` | 1.125rem / 1.35 | Inter 600 | Tile / card titles |
| `--fs-body-lg` | 1.125rem / 1.7 | Inter 400 | Lesson and reading passages |
| `--fs-md` | 1rem / 1.6 | Inter 400 | Default body |
| `--fs-sm` | 0.875rem / 1.5 | Inter 400/500 | Tables, helper text |
| `--fs-xs` | 0.75rem / 1.4 | Inter 600, +0.08em uppercase | Overlines, badges |
| `--fs-kpi` | 2.5rem / 1 | Inter 600, tabular, −0.02em | Stat values |

Rules: serif only at 24px and above; numbers always Inter `tabular-nums`; prose max `68ch`; `text-wrap: balance` on headings.

## 5. Spacing, layout, shape

- Spacing (4px base): 4 · 8 · 12 · 16 · 20 · 24 · 32 · 40 · 48 · 64 · 96.
- Shell: ink sidebar 264px (76px rail below 1280px), top bar 64px, content max 1280px, 32px gutters, bento grid 12 cols / 20px gap.
- Radius: `sm 8` (inputs, badges) · `md 12` (buttons) · `lg 18` (tiles) · `xl 24` (modals, hero bands) · pill.
- Elevation: `--shadow-0` hairline only · `--shadow-1` hover/dropdown · `--shadow-2` modal/palette (values in tokens.css).
- Z-index: sticky 10 · sidebar 20 · dropdown 40 · overlay 90 · modal 100 · toast 200.

## 6. Iconography

- **Lucide** (`lucide-react`), stroke 1.75, through the single `<Icon name>` wrapper in `frontend/src/components/Icon.tsx`; pages never import Lucide directly.
- Sizes: 16 (inline), 20 (default), 24 (tile headers), 32 (empty states).
- AI is always `Sparkles` in `--ai`. Agents and course groups map to Lucide icons (`AGENT_ICONS`, `COURSE_GROUP_ICONS`).
- Decorative icons `aria-hidden`; icon-only buttons need `aria-label` and a tooltip.

## 7. Motion

Expressive but disciplined (dial 6/10). Library: `motion` (`motion/react`) for orchestration; CSS for hover and press.

| Token | Value | Use |
|---|---|---|
| `--dur-1` | 120ms | Press, toggles |
| `--dur-2` | 200ms | Hover, tooltips, dropdowns |
| `--dur-3` | 320ms | Panels, modals, page enter |
| `--dur-4` | 600ms | Count-up, chart draw |
| `--ease` | `cubic-bezier(.22,1,.36,1)` | Enter (ease-out-quint) |
| `--ease-exit` | `cubic-bezier(.4,0,1,1)` | Exit |

- **Page transitions**: `<PageTransition>` — content fades and rises 8px on route change (320ms); exit is not awaited, so navigation never blocks.
- **Bento stagger**: tiles enter 40ms apart, max 8, opacity + 12px; no overshoot on data UI.
- **Micro-interactions**: tiles lift 2px + `--shadow-1` on hover; buttons press `scale(.98)`; KPI numbers count up once; progress bars grow from 0.
- Only `transform` and `opacity`. All motion off under `prefers-reduced-motion` (`MotionConfig reducedMotion="user"` + CSS tokens at 0ms).

## 7b. Charts

Library: **Recharts**, lazy-loaded per page, wrapped in `<ChartCard>` (title, caption, legend, "View as table" toggle, screen-reader summary).
Line/area for score over time (time granularity labelled), horizontal bars for skills, bullet chart for current vs target level. Gridlines `--line`, axes `--text-muted` 12px, tooltip = white tile with `--shadow-1`. Series distinguished by label or dash, not hue alone. Skeleton while loading; empty state with guidance.

## 8. Components

Shared building blocks live in `frontend/src/components/ui/` (`PageHeader`, `Tile`, `StatTile`, `Badge`, `AIBadge`, `Skeleton`, `EmptyState`, `ChartCard`, `PageTransition`). The specs below still apply; v2 values (radius, fonts, colors) override v1 numbers.

States for every interactive component: default · hover · focus-visible · active · disabled · loading · error (where relevant). Targets ≥ 40px tall (≥ 24×24 hit area minimum, WCAG 2.5.8).

### Buttons
| Variant | Spec |
|---|---|
| Primary | `--primary` fill, white text, 40px (44px in forms/CTA), radius-md, Inter 600 15px. One per view. |
| Secondary | White fill, `--line-input` border, `--text` |
| Ghost | Transparent, `--primary` text, `--primary-soft` on hover |
| Danger | `--danger` fill; always behind a confirm dialog; placed apart from primary |
| AI action | Ghost with `Sparkles` icon in `--ai`, label states what the agent will do ("Generate feedback") |
Loading: keep width, replace label with spinner + "Generating…", `aria-busy`, disabled.

### Form fields
Visible label above (Inter 500 14px) · input 44px, `--line-input` border, radius-sm · helper text below in `--text-muted` · error below in `--danger` with icon, linked by `aria-describedby` · validate on blur · error summary on submit for multi-field forms · required marked with "*" plus "(required)" in sr-only text.

### Cards
`--surface`, 1px `--line`, radius-lg, padding 24. Clickable cards: whole card is one link, hover → `--shadow-1` + border `--line-strong`; no nested buttons inside clickable cards.

Specialised cards:
- **Course card**: skill color 4px top bar + skill tag, title (h3), CEFR badge, duration, progress bar with "%" text.
- **KPI tile**: label (sm muted) · value (h1, tabular) · delta with arrow icon + text ("+6 pts vs last week").
- **Lesson step card**: number, title, state icon (not started / in progress / done) + text.

### Badges & chips
- CEFR badge: pill, level scale color, bold code text.
- Status: soft background + icon + word (`Completed`, `Due Friday`, `Needs review`).
- **AI badge**: `--ai-soft` bg, `--ai` text, `Sparkles` icon, "AI-generated". Mandatory on every AI output.

### Navigation
Sidebar: navy-900, items 40px, icon + label always, active = `--primary` 3px left bar + white text + `rgb(255 255 255 / .08)` bg. Groups: *Learn* (student), *Teach* (professor), *Manage* (admin) — show only the groups the role has. Logout/danger items separated at bottom. Breadcrumbs for depth ≥3 (Course › Module › Lesson). Each route deep-linkable; focus moves to `<h1>` on route change.

### Data tables (cohorts, results)
Header `--surface-raised`, sticky; row 48px; zebra off, hover `--surface-raised`; numeric columns right-aligned, tabular; sortable headers with `aria-sort`; bulk selection with sticky action bar; pagination or virtualization beyond 50 rows; empty state with action.

### AI agent surfaces
- **AI tutor panel** (right rail or drawer, 360–420px): agent avatar with `--ai` ring + agent name and role ("Writing coach"), message list, composer with send + mic, "Stop generating", per-message actions (copy, regenerate, report). User messages right-aligned on `--primary-soft`; agent messages left on `--ai-soft`.
- **Feedback annotations** on student text: inline underline (wavy for grammar `--danger`, dotted for style `--warning`, solid for vocabulary `--ai`) + side comment list; each with category label, explanation, suggested correction, Accept / Dismiss.
- **Transparency**: footer line "AI feedback can be wrong — your professor has the final say." Professors can override any AI score; overridden values show a "Reviewed by Prof. X" tag.
- **Pronunciation/Speaking**: record button 56px circle (`--primary`, `Mic`), live level meter, timer (tabular), states idle / recording (red dot + "Recording 00:12") / processing / result. Always offer a text alternative and replay.

### Feedback
Toasts bottom-right, 4–5s, `aria-live="polite"`, never steal focus, undo for destructive bulk actions. Inline banners for page-level state. Skeletons for loads >300ms; AI generation >2s shows determinate steps when available ("Analysing grammar → Scoring → Writing feedback").

### Modals
Max 560px (forms) / 800px (content), radius-xl, `--shadow-2`, scrim `rgb(14 26 51 / .55)`, focus trapped, Esc closes, confirm before closing with unsaved changes.

### Charts
Line for progress over time, bar for skill comparison, radar **avoided** (hard to read) — use horizontal bars per skill instead. Gridlines `--line`, axes labelled with units, legend visible, tooltips keyboard-reachable, table/"View as table" alternative, text summary for screen readers.

## 9. Content & voice

- Plain, encouraging, academic English (CEFR B1 readability for UI strings). Professors addressed formally; students directly ("You").
- Errors state cause + fix: "Audio too quiet — move closer to the microphone and try again."
- Numbers with meaning: "B2 · 68/100 in Lecturing" not just a ring.
- The UI may be localised (FR/EN); design for +30% string length.

## 10. Accessibility checklist (must pass)

- [ ] Text ≥4.5:1, large text & control boundaries ≥3:1 — use tokens above, never raw hex
- [ ] Visible focus ring (2px `--focus-ring`, 2px offset) on every interactive element, never hidden by sticky bars
- [ ] Skip link, landmark regions, one `<h1>`, sequential headings
- [ ] Full keyboard operation incl. audio recorder, drag-free alternatives for ordering exercises
- [ ] Color never the only signal (CEFR, skills, errors, chart series)
- [ ] Captions/transcripts for all audio and video lessons; playback speed control
- [ ] `prefers-reduced-motion` respected
- [ ] Password managers and paste allowed on login; SSO option for institutions
- [ ] Zoom to 200% without loss of content; no horizontal scroll at 1024px

## 11. Anti-patterns (avoid)

- Childish edtech styling: claymorphism, Comic-style fonts, mascots, confetti on every action
- Points/streak gamification as the main motivator for adults (achievements are fine, sparingly)
- AI output without label, source or ability to correct
- Gray-on-gray body text; text under 16px in reading content
- More than one primary button per view; icon-only navigation
- Raw hex values in component CSS; per-page ad-hoc shadows
## 12. Migration notes

| v1 | v2 |
|---|---|
| Phosphor icons (planned), custom `Icon.tsx` paths | Lucide behind the same `<Icon name>` API |
| Lexend + Source Sans 3 | Playfair Display (display) + Inter (UI/body) |
| Cool grey canvas `#F5F7FB`, primary `#1D4ED8` | Ivory `#F7F6F2`, primary `#2F4BD8`, gold accent |
| Subtle motion (3/10), no library | `motion` + page transitions (6/10), reduced motion honoured |
| Hand-drawn SVG charts | Recharts inside `ChartCard` |
| Legacy aliases (`--accent*`, `--muted`, `--navy*`…) | Kept in `tokens.css`, mapped to v2; removed once every page is redesigned |
