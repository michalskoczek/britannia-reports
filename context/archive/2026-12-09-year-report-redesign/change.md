---
change_id: year-report-redesign
title: Year-end report in the new layout with the roster student picker
status: archived
created: 2026-12-09
updated: 2026-12-09
archived_at: 2026-12-09T12:51:52Z
---

## Notes

A teacher writes a year-end report in the new layout and picks the student from the roster.

- Issue: https://github.com/michalskoczek/britannia-reports/issues/85
- Roadmap: S-10 in `context/foundation/roadmap.md`. PRD v2: FR-015, FR-019, FR-024.

Acceptance criteria (from the issue):

- [ ] A student can be picked from the roster; only the identity fields of this form are filled
- [ ] The generated PDF is visually identical to the one before the change
- [ ] Works on a phone (below 640 px), a tablet (640 to 1023 px) and a desktop (from 1024 px)
- [ ] Every new label exists in Polish and English

Guardrails: changes a report's PDF output → PDF-fidelity check (`docs/pdf-fidelity-check.md`),
reference PDF captured against `49f9fd9` (Open Roadmap Question #2) before any change.
Not touched: `firestore.rules`.

Scope limits: plan the desktop layout so a PDF preview column can be added later (S-18, #105);
do not build the preview and do not change "Generate PDF" visibility (#104, #105).

Plan approved 2026-12-09.

After the last phase continue with `/task 85` from step 5.

Owner decision 2026-12-09 (implementation review F1): keep the path school years derived from
today's date; the PDF's year column changes from 1 September. Not changed here: the PDF file name
(`Raport końcowy 2025-26`) and the Teddy Eddie path.
