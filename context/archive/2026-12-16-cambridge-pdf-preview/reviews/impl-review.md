<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Cambridge report PDF preview

- **Plan**: context/changes/cambridge-pdf-preview/plan.md
- **Scope**: Phases 1-2 of 2 (full plan)
- **Date**: 2026-12-16
- **Verdict**: APPROVED
- **Findings**: 0 critical, 1 warning, 3 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | WARNING |
| Safety & Quality | PASS |
| Architecture | PASS |
| Pattern Consistency | PASS |
| Success Criteria | PASS |

Automated criteria after the fix (8e8ac21): `npm run lint` clean, `npx tsc --noEmit` 0, `npm run build` OK,
`npm test -- --watch=false --browsers=ChromeHeadless` 995 SUCCESS. Manual items 1.3 and 2.3 carry fidelity notes
and the browser check under Progress.

## Findings

### F1 — Semester builder changed despite "no change to the semester report"

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: src/app/semestr-report/semestr-report.component.ts:1110
- **Detail**: The browser check found that a download let pdfmake replace the items of the shared
  `additionalExamInformations` list, after which the live preview could not copy its definition. The semester
  builder passes the same list, so a semester download broke the Cambridge preview. Both builders now pass a
  copy; fidelity recaptured for all four reports (content byte-identical); two regression specs.
- **Fix**: Keep it; it is recorded in plan.md under Progress ("Fix found by the browser check") and goes in the PR body.
- **Decision**: ACCEPTED — documented addendum, needed for the S-20 acceptance criterion "survives" the preview

### F2 — Shell spec for the Cambridge tab asserted less than before

- **Severity**: 🔍 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: src/app/shell/shell.component.spec.ts:313
- **Detail**: The rewritten test dropped the `aria-hidden` check on the aside.
- **Fix**: Assert `aria-hidden` is absent, as the other tabs' tests do.
- **Decision**: FIXED

### F3 — `.visually-hidden` duplicated in the Cambridge SCSS

- **Severity**: 🔍 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/app/cambridge-report/cambridge-report.component.scss:211
- **Detail**: Copy of the semester block (S-17 pattern); a shared utility or `cdk-visually-hidden` would serve both.
- **Fix**: Move to clean-up issue #130.
- **Decision**: SKIPPED — clean-up #130

### F4 — Empty fields print `1.01.1970` / `undefined` in the preview

- **Severity**: 🔍 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/app/cambridge-report/cambridge-report.component.ts:865
- **Detail**: Pre-existing builder behaviour, kept on purpose (plan "What We're NOT Doing", owner's decision as in S-17).
- **Fix**: None in this change.
- **Decision**: ACCEPTED — owner's decision 2026-12-16
