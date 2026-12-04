# Student Roster Redesign: Plan Brief

> Full plan: `context/changes/student-roster-redesign/plan.md`

## What & Why

Roadmap slice S-06 (issue 81): a new top bar leading to Reports, Students and Templates, and the student roster in the new layout on phone, tablet and desktop. It is the first redesign slice, so it also brings the segment control and the new breakpoints.

## Starting Point

The header overlaps at 820 px and scrolls sideways at 390 px. There is no Templates screen. Leaving the reports, or switching the report type, silently drops a typed report.

## Desired End State

Three sections work at every width. Students can be searched, filtered, added, edited, deleted and sent to a semester report. A typed report is never dropped by a click in the app without a question.

## Key Decisions Made

| Decision | Choice | Source |
| --- | --- | --- |
| Templates before S-13 | List with delete | User |
| Unsaved report | Ask before leaving; state is not kept | User |
| Prompt covers | Section, report type, sign-out; not tab close | User |
| Old forms on a tablet | Two columns from 640 px | User |
| Roster filters | Search and class chips | User |
| "Write a report" | Opens the semester report with the student; PRD amended | User |
| Mobile navigation | Bottom bar, PDF button raised above it | User |
| "Unsaved" means | Typed or chosen by hand; a student or template inserted alone does not count | Plan |
| Student count | Only by the roster heading, to avoid a database read on every start | Plan |

## Scope

**In scope:** header, navigation, account menu, PL/EN segment, breakpoints, Templates list, unsaved report prompt, roster, hand-off to the semester report, documents.

**Out of scope:** archive, report history, template editing, sign-in redesign, remembering the language, PDF output, `firestore.rules`, new dependencies.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Breakpoints and shared controls | 640/1024 px, `app-segment`, two small services | Old forms are tight at 640 to 767 px |
| 2. Top bar and Templates | New header, bottom navigation, `/templates` | The PDF button and the navigation share a corner |
| 3. Unsaved report prompt | Guard, controlled report tabs, sign-out check | Asking twice, or Back leaving a wrong address |
| 4. Roster | New list, filters, form panel | The quick-add in the report shares the form |
| 5. Write a report, documents | Hand-off, PRD and conventions | Scope beyond the original PRD |

**Estimated effort:** about five sessions, one per phase.

## Open Risks & Assumptions

- The prompt also appears after a PDF was downloaded, because the app does not track downloads.
- No report component file changes, so the PDF capture procedure is not needed; the PR proves it with an empty diff.

## Success Criteria (Summary)

- Every acceptance criterion in issue 81 holds at 390, 820 and 1280 px, in Polish and English.
- Lint, types, build, unit and end-to-end tests are green.
