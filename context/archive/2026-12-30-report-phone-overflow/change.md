---
change_id: report-phone-overflow
title: Report page fits a phone with long student and template names
status: archived
created: 2026-12-30
updated: 2026-12-31
archived_at: 2026-12-31T07:02:11Z
---

## Notes

- Roadmap slice S-30, issue https://github.com/michalskoczek/britannia-reports/issues/183, PRD FR-019.
- Goal: on a phone (below 640 px) the report page never scrolls sideways, also with long student and template names. Tablet, desktop and the PDFs stay as they are.
- Out of scope: #182 (roster filter speed), #130 (clean-up).

Acceptance criteria of #183:

- [x] No sideways scroll at 360 and 390 px with a long student name and a long template name, in all four reports
- [x] The full name is still available to a screen reader

Plan approved 2026-12-30, with the e2e test. After the last phase continue with `/task 183` from step 5.

Local setup that worked for the browser check:

- The Firestore emulator needs a temp path without "ł": create `C:/temp/jdk-uds`, then start it from Bash with `JAVA_TOOL_OPTIONS=-Djdk.net.unixdomain.tmpdir=C:/temp/jdk-uds npx firebase emulators:start --only auth,firestore --project britannia-reports`.
- The e2e session file needs no manual sign-in: make it with `node test/e2e/ci-session.mjs`, with the emulators and `npm start` running (`E2E_SESSION_FILE` keeps a hand-made one safe).
- In the browser pane an overflow also widens `innerWidth`; compare `scrollWidth` with the width that was set.
