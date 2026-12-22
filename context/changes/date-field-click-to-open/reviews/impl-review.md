<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Date Fields That Open on a Click

- **Plan**: context/changes/date-field-click-to-open/plan.md
- **Scope**: Phase 1 of 1 (full plan)
- **Date**: 2026-12-22
- **Verdict**: APPROVED (after F1 and F2 were fixed)
- **Findings**: 0 critical, 2 warnings, 3 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | PASS |
| Safety & Quality | WARNING |
| Architecture | PASS |
| Pattern Consistency | PASS |
| Success Criteria | PASS |

Evidence: all six planned changes match the plan; the exam row's container query is the one extra and is
recorded in `change.md`. After the fixes lint, `npx tsc --noEmit`, build and 1055 unit tests are green. The
manual items are backed by the browser check of `/task` step 6. The `pr-reviewer` agent found nothing
blocking and reported F1 on its own.

## Findings

### F1 — Enter in the date field submits the form instead of opening the calendar

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/app/shared/components/form/date/date.component.html
- **Detail**: A readonly input still submits its form on Enter, and "×" moves the focus to it. Reproduced in
  the browser: Enter in the Cambridge group settings applied them to the group and closed the sheet.
- **Fix**: Handle Enter on the input: prevent the default action and open the calendar.
- **Decision**: FIXED

### F2 — Alt+Down no longer opens the calendar

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/app/shared/components/form/date/date.component.html
- **Detail**: Material ignores Alt+Down in a readonly input, so five of the seven fields lost it. The plan
  accepted this; the handler for F1 covers it at no cost.
- **Fix**: Use the same handler for Alt+Down.
- **Decision**: FIXED

### F3 — An empty date prints as "1.01.1970", and "×" makes that easier to reach

- **Severity**: OBSERVATION
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/app/cambridge-report/cambridge-report.component.ts:865
- **Detail**: All four builders print `new Date(null)`. That is older behaviour, but a Cambridge date, also one
  read from a CSV file, could not be emptied before.
- **Fix**: A change of its own: it alters PDF output and needs the PDF-fidelity check.
- **Decision**: SKIPPED (out of scope; follow-up proposed)

### F4 — The icon's name is English, and "×" does not say which date it clears

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/app/shared/components/form/date/date.component.html
- **Detail**: Screen readers hear "Open calendar" in Polish too, as before this change, and every "×" is
  "Wyczyść datę", also in a card with several tests.
- **Fix**: Give both buttons a translated name with the field's label. The plan leaves the calendar's labels out.
- **Decision**: SKIPPED (out of scope)

### F5 — Two documents cited old line numbers of `date.component.scss`

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: docs/design-language.md:152, src/CLAUDE.md:175
- **Detail**: The new `@use` line moved the rule from lines 5-7 to 7-9.
- **Fix**: Update both references.
- **Decision**: FIXED

Checked and dropped: a reviewer estimated that "Test 10" might not fit an exam row at 650 px. Measured in the
browser, it fits.
