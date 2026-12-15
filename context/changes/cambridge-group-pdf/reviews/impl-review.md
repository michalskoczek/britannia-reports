<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Cambridge group PDFs in one action

- **Plan**: context/changes/cambridge-group-pdf/plan.md
- **Scope**: Phases 1–4 of 4 (full plan)
- **Date**: 2026-12-15
- **Verdict**: NEEDS ATTENTION (before triage) → APPROVED after the fixes below
- **Findings**: 0 critical, 6 warnings, 4 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | WARNING |
| Scope Discipline | WARNING |
| Safety & Quality | WARNING |
| Architecture | PASS |
| Pattern Consistency | WARNING |
| Success Criteria | WARNING |

## Findings

### F1 — Retry renders definitions pdfmake already changed

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/app/cambridge-report/group/cambridge-group-download/cambridge-group-download.component.ts:101,162
- **Detail**: Definitions are collected once when the dialog opens. pdfmake 0.3.9 writes defaults into the definition (`Printer.createPdfKitDocument`) and replaces nodes while it lays them out, so "Spróbuj ponownie" after a stop or failure re-rendered used objects; the output could differ from the single "Generuj PDF".
- **Fix**: The first run uses the definitions collected at opening; every later run calls `collectPdfs()` again. A spec checks that the second run gets a fresh object.
- **Decision**: FIXED

### F2 — PDF-fidelity check ticked but not recorded

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: context/changes/cambridge-group-pdf/plan.md (1.5)
- **Detail**: `docs/pdf-fidelity-check.md` §8 requires a recorded outcome; only a tick existed. pr-reviewer rated this Blocking.
- **Fix**: Ran the check again (base `c15ee18` vs `4625d0b`, all eight fixtures); content streams byte-identical. Recorded under Progress.
- **Decision**: FIXED

### F3 — Time per PDF ticked but not recorded

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: context/changes/cambridge-group-pdf/plan.md (3.5)
- **Detail**: The plan asks for desktop and 4× throttled numbers; none were written down.
- **Fix**: Desktop figure (~40 ms per PDF, 25 PDFs in ~1 s) recorded; throttled run not measured (no control in the pane), stated as such.
- **Decision**: FIXED (partly; throttled figure open)

### F4 — Dialog has no accessible name

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/app/cambridge-report/group/cambridge-group-overview/cambridge-group-overview.component.ts:108
- **Detail**: No `mat-dialog-title` and no `ariaLabelledBy`; `GradeScaleOpener` sets `ariaLabelledBy`.
- **Fix**: `ariaLabelledBy: 'cambridge-group-download-title'` in the open config.
- **Decision**: FIXED

### F5 — "Osobne pliki" saves N files from one click

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: cambridge-group-download.component.ts:216-218
- **Detail**: iOS Safari may keep only the first download per gesture; desktop Chrome asks once for "multiple downloads". Worked in the browser pane (25 files), not checked on a phone.
- **Fix**: Check on a real iPhone after deploy to staging; if it fails, offer only ZIP on iOS or one button per file.
- **Decision**: SKIPPED — needs a real device; listed in the PR body

### F6 — A throw while collecting surfaces from dialog.open()

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: cambridge-group-download.component.ts:101
- **Detail**: `collectPdfs()` runs in the dialog's field initializer; if `pdfDocument` throws for a student, the click handler throws and no failed state is shown. The form is restored by `finally`. The builder is the same one the single "Generuj PDF" uses, so the risk is the existing one.
- **Fix**: Catch in the dialog and start in the failed state.
- **Decision**: SKIPPED — listed in the PR body as Should fix

### F7 — Collect step moved from "Generuj" to dialog opening

- **Severity**: 🔍 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: cambridge-group-download.component.ts:101
- **Detail**: Plan line 231 says the collect runs on "Generuj". Reason (counts match the PDFs made) was only in a doc comment.
- **Fix**: Documented as a deviation under Progress.
- **Decision**: FIXED

### F8 — Unplanned additions: `translateParams` on app-button, `plural-form.ts`

- **Severity**: 🔍 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: src/app/shared/components/button/button.component.ts; src/app/helper/cambridge/group-pdf/plural-form.ts
- **Detail**: The button input is backward compatible. `pluralForm` repeats the 2–4 / 12–14 rule of `helper/cambridge/test-count-key.ts`.
- **Fix**: Merge the two plural helpers in clean-up issue #130.
- **Decision**: SKIPPED — deferred to #130

### F9 — Each collect leaves row subscriptions alive

- **Severity**: 🔍 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/app/cambridge-report/cambridge-report.component.ts:762
- **Detail**: `createExamTerm` subscribes with `takeUntilDestroyed`; rebuilt rows keep their subscriptions until the component is destroyed. Pre-existing on student switch; collecting multiplies it by the group size.
- **Fix**: Complete per-row subscriptions on removal if it ever matters.
- **Decision**: SKIPPED

### F10 — English "Generate 1 PDFs"

- **Severity**: 🔍 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/assets/i18n/en.json (`cambridgeGroup.download.open`, `start`)
- **Detail**: One-student group reads "Generate 1 PDFs".
- **Fix**: Plural keys as `title.confirm` uses.
- **Decision**: SKIPPED — listed in the PR body
