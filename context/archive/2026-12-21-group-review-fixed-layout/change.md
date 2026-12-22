---
change_id: group-review-fixed-layout
title: Cambridge group review with a fixed frame, PDF on the bottom bar, warnings that clear
status: archived
created: 2026-12-21
updated: 2026-12-22
archived_at: 2026-12-22T08:59:10Z
---

## Notes

Issue: https://github.com/michalskoczek/britannia-reports/issues/151 (roadmap S-22, PRD US-02, owner feedback 2026-12-21).

Goal: in the Cambridge group review only the student's form scrolls: the header, the student list and the bottom bar stay in place. The bottom bar holds the student's "Generate PDF", and warnings about unrecognised file values disappear once the teacher has filled the field in.

Acceptance criteria (from the issue):

- [ ] In the group review, the area with the shared settings and the student's form scrolls on its own; the group header ("Przegląd grupy"), the student list on the left and the bottom bar stay fixed
- [ ] The bottom bar ("Uczeń 2 z 2", previous/next, "Pomiń ucznia", "Zatwierdź i dalej") is pinned to the bottom of the screen
- [ ] The student's "Generate PDF" button sits on that bar, not as a separate floating button that covers it
- [ ] The box "Tych wartości z pliku nie rozpoznano…" lists only fields that are still empty; once every listed field is filled, the box is gone
- [ ] The red warning triangle next to a student in the list disappears when that student has no unfilled unrecognised fields left
- [ ] Works on a phone (below 640 px), a tablet (640 to 1023 px) and a desktop (from 1024 px)
- [ ] Every new label exists in Polish and English

Guardrails: neither PDF output nor firestore.rules is ticked in the issue.
Risk: the fixed areas must be measured against the pinned top bar from S-21 (`pinned-frame-and-panel-memory`).

Plan approved 2026-12-21.
After the last phase continue with `/task 151` from step 5.

Owner decision 2026-12-21 (after phase 1, for phase 2): set the shared settings apart from the student's part.
A: the shared-settings card gets a light blue surface, a blue left edge, a "applies to all N students" label and,
collapsed, a one-line summary of the group's values. B: a divider "Student's report: <name>" opens the student's part.
C: an "unapplied changes" note, and "Apply to all" turns primary, while the card differs from what was applied.
New labels in pl.json and en.json.

Also made in phase 2 at the owner's request on 2026-12-21. They are recorded here from the p2 commit (bd465db) and the
code comments, not from a separate note. D: while a group is open, the student's name and class open "Basic information"
and the report-context card is not drawn (the single report keeps it). E: a lower group header, with 40 px icon
buttons, a 36 px "Generate N PDFs" and the title and file name on one line. The header's content is unchanged.
