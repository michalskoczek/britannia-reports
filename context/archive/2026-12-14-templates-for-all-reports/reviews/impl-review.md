<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Templates for all reports

- **Plan**: context/changes/templates-for-all-reports/plan.md
- **Scope**: Full plan (Phases 1-4 of 4)
- **Date**: 2026-12-14
- **Verdict**: APPROVED (after the fixes below)
- **Findings**: 0 critical, 3 warnings, 4 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | WARNING |
| Safety & Quality | PASS |
| Architecture | PASS |
| Pattern Consistency | WARNING |
| Success Criteria | PASS |

Success criteria run on 2026-12-14: `npm run lint`, `npx tsc --noEmit`, `npm run build`, unit tests (760 passed), `npx playwright test test/e2e/year-end-template.spec.ts test/e2e/template-editing.spec.ts` (2 passed), browser check at 390/820/1280 px in PL and EN.

## Findings

### F1 — Duplicate dialog showed the semester lead for every kind

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/app/templates/template-list/template-list.component.ts (duplicate)
- **Detail**: Found in the browser check. "Duplikuj szablon" for a Teddy Eddie template said the template keeps date, course, coursebook, teachers, material, signature and period.
- **Fix**: Pass `templates.saveDialog.lead.<kind>` to the dialog; spec asserts the key.
- **Decision**: FIXED — 5eed534

### F2 — Legacy semester templates with `|` in the name could not be saved after an edit

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/app/templates/templates.service.ts (update)
- **Detail**: `update()` ran `validateName`, which now refuses `|`, before checking whether the id changes. A template saved before S-14 as "Klasa 5 | sem" showed `name-invalid` on any save, against "existing semester templates still work".
- **Fix**: Skip `name-invalid` when the update is in place (`newId === templateId`); renames still refuse `|`. Two service specs.
- **Decision**: FIXED

### F3 — Commit dd528f4 is outside the plan

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: dd528f4 (tab-data.ts, semester/year/Cambridge components)
- **Detail**: Semester report as the default tab and student fields that stay open after a pick: an owner decision of 2026-12-14, not part of S-14.
- **Fix**: Name it in the PR body as a separate owner decision.
- **Decision**: ACCEPTED — named in the PR body

### F4 — Stale comments in firestore.rules

- **Severity**: 🔍 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: firestore.rules:70, :88
- **Detail**: Comments still say "trimester/semester report templates" and "the document id is the normalized name". The rules need no change; no rules test uses a `<kind>|` id.
- **Fix**: Update the comments and add a rules test with a prefixed id in a follow-up (kept out of this PR so the rules file stays untouched as planned).
- **Decision**: SKIPPED — listed in the PR body

### F5 — Unknown `kind` is read as semester

- **Severity**: 🔍 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/app/templates/templates.service.ts (toTemplate)
- **Detail**: A document with a kind this build does not know (or a `year|…` document edited in a tab still on the old build) would be rewritten in the semester shape on save. No such document exists; staging only.
- **Fix**: Accept; revisit if a fifth kind appears.
- **Decision**: ACCEPTED

### F6 — Apply rebuilds Teddy Eddie paths / Cambridge tests after the generic confirmation

- **Severity**: 🔍 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: teddy-eddie-report.component.ts (applyTemplateFields), cambridge-report.component.ts (reseedExamType)
- **Detail**: As planned: the confirmation lists age / exam type with labels saying the paths or tests start over; specs cover equal and different values. The chip path uses a danger dialog, the template path does not.
- **Fix**: Optional `danger` variant later; product wording.
- **Decision**: ACCEPTED

### F7 — Small leftovers

- **Severity**: 🔍 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/app/shared/report-material-choice.ts; test/e2e/fixtures/app.ts (year seed branch); three report .scss files
- **Detail**: Pure helper placed in `shared/` (as `report-book-choice.ts` before it) instead of `helper/`; unused `year` branch of the e2e seed; ~35 lines of context-strip SCSS copied into three reports.
- **Fix**: Clean-up issue #130.
- **Decision**: SKIPPED — clean-up issue #130
