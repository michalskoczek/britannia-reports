---
change_id: template-editing
title: Templates page where a teacher lists, edits and deletes own templates
status: archived
created: 2026-12-10
updated: 2026-12-10
archived_at: 2026-12-10T16:51:30Z
---

## Notes

A teacher finds, edits and deletes their own saved semester-report templates on a separate
Templates page (roadmap S-13).

- Issue: https://github.com/michalskoczek/britannia-reports/issues/88
- Acceptance criteria:
  - A teacher can edit a template, then save or discard the changes; unsaved changes are marked
  - Saving updates the same template and creates no copy
  - Only the owner can update a template; rules tests cover the owner and another teacher
  - A template never contains student identity or assessment
  - Works on a phone (below 640 px), a tablet (640 to 1023 px) and a desktop (from 1024 px)
  - Every new label exists in Polish and English
- Guardrail: changes `firestore.rules` — needs `npm run test:rules` and a rules-first deploy.
- Open: how renaming works, because a template is stored under its name today.
- Merges to `develop` (staging) only.

Plan approved 2026-12-10.

After the last phase continue with `/task 88` from step 5.
