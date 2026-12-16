<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Semester report PDF preview

- **Plan**: context/changes/semester-pdf-preview/plan.md
- **Scope**: All phases (3 of 3)
- **Date**: 2026-12-16
- **Verdict**: APPROVED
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

Plan adherence: every planned change is present and matches its intent. Benign additions:
`ariaDescribedBy` input on `app-button` (needed to reach the real `<button>`), roadmap status bookkeeping,
`preview.clear()` in the shell's destroy, and a sticky "Generuj PDF" inside the report column while the
preview column is shown (`:host-context(.shell--preview)`, so the report now knows one shell class name).

Success criteria: lint, `tsc --noEmit`, build and 965 unit tests green on 2026-12-16. Fidelity check
recorded under Progress. Browser check redone in this review at 390, 820, 1280 and 1440 px (panel
expanded), PL and EN: no problems; the new-tab preview below 1024 px could not be observed because the
pane blocks popups from automated clicks.

## Findings

### F1 — A stale `clear()` can wipe a newer report's registration

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/app/shell/pdf-preview.service.ts:25, src/app/semestr-report/semestr-report.component.ts:491
- **Detail**: `clear()` resets whatever is registered. Safe today (only the semester report registers, and
  `NgComponentOutlet` destroys the old view before creating the new one), but once S-18 to S-20 register
  too, any destroy that runs after the next registration leaves that report without a preview, and no
  test would catch it.
- **Fix**: `clear(source)` resets only when `source` is the one registered; the report passes its own
  signal; spec "a stale clear does not remove a newer registration". The shell's own `clear()` on
  destroy keeps resetting unconditionally.
- **Decision**: FIXED — `clear(source?)` in `pdf-preview.service.ts`, the semester report passes its signal, spec added.

### F2 — Below 1024 px a failed render leaves an empty tab, silently

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/app/shell/shell.component.ts:114
- **Detail**: pdfmake `open()` opens the window first, then renders; if rendering rejects, the blank tab
  stays and `.catch(() => undefined)` hides the error. Unreachable while `pdfDefinition` never throws
  (spec-covered).
- **Fix**: Leave as is for S-17; S-18 to S-20 must keep the "builder never throws" bar. Mention in the PR.
- **Decision**: ACCEPTED — unreachable while the builder never throws; listed in the PR body.

### F3 — Nothing ties `REQUIRED_FOR_PDF` to the form's validators

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/app/semestr-report/semestr-report.component.ts:152
- **Detail**: The list matches the nine required controls today. A validator added later without
  updating the list would give a disabled button with an empty tooltip. The spec "every required control
  is covered" was reported by the drift agent; verify it compares against `hasValidator(Validators.required)`.
- **Fix**: If the spec does not already derive the set from the validators, make it do so.
- **Decision**: DISMISSED — already covered: `semestr-report.component.spec.ts:307` derives the set from `hasValidator(Validators.required)`.

### F4 — Builder runs on every keystroke while the preview is collapsed

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/app/shared/components/pdf-preview/pdf-preview.component.ts:68
- **Detail**: The effect reads `definition()` before `collapsed()`. The rebuild is an object literal and
  cheap; the blob render itself is skipped while collapsed. Overlapping renders on pauses over 500 ms and
  one extra render on expand are of the same kind.
- **Fix**: Read `collapsed()` first. Low priority.
- **Decision**: SKIPPED — cheap rebuild; listed in the PR body.

### F5 — Plan text says seven required controls; there are nine

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: context/changes/semester-pdf-preview/plan.md (Current State Analysis)
- **Detail**: A mistake in the plan's description, not in the code.
- **Fix**: None needed.
- **Decision**: DISMISSED — plan wording only.

## Addendum: pr-reviewer (2026-12-16)

No Blocking findings. Fixed: pdfmake writes into the definition it renders, and the preview may render the
same cached definition twice (expand after collapse, second tap below 1024 px), so the renderer seam now
passes `structuredClone(definition)`; spec `pdf-preview-renderer.spec.ts` checks the definition is unchanged.
No report's definition holds functions, so cloning is safe. Left open with reasons in the PR body: FR-023 issue
wording vs. the amendment, non-Chromium tablets untested, FR-023 headline wording, keyboard users do not
see the tooltip, retired blob URLs revoked only on `load`.
