<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Snackbar Redesign

- **Plan**: context/changes/snackbar-redesign/plan.md
- **Scope**: Phases 1 and 2 of 2, plus the fix found by the browser check (36b2add)
- **Date**: 2026-12-23
- **Verdict**: APPROVED
- **Findings**: 0 critical, 1 warning, 5 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | PASS (one addition, recorded in the plan's addendum) |
| Safety & Quality | WARNING |
| Architecture | PASS |
| Pattern Consistency | PASS |
| Success Criteria | PASS |

## Findings

### F1 — An error message can outlive its cause

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/app/shared/services/snackbar.service.ts:10
- **Detail**: Errors stay until the teacher closes them, and nothing dismisses them on navigation or sign-out. "Twoja sesja wygasła" can still be on screen after signing in again.
- **Fix**: Dismiss the message when the session changes.
- **Decision**: LEFT OPEN — follows from the owner's rule "only by the teacher"; named in the PR body for a decision.

### F2 — Quick-add while the report is being switched

- **Severity**: OBSERVATION
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/app/students/student-picker/student-picker.component.ts:372
- **Detail**: If the picker is destroyed while `create()` is in flight, the student is stored but the message may not appear. Read from the code, not reproduced. The old code behaved the same way.
- **Fix**: Check `destroyRef.destroyed` after the save, as `applyHandoff` does.
- **Decision**: SKIPPED — older than this change.

### F3 — Focus after closing by keyboard

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/app/shared/components/snackbar/snackbar.component.ts:32
- **Detail**: Closing by keyboard drops focus to `<body>` (seen in the browser).
- **Fix**: Return focus to the element that had it.
- **Decision**: SKIPPED — not among the criteria; named in the PR body.

### F4 — Inline text of `not-found` is unreachable

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/app/templates/template-failure-keys.ts:22
- **Detail**: Only the editor can get this failure, and it now shows the snackbar text.
- **Fix**: None; the total record needs the key.
- **Decision**: ACCEPTED

### F5 — Comment in the global styles claims too much

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/styles.scss:24
- **Detail**: The overlay class outranks Material's width on the surface, but only ties with it on a phone's container. The measured layout is right at 360 and 390 px.
- **Fix**: Correct the comment.
- **Decision**: FIXED

### F6 — Rules answer for a missing template has no rules test

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: test/rules/report-templates.test.mjs
- **Detail**: The fix for a deleted template relies on the rules denying the update and allowing the read of a missing document. Seen on the emulator, not pinned by a test.
- **Fix**: Add one scenario with both.
- **Decision**: FIXED
