<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Pinned frame and remembered panels

- **Plan**: context/changes/pinned-frame-and-panel-memory/plan.md
- **Scope**: Full plan (phases 1–2 of 2)
- **Date**: 2026-12-21
- **Verdict**: APPROVED
- **Findings**: 0 critical, 1 warning, 1 observation

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | WARNING |
| Safety & Quality | PASS |
| Architecture | PASS |
| Pattern Consistency | PASS |
| Success Criteria | PASS |

Every planned file changed as described: `UiStateService` with the two keys, read with a fallback and
never throwing; the shell reads the preview state (default collapsed) and writes only from
`(collapsedChange)`; the nav reads over the 1500 px rule and writes only in `toggle()`; the column is
`clamp(340px, 40vw, 680px)`; the header host is sticky on a `$page-background` strip with no
transform/filter; the body lost its top padding; the shell and Cambridge list offsets use
`$header-pinned-offset-desktop`; `src/CLAUDE.md` describes the stored behaviour. Gates after the last
commit: lint, `tsc --noEmit`, build and 1006 unit tests green.

## Findings

### F1 — Unplanned height cap on the sticky nav

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: src/app/shell/shell.component.scss:45-49
- **Detail**: Not in the plan. Added after the browser check (`/task` step 6): at 1280×700 the expanded
  nav (types + grade scale, 762 px) sticks at 96 px, so its last rows and the "* Ocena celująca" note
  were out of reach at every scroll position. Before the pinned bar the same cut-off started below
  ~780 px of window height; the bar moved it to ~860 px. The cap (`max-height` to the room below the
  bar, `overflow-y: auto`) makes the panel scroll inside; checked at 700 px. After `pr-reviewer` noted the
  scroll box clipped the cards' shadow, it got 4 px of padding taken back by negative margins; rechecked
  collapsed at 1280×800, expanded at 1280×700 and 1600×900 (cards at 96 px, 4 px room, 20 px gap).
- **Fix**: Keep it; recorded as plan addendum Phase 2 §4 and in the PR body.
- **Decision**: ACCEPTED — the fix belongs to "nothing sticky slides under the pinned bar"

### F2 — Phone offset token defined but unused

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/assets/styles/utils/_spacing.scss:12
- **Detail**: `$header-pinned-offset` (88 px) has no user; `student-panel.component.scss:8` keeps the
  literal `inset: 88px 0 0`, which equals it. The plan said the student panel does not move, so the
  literal stays correct, but a later change to the bar height would have to find it by hand.
- **Fix**: Use the token in `student-panel.component.scss` or drop it; left for clean-up issue #130.
- **Decision**: SKIPPED — parked for #130

## pr-reviewer (branch vs origin/develop)

No Blocking. Should fix: (1) the nav's scroll box clipped the card shadow — fixed (4 px shadow room);
(2) plan and manual check predated the nav fix — plan addendum added, browser check repeated on the
final code; (3) the open preview's `min-height: 520px` below the pinned bar leaves its bottom out of
reach on windows shorter than ~632 px (was ~552 px) — left open, listed in the PR body.
