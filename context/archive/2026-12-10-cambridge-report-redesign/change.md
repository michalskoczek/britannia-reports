---
change_id: cambridge-report-redesign
title: Cambridge report in the new layout with a decision proposed from the score
status: archived
created: 2026-12-10
updated: 2026-12-10
archived_at: 2026-12-10T13:52:07Z
---

## Notes

A teacher writes a Cambridge report in the new layout, and the decision is proposed from the score.

- **Plan approved 2026-12-10.**
- After the last phase continue with `/task 87` from step 5.
- Owner decisions 2026-12-10 (planning): a hand-changed decision stays when the score changes; the
  picker fills the full name and the class only; changing the exam type starts over (as the mockup,
  without asking); a score outside 0–100 gets no proposal.
- The roadmap flip of S-12 to `planning` is left in the working tree; it is committed with phase 1.

- Issue: https://github.com/michalskoczek/britannia-reports/issues/87 (roadmap S-12)
- Branch: `feat/87-cambridge-report-redesign`, PR into `develop`.

### Acceptance criteria (from the issue)

- [ ] A student can be picked from the roster; only the identity fields of this form are filled
- [ ] The decision is proposed from the score with thresholds 60, 70, 80 and 90; a boundary score belongs to the higher band; the teacher can change it
- [ ] The five decision texts the app already uses stay; an empty score gets no decision
- [ ] Choosing the exam type adds one test for each skill with today's date; "add test" also defaults to today
- [ ] The generated PDF is visually identical to the one before the change
- [ ] Works on a phone (below 640 px), a tablet (640 to 1023 px) and a desktop (from 1024 px)
- [ ] Every new label exists in Polish and English

Guardrail ticked: changes a report's PDF output → `docs/pdf-fidelity-check.md`.

### Constraints from the session brief

- The PRD wins over the mockups (`C:\dev\britannia-redesign-review`, read-only, never committed).
- Decision rule goes where S-15 (CSV import, `context/changes/cambridge-csv-import/`) can reuse it; do not change that folder.
- Plan the desktop layout so a PDF preview column can be added later (S-17/S-20); no preview, no change to "Generate PDF" visibility (#107).
