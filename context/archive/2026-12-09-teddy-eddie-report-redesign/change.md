---
change_id: teddy-eddie-report-redesign
title: Teddy Eddie report in the new layout with the roster student picker
status: archived
created: 2026-12-09
updated: 2026-12-10
archived_at: 2026-12-10T09:37:53Z
---

## Notes

A teacher writes a Teddy Eddie report in the new layout and picks the student from the roster.

- Issue: https://github.com/michalskoczek/britannia-reports/issues/86
- Roadmap: S-11 in `context/foundation/roadmap.md`. PRD v2: FR-017 (amended 2026-12-02), FR-019, FR-024.

Acceptance criteria (from the issue):

- [ ] A student can be picked from the roster; only the identity fields of this form are filled
- [ ] The generated PDF is visually identical to the one before the change
- [ ] Works on a phone (below 640 px), a tablet (640 to 1023 px) and a desktop (from 1024 px)
- [ ] Every new label exists in Polish and English

Guardrails: changes a report's PDF path → PDF-fidelity check (`docs/pdf-fidelity-check.md`).
Not touched: `firestore.rules`.

Scope limits: plan the desktop layout so a PDF preview column can be added later; do not build the
preview, do not change "Generate PDF" visibility and do not change the download button label
(`teddy-eddie-pdf-button-label`) — those belong to #104 (S-17) and #106 (S-19).

Plan approved 2026-12-09.

Follow-up: after this change no report uses `mat-table`, so the `.mat-mdc-row { height: 38px }`
`::ng-deep` blocks in the semester and year report SCSS have lost their stated reason. They are
global and outside this slice; remove them in a change of their own.

Follow-up: translation keys used only by the deleted tables (`wayInLevel`, `schoolPurpose`,
`withoutThisLine`, `selectStudentsClassToShowTable`, probably `studentAge`) are still in both
`pl.json` and `en.json`; remove them in a translation clean-up after checking every reader.

Decision 2026-12-10 (owner, after the implementation review): the required asterisks the old child
form showed on full name, age and date are not restored. They had no validators behind them, and the
year-end form (S-10) has none either. The plan's "the form has none today" was true for validators,
not for the markers; this note corrects it.

After the last phase continue with `/task 86` from step 5.
