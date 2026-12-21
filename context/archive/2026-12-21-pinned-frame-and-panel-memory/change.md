---
change_id: pinned-frame-and-panel-memory
title: Pinned top bar, wider PDF preview and remembered panels
status: archived
created: 2026-12-21
updated: 2026-12-21
archived_at: 2026-12-21T10:51:56Z
---

## Notes

Roadmap slice S-21 (owner feedback 2026-12-21). The app's frame stays put and remembers how the
teacher left it: the top bar is pinned, the PDF preview is wider and starts closed, and the collapsed
or expanded report panel and preview survive a reload and a browser restart.

Issue: https://github.com/michalskoczek/britannia-reports/issues/150

Acceptance criteria (from the issue):

- [ ] The top bar stays pinned at the top on every page while the content scrolls (reports, students, templates)
- [ ] The PDF preview column is wider by 5% of the window width than today; the PDF itself does not change
- [ ] The PDF preview is closed by default (first visit, nothing stored yet)
- [ ] Whether the report-type panel (with the grade scale) is collapsed or expanded is kept in `localStorage`
      and restored after a reload or a browser restart
- [ ] Whether the PDF preview is open or closed is kept the same way
- [ ] Nothing sticky inside the shell (the nav, the preview) slides under the pinned top bar
- [ ] Works on a phone (below 640 px), a tablet (640 to 1023 px) and a desktop (from 1024 px)

Guardrails: neither ticked (no PDF output change, no `firestore.rules` change).

Constraints: only UI state goes to `localStorage`, never student data; a missing or unreadable value
falls back to the default. Known header problems (overlap at about 820 px, sideways scroll at 390 px)
are recorded separately; if pinning the bar makes them worse, say so in the PR. S-22 builds on the
pinned top bar.

Decisions 2026-12-21 (owner, while planning): preview column `clamp(340px, 40vw, 680px)` instead of the
issue's "5% wider"; the pinned bar keeps its 16 px place on a page-coloured strip; the nav starts from the
1500 px rule until the teacher toggles; one stored value per browser, not per teacher.

Plan approved 2026-12-21.

After the last phase continue with `/task 150` from step 5.
