---
change_id: year-pdf-preview
title: Live PDF preview in the year-end report, with Generate PDF always enabled
status: archived
created: 2026-12-16
updated: 2026-12-16
archived_at: 2026-12-16T13:01:47Z
---

## Notes

A teacher sees the year-end report as a PDF while typing, and "Generate PDF" stays visible; the year-end form has no required fields, so the button is always enabled (roadmap S-18, FR-022, FR-023 amended 2026-12-16).

Issue: https://github.com/michalskoczek/britannia-reports/issues/105

Acceptance criteria (from the issue):

- A live PDF preview shows the same document as the download and survives empty fields
- "Generate PDF" is visible only when the PDF can be downloaded without errors
  (out of date: the PRD's FR-023, amended 2026-12-16, wins: the button is always visible, disabled while
  the PDF cannot be downloaded, and names the missing required fields)
- The generated PDF is visually identical to the one before the change
- Works on a phone (below 640 px), a tablet (640 to 1023 px) and a desktop (from 1024 px)
- Every new label exists in Polish and English

Guardrail: changes a report's PDF output path, so the PDF-fidelity check (`docs/pdf-fidelity-check.md`) runs.
Reuses the shared preview built by S-17 (`context/archive/2026-12-16-semester-pdf-preview/`, PR #141); no second mechanism.

Owner's decisions at planning (2026-12-16):
- The year-end form has no required fields and every state downloads without errors, so "Generuj PDF" is always visible and enabled; no tooltip. FR-023's disabled state never occurs here.
- Reuse S-17's preview unchanged; empty fields keep printing as today.

Plan approved 2026-12-16.
After the last phase continue with `/task 105` from step 5.
