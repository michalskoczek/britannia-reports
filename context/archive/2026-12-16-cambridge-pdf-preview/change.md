---
change_id: cambridge-pdf-preview
title: Live PDF preview in the Cambridge report, with a Generate PDF button that says why it is disabled
status: archived
created: 2026-12-16
updated: 2026-12-16
archived_at: 2026-12-16T17:46:37Z
---

## Notes

A teacher sees the Cambridge report as a PDF while typing (live preview, S-17's shared mechanism), and
"Generuj PDF" stays visible, disabled with the missing required fields named (roadmap S-20, FR-022, FR-023
amended 2026-12-16).

Issue: https://github.com/michalskoczek/britannia-reports/issues/107

Acceptance criteria (from the issue):

- A live PDF preview shows the same document as the download and survives empty fields
- "Generate PDF" is visible only when the PDF can be downloaded without errors
  (out of date: the PRD's FR-023, amended 2026-12-16, wins: the button is always visible, disabled while
  the PDF cannot be downloaded, and names the missing required fields)
- The generated PDF is visually identical to the one before the change
- Works on a phone (below 640 px), a tablet (640 to 1023 px) and a desktop (from 1024 px)
- Every new label exists in Polish and English

Guardrail: changes a report's PDF output path, so the PDF-fidelity check (`docs/pdf-fidelity-check.md`) runs.
Reuses the shared preview built by S-17 and used by S-18 and S-19; no second mechanism. Standing Cambridge
decisions stay: a score of 0 prints "-" (`GenerateTable.formatScore` unchanged); the five decision texts in
`src/app/shared/exams.ts` unchanged.

Owner's decisions at planning (2026-12-16):
- No preview while a CSV group is open (the group overview mockup has none): the column and the "Podgląd PDF"
  icon disappear when a group opens and come back when it closes. The single report gets the preview.
- A student skipped in a group keeps having no "Generuj PDF" (S-15 rule; a skip is a decision, not a missing
  field). FR-023 gets a dated note saying so.

Plan approved 2026-12-16.
After the last phase continue with `/task 107` from step 5.
