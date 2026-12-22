---
change_id: roster-report-choice
title: Choose which of the four reports to write from the student roster
status: archived
created: 2026-12-22
updated: 2026-12-22
archived_at: 2026-12-22T12:24:49Z
---

## Notes

Issue: https://github.com/michalskoczek/britannia-reports/issues/153 (roadmap S-24, owner feedback 2026-12-21).

Goal: "Write a report" on the student roster asks which report to write: it opens a menu with the four report types, and the chosen report opens with the student filled in.

Acceptance criteria (from the issue):

- [x] On the roster, "Write a report" opens a menu listing the semester, year-end, Teddy Eddie and Cambridge reports
- [x] Choosing one opens that report with the student filled in, as the semester report does today
- [x] The same choice is available from the row's actions sheet on a phone
- [x] The unsaved-report prompt still appears when an open report has typed data
- [x] The menu works with the keyboard and its items have accessible names
- [x] Works on a phone (below 640 px), a tablet (640 to 1023 px) and a desktop (from 1024 px)
- [x] Every new label exists in Polish and English

Guardrails: neither PDF output nor firestore.rules is ticked in the issue.

Plan approved 2026-12-22 (owner's standing approval for #153).
After the last phase continue with `/task 153` from step 5.

## Decisions made without asking, 2026-12-22

Under the owner's standing approval for this issue, which also replaces the planning questions, the manual gate and the clear points.

- **Order and names come from the report nav's registry** (semester, year-end, Cambridge, Teddy Eddie), not the order written in the issue, so both lists read the same.
- **Below 1024 px the choice is the existing report-type sheet**, opened after the actions sheet closes. The issue asks for a phone; a tablet uses the same actions sheet, so it gets the same.
- **`cambridge` in `en.json` becomes "Cambridge Report".** It held the Polish text and would have shown in the new menu. The report nav changes with it.
- **No new e2e spec.** Unit specs cover each piece and the whole path is checked in the browser.

## Browser check, 2026-12-22

Done by the agent in the built-in browser on local emulators, not by the owner.

- **1280 px:** each of the four reports opened from the menu with the student filled in. With the keyboard alone: Enter opens the menu on the first item, arrows move, Enter chooses, Escape closes and returns the focus to the row's button. Polish and English.
- **390 px (Polish):** each of the four reports opened from the actions sheet with the student filled in; Escape on the second sheet returns the focus to the row's button.
- **820 px (English):** the same sheets; the Cambridge report opened with the student filled in.
- **Unsaved prompt:** typing in the year-end report and going to Students asked first.
- **Console:** no new errors; the only ones came from the page load before the emulators were up.
- Found and fixed: the menu items used Material's default font and black instead of the app's.

## Review, 2026-12-22

- `reviews/impl-review.md`: approved, nothing blocking. Fixed: the PRD amendment under FR-013, two spec titles, the student's name and the returned focus in the roster specs. Left open: F5, with its reason there.
- `origin/develop` was merged in and all gates passed again.
- Next: the owner merges the PR into `develop`, then `/task 153` step 9 (archive).
