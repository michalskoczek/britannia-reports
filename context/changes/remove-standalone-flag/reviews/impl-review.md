<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Remove `standalone: true` from component decorators

- **Plan**: context/changes/remove-standalone-flag/plan.md
- **Scope**: Phase 1 of 1 (full plan)
- **Date**: 2026-12-21
- **Verdict**: APPROVED
- **Findings**: 0 critical, 0 warnings, 1 observation

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | PASS |
| Safety & Quality | PASS |
| Architecture | PASS |
| Pattern Consistency | PASS |
| Success Criteria | PASS |

Evidence: `git diff origin/develop -- src` contains exactly 14 deleted `  standalone: true,` lines (14 files,
no insertions) plus the one `src/CLAUDE.md` paragraph. The four `*-report.component.ts` files change only
in their decorator, so the pdfmake definitions and their inputs are untouched. `grep -rn "standalone: true" src`
finds nothing; lint, `npx tsc --noEmit`, build and 995 unit tests are green (re-run 2026-12-21). The manual
item (1.7) is backed by the browser check run in `/task` step 6 on emulators: four reports at 390/820/1280 px
in PL and EN, the grading-scale dialog, student form, confirm dialog and templates page, no new console errors.

## Findings

### F1 — `src/CLAUDE.md` sentence reworded, not kept word for word

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/CLAUDE.md:53
- **Detail**: The plan said the rest of the paragraph stays word for word, but "do not write `standalone: true`
  in new decorators" became "do not set the `standalone` property in new decorators". The rewording is
  required: the acceptance criterion `grep -rn "standalone: true" src` also scans `src/CLAUDE.md`, so the old
  wording would keep the grep red. The meaning is kept.
- **Fix**: None needed; mention the reason in the PR body.
- **Decision**: ACCEPTED — needed to satisfy the acceptance grep.
