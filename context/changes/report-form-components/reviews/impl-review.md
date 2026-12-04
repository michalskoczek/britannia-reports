<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Shared report controls (choice cards, chips, rating)

- **Plan**: context/changes/report-form-components/plan.md
- **Scope**: All phases (3 of 3)
- **Date**: 2026-12-04
- **Verdict**: APPROVED
- **Findings**: 0 critical, 1 warning, 4 observations

Reviewed after commit a4d51d0, which fixed two defects that the browser check before the PR found.
Global Bootstrap `.card`, `.mark` and `.row` rules leaked into the controls, and the choice-cards
`[disabled]` input triggered Angular's dev warning. The plan addendum records both. Gates on a4d51d0:
lint, tsc, build and 427/427 unit tests pass. Step 2.3 (e2e) runs in CI.

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | PASS |
| Safety & Quality | PASS |
| Architecture | PASS |
| Pattern Consistency | WARNING |
| Success Criteria | PASS |

## Findings

### F1 — New constants orphaned the book-selector JSDoc

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/app/semestr-report/semestr-report.component.ts:89-108
- **Detail**: `MARK_SCORES` and `RECOMMEND_EXAM` sat between the JSDoc of `BOOK_FROM_LIST` and the constant. That left the old comment orphaned above another JSDoc.
- **Fix**: Move the new block above the book-selector JSDoc. This is a comment-only move and does not touch the PDF.
- **Decision**: FIXED

### F2 — Default `errorMessage` points at a missing translate key

- **Severity**: 🔍 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/app/shared/components/form/rating/rating.component.ts:27
- **Detail**: The default is `'error.fieldIsRequired'`, but only the top-level `fieldIsRequired` key exists. `app-select` already carries the same default. Every current caller passes `'fieldIsRequired'`, so nothing breaks today.
- **Fix**: In a separate change, together with `app-select`, set the default to `'fieldIsRequired'`.
- **Decision**: SKIPPED (pre-existing pattern, listed in the PR)

### F3 — Chips `required` shows only an asterisk

- **Severity**: 🔍 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/app/shared/components/form/chips/chips.component.ts:28
- **Detail**: Chips have no error state and no `aria-invalid`, unlike segment and rating. `teachers` is not required, so this does not matter today.
- **Fix**: Add error handling on the rating's pattern when a consumer needs a required chip set (S-12).
- **Decision**: SKIPPED (no consumer yet, listed in the PR)

### F4 — Rating has no `ariaLabel` input

- **Severity**: 🔍 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/app/shared/components/form/rating/rating.component.ts
- **Detail**: Its sibling controls accept `ariaLabel`. A rating without a visible `label` would have an unnamed radiogroup. Every current use passes `label`.
- **Fix**: Add `ariaLabel` when a consumer needs an unlabelled rating.
- **Decision**: SKIPPED (listed in the PR)

### F5 — Keyboard specs check structure, not key presses

- **Severity**: 🔍 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: rating/chips/choice-cards `*.component.spec.ts`
- **Detail**: Synthetic key events do not drive native radio and checkbox behaviour. The specs therefore assert a shared radio `name` and the roles instead. The browser check before the PR confirmed real Space, arrow and Tab use on all three controls.
- **Fix**: None needed.
- **Decision**: ACCEPTED
