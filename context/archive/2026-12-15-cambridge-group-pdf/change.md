---
change_id: cambridge-group-pdf
title: Download the PDFs of a whole Cambridge group in one action
status: archived
created: 2026-12-15
updated: 2026-12-15
archived_at: 2026-12-15T15:06:40Z
---

## Notes

A teacher downloads all PDFs of the reviewed group in one action (roadmap S-16, FR-026, part of US-02).

Issue: https://github.com/michalskoczek/britannia-reports/issues/91

Acceptance criteria (from the issue):

- PDFs are generated for every student who was not skipped, as one ZIP file or as separate files
- Progress is visible while the files are generated
- Each PDF is visually identical to one made from the same values in the Cambridge form
- Works on a phone (below 640 px), a tablet (640 to 1023 px) and a desktop (from 1024 px)
- Every new label exists in Polish and English

Guardrail: changes a report's PDF output path, so the PDF-fidelity check (`docs/pdf-fidelity-check.md`) runs.
Builds on S-15 (`context/archive/2026-11-07-cambridge-csv-import`): reuse its per-student PDF path, do not fork the PDF code.
A ZIP library is a new dependency and needs the owner's approval at planning.

Plan approved 2026-12-15.
After the last phase continue with `/task 91` from step 5.
