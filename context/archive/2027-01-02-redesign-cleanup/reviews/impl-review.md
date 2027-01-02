<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Redesign Clean-up

- **Plan**: context/changes/redesign-cleanup/plan.md
- **Scope**: all 4 phases, and the grade-scale addition
- **Date**: 2027-01-02
- **Verdict**: APPROVED
- **Findings**: 0 critical, 1 warning, 4 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | WARNING |
| Scope Discipline | PASS |
| Safety & Quality | PASS |
| Architecture | PASS |
| Pattern Consistency | PASS |
| Success Criteria | PASS |

## Findings

### F1 — Two uncalled methods left in the Teddy Eddie form

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/app/teddy-eddie-report/teddy-eddie-report.component.ts:416
- **Detail**: `additionalComment()` and `realizedMaterial()` have no caller, while the plan's end state says no class
  member known to be unused remains. Both are older than this branch.
- **Fix**: Remove both methods.
- **Decision**: FIXED

### F2 — Removals and kept items missing from the plan

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: context/changes/redesign-cleanup/plan.md
- **Detail**: Seven more translation keys, three members and 26 getters were removed, and three `learningMode` keys and
  the `learningRecommendations` constant were kept, with the reasons only in a commit message or a note outside the repo.
- **Fix**: Record them in the plan.
- **Decision**: FIXED

### F3 — `src/CLAUDE.md` named the wrong users and unused Material modules

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/CLAUDE.md:125, src/CLAUDE.md:140
- **Detail**: `report-choices/` was described without the year-end form, and Material's table and tabs were still listed
  although this branch deletes their last use.
- **Fix**: Correct both sentences.
- **Decision**: FIXED

### F4 — Stale line numbers in the design language

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: docs/design-language.md
- **Detail**: Some `file.scss:NN` references no longer pointed at the named rule. Most rows had already dropped them.
- **Fix**: Name the file without a line.
- **Decision**: FIXED

### F5 — Double blank line in the Cambridge form

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/app/cambridge-report/cambridge-report.component.ts:236
- **Detail**: Left by the removed members.
- **Fix**: Delete one line.
- **Decision**: FIXED

## Browser check

390, 820 and 1280 px in Polish and English, on local emulators: the four forms, a two-student Cambridge group with its
shared settings (also as a sheet below 1024 px), the grade scale, the student panel and the templates page. No raw
translation key, no Polish text left in English, no sideways scroll, no console error.
Not checked here: PDF layout (`docs/pdf-fidelity-check.md`, recorded in the plan) and staging.
