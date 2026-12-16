---
change_id: teddy-eddie-pdf-preview
title: Live PDF preview in the Teddy Eddie report, with a translated Generate PDF button
status: archived
created: 2026-12-16
updated: 2026-12-16
archived_at: 2026-12-16T16:05:20Z
---

## Notes

A teacher sees the Teddy Eddie report as a PDF while typing, and "Generate PDF" stays visible with the same
translated label as in the other reports (roadmap S-19, FR-017, FR-022, FR-023 amended 2026-12-16).

Issue: https://github.com/michalskoczek/britannia-reports/issues/106

Acceptance criteria (from the issue):

- A live PDF preview shows the same document as the download and survives empty fields
- "Generate PDF" is visible only when the PDF can be downloaded without errors
  (out of date: the PRD's FR-023, amended 2026-12-16, wins: the button is always visible, disabled while
  the PDF cannot be downloaded, and names the missing required fields)
- The download button has the same translated label as in the other reports, and the e2e locator changes in the same commit
- The generated PDF is visually identical to the one before the change
- Works on a phone (below 640 px), a tablet (640 to 1023 px) and a desktop (from 1024 px)
- Every new label exists in Polish and English

Guardrail: changes a report's PDF output path, so the PDF-fidelity check (`docs/pdf-fidelity-check.md`) runs.
Reuses the shared preview built by S-17 and used by S-18 (`context/archive/2026-12-16-semester-pdf-preview/`,
`context/archive/2026-12-16-year-pdf-preview/`); no second mechanism.

Absorbs `teddy-eddie-pdf-button-label` (moved here from S-11): the button passes `[translateKey]="'PDF'"`, a key
that exists in neither locale file, so it renders the literal `PDF`; `ButtonComponent` has no `<ng-content>`, so
the projected `downloadPDF` label is dropped. `test/e2e/teddy-eddie-download.spec.ts` finds the button by the
exact name `PDF` and changes in the same commit.

Owner's decisions at planning (2026-12-16):
- The Teddy Eddie form has no required fields and every state downloads without errors, so "Generuj PDF" is always
  visible and enabled; no tooltip. FR-023's disabled state never occurs here.
- The label fix is `[translateKey]="'downloadPDF'"` only; `ButtonComponent` gets no `<ng-content>`.
- `context/changes/teddy-eddie-pdf-button-label/` is removed in this change.

Plan approved 2026-12-16.
After the last phase continue with `/task 106` from step 5.
