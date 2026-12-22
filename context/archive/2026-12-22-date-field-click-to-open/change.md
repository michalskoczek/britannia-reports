---
change_id: date-field-click-to-open
title: Date fields without a format hint that open the calendar on a click
status: archived
created: 2026-12-22
updated: 2026-12-22
archived_at: 2026-12-22T10:31:50Z
---

## Notes

Issue: https://github.com/michalskoczek/britannia-reports/issues/152 (roadmap S-23, owner feedback 2026-12-21).

Goal: date fields are simpler: no format hint under them, and clicking anywhere in the field opens the calendar, not only the calendar icon.

Acceptance criteria (from the issue):

- [ ] No date field shows the "DD.M.RRRR" hint (all four report forms, the Cambridge exam rows, the Cambridge group settings, the template editor)
- [ ] In every date field, clicking the text of the input opens the calendar; the icon still works
- [ ] Typing a date by hand still works where it works today
- [ ] Each date field was checked by hand in the browser (list them in the PR)
- [ ] The generated PDFs are unchanged: only the date control and the `hint` bindings change, not the form values the PDF reads

Guardrails: neither PDF output nor firestore.rules is ticked in the issue.
If the `DD.M.RRRR` translation key loses its last reader, add it to issue #130 instead of removing it here.

## Owner decisions, 2026-12-22 (planning)

- **No typing in date fields.** The calendar is the only way to set a date. This replaces the criterion "Typing a date by hand still works where it works today".
- **A clear button ("×") in the field** when it holds a date, because the date is optional everywhere and typing was the only way to empty it.
- **Fix the typed-date format in this PR.** Found while planning, on `develop` at aa3ae9f in the browser: the date adapter parses `MM/DD/YYYY`, so typed `05.03.2026` silently became `03.05.2026` and `30.01.2026` was rejected. Without typing no user can reach it any more; the format is still corrected, as its own commit.

Finding: `DD.M.RRRR` is not a key in `pl.json` or `en.json` (the pipe showed the raw text), so nothing goes to #130.

Plan approved 2026-12-22.
After the last phase continue with `/task 152` from step 5.

Browser check: the `emulators` entry in `.claude/launch.json` dies on this machine. Start them from Bash in the background with `JAVA_TOOL_OPTIONS=-Djdk.net.unixdomain.tmpdir=C:/temp/jdk-uds npx firebase emulators:start --only auth,firestore --project britannia-reports`.

## State after the last phase, 2026-12-22

Phase 1 is implemented; the owner confirmed the manual checks 1.6 to 1.8. Next: `/task 152` from step 5.

- **Outside the plan's letter:** an exam row's one-line layout follows the card's width (`@container`, 650 px) instead of the window's. The date column had to grow from 140 to 190 px, and with the PDF preview open the row already ran out of its card.
- **Checked in the browser during the phase:** all seven places at 390, 820 and 1280 px, in Polish and English (the template editor in Polish only), and at 1280 px with both side panels open.
- **For the PR body, left alone:** an empty date prints as "1.01.1970" in the PDF, as before this change; at 1024 px with both side panels open the form is so narrow (date field about 104 px) that the date does not fit.

## Checks and review, 2026-12-22

- The review found that Enter in a date field submitted the form (in the Cambridge group settings it wrote them to the group). Fixed: Enter and Alt+Down in the field now open the calendar. This replaces the plan's "the icon is the keyboard way in".
- Browser check: all seven places at 390, 820 and 1280 px, in Polish and English, no new console errors.
- Report: `reviews/impl-review.md`. Next: PR into `develop`, then the archive after the merge.
