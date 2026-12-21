# Pinned frame and remembered panels Implementation Plan

## Overview

Roadmap slice S-21 (issue #150, owner feedback 2026-12-21). The top bar stays pinned while the page
scrolls, the PDF preview column is wider and starts closed, and the report-type panel and the preview
remember whether the teacher left them open, across a reload and a browser restart.

## Current State Analysis

- The top bar is `app-header` (`src/app/shared/components/UI/header/`), the first child of `.wrapper` in
  `app.component.html`, on every page (sign-in, reports, students, templates). `.header` is a white card,
  56 px high below 1024 px and 64 px from 1024 px, with `margin-bottom: 16px`. The body has 16 px of top
  padding (`src/styles.scss`). Nothing pins it. Below 1024 px the same component renders the bottom
  navigation, `position: fixed`, `z-index: 100`.
- Sticky elements inside the shell all use `top: 16px` (`ds.$distance-16`): the nav panel and the preview
  column (`shell.component.scss`, the open preview also `height: calc(100vh - 32px)`), and the Cambridge
  group list (`cambridge-group-overview.component.scss:286`, `max-height: calc(100vh - 120px)`). With a
  pinned bar each of them would slide under it.
- The roster and template list on desktop are viewport-high (`height: calc(100vh - 120px)`), with their own
  scroll containers; the roster's column names are sticky inside that container (`top: -1px`), not against
  the page. The student panel below 1024 px is `position: fixed; inset: 88px 0 0` (16 + 56 + 16) with
  `z-index: 200`: it already sits under the bar and above the bottom navigation.
- Preview column: `clamp(340px, 30vw, 540px)` (`shell.component.scss:30`). `ShellComponent.previewCollapsed`
  starts `false` and is two-way bound to `app-pdf-preview`'s `collapsed` model; the preview sets it on its
  own rail/close buttons.
- `ReportNavComponent.expanded` starts from `BreakpointObserver.isMatched(WIDE_QUERY)` (1500 px) and flips
  in `toggle()`.
- Nothing uses `localStorage` (Firebase Auth keeps its own IndexedDB).
- The mockups do not pin the bar (`top: 16px` sticky columns, plain header); the issue wins.

## Desired End State

- On every page and at every width, scrolling leaves the top bar where it is today (16 px from the top),
  with a page-coloured strip above it, and content passes under it.
- The nav panel, the preview column and the Cambridge group list stick 16 px below the bar, never under it;
  the open preview fills the viewport height left below the bar.
- The preview column is `clamp(340px, 40vw, 680px)` (owner's decision 2026-12-21, replacing the issue's
  "5% wider"). The PDF is unchanged.
- First visit: preview closed (rail); nav panel expanded from 1500 px, collapsed below.
- Toggling either one writes `localStorage`; a reload or a new browser session restores it. A missing,
  unreadable or unavailable value falls back to the default above.

### Key Discoveries:

- The bottom navigation is `position: fixed` inside the header; a sticky ancestor does not become its
  containing block (only transform/filter/contain do), so the header host must not get any of those.
- The student panel's `inset: 88px` already assumes the bar's place; it does not move.
- `src/CLAUDE.md:58` documents both states as "per visit, never stored"; that text changes.

## What We're NOT Doing

- No fix for the known header issues (overlap at about 820 px, sideways scroll at 390 px); the PR states
  whether pinning makes them worse.
- No change to the PDF, the preview's rendering, the nav's content, or the bottom navigation.
- No per-teacher storage (owner's decision 2026-12-21: one value per browser), no student data in storage.
- No change to the Cambridge group review layout beyond its sticky offset (S-22).

## Implementation Approach

1. A tiny root service reads and writes booleans in `localStorage`, never throwing; the shell and the nav use it
   and write only on the teacher's toggle, so the width-based default of the nav stays live until the teacher
   chooses.
2. The header host becomes sticky with a page-coloured top strip; shared SCSS variables give the bar's
   pinned height, and the sticky offsets inside the shell use them.

## Critical Implementation Details

- **State sequencing:** the nav must not write its width-derived start value, or the 1500 px rule would be
  frozen on first visit; write only in `toggle()`. The preview's `collapsed` model is changed by the child,
  so the shell writes from the `(collapsedChange)` event rather than from an effect.
- **User experience spec:** the strip above the bar replaces the body's top padding, so the page looks the
  same unscrolled. The `.header`'s bottom margin stays outside the strip (content shows between bar and
  report while scrolling, as with the sticky columns).

## Phase 1: Remembered panels and a wider preview

### Overview

The storage seam, the preview closed by default and remembered, the nav remembered, the wider column.

### Changes Required:

#### 1. UI state store

**File**: `src/app/shared/services/ui-state.service.ts` (new) + spec

**Intent**: The only place that touches `localStorage`: boolean UI preferences with a fallback, never throwing.

**Contract**: `readFlag(key: UiStateKey, fallback: boolean): boolean` returns the stored `'true'`/`'false'`,
otherwise `fallback` (missing, other text, or `getItem` throwing); `writeFlag(key, value): void` swallows a
throwing `setItem`. `UiStateKey` is a union of two constants: `britannia.reportNav.expanded` and
`britannia.pdfPreview.collapsed`. Storage reached through `globalThis.localStorage` inside `try`.

#### 2. Shell preview state

**File**: `src/app/shell/shell.component.ts`, `.html`, `.scss`, spec

**Intent**: The preview starts from the store (default collapsed) and the teacher's toggle is written back;
the open column is `clamp(340px, 40vw, 680px)`.

**Contract**: `previewCollapsed = signal(store.readFlag(PREVIEW_COLLAPSED, true))`; template binds
`[collapsed]` + `(collapsedChange)` to a handler that sets the signal and writes. The `pdf-preview` model
default and its "per visit" doc comment are updated to match.

#### 3. Nav panel state

**File**: `src/app/shared/components/UI/report-nav/report-nav.component.ts`, spec

**Intent**: `expanded` starts from the store, falling back to the 1500 px rule; `toggle()` writes.

#### 4. Docs

**File**: `src/CLAUDE.md`

**Intent**: Replace "per-visit, never stored" for both panels with the stored behaviour and name
`ui-state.service.ts` in the `shared/services` list.

### Success Criteria:

#### Automated Verification:

- Unit tests pass, including new ones: store fallback (missing, garbage, throwing get/set), shell default
  closed / restore / write on toggle, nav restore over the breakpoint / no write on start / write on toggle:
  `npm test -- --watch=false --browsers=ChromeHeadless`
- Lint and types pass: `npm run lint`, `npx tsc --noEmit`

#### Manual Verification:

- On a report from 1024 px the preview starts as the rail on a clean profile, opens to a visibly wider
  column, and after a reload is open; the nav panel collapsed by the teacher stays collapsed after a reload

**Implementation Note**: After this phase and its automated checks, pause for the manual confirmation.

---

## Phase 2: Pinned top bar

### Overview

Pin the bar and move every sticky element in the shell below it.

### Changes Required:

#### 1. Bar size tokens

**File**: `src/assets/styles/utils/_spacing.scss`

**Intent**: `$header-height` (56 px), `$header-height-desktop` (64 px) and the pinned offsets derived from
them (strip 16 px + bar + 16 px gap), so the shell and the group list do not repeat numbers.

#### 2. Sticky header

**File**: `header.component.scss` (+ `header.component.ts` doc comment), `src/styles.scss`

**Intent**: `:host { display: block; position: sticky; top: 0; z-index: 100; padding-top: 16px; background: page colour }`;
the body loses its top padding. No transform/filter on the host (the bottom nav is fixed inside it).

#### 3. Sticky offsets

**File**: `shell.component.scss`, `cambridge-group-overview.component.scss`

**Intent**: The nav and preview `top` and the open preview `height`, and the group list `top` and
`max-height`, use the pinned offset instead of 16 px.

#### 4. Addendum (browser check, 2026-12-21): the nav fits below the bar

**File**: `shell.component.scss`

**Intent**: Found in `/task` step 6 — at 1280×700 the expanded nav (762 px) sticking at 96 px had its
last grade-scale rows and note out of reach at any scroll. The sticky `.nav` is capped at the height left
below the bar and scrolls inside, with 4 px of padding (taken back by negative margins) so the scroll box
does not clip the cards' `$shadow-1`.

### Success Criteria:

#### Automated Verification:

- Lint, types, build and unit tests pass: `npm run lint`, `npx tsc --noEmit`, `npm run build`,
  `npm test -- --watch=false --browsers=ChromeHeadless`

#### Manual Verification:

- Reports, students and templates at 390, 820 and 1440 px, PL and EN: the bar stays while scrolling; the
  nav, preview and group list stop below it; the student panel and bottom navigation unchanged; no new
  console errors; the 820 px overlap and 390 px sideways scroll no worse than before

**Implementation Note**: After this phase and its automated checks, pause for the manual confirmation.

---

## Testing Strategy

### Unit Tests:

- `UiStateService`: stored true/false returned; missing → fallback; other text → fallback; `getItem` and
  `setItem` throwing → fallback / no throw.
- Shell: nothing stored → rail; stored `false` → open; closing/opening writes.
- Nav: stored value wins over the breakpoint both ways; the start value is not written; toggle writes.
- Specs clear `localStorage` before each test so they stay independent.

### Manual Testing Steps:

1. Clean profile, semester report at 1440 px: rail; open it; reload → open; collapse nav; reload → collapsed.
2. Scroll a long report: bar, nav and preview stay; nothing under the bar.
3. Students and templates at 390/820/1440 px: bar pinned, layouts unchanged.
4. Cambridge CSV group at 1440 px: list sticks below the bar.

## References

- Issue: https://github.com/michalskoczek/britannia-reports/issues/150
- Preview pattern: `context/archive/2026-12-16-year-pdf-preview/plan.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Remembered panels and a wider preview

#### Automated

- [x] 1.1 Unit tests pass, including the new store, shell and nav tests — 64abe9d
- [x] 1.2 Lint and types pass — 64abe9d

#### Manual

- [x] 1.3 Preview starts closed, is wider, and both panels are restored after a reload — 64abe9d

### Phase 2: Pinned top bar

#### Automated

- [x] 2.1 Lint, types, build and unit tests pass — 982d3f0

#### Manual

- [x] 2.2 Bar pinned on every page at three widths, nothing sticky under it, known header issues no worse — 982d3f0
