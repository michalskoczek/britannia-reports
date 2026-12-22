---
change_id: report-date-defaults-to-today
title: Report date is today when the teacher has not filled it in
status: archived
created: 2026-12-22
updated: 2026-12-22
archived_at: 2026-12-22T14:40:43Z
---

## Notes

Issue: https://github.com/michalskoczek/britannia-reports/issues/163 (roadmap S-26).

A report never prints 01.01.1970. A report date the teacher has not filled in is today's date, in the
form, the live preview and the downloaded PDF.

### Acceptance criteria

- A new report in each of the four types opens with today's date in its date field
- If the teacher clears the date, the preview and the PDF print today's date, not 1970
- The same holds for every student's PDF from a Cambridge CSV group whose file has no date
- A template saved without the teacher choosing a date does not store today's date, so applying it weeks
  later does not bring back an old date
- The prefilled date alone does not count as typed data: no unsaved-report prompt and no overwrite prompt
  when a template is applied
- A report with a filled-in date gives the same PDF as before the change
- A test covers the empty date for each report type

### Approval

Plan approved 2026-12-22 (owner's standing approval for #163). The same approval covers decisions,
manual checks done by the agent and the clear points; it does not cover merging, a new dependency or a
deploy. After the last phase continue with `/task 163` from step 5.

### Decisions (taken by the agent under that approval)

1. **A prefilled date is recognised by object identity, not by its value.** The form remembers the `Date`
   it put in. A template writes a new object and the date picker writes a new value, so both count as
   chosen, even when the day is today.
2. **Applying a template without a date puts today's date back**, instead of emptying the field. "Not
   filled in" then looks the same on a new report and after a template.
3. **A date the teacher clears stays empty in the form** and prints as today. Refilling it at once would
   make the "×" look broken.
4. **A group student without a date keeps an empty date field and prints today's date.** The first version
   showed today in the field. The review found that this contradicts the file's warning ("the fields were
   left empty") and that clicking today in the calendar did not settle it, so it was changed.
5. **"Shared settings" keeps an empty date field** when no student has a date: an empty shared field means
   "leave each student's own value".
6. **`docs/pdf-fidelity/reference/semestr-minimal.pdf` is replaced**: it recorded an empty date, so it held
   01.01.1970, which is the bug.

Known limits: a form left open past midnight keeps the day it was opened, which the field shows. The
calendar does not report a click on the day already selected, so a teacher who wants today's date stored
in a template clears the field first and then picks today.
