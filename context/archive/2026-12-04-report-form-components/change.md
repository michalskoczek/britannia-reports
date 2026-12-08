---
change_id: report-form-components
title: Shared report controls — choice cards, chips and rating replace long selects
status: archived
created: 2026-12-04
updated: 2026-12-08
archived_at: 2026-12-08T09:43:29Z
---

## Notes

Report forms get shared controls (choice cards, chips, rating) that replace long selects, so a teacher chooses faster.

- Issue: https://github.com/michalskoczek/britannia-reports/issues/83
- Roadmap: S-08 (enabling slice; consumers S-09, S-10, S-11, S-12). PRD: FR-014, FR-019.

### Acceptance criteria (from the issue)

- [ ] Choice cards, chips and the rating control exist as shared controls and work with the keyboard
- [ ] Form control names and values do not change
- [ ] The generated PDF is visually identical to the one before the change
- [ ] Works on a phone (below 640 px), a tablet (640 to 1023 px) and a desktop (from 1024 px)
- [ ] Every new label exists in Polish and English

Guardrail: the issue's area is Report forms / PDF — run `docs/pdf-fidelity-check.md`.

### Status

- Plan approved 2026-12-04.
- After the last phase continue with `/task 83` from step 5.
- Branch: `feat/83-report-form-components` (worktree `.claude/worktrees/83-report-form-components-84e47f`).
