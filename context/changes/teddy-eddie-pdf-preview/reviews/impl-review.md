<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Teddy Eddie report PDF preview

- **Plan**: context/changes/teddy-eddie-pdf-preview/plan.md
- **Scope**: Phases 1-2 of 2 (full plan)
- **Date**: 2026-12-16
- **Verdict**: APPROVED
- **Findings**: 0 critical, 0 warnings, 2 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | PASS |
| Safety & Quality | PASS |
| Architecture | PASS |
| Pattern Consistency | PASS |
| Success Criteria | PASS |

Evidence:

- Phase 1: `pdfDefinition(form)` returns the former inline definition unchanged; `generatePDF` keeps the file
  name logic and calls `pdfMake.createPdf(this.pdfDefinition(form)).download(fileName)`. Specs: blank form builds,
  survives `structuredClone` and renders `%PDF`; both fixtures give the download the same definition.
- Phase 2: `previewDefinition` computed over `formValue`, registered in `ngOnInit`, cleared through `DestroyRef`,
  the same shape as `year-report.component.ts`. Button uses `downloadPDF`; the e2e locator changed in the same
  commit (607137f) to `{ name: 'Generuj PDF' }`, like the other five download specs. `src/CLAUDE.md`, `prd.md`
  (FR-023 note) and `test-plan.md` updated; `context/changes/teddy-eddie-pdf-button-label/` removed.
- The only file outside the plan's list is `src/app/shell/shell.component.spec.ts`: the old "Teddy Eddie shows
  nothing" case had to become "Teddy Eddie shows the column"; test-only and required by the plan's intent.
- Gates re-run in a fresh context on 2026-12-16: `npm run lint` pass, `npx tsc --noEmit` pass, `npm run build`
  pass (only the existing CommonJS warnings), `npm test -- --watch=false --browsers=ChromeHeadless` 981/981.
- Manual: the fidelity check is recorded with `cmp -l` evidence under Progress; the browser check was repeated in
  `/task` step 6.

## Findings

### F1 — Roadmap points at the removed change folder

- **Severity**: OBSERVATION
- **Impact**: LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: context/foundation/roadmap.md:297
- **Detail**: S-19's Risk line still links `context/changes/teddy-eddie-pdf-button-label/`, which this change
  deletes, so the path leads nowhere.
- **Fix**: Name the absorbed change without the path and say it is absorbed into this change.
- **Decision**: FIXED

### F2 — Teddy Eddie e2e locator is a substring match

- **Severity**: OBSERVATION
- **Impact**: LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: test/e2e/teddy-eddie-download.spec.ts:50
- **Detail**: `test-plan.md` warns that `getByRole`'s `name` is a substring match. `{ name: 'Generuj PDF' }`
  has no other button it could match on this page, and it is the exact form the other five download specs use.
- **Fix**: None now; keep it consistent with the sibling specs.
- **Decision**: SKIPPED (consistent with siblings, no ambiguity on the page)
