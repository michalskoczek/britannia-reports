---
change_id: semester-pdf-preview
title: Live PDF preview in the semester report and Generate PDF only when it works
status: archived
created: 2026-12-16
updated: 2026-12-16
archived_at: 2026-12-16T10:03:58Z
---

## Notes

A teacher sees the semester report as a PDF while typing, and gets "Generate PDF" only when the download will work (roadmap S-17, FR-022, FR-023).

Issue: https://github.com/michalskoczek/britannia-reports/issues/104

Acceptance criteria (from the issue):

- A live PDF preview shows the same document as the download and survives empty fields
- "Generate PDF" is visible only when the PDF can be downloaded without errors
- The preview is one shared component that the year-end, Teddy Eddie and Cambridge reports can reuse
- The generated PDF is visually identical to the one before the change
- Works on a phone (below 640 px), a tablet (640 to 1023 px) and a desktop (from 1024 px)
- Every new label exists in Polish and English

Guardrail: changes a report's PDF output path, so the PDF-fidelity check (`docs/pdf-fidelity-check.md`) runs.
The preview runs on incomplete forms, so rendering must survive empty fields without changing the PDF of a complete form.
The PRD wins over the mockups where they differ (FR-023 is a known difference).
Reused by S-18 (year-end), S-19 (Teddy Eddie) and S-20 (Cambridge).

Owner's decisions at planning (2026-12-16):
- Preview drawn by the browser's own PDF viewer in an iframe; no PDF viewer library. Below 1024 px the PDF opens in a new tab.
- Empty optional fields keep printing as today (`null`, `01.01.1970`); cleaning that up is a separate change.
- FR-023 amended: "Generuj PDF" stays visible, looks disabled while the form is incomplete, and a tooltip says why.

Plan approved 2026-12-16.
After the last phase continue with `/task 104` from step 5.
