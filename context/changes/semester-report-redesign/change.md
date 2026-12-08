---
change_id: semester-report-redesign
title: Semester report in the new layout
status: planned
created: 2026-12-08
updated: 2026-12-08
archived_at: null
---

## Notes

A teacher writes a semester report in the new layout on any device.

- Issue: https://github.com/michalskoczek/britannia-reports/issues/84 (rewritten 2026-12-08, title "Semester report: new layout").
- Roadmap: S-09 (after S-08 `report-form-components`). PRD: FR-014, FR-019, FR-011, FR-013. The roadmap rewrite is in PR #108; until it merges, `origin/develop` still carries the old S-09 text — follow the issue.
- Scope change 2026-12-08 (owner): the live PDF preview (FR-022) and the "Generate PDF" visibility rule (FR-023) moved to #104–#107 (S-17 to S-20), after the Cambridge CSV slices. Not built here. Plan the desktop layout so that a preview column can be added later.
- Mockup: `C:\dev\britannia-redesign-review\Raport Semestralny.dc.html` (read-only, never committed). The PRD wins over the mockups: no report history, no student archive, no step-by-step wizard.
- Form control names and values stay the same (PDFs and templates read them). Reuse the S-08 shared controls.

### Acceptance criteria (from the issue)

- [ ] The student picker and templates work as today
- [ ] The generated PDF is visually identical to the one before the change
- [ ] Works on a phone (below 640 px), a tablet (640 to 1023 px) and a desktop (from 1024 px)
- [ ] Every new label exists in Polish and English

Guardrail: changes a report's PDF output — run `docs/pdf-fidelity-check.md`.

### Status

- Plan approved 2026-12-08.
- After the last phase continue with `/task 84` from step 5.
- Branch: `feat/84-semester-report-redesign` (worktree `.claude/worktrees/84-semester-report-redesign-cec4b7`).
