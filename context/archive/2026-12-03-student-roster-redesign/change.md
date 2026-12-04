---
change_id: student-roster-redesign
title: New top bar and student roster on desktop, tablet and phone
status: archived
created: 2026-12-03
updated: 2026-12-04
archived_at: 2026-12-04T10:22:31Z
---

## Notes

Issue: https://github.com/michalskoczek/britannia-reports/issues/81 (roadmap slice S-06).

Goal: a teacher moves between Reports, Students and Templates in the new top bar and manages the roster on any device.

Acceptance criteria:

- The top bar leads to Reports, Students and Templates, with the account menu and the PL/EN switch
- A teacher can add, view, edit and delete students as today
- An unsaved report is not lost silently when the teacher changes section
- Old screens still look right after the breakpoint change
- Works on a phone (below 640 px), a tablet (640 to 1023 px) and a desktop (from 1024 px)
- Every new label exists in Polish and English

Out of scope: student archive, report history, template editing (S-13), sign-in redesign (S-07), PDF output, `firestore.rules`. No new dependency without asking.

Mockups: `C:\dev\britannia-redesign-review` on the owner's machine (read-only, never committed). The PRD wins over them.

Plan approved 2026-12-03.

After the last phase continue with `/task 81` from step 5.

Session setup: branch `feat/81-student-roster-redesign`, PR into `develop`, never merged by the agent. Talk to the user in Polish. Staging only: never open or suggest a release to `master`.
