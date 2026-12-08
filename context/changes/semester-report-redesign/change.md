---
change_id: semester-report-redesign
title: Semester report in the new layout
status: implementing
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

### Adaptation (Phase 1, 2026-12-08, owner-approved)

The own-materials book radio leaves `ownEducationMaterial` at `null`, not `undefined`: a `mat-radio-button` without a `value` holds Material's default `null`. So `toStored` does not turn it into `true` and a template stores `null`. The plan's Critical Implementation Details and the Phase 1 contract said `undefined`; the characterization spec pins `null`, and the Phase 4 book cards write `null`. The PDF does not read this control. The component's comments and the older spec "stores the own-materials selection" still assume `undefined`; they are left as they are here.

"Before" PDFs for Phase 5: `C:\Users\Michał\Documents\Projects_Front_Github\br-before-pdfs-84` (captured from `d28e368`), instead of `../br-before-pdfs`, which from a worktree would land inside the main checkout.

### Adaptation (Phase 2, 2026-12-08, owner-requested)

The grade scale is not a button to a dialog on desktop: in the expanded side panel the table itself sits under the report types, always visible. Where the panel has no room for it — collapsed to icons (1024–1499 px by default) and below 1024 px — a button opens it in a `MatDialog`. The plan and Progress row 2.4 said "a dialog on desktop and a sheet on a phone"; there is no bottom sheet for the scale.

### Adaptation (Phase 4, 2026-12-08)

- The collapsed context card says "student · class · period" without the template name: `TemplatePanelComponent` emits only the fields, not which template was applied, and the plan keeps the panel unchanged.
- The book card sub-labels needed a second line on a card: `app-choice-cards` options gained an optional `hint` (a translate key), with a spec. Nothing else in the shared control changed.
- The book cards bind a component-local `bookChoice` control (outside `form`, so the partition is untouched); `onBookChoice` runs the old radio handler, writes `'1'` / `'2'` / `null` and marks `ownEducationMaterial` dirty, so the unsaved-report prompt still fires.
- `app-report-section`'s title now wraps instead of staying on one line: at 390 px "Examination recommendations" plus "optional" pushed the chevron off the screen.
- The root `::ng-deep .mat-mdc-radio-button .mdc-radio` block stays although this form has no radios left: the Cambridge and year-end forms still render them.
- After the owner's first manual check (owner-requested):
  - A row of choice cards gets 24 px below it, so the floating label of the next field does not touch the cards.
  - `app-rating` takes an optional `studentName`; the shown sentence reads it in place of the leading "X" (e.g. "Jaś posługuje się…"). Display only — the control keeps the "X" and `generatePDF` substitutes the name as before. The semester form passes the `name` control.
  - `app-report-section` shows its state as a flat tag right after the title ("✓ Uzupełnione" / "2 brak" / "opcja") instead of a leading circle icon and a meta text on the right: the circles read as radio buttons, a place to click.

### Re-plan (2026-12-08, owner-requested)

After the Phase 4 manual check the owner asked for the top of the report to match the mockup's context strip. A new Phase 5 "Context card as in the mockup" was added; the old Phase 5 (fidelity, e2e, docs) is now Phase 6. Owner decisions: the four identity fields go behind an "Edytuj dane ucznia" toggle (open while required fields are missing); the template panel becomes a dropdown with a save dialog, and deleting a template stays only on `/templates`.

### Status

- Plan approved 2026-12-08.
- After the last phase continue with `/task 84` from step 5.
- Branch: `feat/84-semester-report-redesign` (worktree `.claude/worktrees/84-semester-report-redesign-cec4b7`).
