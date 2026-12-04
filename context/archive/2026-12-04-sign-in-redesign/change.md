---
change_id: sign-in-redesign
title: New sign-in screen that works on any device
status: archived
created: 2026-12-04
updated: 2026-12-04
archived_at: 2026-12-04T12:40:09Z
---

## Notes

A teacher signs in on the new sign-in screen on any device (issue #82, roadmap S-07).

- Issue: https://github.com/michalskoczek/britannia-reports/issues/82
- Acceptance criteria:
  - The signed-out bar shows the logo and the PL/EN switch, without navigation or account menu
  - Access denied and a failed access check are shown as two different states
  - Works on a phone (below 640 px), a tablet (640 to 1023 px) and a desktop (from 1024 px)
  - Every new label exists in Polish and English
- Guardrails: neither the PDF output nor `firestore.rules` changes.
- PRD requirements: FR-001, FR-004, FR-018, FR-019.
- Mockup: `C:\dev\britannia-redesign-review\Logowanie.dc.html` (read-only, never committed).

Plan approved 2026-12-04.

After the last phase continue with `/task 82` from step 5.
