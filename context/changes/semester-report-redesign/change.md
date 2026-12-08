---
change_id: semester-report-redesign
title: Semester report in the new layout
status: impl_reviewed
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

- The collapsed context card says "student · class · period" without the template name: `TemplatePanelComponent` emits only the fields, not which template was applied, and the plan keeps the panel unchanged. (Superseded in Phase 5: the panel emits `appliedName` and the collapsed line shows it.)
- The book card sub-labels needed a second line on a card: `app-choice-cards` options gained an optional `hint` (a translate key), with a spec. Nothing else in the shared control changed.
- The book cards bind a component-local `bookChoice` control (outside `form`, so the partition is untouched); `onBookChoice` runs the old radio handler, writes `'1'` / `'2'` / `null` and marks `ownEducationMaterial` dirty, so the unsaved-report prompt still fires.
- `app-report-section`'s title now wraps instead of staying on one line: at 390 px "Examination recommendations" plus "optional" pushed the chevron off the screen.
- The root `::ng-deep .mat-mdc-radio-button .mdc-radio` block stays although this form has no radios left: the Cambridge and year-end forms still render them.
- After the owner's first manual check (owner-requested):
  - A row of choice cards gets 24 px below it, so the floating label of the next field does not touch the cards.
  - `app-rating` takes an optional `studentName`; the shown sentence reads it in place of the leading "X" (e.g. "Jaś posługuje się…"). Display only — the control keeps the "X" and `generatePDF` substitutes the name as before. The semester form passes the `name` control.
  - `app-report-section` shows its state as a flat tag right after the title ("✓ Uzupełnione" / "2 brak" / "opcja") instead of a leading circle icon and a meta text on the right: the circles read as radio buttons, a place to click.

### Adaptation (Phase 5, 2026-12-08)

- The strip's dropdowns are `app-select` with a new `appearance="plain"` input (a bare `mat-select`: value in bold with the arrow, no outline; its accessible name is `label`), with specs. The outlined default is unchanged. Chosen over a raw `mat-select` so the picker and panel keep going through the shared wrapper and their specs keep reaching it as `SelectComponent`.
- "Zapisz jako szablon" sits in the template column (right of the dropdown), not after "Okres" as in the desktop mockup: it belongs to the panel. Icon-only below 1024 px, as in the mobile mockup.
- The save dialog shows every save failure under the field (not only name failures); the panel no longer uses the snackbar for a failed save. `NAME_FAILURES` became unused and was removed.
- Removed translation keys that nothing renders any more: `templates.lead`, `templates.apply`, `students.picker.lead`. `templates.sectionTitle` is now "Szablon" / "Template"; `templates.empty`, `templates.listEmpty` and `students.picker.empty` were shortened or reworded so they no longer point at the old "Szablony" section.
- `app-report-context` uses `.context-card` / `.collapse-button`, not `.card` / `.collapse`: Bootstrap's global classes of those names changed its layout.
- Required identity controls for the toggle: `studentName` and `sex` (the only required ones of the four).
- After the owner's first look (owner-requested): "Okres" sits on a line of its own at every width; "Zapisz jako szablon" is an icon-only button with a `matTooltip` (and the same aria-label); from 1024 px the sex segment and the class select share a bottom edge (the segment is lifted by Material's 22 px subscript line).
- `app-report-section` shows its status tag only when one of its controls carries `Validators.required` (owner's call: "Uzupełnione" on a section of optional fields read as if they were filled in). The `optional` input, the "opcja" tag and `reportSection.optional` are gone; in the semester form only "Ocena opisowa" shows a tag. This changes the Phase 3 contract (`optional` input) and the Desired End State line about the status tag.
- Below 1024 px the context card's collapse button sits over the card's top right corner instead of in a column of its own, so the strip and the identity fields take the card's full width (owner: fields on a phone span the screen). The student column keeps 44 px clear of the button.

### Review fixes (2026-12-08, owner-approved)

After `/10x-impl-review` and `pr-reviewer` (nothing blocking), the owner chose to fix three findings before the PR:

- The template dropdown applies the template it already shows when it is picked again (the old "Zastosuj" button allowed that; `mat-select` emits no `selectionChange` for the selected option). `app-select` gained an `optionPicked` output, fired for every user pick; the panel binds it instead of `selectionChange`. Specs in both.
- `app-report-context` moves focus to the other button after collapsing or expanding, so keyboard focus no longer falls to `<body>`.
- The template name dialog cannot be closed with Escape or the backdrop while a save runs (`disableClose` for the duration), so a refusal always reaches the teacher.
- Tidy-ups from the same reviews: the unused `semesterForm.context` key removed; the picker's identity line names the class through the `classes` label key, as the collapsed line does (one English name for one class); two stale lines in `docs/design-language.md`.

### Re-plan (2026-12-08, owner-requested)

After the Phase 4 manual check the owner asked for the top of the report to match the mockup's context strip. A new Phase 5 "Context card as in the mockup" was added; the old Phase 5 (fidelity, e2e, docs) is now Phase 6. Owner decisions: the four identity fields go behind an "Edytuj dane ucznia" toggle (open while required fields are missing); the template panel becomes a dropdown with a save dialog, and deleting a template stays only on `/templates`.

### Phase 5 hand-off notes (2026-12-08)

Read before starting Phase 5 (worked out while reading the code, nothing built yet):

- Picker: the logic in `student-picker.component.ts` stays (`studentControl`, `pick()`, confirm, quick-add, hand-off); only markup and styles change. The quick-add form lives inside the picker, so in a three-column strip it would be one column wide: let the strip be a CSS grid and span the picker across all columns while the quick-add is open (`.strip:has(.student-picker-quick-add) app-student-picker { grid-column: 1 / -1 }`), no API change.
- Template panel: a `templateControl` (template id) bound to `app-select` with `(selectionChange)`; `applyTemplate` returns whether it emitted, so a dismissed confirmation or an empty template reverts the control (`emitEvent: false`) and only a real apply sets the applied id and emits `appliedName`. Save goes into a new `template-name-dialog` that receives a `save(name) => Promise<failureKey | null>` callback and stays open on a refusal; on success the panel notifies, reloads only after a failed list (existing rule), and marks the new template as applied. `remove()`, `deletingId` and the delete tests leave the panel; check that the `/templates` list does not depend on anything removed. `nameControl` and `onNameEnter` move into the dialog (Enter must not submit the report form).
- Specs to rework: `template-panel.component.spec.ts` (list, save, apply, delete blocks) and `student-picker.component.spec.ts` (DOM access only).
- The phase 4 SHA write-back in `plan.md` is uncommitted on purpose; it lands with the Phase 5 commit.
- Phase 3 manual row 3.3 (keyboard collapse/expand) is still open.

### Status

- Plan approved 2026-12-08.
- After the last phase continue with `/task 84` from step 5.
- Phase 6 committed in `298c73d` (2026-12-08). Its SHA write-back in `plan.md` is uncommitted on purpose: it lands with the epilogue. Row 6.2 (e2e in CI) stays open until CI runs on the PR — e2e passed locally (4/4 and the seed). Once it is green, flip 6.2, set `status: implemented` and run the epilogue commit.
- Branch: `feat/84-semester-report-redesign` (worktree `.claude/worktrees/84-semester-report-redesign-cec4b7`).
