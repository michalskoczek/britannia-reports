<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Live PDF Preview Without a Flash

- **Plan**: context/changes/pdf-preview-without-flash/plan.md
- **Scope**: Phase 1 of 1
- **Date**: 2026-12-22
- **Verdict**: APPROVED
- **Findings**: 0 critical, 1 warning, 4 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | PASS |
| Safety & Quality | WARNING (F1, fixed) |
| Architecture | PASS |
| Pattern Consistency | PASS |
| Success Criteria | PASS |

Lint, types, build and unit tests (1112) were run again after the fixes. The screencast measurement was repeated
on the final code (`a32ee1b`, 0 wrong frames, see `change.md`), and E2E passed in CI on the same commit.

## Findings

### F1 — Dropping and adding a frame in one update moves the frame that stays

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/app/shared/components/pdf-preview/pdf-preview.component.ts, `append`
- **Detail**: With frames `[1 ready, 2 loading, 3 loading]`, the next render dropped 2 and added 4 before change
  detection ran. `@for` then moved iframe 3 in the DOM, which reloads it and restarts its wait. Hidden, so no
  flash, but on a slow computer steady typing could go longer without an update. Reproduced by a failing spec.
- **Fix**: Drop the stale frames at the start of `render()`, before the wait for pdfmake.
- **Decision**: FIXED, with a spec; in the browser with real PDFs 0 iframes moved.

### F2 — No spec checked the class that puts the new page on top

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: src/app/shared/components/pdf-preview/pdf-preview.component.spec.ts
- **Detail**: Without the `frame-visible` binding the specs stayed green.
- **Fix**: Assert the class in the swap spec.
- **Decision**: FIXED

### F3 — In Chrome, Tab can enter the replaced iframe for up to 250 ms

- **Severity**: 👁 OBSERVATION
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Plan Adherence
- **Location**: src/app/shared/components/pdf-preview/pdf-preview.component.html
- **Detail**: Measured in phase 1 (`change.md`): Chrome ignores `inert` there, and `tabindex="-1"` does not help.
  The acceptance criterion about the keyboard is met except for this moment.
- **Fix**: None known without dropping the 250 ms that prevents the flash. State it in the PR for the owner.
- **Decision**: PENDING, stated in the PR; the owner decides

### F4 — Focus inside the preview is lost when the page is replaced

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/app/shared/components/pdf-preview/pdf-preview.component.ts, `swapTo`
- **Detail**: A teacher who types and clicks into the preview within about a second loses the focus there. From the
  code, not measured.
- **Fix**: None; moving the focus by script could take it from the form. State it in the PR.
- **Decision**: ACCEPTED, stated in the PR

### F5 — A running render survives a definition that becomes `null`

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/app/shared/components/pdf-preview/pdf-preview.component.ts, constructor effect
- **Detail**: Older than this branch, and no report returns `null` while it is registered.
- **Fix**: None now.
- **Decision**: SKIPPED
