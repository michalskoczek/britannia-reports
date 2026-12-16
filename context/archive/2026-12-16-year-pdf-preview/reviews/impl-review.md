<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Year-end report PDF preview

- **Plan**: context/changes/year-pdf-preview/plan.md
- **Scope**: Phases 1–2 of 2 (full plan)
- **Date**: 2026-12-16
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

## Evidence

- `year-report.component.ts`: `pdfDefinition(form)` holds the unchanged definition; `generatePDF` keeps the
  file name and calls `pdfMake.createPdf(this.pdfDefinition(form)).download(fileName)` (fidelity harness
  seam intact). `previewDefinition` is a `computed` over `formValue`, registered in `ngOnInit` after the form
  exists and cleared with `clear(previewDefinition)` on destroy — same shape as the semester report.
- `year-report.component.spec.ts`: blank form builds and renders to `%PDF`; both fixtures give the download
  and `pdfDefinition` deep-equal definitions; register / follow / clear-on-destroy; button enabled with no
  `aria-describedby`.
- Docs: `src/CLAUDE.md` shell paragraph and the PRD FR-023 note updated as planned. `docs/architecture.md` still said
  "today: all but the semester report" registers nothing; fixed during `/task` step 8 (lesson "Updating a document includes the sections the new content
  contradicts").
- No change to the shared preview, shell, nav, renderer or translations (What We're NOT Doing respected).
- Gates on the branch tip: lint, `tsc --noEmit`, build, 974/974 unit tests green.
- Manual: PDF fidelity check recorded under Progress (all four types, `cmp -l` shows only CreationDate and
  `/ID` bytes differ, owner confirmed). Browser check repeated in `/task` step 6 at 390/820/1280 px, PL/EN.

## Findings

### F1 — Shell spec changed, not listed in the plan

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: src/app/shell/shell.component.spec.ts:297
- **Detail**: The shell spec's "shows nothing on end-of-year-report" case would fail once the year-end
  report registers, so it was replaced by a positive case. A necessary consequence of Phase 2, but the plan's
  Changes Required does not name the file.
- **Fix**: None needed; mention it in the PR body.
- **Decision**: ACCEPTED — required by the planned wiring; no code change.
