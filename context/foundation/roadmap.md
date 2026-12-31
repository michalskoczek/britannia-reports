---
project: "Britannia Reports"
version: 2
status: active
created: 2026-12-02
updated: 2026-12-31
prd_version: 2
main_goal: market-feedback
top_blocker: external
milestone_id: redesign-and-cambridge-import
milestone_seq: 2
milestone_status: open
---

# Roadmap: Britannia Reports

> Derived from `context/foundation/prd.md` (v2) + the v2 mockups + a codebase check on 2026-12-02.
> Edit-in-place; archive when superseded. The MVP roadmap is `context/foundation/archive/2026-12-02-roadmap-mvp.md`.
> Slices below are listed in dependency order. The "At a glance" table is the index.

## Milestone

**M-2: Redesign and Cambridge import** — Status: open

- **Intent:** teachers work in the new layout on any device, reuse templates in all four reports, and prepare Cambridge reports for a whole group from one file; the client can judge it on staging and decide about production.
- **Source materials:** `context/foundation/prd.md` (v2, amendments of 2026-12-02) and `context/changes/cambridge-csv-import/`.
- **Done when:** every F-NN and S-NN below is `done`, or `dropped` by the owner, and the client has made the production decision.
- **Scope anchors:** US-02, US-03, FR-019 to FR-028. The MVP requirements (US-01, FR-001 to FR-018) were covered by M-1 and must keep working.
  - MS-01: before any other work in this milestone, Angular and the packages it needs are upgraded to the newest Angular 21 (user request and decision, 2026-12-03).
  - MS-02: before S-10, Angular and the packages it needs are upgraded to the newest Angular 22 (user decision 2026-12-09).
  - MS-03: the owner's feedback of 2026-12-21 on staging (S-21 to S-24) is done before the production decision.
  - MS-04: a performance check with about 100 students and 100 templates (S-25) runs on staging before the production decision (owner request 2026-12-21).
  - MS-05: four more owner requests of 2026-12-22 (S-26 to S-29) are done before the performance check, so S-25 stays last and measures the final version.
  - MS-06: two phone problems found by the performance check (S-30, S-31) are done before the production decision and before the clean-up issue #130 (owner decision 2026-12-30). S-31 was dropped on 2026-12-31: the roster is fast enough (owner decision).

**Release rule.** Every slice merges to `develop` and stops on staging. Nothing goes to `master` until the client agrees. The client sees the result three times: after S-07, after S-14 and after S-16. The production decision comes after S-20, when the PDF preview is in (user decision 2026-12-08).

## Vision recap

Britannia Reports is a live web app in which signed-in teachers fill in a form and download a per-student PDF, with a student roster and templates for the trimester/semester report. The MVP proved the template idea on one report type, on desktop, in the old layout.

v2 extends the same idea: less typing per report. Every report type gets templates and a student picker, the teacher sees the PDF while typing, and Cambridge results come from a file instead of being retyped.

## North star

**S-09: Teacher writes a semester report in the new layout** — it is the most-used and largest form, so it shows the client earliest whether the new way of working is better. Its live PDF preview comes last, in S-17 (user decision 2026-12-08).

> "North star" here means the smallest end-to-end slice whose delivery would prove the main idea of the milestone. It comes as early as its prerequisites allow.

## At a glance

| ID   | Change ID                    | Outcome (user can …)                                                              | Prerequisites | PRD refs                              | Status   |
| ---- | ---------------------------- | --------------------------------------------------------------------------------- | ------------- | ------------------------------------- | -------- |
| F-03 | `angular-upgrade`            | (foundation) the app runs on the newest Angular 21 with matching dependencies      | —             | MS-01                                 | done        |
| S-06 | `student-roster-redesign`    | move between sections in the new top bar and manage the roster on any device      | F-03          | FR-005, FR-006, FR-007, FR-008, FR-018, FR-019 | done        |
| S-07 | `sign-in-redesign`           | sign in on the new screen on any device                                           | S-06          | FR-001, FR-004, FR-018, FR-019        | done        |
| S-08 | `report-form-components`     | (enabling) the shared report controls exist: choice cards, chips, rating          | S-06          | FR-014, FR-019                        | done |
| S-09 | `semester-report-redesign`   | write a semester report in the new layout                                         | S-08          | FR-014, FR-019                        | done |
| F-04 | `angular-22-upgrade`         | (foundation) the app runs on the newest Angular 22 with matching dependencies      | S-09          | MS-02                                 | done        |
| S-10 | `year-report-redesign`       | write a year-end report in the new layout with a picked student                   | S-09, F-04    | FR-015, FR-019, FR-024                | done        |
| S-11 | `teddy-eddie-report-redesign` | write a Teddy Eddie report in the new layout with a picked student                | S-09          | FR-017, FR-019, FR-024                | done |
| S-12 | `cambridge-report-redesign`  | write a Cambridge report in the new layout, with the decision proposed from the score | S-09      | FR-016, FR-019, FR-024, FR-027, FR-028 | done        |
| S-13 | `template-editing`           | manage and edit saved templates on their own page                                 | S-09          | US-03, FR-010, FR-012, FR-019, FR-020 | done        |
| S-14 | `templates-for-all-reports`  | use templates in the year-end, Teddy Eddie and Cambridge reports                  | S-10, S-11, S-12, S-13 | US-03, FR-021                | done        |
| S-15 | `cambridge-csv-import`       | upload a group's results and review every student                                 | S-12          | US-02, FR-019, FR-025, FR-027         | done |
| S-16 | `cambridge-group-pdf`        | download the whole group's PDFs in one action                                     | S-15          | US-02, FR-026                         | done |
| S-17 | `semester-pdf-preview`       | see the semester report's PDF while typing; "Generate PDF" only when it will work | S-16          | FR-022, FR-023                        | done        |
| S-18 | `year-pdf-preview`           | see the year-end report's PDF while typing; "Generate PDF" only when it will work | S-17          | FR-022, FR-023                        | done |
| S-19 | `teddy-eddie-pdf-preview`    | see the Teddy Eddie report's PDF while typing, with the same button label as elsewhere | S-17     | FR-017, FR-022, FR-023                | done |
| S-20 | `cambridge-pdf-preview`      | see the Cambridge report's PDF while typing; "Generate PDF" only when it will work | S-17         | FR-022, FR-023                        | done        |
| S-21 | `pinned-frame-and-panel-memory` | the top bar stays pinned, the PDF preview is wider and starts closed, and the panels remember their state | S-20 | owner feedback 2026-12-21 | done |
| S-22 | `group-review-fixed-layout` | in the group review only the form scrolls, the PDF button sits on the bottom bar, and warnings clear once fixed | S-21 | US-02, owner feedback 2026-12-21 | done |
| S-23 | `date-field-click-to-open` | date fields have no format hint and open the calendar on a click in the field | S-20 | owner feedback 2026-12-21 | done |
| S-24 | `roster-report-choice` | "Write a report" on the roster lets the teacher choose which of the four reports to write | S-20 | FR-024, owner feedback 2026-12-21 | done |
| S-26 | `report-date-defaults-to-today` | a report date that is not filled in is today's date, never 01.01.1970 | S-23 | owner request 2026-12-22 | done |
| S-27 | `pdf-preview-without-flash` | the live PDF preview updates without a flash | S-20 | owner request 2026-12-22 | done |
| S-28 | `mobile-layout-polish` | on a phone: even, small gaps between fields, full-width buttons, a round "Generate PDF" beside the report's name, and a group review with collapsible bars | S-22, S-23 | owner feedback 2026-12-22 | done |
| S-29 | `snackbar-redesign` | every outcome message shows at a glance whether it is a success, information, a warning or an error | S-28 | FR-018, FR-019, owner request 2026-12-22 | done |
| S-25 | `performance-check` | the owner knows, with numbers, how the app behaves with about 100 students, 100 templates and large CSV groups | S-24, S-26 to S-29 | owner request 2026-12-21 | done |
| S-30 | `report-phone-overflow` | on a phone the report page never scrolls sideways, also with long student and template names | S-25 | FR-019, found by S-25 | done |
| S-31 | `roster-filter-speed` | on a phone, search and class filter react within 200 ms on a roster of about 100 students | S-25 | FR-006, FR-019, found by S-25 | dropped |

## Streams

| Stream | Theme                 | Chain                                        | Note                                                             |
| ------ | --------------------- | -------------------------------------------- | ---------------------------------------------------------------- |
| A      | Frame and simple screens | `F-03` → `S-06` → `S-07`                  | First client demo.                                               |
| B      | Reports and templates | `S-08` → `S-09` → `F-04` → `S-10` → `S-11` → `S-12` → `S-13` → `S-14` | Starts from `S-06`. Second client demo. |
| C      | Cambridge group       | `S-15` → `S-16`                              | Joins Stream B at `S-12`. Third client demo. |
| D      | PDF preview           | `S-17` → `S-18` → `S-19` → `S-20`            | After `S-16` (user decision 2026-12-08). S-17 builds the shared preview. |
| E      | Owner feedback        | `S-21` → `S-22` → `S-23` → `S-24` → `S-26` → `S-27` → `S-28` → `S-29` → `S-25` → `S-30` → `S-31` | After `S-20` (owner feedback 2026-12-21 and 2026-12-22). `S-31` was dropped 2026-12-31, so the production decision follows `S-30`. |

The streams show reading order, not parallel work. The slices share styles, translations and report components, so they are built one after another, in the order of the table. Exception (owner decision 2026-12-22): two slices that change different code may run side by side, by the rules in `.claude/commands/orchestrate.md`.

## Baseline

What is already in place in the codebase as of 2026-12-02.

- **Frontend:** present — Angular 22 (20 until F-03, 2026-12-03; 21 until F-04, 2026-12-09) with three routes (`src/app/app.routes.ts`); report types are tabs in a registry, not routes. Leaving the shell drops an unsaved report. Breakpoints are 768/1200/1600, not the mockups' 640/1024/1500 (`src/assets/styles/utils/_breakpoints.scss`).
- **Backend / API:** absent by design — client-only app.
- **Data:** present — Firestore with per-teacher templates and students (`firestore.rules`); since S-13 the owner may update a template (FR-020), as long as `createdAt` is unchanged.
- **Auth:** present — Google sign-in, allowlist, route guards (`src/app/auth/`).
- **Deploy / infra:** present — CI gates, automatic deploys of `develop` to staging and `master` to production (`docs/PLAN-AUTOMATYZACJI.md`).
- **Observability:** absent — not required by the PRD.

## Foundations

Everything else the slices need is present, or enters with the first slice that uses it. S-08 is an enabling slice, not a foundation; its consumers are named.

### F-03: Angular upgrade — first item to build

- **Outcome:** (foundation) the app runs on the newest Angular 21 with matching dependencies; teachers see no difference.
- **Change ID:** `angular-upgrade`
- **PRD refs:** MS-01
- **Unlocks:** S-06 and, through it, every later slice, so the new screens are built once, on the new version.
- **Prerequisites:** —
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:** —
- **Risk:** it touches every screen at once. It comes first so that a regression cannot be confused with a redesign change. Reference PDFs must be captured before the first step.
- **Status:** done

### F-04: Angular 22 upgrade — before S-10

- **Outcome:** (foundation) the app runs on the newest Angular 22 with matching dependencies; teachers see no difference.
- **Change ID:** `angular-22-upgrade`
- **PRD refs:** MS-02
- **Unlocks:** S-10 and every later slice, so the remaining forms are built once, on the current version.
- **Prerequisites:** S-09
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:** —
- **Risk:** it touches every screen at once, and TypeScript moves to 6.0. It comes between slices so that a regression cannot be confused with a redesign change. Reference PDFs must be captured before the first step. Issue #114.
- **Status:** done

## Slices

### S-06: Roster in the new layout

- **Outcome:** user can move between Reports, Students and Templates in the new top bar and manage their roster on a phone, a tablet and a desktop.
- **Change ID:** `student-roster-redesign`
- **PRD refs:** FR-005, FR-006, FR-007, FR-008, FR-018, FR-019
- **Prerequisites:** F-03
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:**
  - What the Templates section shows before S-13. Proposed: the existing list with delete, without editing. — Owner: user. Block: no.
  - How to keep an unsaved report when the teacher changes section. — Owner: implementer, at planning. Block: no.
- **Risk:** it absorbs the top bar, the segment control and the new breakpoints because it is the first slice that needs them. The breakpoint change reaches old screens too, so they need a visual check. New labels break end-to-end tests that find controls by name.
- **Status:** done

### S-07: Sign-in in the new layout

- **Outcome:** user can sign in on the new screen, in Polish or English, on any device; the signed-out bar shows no navigation.
- **Change ID:** `sign-in-redesign`
- **PRD refs:** FR-001, FR-004, FR-018, FR-019
- **Prerequisites:** S-06
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:** —
- **Risk:** small, but every user passes through it. The access-denied and failed-check states must stay distinct. First client demo follows.
- **Status:** done

### S-08: Shared report controls

- **Outcome:** (enabling) choice cards, chips and the rating control exist as shared controls and replace the first long selects without changing any form value.
- **Change ID:** `report-form-components`
- **PRD refs:** FR-014, FR-019
- **Prerequisites:** S-06
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:** —
- **Risk:** an enabling slice is allowed only because it names its consumers: S-09, S-10, S-11 and S-12. It must not grow past the controls they need. Form control names and values stay the same, because PDFs and templates read them.
- **Status:** done

### S-09: Semester report in the new layout — north star

- **Outcome:** user can write a semester report in the new layout on any device.
- **Change ID:** `semester-report-redesign`
- **PRD refs:** FR-014, FR-019
- **Prerequisites:** S-08
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:** —
- **Risk:** the largest form; split it into phases when planning, not into more slices. The PDF must stay identical, so run the fidelity procedure. The desktop layout leaves room for the preview column of S-17 but does not build it.
- **Status:** done

### S-10: Year-end report in the new layout

- **Outcome:** user can write a year-end report in the new layout with a student picked from the roster.
- **Change ID:** `year-report-redesign`
- **PRD refs:** FR-015, FR-019, FR-024
- **Prerequisites:** S-09, F-04
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:** —
- **Risk:** this PDF was never compared across an earlier table conversion; resolved 2026-12-09, no difference (Open Roadmap Question #2).
- **Note:** fixes a bug live since S-05b (`84b6130`, 2026-07-30): choosing a second class threw NG01052 in the development-path table, because the rows were rebuilt without re-rendering the table. The class binding itself was fine. The path is no longer a table, and it starts from the chosen class, by hand and through the picker.
- **Note:** the path's school years now follow the date the report is written (first row = the current school year, from 1 September). Owner decision 2026-12-09; the PDF's year column changes with it. The file name (`Raport końcowy 2025-26`) and the Teddy Eddie path still use the fixed list.
- **Status:** done

### S-11: Teddy Eddie report in the new layout

- **Outcome:** user can write a Teddy Eddie report in the new layout with a student picked from the roster.
- **Change ID:** `teddy-eddie-report-redesign`
- **PRD refs:** FR-017, FR-019, FR-024
- **Prerequisites:** S-09
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:** —
- **Risk:** the PDF must stay identical; run the fidelity procedure. The download button label moved to S-19.
- **Status:** done

### S-12: Cambridge report in the new layout

- **Outcome:** user can write a Cambridge report in the new layout, with tests pre-added for the exam type and the decision proposed from the score.
- **Change ID:** `cambridge-report-redesign`
- **PRD refs:** FR-016, FR-019, FR-024, FR-027, FR-028
- **Prerequisites:** S-09
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:** —
- **Risk:** the decision texts are the five the app already uses, not the mockup's. The rule lives here because this form is the first to need it; S-15 reuses it.
- **Status:** done

### S-13: Templates page with editing

- **Outcome:** user can find, edit and delete their saved templates on a separate page, and save or discard changes.
- **Change ID:** `template-editing`
- **PRD refs:** US-03, FR-010, FR-012, FR-019, FR-020
- **Prerequisites:** S-09
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:**
  - How renaming works, given that a template is stored under its name today. — Owner: implementer, at planning. Block: no.
- **Risk:** the only slice that loosens access rules. It needs rules tests (owner allowed, other teacher denied) and the rules must reach an environment before the app that uses them.
- **Status:** done

### S-14: Templates for all reports

- **Outcome:** user can save, apply and edit templates for the year-end, Teddy Eddie and Cambridge reports.
- **Change ID:** `templates-for-all-reports`
- **PRD refs:** US-03, FR-021
- **Prerequisites:** S-10, S-11, S-12, S-13
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:**
  - Whether two report types may have templates with the same name. — Owner: implementer, at planning. Block: no.
- **Risk:** each form needs its own split into template, student and assessment fields, checked by tests as in the semester form; existing semester templates must keep working. Second client demo follows.
- **Status:** done

### S-15: Cambridge group from a CSV file

- **Outcome:** user can upload a group's results, set what is common once, and review, correct or skip each student.
- **Change ID:** `cambridge-csv-import`
- **PRD refs:** US-02, FR-019, FR-025, FR-027
- **Prerequisites:** S-12
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:**
  - ~~Whether the file's decision or the threshold wins when they differ.~~ Resolved 2026-12-14: the file's decision wins; an empty one with a score is proposed from the thresholds (PRD Open Question #6).
  - ~~Whether the app preselects a recommendation.~~ Resolved 2026-12-14: no, it comes from the file only (PRD Open Question #7).
  - ~~An unmarked part: a row with only a date, or no row.~~ Resolved 2026-12-14: a row with its date and no score or decision.
- **Risk:** the spreadsheet's class and course values do not match the app's lists; the import leaves unmatched fields empty and warns instead of guessing. Research and test files already exist in `context/changes/cambridge-csv-import/`.
- **Status:** done

### S-16: PDFs for the whole group

- **Outcome:** user can download PDFs for all students who were not skipped, as one ZIP file or as separate files.
- **Change ID:** `cambridge-group-pdf`
- **PRD refs:** US-02, FR-026
- **Prerequisites:** S-15
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:**
  - Which ZIP library to add; a new dependency needs approval. — Owner: user. Block: no, it is decided at planning.
- **Risk:** generating dozens of PDFs in the browser can be slow, especially on a phone. Third client demo follows; the production decision waits for S-20.
- **Status:** done

### S-17: Semester report PDF preview

- **Outcome:** user sees the semester report as a PDF while typing, and sees "Generate PDF" only when the download will work.
- **Change ID:** `semester-pdf-preview`
- **PRD refs:** FR-022, FR-023
- **Prerequisites:** S-16
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:** —
- **Risk:** builds the shared preview that S-18 to S-20 reuse. The preview runs on incomplete forms, so rendering must survive empty fields, and that work is the likeliest way to change a PDF by accident. Run the fidelity procedure. Moved to the end of the milestone by user decision 2026-12-08.
- **Status:** done

### S-18: Year-end report PDF preview

- **Outcome:** user sees the year-end report as a PDF while typing, and sees "Generate PDF" only when the download will work.
- **Change ID:** `year-pdf-preview`
- **PRD refs:** FR-022, FR-023
- **Prerequisites:** S-17
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:** —
- **Risk:** reuses the S-17 preview; run the fidelity procedure.
- **Status:** done

### S-19: Teddy Eddie report PDF preview

- **Outcome:** user sees the Teddy Eddie report as a PDF while typing, and sees "Generate PDF" only when the download will work. The download button has the same translated label as in the other reports.
- **Change ID:** `teddy-eddie-pdf-preview`
- **PRD refs:** FR-017, FR-022, FR-023
- **Prerequisites:** S-17
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:** —
- **Risk:** reuses the S-17 preview. It also fixes the download button label (the former `teddy-eddie-pdf-button-label`, absorbed into this change); the end-to-end test that looks for "PDF" changes in the same commit.
- **Status:** done

### S-20: Cambridge report PDF preview

- **Outcome:** user sees the Cambridge report as a PDF while typing, and sees "Generate PDF" only when the download will work.
- **Change ID:** `cambridge-pdf-preview`
- **PRD refs:** FR-022, FR-023
- **Prerequisites:** S-17
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:** —
- **Risk:** reuses the S-17 preview; run the fidelity procedure.
- **Status:** done

### S-21: Pinned frame and remembered panels

- **Outcome:** user keeps the top bar in view while scrolling, reads the PDF preview in a wider column that starts closed, and finds the report panel and the preview collapsed or expanded as they left them, after a reload or a browser restart.
- **Change ID:** `pinned-frame-and-panel-memory`
- **PRD refs:** owner feedback 2026-12-21 (#150)
- **Prerequisites:** S-20
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:** —
- **Risk:** first use of `localStorage` in the app: UI state only, never student data; a missing or broken value falls back to the default. The PDF does not change.
- **Status:** done

### S-22: Cambridge group review with a fixed frame

- **Outcome:** user scrolls only the student's form in the group review, generates the student's PDF from the pinned bottom bar, and sees file warnings disappear once the fields are filled in.
- **Change ID:** `group-review-fixed-layout`
- **PRD refs:** US-02, owner feedback 2026-12-21 (#151)
- **Prerequisites:** S-21
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:** whether clearing a filled field brings its warning back (expected: yes; decide in the plan).
- **Risk:** the fixed areas must be measured against the pinned top bar from S-21.
- **Status:** done

### S-23: Date fields that open on a click

- **Outcome:** user opens the calendar by clicking anywhere in a date field, clears the date with "×", and no longer sees a format hint under it. Typing a date was removed (owner decision 2026-12-22).
- **Change ID:** `date-field-click-to-open`
- **PRD refs:** owner feedback 2026-12-21 (#152)
- **Prerequisites:** S-20
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:** —
- **Risk:** touches every report template (the `hint` bindings), not the values the PDF reads; check every date field by hand.
- **Status:** done

### S-24: Choose the report from the roster

- **Outcome:** user picks which of the four reports to write from the roster's "Write a report", and that report opens with the student filled in.
- **Change ID:** `roster-report-choice`
- **PRD refs:** FR-024, owner feedback 2026-12-21 (#153)
- **Prerequisites:** S-20
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:** —
- **Risk:** `ReportStudentHandoffService` hands a student only to the semester report today.
- **Status:** done

### S-26: Report date defaults to today

- **Outcome:** user never gets 01.01.1970 on a report: a date that is not filled in is today's date in the form, the preview and the PDF.
- **Change ID:** `report-date-defaults-to-today`
- **PRD refs:** owner request 2026-12-22 (#163)
- **Prerequisites:** S-23
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:** —
- **Risk:** changes the PDF only for an empty date; run the fidelity procedure. A prefilled date must not end up in saved templates or trigger the unsaved prompt.
- **Status:** done

### S-27: PDF preview without a flash

- **Outcome:** user types with the preview open and the page changes without a blank flash.
- **Change ID:** `pdf-preview-without-flash`
- **PRD refs:** FR-022, owner request 2026-12-22 (#164)
- **Prerequisites:** S-20
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:** — (answered 2026-12-22: an update moves a scrolled preview back to the top, as before; the owner accepts it).
- **Risk:** two stacked iframes, tried in a Chrome prototype on 2026-12-22 (#164); the swap waits a fixed 500 ms after `load`, so a much slower computer may still flash.
- **Status:** done

### S-28: Phone layout polish

- **Outcome:** user on a phone fills in forms with the same small gap between fields everywhere, taps full-width buttons, generates the PDF from a round button beside the report's name, and in the group review collapses the top and bottom bars and scrolls the filters on one row.
- **Change ID:** `mobile-layout-polish`
- **PRD refs:** FR-019, owner feedback 2026-12-22 (#167)
- **Prerequisites:** S-22, S-23
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:** —
- **Risk:** the gap comes from the line Material reserves for field errors, so error messages must be checked after the change; the PDF button moves from the report forms to the shell's row, so the download needs a hand-over between them; phone only, tablet and desktop stay as they are.
- **Status:** done

### S-29: Redesigned messages

- **Outcome:** user sees every outcome message in one new look with four types (success, information, warning, error), each with an icon, a title, an optional description and a close button; errors stay until the user closes them.
- **Change ID:** `snackbar-redesign`
- **PRD refs:** FR-018, FR-019, owner request 2026-12-22 (#176)
- **Prerequisites:** S-28
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:** —
- **Risk:** the message must stay above the bottom navigation and fit at 360 px, against Material's own minimum width; the same failure texts are also shown inline and must still read well there; two e2e tests read the old texts.
- **Status:** done

### S-25: Performance check on staging

- **Outcome:** owner sees, in `docs/performance-check.md`, how fast the roster, templates, saving, PDFs, group PDFs and the pages are with about 100 students and 100 templates, against agreed targets, with an issue for each target not met.
- **Change ID:** `performance-check`
- **PRD refs:** owner request 2026-12-21 (#156)
- **Prerequisites:** S-24, S-26, S-27, S-28, S-29
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:** none; the owner confirmed the targets on 2026-12-28.
- **Risk:** fictional `PERF-` data on a staging test account only, removed at the end; the seed script uses the Firestore REST API, so there is no new dependency. The production decision followed this slice until S-30 and S-31 were added (2026-12-30).
- **Status:** done

### S-30: Report page fits a phone with long names

- **Outcome:** user on a phone chooses a student and a template with long names and the report page does not scroll sideways, in all four reports.
- **Change ID:** `report-phone-overflow`
- **PRD refs:** FR-019, found by S-25 (#183)
- **Prerequisites:** S-25
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:** the cause in #183 is a guess from the styles; confirm it first.
- **Risk:** the full name must stay available to a screen reader when it is shortened on screen; phone only, tablet and desktop stay as they are.
- **Status:** done

### S-31: Faster roster filters on a phone

- **Outcome:** user on a phone searches and filters a roster of about 100 students and the list reacts within 200 ms.
- **Change ID:** `roster-filter-speed`
- **PRD refs:** FR-006, FR-019, found by S-25 (#182)
- **Prerequisites:** S-25
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:** whether a real phone is over the limit too (measured 232 ms on Chrome's emulation), and the cause; check the phone, then profile, before changing anything.
- **Risk:** the miss is small, so a fix that makes the roster more complex may cost more than it gives; row actions and keyboard focus must work as before.
- **Status:** dropped (owner decision 2026-12-31: the roster is fast enough; the cause was not profiled and no real phone was measured)

## Backlog Handoff

| Roadmap ID | Change ID                     | Suggested issue title                                              | Ready for `/10x-plan` | Notes |
| ---------- | ----------------------------- | ------------------------------------------------------------------ | --------------------- | ----- |
| F-03       | `angular-upgrade`             | Upgrade Angular and its dependencies to the newest Angular 21       | yes                   | First. Run `/10x-plan angular-upgrade` |
| S-06       | `student-roster-redesign`     | New top bar and student roster on desktop, tablet and phone         | no                    | After F-03 |
| S-07       | `sign-in-redesign`            | New sign-in screen                                                  | no                    | After S-06; demo 1 |
| S-08       | `report-form-components`      | Shared report controls: choice cards, chips, rating                 | no                    | After S-06 |
| S-09       | `semester-report-redesign`    | Semester report: new layout                                         | no                    | After S-08; PDF check |
| F-04       | `angular-22-upgrade`          | Upgrade Angular and its dependencies to the newest Angular 22       | yes                   | After S-09; PDF check; #114 |
| S-10       | `year-report-redesign`        | Year-end report: new layout and student picker                      | no                    | After S-09; PDF check |
| S-11       | `teddy-eddie-report-redesign` | Teddy Eddie report: new layout and student picker                   | no                    | After S-09; PDF check |
| S-12       | `cambridge-report-redesign`   | Cambridge report: new layout and proposed decisions                 | no                    | After S-09; PDF check |
| S-13       | `template-editing`            | Templates page with editing                                         | no                    | After S-09; rules change |
| S-14       | `templates-for-all-reports`   | Templates for year-end, Teddy Eddie and Cambridge reports           | no                    | After S-10 to S-13; demo 2 |
| S-15       | `cambridge-csv-import`        | Cambridge: upload a CSV file and review the group                   | no                    | After S-12 |
| S-16       | `cambridge-group-pdf`         | Cambridge: download PDFs for the whole group                        | no                    | After S-15; demo 3 |
| S-17       | `semester-pdf-preview`        | Semester report: live PDF preview and "Generate PDF" visibility     | no                    | After S-16; PDF check; #104 |
| S-18       | `year-pdf-preview`            | Year-end report: live PDF preview and "Generate PDF" visibility     | no                    | After S-17; PDF check; #105 |
| S-19       | `teddy-eddie-pdf-preview`     | Teddy Eddie report: live PDF preview, "Generate PDF" visibility and button label | no      | After S-17; PDF check; #106 |
| S-20       | `cambridge-pdf-preview`       | Cambridge report: live PDF preview and "Generate PDF" visibility    | no                    | After S-17; PDF check; #107 |
| S-21       | `pinned-frame-and-panel-memory` | Pinned top bar, wider PDF preview and remembered panels         | no                    | After S-20; #150 |
| S-22       | `group-review-fixed-layout`   | Cambridge group review: fixed layout, PDF button on the bottom bar, warnings that clear | no | After S-21; #151 |
| S-23       | `date-field-click-to-open`    | Date fields: no format hint, click the field to open the calendar  | no                    | After S-22; #152 |
| S-24       | `roster-report-choice`        | Student roster: choose the report from Write a report             | no                    | After S-23; #153 |
| S-26       | `report-date-defaults-to-today` | Report date: today instead of 01.01.1970 when not filled in     | no                    | After S-24; PDF check; #163 |
| S-27       | `pdf-preview-without-flash`   | Live PDF preview: no flash when the form changes                  | no                    | After S-26; #164 |
| S-28       | `mobile-layout-polish`        | Phone layout: tighter forms, full-width buttons, round PDF button, collapsible group bars | no               | After S-27; #167 |
| S-29       | `snackbar-redesign`           | Snackbars: redesigned messages for success, information, warning and error | no         | After S-28; #176 |
| S-25       | `performance-check`           | Performance check with about 100 students and 100 templates       | no                    | After S-29; #156 |
| S-30       | `report-phone-overflow`       | Report page scrolls sideways on a phone with long student and template names | no         | After S-25; #183 |
| S-31       | `roster-filter-speed`         | Student roster: search and filters over 200 ms on a phone with 100 students | no          | Dropped 2026-12-31; #182 closed as not planned |

## Open Roadmap Questions

1. **GDPR baseline for minors' data.** Owner: school director. Block: nothing in this milestone; it gates any use beyond Britannia. Student data has been live since 2026-07-31: full name, display first name, sex and class, per teacher. Deleting a student is the only safeguard; there is no export, retention window or consent text. Carried from M-1 question #1 and PRD Open Question #2. The CSV import stores nothing, so it does not widen this.
2. **Resolved 2026-12-09: the year-end report's PDF fidelity is verified.** S-10 captured all eight fixtures at `49f9fd9` (before the table conversion), at `develop` `4f8279f` (before S-10) and after S-10, same machine, `pl-PL`, pdfmake 0.3.9. Every pair has equal size and differs only in the `CreationDate` digits and the trailer `/ID`, so the table conversion and S-10 left the PDF unchanged for the same form values and date. The capture pins today's date to 2026-06-12; on later dates the path's year column moves with the school year by owner decision (see S-10). Record: `context/changes/year-report-redesign/plan.md` (archived with the change), "PDF fidelity check". Carried from M-1 question #7.
3. **When teachers write semester reports.** Owner: user, with the client. Block: none; it matters only for the release date. PRD Open Question #5.
4. **Lists of courses and classes in the school's spreadsheet.** Owner: school director. Block: none. PRD Open Question #8.

## Parked

- **Faster roster filters on a phone (S-31, #182).** Search and class filter took up to 232 ms against a 200 ms limit in Chrome's phone emulation. Why parked: owner decision 2026-12-31, it is fast enough. If revived, check a real phone and profile first.
- **Ask before dropping a typed student form.** Leaving `/students` with the add/edit panel holding typed data (a header link, sign-out, or the row's "Write a report") drops it without a prompt; the unsaved prompt (`UnsavedReportService`) covers only report forms. Why parked: user decision 2026-12-04, after the S-06 implementation review (finding F4); S-06 scoped the prompt to reports. Revive by registering the panel's form with the same prompt.
- **Report history.** Why parked: user decision 2026-12-02, PRD §Non-Goals. A future idea; if revived, the preferred form is answers without names rather than stored PDFs.
- **Student archive.** Why parked: PRD §Non-Goals. A future idea that depends on report history.
- **Template sharing between teachers.** Why parked: PRD §Non-Goals.
- **PDF format alternatives (Word, HTML, plain text).** Why parked: PRD §Non-Goals.
- **Google Drive save alongside PDF download.** Why parked: PRD §Non-Goals.
- **Admin-editable form fields.** Why parked: PRD §Non-Goals.
- **Multi-tenant / multiple schools.** Why parked: PRD §Non-Goals.
- **Class entity and class management.** Why parked: PRD §Non-Goals.
- **Admin invite UI.** Why parked: FR-003; the developer seeds accounts.
- **Observability (logging, error tracking, analytics).** Why parked: not implied by any PRD requirement.
- **Lazy-loaded routes.** The four routes in `app.routes.ts` load their components eagerly; the official Angular best practices recommend `loadComponent`. Why parked: user decision 2026-12-09, while adding the official Angular AI resources; with four routes the gain is small. Revive when the bundle budget becomes a problem or a route grows heavy.

## Milestone History

- **M-1: MVP — templates and roster** (`mvp-templates-and-roster`) — closed 2026-12-02. Teachers sign in, keep a roster, and reuse templates in the trimester/semester report; all slices (F-01, F-02, S-01 to S-05b) are live. Full record: `context/foundation/archive/2026-12-02-roadmap-mvp.md`.

## Done

- **F-03: (foundation) the app runs on the newest Angular 21 with matching dependencies; teachers see no difference.** — Archived 2026-12-03 → `context/archive/2026-12-03-angular-upgrade/`. Lesson: —.
- **S-06: user can move between Reports, Students and Templates in the new top bar and manage their roster on a phone, a tablet and a desktop.** — Archived 2026-12-04 → `context/archive/2026-12-03-student-roster-redesign/`. Lesson: —.
- **S-07: user can sign in on the new screen, in Polish or English, on any device; the signed-out bar shows no navigation.** — Archived 2026-12-04 → `context/archive/2026-12-04-sign-in-redesign/`. Lesson: —.
- **S-08: (enabling) choice cards, chips and the rating control exist as shared controls and replace the first long selects without changing any form value.** — Archived 2026-12-08 → `context/archive/2026-12-04-report-form-components/`. Lesson: —.
- **S-09: user can write a semester report in the new layout on any device.** — Archived 2026-12-08 → `context/archive/2026-12-08-semester-report-redesign/`. Lesson: —.
- **F-04: (foundation) the app runs on the newest Angular 22 with matching dependencies; teachers see no difference.** — Archived 2026-12-09 → `context/archive/2026-12-09-angular-22-upgrade/`. Lesson: —.
- **S-10: user can write a year-end report in the new layout with a student picked from the roster.** — Archived 2026-12-09 → `context/archive/2026-12-09-year-report-redesign/`. Lesson: —.
- **S-11: user can write a Teddy Eddie report in the new layout with a student picked from the roster.** — Archived 2026-12-10 → `context/archive/2026-12-09-teddy-eddie-report-redesign/`. Lesson: —.
- **S-12: user can write a Cambridge report in the new layout, with tests pre-added for the exam type and the decision proposed from the score.** — Archived 2026-12-10 → `context/archive/2026-12-10-cambridge-report-redesign/`. Lesson: —.
- **S-13: user can find, edit and delete their saved templates on a separate page, and save or discard changes.** — Archived 2026-12-10 → `context/archive/2026-12-10-template-editing/`. Lesson: —.
- **S-14: user can save, apply and edit templates for the year-end, Teddy Eddie and Cambridge reports.** — Archived 2026-12-14 → `context/archive/2026-12-14-templates-for-all-reports/`. Lesson: —.
- **S-15: user can upload a group's results, set what is common once, and review, correct or skip each student.** — Archived 2026-12-15 → `context/archive/2026-11-07-cambridge-csv-import/`. Lesson: —.
- **S-16: user can download PDFs for all students who were not skipped, as one ZIP file or as separate files.** — Archived 2026-12-15 → `context/archive/2026-12-15-cambridge-group-pdf/`. Lesson: —.
- **S-17: user sees the semester report as a PDF while typing, and sees "Generate PDF" only when the download will work.** — Archived 2026-12-16 → `context/archive/2026-12-16-semester-pdf-preview/`. Lesson: —.
- **S-18: user sees the year-end report as a PDF while typing, and sees "Generate PDF" only when the download will work.** — Archived 2026-12-16 → `context/archive/2026-12-16-year-pdf-preview/`. Lesson: —.
- **S-19: user sees the Teddy Eddie report as a PDF while typing, and sees "Generate PDF" only when the download will work. The download button has the same translated label as in the other reports.** — Archived 2026-12-16 → `context/archive/2026-12-16-teddy-eddie-pdf-preview/`. Lesson: —.
- **S-20: user sees the Cambridge report as a PDF while typing, and sees "Generate PDF" only when the download will work.** — Archived 2026-12-16 → `context/archive/2026-12-16-cambridge-pdf-preview/`. Lesson: —.
- **S-21: user keeps the top bar in view while scrolling, reads the PDF preview in a wider column that starts closed, and finds the report panel and the preview collapsed or expanded as they left them, after a reload or a browser restart.** — Archived 2026-12-21 → `context/archive/2026-12-21-pinned-frame-and-panel-memory/`. Lesson: —.
- **S-22: user scrolls only the student's form in the group review, generates the student's PDF from the pinned bottom bar, and sees file warnings disappear once the fields are filled in.** — Archived 2026-12-22 → `context/archive/2026-12-21-group-review-fixed-layout/`. Lesson: —.
- **S-23: user opens the calendar by clicking anywhere in a date field, clears the date with "×", and no longer sees a format hint under it. Typing a date was removed (owner decision 2026-12-22).** — Archived 2026-12-22 → `context/archive/2026-12-22-date-field-click-to-open/`. Lesson: —.
- **S-24: user picks which of the four reports to write from the roster's "Write a report", and that report opens with the student filled in.** — Archived 2026-12-22 → `context/archive/2026-12-22-roster-report-choice/`. Lesson: —.
- **S-26: user never gets 01.01.1970 on a report: a date that is not filled in is today's date in the form, the preview and the PDF.** — Archived 2026-12-22 → `context/archive/2026-12-22-report-date-defaults-to-today/`. Lesson: —.
- **S-27: user types with the preview open and the page changes without a blank flash.** — Archived 2026-12-22 → `context/archive/2026-12-22-pdf-preview-without-flash/`. Lesson: —.
- **S-28: user on a phone fills in forms with the same small gap between fields everywhere, taps full-width buttons, generates the PDF from a round button beside the report's name, and in the group review collapses the top and bottom bars and scrolls the filters on one row.** — Archived 2026-12-22 → `context/archive/2026-12-22-mobile-layout-polish/`. Lesson: —.
- **S-29: user sees every outcome message in one new look with four types (success, information, warning, error), each with an icon, a title, an optional description and a close button; errors stay until the user closes them.** — Archived 2026-12-23 → `context/archive/2026-12-22-snackbar-redesign/`. Lesson: —.
- **S-25: owner sees, in `docs/performance-check.md`, how fast the roster, templates, saving, PDFs, group PDFs and the pages are with about 100 students and 100 templates, against agreed targets, with an issue for each target not met.** — Archived 2026-12-30 → `context/archive/2026-12-28-performance-check/`. Lesson: —.
- **S-30: user on a phone chooses a student and a template with long names and the report page does not scroll sideways, in all four reports.** — Archived 2026-12-31 → `context/archive/2026-12-30-report-phone-overflow/`. Lesson: —.
