---
project: "Britannia Reports"
version: 2
status: draft
created: 2026-05-23
updated: 2026-12-15
context_type: brownfield
product_type: web-app
target_scale:
  users: small
  qps: low
  data_volume: small
timeline_budget:
  delivery_weeks: 3
  hard_deadline: null
  after_hours_only: true
---

# Britannia Reports — PRD

Brownfield change to an existing Angular web app: turn a stateless public PDF-form tool into a stateful multi-user product with accounts, a student database, reusable templates limited to one form type, and a role-shaped admin scaffold. Sections below describe the delta against the current system, not the full system.

> **Amended 2026-12-02 — v2 scope.** The MVP described here is live. This document now also carries the scope of the v2 redesign and the Cambridge CSV import, added as dated amendments next to the text they change; new requirements are FR-019 to FR-028. Wherever an MVP statement and a 2026-12-02 amendment disagree, the amendment wins. v2 is delivered to the staging environment first and reaches production only after the client accepts it.

## Current System Overview

**System purpose.** A web app that lets language-school teachers fill structured forms and download per-student end-of-period reports as PDF, replacing the prior workflow of writing each report by hand in MS Word.

**Key architecture.** Single-page Angular application, fully standalone — there is no `AppModule`; `src/main.ts` calls `bootstrapApplication(AppComponent, appConfig)` with providers in `src/app/app.config.ts`. Served over Firebase Hosting. No backend persistence layer for app data (auth, students, templates) at present. PDFs are produced client-side from form input; nothing is retained between sessions.

**Tech stack.** Angular 22.3, Angular Material + Angular CDK, ngx-translate v18 (Polish / English i18n; provider-based API — `provideTranslateService` / `provideTranslateHttpLoader`), Bootstrap 5, moment + `@angular/material-moment-adapter` (locale `pl-PL`, date display `DD.MM.YYYY`), pdfmake (PDF generation), TypeScript throughout.

**Deployment surface.** Firebase Hosting is live, not merely tooling on disk: `firebase.json` (`hosting.public` → `dist/browser`) and `.firebaserc` (project `britannia-reports`) are committed, and the app serves at https://britannia-reports.web.app. Deploys ship from the `master` branch (since 2026-11-07; earlier from `dev`). See `context/foundation/infrastructure.md` for the verified deploy story.

**Current user base.** Teachers at Britannia language school — a single-tenant deployment. There are no accounts today: the app is accessible to anyone who has the URL.

**Core functionality today.**
- Four form types: end-of-trimester/semester, end-of-school-year, post-Cambridge-exam, and Teddy Eddie format.
- Basic form validation — only what is required for the PDF to render without console errors.
- Bilingual UI (Polish / English) via ngx-translate, switchable on every screen.
- One-shot PDF download per submitted form — no archive, no in-app retrieval, no server-side retention.

## Problem Statement & Motivation

**The specific gap.** Teachers at Britannia generate per-student reports several times a year — at the end of each trimester / semester / school year, after Cambridge exams, and for Teddy Eddie classes. The existing app removed the worst pain (no more writing reports in MS Word), but teachers still retype approximately 80% of the same phrasing across students and across classes. The bottleneck is no longer the PDF tool — it is the repetitive typing.

**Why now / the insight.** Templates per teacher are the real lever. They convert the tool from a one-shot form into a workflow: a teacher invests once in writing the reusable phrasing for their cohort, then each subsequent report consists only of the per-student delta. Two compounding pieces sit on top of templates — director-side oversight and configurable form content — that together remove the developer from the loop for both distribution and content changes; however, those are deliberately deferred (see `## Non-Goals`) so the MVP can prove the template lever in a tight delivery window.

**Current workaround and its cost.** Teachers re-enter boilerplate phrasing manually for every report; they can be a substantial fraction of every end-of-period reporting window. The director has no central view of completed reports — distribution today happens out-of-band (email, ad-hoc shared folders) and the director cannot see which reports have been produced. Any wording change to a form field requires a developer ticket and a redeploy, even when the change is purely cosmetic.

## User & Persona

**Primary persona — Teacher at Britannia language school.**

A teacher who generates per-student reports at the end of each reporting period. Existing user of the current system; their experience changes materially after this change. Before: anonymous, public URL, hand-fills the form, downloads a PDF, distributes manually. After: signs in with a Google account, picks a student from their own roster (or creates one), optionally applies a template that pre-fills the boilerplate, edits only the per-student delta, downloads the PDF.

**Secondary persona — School director (administrator).**

A new role introduced by this change. Before: not a user of the current app at all — oversight happens out-of-band. After: signs in with a Google account; the role infrastructure is scaffolded but the director's MVP-visible behavior is limited (see `## Access Control Changes` and `## Scope of Change`). The capabilities that would distinguish the director from a teacher in the day-to-day (admin invite UI, central report view, configurable form fields) are deferred — see `## Non-Goals`.

## Success Criteria

### Primary

- A teacher with a pre-seeded Google identity completes the end-to-end MVP flow without developer involvement after the one-time seed step: signs in, adds a student, creates a trimester/semester template, opens a new trimester/semester report, picks the student, applies the template, edits the per-student delta, and downloads the PDF.

### Secondary

- After the first end-of-period reporting cycle that uses templates, a teacher self-reports spending **less than 50% of the time** they previously spent on a typical trimester/semester report. This is a self-reported measure, not instrumented.

### Guardrails

- **PDF output fidelity preserved.** All four existing form types (trimester/semester, end-of-school-year, Cambridge, Teddy Eddie) continue to produce PDFs that a reader would consider visually equivalent to today's output. Templates layered onto the trimester/semester form must not subtly alter the rendered PDF for fields the template did not touch.
- **Bilingual UI preserved and extended.** Polish / English switching continues to work across the four existing form types and is extended (with translations shipped from day one) to every new surface: sign-in, student management, template management.
- **Three non-templated form types unchanged — behaviourally and visually.** End-of-school-year, Cambridge, and Teddy Eddie forms behave *and look* exactly as today — fields, validation, layout, on-screen presentation (colours, component styling, table styling), and PDF output. "Unchanged" here is a visual guardrail as well as a behavioural one: an incidental restyle counts as a regression, not as polish.
  - **One carve-out, added 2026-07-27.** The end-of-school-year and Cambridge forms are exempt from the *on-screen* half of this guardrail for exactly one deliberate change: the design refresh in roadmap slice `S-05` — split on 2026-07-27 into `S-05a` (`report-design-language`, extraction) and `S-05b` (`report-design-refresh`, application), which together bring them onto the Teddy Eddie form's visual language. Everything else stays in force for them — fields, validation, and PDF output are untouched, and no other visual change is licensed. The Teddy Eddie form is the reference design and stays under the full guardrail, visual half included.
  - **Amended 2026-12-02 (v2) — the on-screen half is lifted for all four forms; the PDF half is not.** The redesign changes the layout and controls of every report form, Teddy Eddie included (FR-019, FR-022 to FR-024, FR-028). What each form collects and the PDF it produces stay as they are. The PDF fidelity guardrail above remains in force without exceptions, and any change to a PDF definition runs `docs/pdf-fidelity-check.md`.

## User Stories

### US-01: Teacher applies a template to a trimester/semester report

- **Given** a signed-in teacher with at least one trimester/semester template saved and at least one student in their roster
- **When** they start a new trimester/semester report, pick the student from the roster, and apply the template
- **Then** the form is pre-filled with the template's content for the boilerplate fields and the student's identifying information for the student-identity fields, leaving only the per-student delta for the teacher to type before generating the PDF

**Before this change**, the same teacher would have opened the trimester/semester form on a public URL, typed every field including the boilerplate and student name from scratch, and downloaded the PDF. There was no roster, no template, and no account.

#### Acceptance Criteria

- Applying a template populates all template-controlled (boilerplate) fields. If any of those fields already contain content at the moment of apply, the teacher is shown a confirmation prompt before the overwrite.
- An empty template (saved with no fields filled) applies as a no-op.
- The pre-filled form remains fully editable — any field can be changed after the template is applied.
- The student picker populates student-identity fields (name, free-text class label — but see FR-005's 2026-07-31 amendment: there are four such fields and `class` is a select). Template apply never writes to those fields; they are owned by the picker.
- Polish / English switching continues to function on the trimester/semester form after the template is applied.
- The generated PDF for a templated report is visually equivalent to a PDF produced by typing the same field values manually.

### US-02: Teacher prepares Cambridge reports for a whole group from a CSV file

Added 2026-12-02.

- **Given** a signed-in teacher with a CSV file exported from the school's results spreadsheet
- **When** they upload the file, review the students one by one and correct what needs correcting
- **Then** they download the group's PDFs in one action, without retyping any result

#### Acceptance Criteria

- The teacher never maps columns or picks a separator; all three export variants are recognised from the file itself.
- A value that matches no option is left empty and listed as a warning with its original text; it never rejects the file or the student.
- A part that has not been marked yet stays empty and is never treated as 0%.
- A student can be skipped and restored; a skipped student gets no PDF.
- The PDF for an imported student is visually equivalent to one produced by typing the same values into the Cambridge form.

### US-03: Teacher corrects an existing template

Added 2026-12-02.

- **Given** a signed-in teacher with a saved template
- **When** they open it on the templates page and change its content
- **Then** they can save or discard the change, and unsaved changes are visibly marked

#### Acceptance Criteria

- Saving updates the same template; no copy is created.
- A template still contains no student-identity data and no per-student assessment.
- No other teacher can read or change the template.

## Scope of Change

Each item below is tagged `[new]`, `[modified]`, `[preserved]`, or `[removed]`. FR-NNN identifiers are kept as load-bearing anchors so user stories, acceptance criteria, and downstream planning can refer to them precisely. Where the shaping session ran a Socratic challenge against an item, the resulting counter-argument and resolution are quoted underneath.

### Authentication & Identity

- [new] **FR-001** — Teacher can sign in with a Google identity. Priority: must-have.
  > Socrates: No counter-argument; stands as written.
- [new] **FR-002** — Director can sign in with a Google identity. Priority: must-have.
  > Socrates: Counter-argument considered: "Director has no MVP-specific capability worth gating; the only MVP-visible behavior is sign-in." Resolution: kept; the role infrastructure is scaffolded in MVP so v2 admin features land without a role-system retrofit.
- [new] **FR-003** — Developer seeds teacher Google account identifiers into the backing store; there is no in-app invite UI in MVP. Priority: must-have.
  > Socrates: Counter-argument considered: "Every onboarding requires a developer; that's a dev-time tax for v1." Resolution: kept; MVP tax accepted as a deliberate scope cut; admin invite UI is an explicit v2 follow-up.
- [new] **FR-004** — Unauthenticated visitor is redirected to a sign-in page and cannot reach any form. Priority: must-have.
  > Socrates: Counter-argument considered: "No fallback if the identity provider is down — today's public URL has zero auth dependency." Resolution: kept; the integrity gains from gating (per-teacher state, template scoping, director oversight) outweigh the new dependency on the identity provider's availability.

### Student management

- [new] **FR-005** — Teacher can add a student with minimal information: name and a free-text class label. Priority: must-have.
  > Socrates: No counter-argument; stands as written. "Class" is a free-text field on student, not a separate entity (see `## Non-Goals`).
  > **Amended 2026-07-31 by `S-03` (`student-roster`) — what actually ships stores four fields, and `class` is not free text.** A student record is `studentName` (the full name), `name` (the display first name substituted into PDF prose — the report form labels it "Imię ucznia do wyświetlenia w tekście (np. Jaś)"), `sex`, and `class`. Two departures, both deliberate:
  > - **`sex` is stored.** It is `Validators.required` on the trimester/semester form and selects the gendered wording `Uczeń` / `Uczennica` in the generated PDF. A roster omitting it would leave FR-013's picker filling two of the four student-identity controls, and the teacher re-picking sex for every single report — the retyping this whole change exists to remove.
  > - **`class` is a closed select, not free text.** The report form already binds `class` to a thirteen-value option list (`src/app/shared/select-values.ts`), so a free-text label pre-filled by FR-013 would be a value outside that list. The roster reuses the same constant; the letter of this FR was traded for a working pre-fill.
  >
  > The four stored fields are exactly the four student-identity controls FR-013 pre-fills, and a spec asserts that equality (`src/app/students/student-domain.spec.ts`), so the two cannot drift. See `## Non-Goals` → "No over-detailed student or teacher records" for the matching amendment, and `context/foundation/archive/2026-12-02-roadmap-mvp.md` → S-03 Outcome for the full record.
- [new] **FR-006** — Teacher can view a list of their own students. Priority: must-have.
  > Socrates: No counter-argument; stands as written.
  > **Amended 2026-12-04 by `S-06` (`student-roster-redesign`) — the list can be searched and filtered by class.** A search field matches the full name and the display first name, ignoring case and Polish diacritics. Class chips show "all" plus only the classes present on the roster, each with a count. Both run on the list already loaded, so they cost no Firestore read. "No student matches" is shown apart from "no students yet".
- [new] **FR-007** — Teacher can edit a student's information. Priority: must-have.
  > Socrates: No counter-argument; stands as written.
- [new] **FR-008** — Teacher can delete a student. Priority: must-have.
  > Socrates: No counter-argument; stands as written.

### Templates (trimester/semester form only in MVP; all four report types in v2)

- [new] **FR-009** — Teacher can save a filled-out trimester/semester form as a named template. Priority: must-have.
  > Socrates: No counter-argument; stands as written.
- [new] **FR-010** — Teacher can list their own templates. Priority: must-have.
  > Socrates: No counter-argument; stands as written.
- [new] **FR-011** — Teacher can apply a template to a new trimester/semester report; the form pre-fills from the template's content. Apply replaces all non-student template-controlled fields; if any of those fields are non-empty at the moment of apply, the teacher is shown a confirmation prompt ("Replace existing content from template?") before the overwrite. Student-identity fields (name, free-text class label) are never touched by template apply — those come from the student picker (FR-013). Priority: must-have.
  > Socrates: Counter-argument considered: "Apply-after-edit conflict policy is non-trivial and the wrong choice will frustrate users in week one." Resolution: revised; explicit conflict policy now baked into the FR — overwrite with confirmation when fields are non-empty, student-identity fields out of template domain.
- [new] **FR-012** — Teacher can delete a template. Priority: must-have.
  > Socrates: Counter-argument considered: "Templates may have been used by historical reports — deletion loses provenance." Resolution: kept; no report history is stored (see `## Non-Goals`), so template deletion is provenance-safe.
- [new] **FR-020** — Teacher can edit their own saved template on a separate templates page, then save or discard the changes; unsaved changes are marked. Added 2026-12-02. Priority: must-have.
  > Replaces the MVP's write-once rule (see `## Non-Goals`). The access rules deny template updates to everyone today, so they change with this FR: the owner, and only the owner, may update.
- [new] **FR-021** — Teacher can save, list, apply, edit and delete templates for all four report types. Added 2026-12-02. Priority: must-have.
  > FR-011's policy applies to every type: confirmation before overwriting non-empty fields, and no student-identity or per-student assessment fields in a template.

### Report generation

- [new] **FR-013** — Teacher can pick a student from their roster when starting a trimester/semester report; the student-identity fields (name, free-text class label — amended 2026-07-31: four fields, `class` a select; see FR-005) pre-fill from the picked student. The picker owns student-identity fields; templates (FR-011) own boilerplate fields — disjoint domains. Usual flow is picker-first then template, but the order is not enforced. Priority: must-have.
  > Socrates: Counter-argument considered: "Picker overlaps with template-apply — two pre-fill mechanisms hitting the same form risk order-dependent confusion." Resolution: revised; explicit disjoint-domain rule now baked into the FR — picker → student fields, template → boilerplate, no field overlap.
  > **Amended 2026-12-04 by `S-06` (`student-roster-redesign`) — a report can also be started from the roster.** Each student on the roster has a "Write a report" action. It opens the trimester/semester report with that student already picked, through the picker's ordinary pick, so only the four identity fields are filled and every other field stays empty. The student is handed over in memory, not in the address: a reload does not repeat it, and a student no longer on the roster is ignored. The disjoint-domain rule above is unchanged.
  > **Amended 2026-12-22 (S-24, owner feedback 2026-12-21, #153):** "Write a report" on the roster now asks which of the four reports to write (FR-024). The chosen report opens with that student already picked, through its ordinary picker, so only the identity fields that form has are written.
  > **Amended 2026-08-03 by `S-04` (`student-picker-in-report`) — the picker still writes only the four identity fields, and a separate rule rewrites six assessment fields whenever `sex` changes.** The disjoint-domain rule above holds exactly as written: `applyStudentIdentity()` patches `studentName`, `name`, `sex` and `class` and nothing else, and a spec asserts the other 44 controls of the trimester/semester form are left at their prior values. What this FR did not anticipate is a **consequence** of pre-filling `sex`:
  > - **The six descriptive-mark selects have sex-dependent option lists.** Each builds its options from the masculine or feminine variant of the same sentence depending on the value of `sex`. A mark chosen for a boy matches no option once `sex` becomes female — the select renders blank, the `required` validator still passes because the control holds a value, and the wrong-gender sentence is what reaches the PDF.
  > - **So a `sex` change, from any source, now re-maps those six fields to the matching variant of the same sentence.** It is keyed on `sex`, not on the picker, which means a teacher changing the sex select by hand gets the same correction. The picker's own domain is unchanged; this rewrites *values* inside per-student assessment fields without moving any field between domains.
  >
  > This is a behaviour change to a form covered by FR-014 rather than by a preservation FR, and it fixes a defect that was reachable before the picker existed. The generated PDF was compared before and after against all four report types' reference captures and is byte-identical outside the two non-deterministic regions. Recorded here because the correction is wider than the pre-fill this FR describes.
- [modified] **FR-014** — Teacher can fill a trimester/semester report and download it as PDF. Was: any visitor on the public URL could do this. Now: sign-in-gated, with an optional student picker (FR-013) and optional template apply (FR-011) layered on top of the existing form-fill-then-PDF path. This form is also in scope for the `S-05` on-screen design refresh onto the Teddy Eddie visual language; the refresh does not reach the PDF. Priority: must-have.
  > Socrates: No counter-argument; stands as written.
  > Amended 2026-07-27: `S-05` design refresh named as an additional on-screen delta.
- [preserved] **FR-015** — Teacher can fill an end-of-school-year report and download it as PDF. The form's fields, validation, layout, and PDF output are untouched — visually as well as behaviourally. Two deltas only: sign-in gating, and the `S-05` design refresh of the form's on-screen presentation (colours, component styling, table styling) onto the Teddy Eddie visual language. The refresh does not reach the PDF. Priority: must-have.
  > Socrates: No counter-argument; preservation as defensive FR is correct.
  > Amended 2026-07-27: guardrail made explicitly visual, with the `S-05` on-screen refresh named as the single licensed exception.
- [preserved] **FR-016** — Teacher can fill a Cambridge exam report and download it as PDF. Same two deltas as FR-015. Priority: must-have.
  > Socrates: No counter-argument; preservation as defensive FR is correct.
  > Amended 2026-07-27: see FR-015.
- [preserved] **FR-017** — Teacher can fill a Teddy Eddie report and download it as PDF. Fields, validation, layout, on-screen presentation, and PDF output are untouched; the only delta is sign-in gating. This form carries the reference visual language that `S-05` aligns the others to, so it takes no design delta of its own — changing it would move the target the other forms are being matched against. Priority: must-have.
  > Socrates: No counter-argument; preservation as defensive FR is correct.
  > Amended 2026-07-27: guardrail made explicitly visual; recorded as the reference design for `S-05`, and therefore the strictest of the three.
  > Amended 2026-12-02 (FR-014 to FR-017): the v2 redesign replaces the on-screen layout and controls of all four forms, so "layout and on-screen presentation untouched" no longer applies. Their PDF output stays untouched.
- [new] **FR-022** — Teacher sees a live preview of the PDF while filling in any of the four reports. Added 2026-12-02. Priority: must-have.
  > The preview runs on incomplete forms, so rendering must survive empty fields. It shows the same document the download produces. The step-by-step wizard was considered and rejected.
  > Note 2026-12-16 (`S-20`, owner's decision): the Cambridge report has a preview as a single report only. While a CSV group is open there is no preview (the group overview mockup has none); the column and the "Podgląd PDF" icon come back when the group is closed.
- [modified] **FR-023** — The "Generate PDF" button is always visible. While the PDF cannot be downloaded without errors it is disabled and names the missing required fields. Added 2026-12-02, amended 2026-12-16. Priority: must-have.
  > User decision of 2026-12-02; the mockups' always-active button is rejected.
  > Amended 2026-12-16 (`S-17`, owner's decision): the button stays visible. While the PDF cannot be downloaded it is disabled and says why: a tooltip, which is also the button's accessible description, names the missing required fields ("Uzupełnij: …"). Applies to all four reports; `S-18` to `S-20` follow it.
  > Note 2026-12-16 (`S-18`, owner's decision): the year-end form has no required fields and every state downloads without errors, so its button is always enabled and carries no tooltip; the disabled state never occurs there.
  > Note 2026-12-16 (`S-19`, owner's decision): the Teddy Eddie form has no required fields either, so its button is always enabled and carries no tooltip; it now reads "Generuj PDF" / "Generate PDF" like the other reports.
  > Note 2026-12-16 (`S-20`, owner's decision): the Cambridge form follows the amendment; its only required field is the student's name, so while it is empty the button is disabled and says "Uzupełnij: Imię i nazwisko ucznia". A student skipped in a CSV group still has no button: a skip is the teacher's decision, not a missing field.
  > Note 2026-12-22 (`S-28`, owner's decision, #167): below 640 px the button is a round icon button in the row with the report's name, with the accessible name "Generuj PDF" / "Generate PDF". While required fields are missing it looks disabled, and a tap names them in a message ("Uzupełnij: …"), since a phone has no tooltip. In a CSV group it shows for the open student only, never over the list. From 640 px nothing changes.
- [new] **FR-024** — Teacher can pick a student from their roster in all four report types, not only trimester/semester. Added 2026-12-02. Priority: must-have.
  > Taken from the mockups, which show the picker on all four reports. Extends FR-013, whose disjoint-domain rule is unchanged: the picker fills only the identity fields the given form has.

### Cambridge results and CSV import

Added 2026-12-02. The data contract is in `context/changes/cambridge-csv-import/`.

- [new] **FR-025** — Teacher can upload a CSV file of Cambridge mock-exam results and see the whole group in an overview: review each student, correct the data, mark as reviewed, skip or restore. Settings common to the group are set once. Priority: must-have.
  > Replaces the one-student picker agreed on 2026-10-18. The file is processed in the browser and is not stored.
  > **Amended 2026-12-14 by `S-15` (`cambridge-csv-import`).** The common settings are the date, the course, the teachers and the signature. The exam type is not one of them: it stays per student, from the file, because one file can mix exam types. The teacher can download the PDF of the student on screen, unless that student is skipped; the whole group in one action is FR-026.
- [new] **FR-026** — Teacher can generate the PDFs for all students who are not skipped in one action, as one ZIP file or as separate files. Priority: must-have.
  > **Amended 2026-12-15 by `S-16` (`cambridge-group-pdf`).** The teacher chooses ZIP (the default) or separate files in the confirm dialog, each time; the choice is not stored and is not a shared setting. A student without a name gets no PDF, like a skipped one, and the dialog counts both. Generating shows the student being made and "N of M", and can be stopped between files. Nothing downloads on its own: the files are saved when the teacher clicks the download button at the end, because a phone browser drops a download that no click started. Every PDF is made by the same builder as the single "Generate PDF" for that student. The ZIP is named `Raporty_Cambridge_<CSV file name>.zip`.
- [new] **FR-027** — The Cambridge decision text is proposed from the percentage score. Priority: must-have.
  > Below 60 "Jeszcze warto trochę popracować."; from 60 "Już niewiele Ci brakuje!"; from 70 "Jesteś na dobrej drodze!"; from 80 "Kciuk w górę! Powinno Ci dobrze pójść!"; from 90 "Brawo! Możesz śmiało zdawać!". A boundary score belongs to the higher band. These are the five texts the app already uses; the mockups' wording is rejected. An empty score gets no decision. In an imported file the decision from the file wins over the thresholds (Open Question #6, resolved 2026-12-14).
- [modified] **FR-028** — In the Cambridge form, choosing the exam type adds one test for each skill with today's date, and "add test" also defaults to today's date. Priority: must-have.

### Internationalization

- [preserved] **FR-018** — Any user can switch the UI between Polish and English on every screen — existing and new. Existing screens keep their current Polish / English coverage; new screens (sign-in, student management, template management) ship with Polish / English translations from day one. Priority: must-have.
  > Socrates: No counter-argument; stands as written.

### Layout and devices

- [new] **FR-019** — Teacher can use every screen on a phone, a tablet and a desktop: below 640 px, 640 to 1023 px, and from 1024 px. Navigation leads to Reports, Students and Templates; the signed-out screen shows no navigation. Added 2026-12-02. Priority: must-have.
  > Each screen is delivered for all three sizes at once, not retrofitted. Fonts, colours and corner radii stay as they are.

### Removed capabilities

- [removed] **Unauthenticated public-URL access.** Anyone with the current URL but no Google account on file with the application can no longer use the app. Rationale: required by FR-004 (sign-in gating); the regression is deliberate and is the only behavior the MVP removes from existing users. Communication to existing bookmarked-link users is unresolved — see `## Open Questions`.

## Constraints & Compatibility

The change must respect the following pieces of the current system. These are preservation requirements for anything not explicitly modified in `## Scope of Change`. This section names existing technical surfaces by their proper names, consistent with the brownfield schema's requirement to make preservation explicit.

### Preserved technical surfaces

- **PDF generation pipeline (pdfmake).** Same library, same code path for form-to-PDF rendering. The only acceptable change to the trimester/semester form's PDF code path is whatever is required by FR-014's `modified` tag — sign-in gating, optional template apply, and optional student-picker prefill landing into existing form state. The PDF library itself is not swapped.
- **Internationalization mechanism (ngx-translate).** Translation infrastructure stays. New surfaces add new translation keys to the existing ngx-translate setup. No alternative i18n library is introduced; no translation keys are removed or renamed for existing surfaces.
- **Deployment URL.** The change must not require moving the app to a different URL. Anyone with the current bookmarked URL must, after the change, land on the new sign-in screen at the same address. Concretely, that address is https://britannia-reports.web.app (Firebase Hosting).

### Visual-language convention (resolved during implementation setup)

The current app uses Angular Material together with Bootstrap as its visual-language stack. This combination was NOT locked as a preservation requirement, leaving room for the implementation to consolidate.

**Resolved 2026-07-20.** `src/CLAUDE.md` records the convention: new surfaces prefer Material; existing report layouts that mix Material and Bootstrap keep their current stack. Bootstrap 5 stays wired in `angular.json` (scss + JS bundle) — it is not removed — but sign-in, student management, and template management are built on Material. Either choice is safe for the PDF fidelity guardrail, since pdfmake is independent of the UI library.

**Amended 2026-07-27.** The rule above covers *new* surfaces. Work on the `identity-and-data-platform` and `pdf-fidelity-baseline` foundations surfaced a gap it does not cover: among the four existing report forms, the Teddy Eddie form already carries the newest design while the trimester/semester, end-of-school-year, and Cambridge forms carry an older one (colours, component styling, table styling). "Existing report layouts keep their current stack" was written to prevent an unplanned rewrite, not to freeze that drift permanently. Roadmap slice `S-05` closes it as a deliberate, scoped change, with Teddy Eddie as the reference; it is delivered in two steps, `S-05a` (`report-design-language`) then `S-05b` (`report-design-refresh`). This applies to on-screen presentation only — the PDF fidelity guardrail is untouched, and pdfmake output is out of `S-05`'s scope.

**Amended 2026-12-02.** The v2 mockups are now the reference for layout and controls on every screen. They are implemented on the existing design tokens; fonts, colours and corner radii do not change, and no external design system is connected. Where a mockup and this document differ, this document wins. Known differences: decision texts (FR-027), the "Generate PDF" button (FR-023), and everything the mockups show for report history and the student archive (out of scope, see `## Non-Goals`).

### Data migration

**None.** The existing system has no backend persistence — forms are filled and PDFs generated client-side per session, with no records retained between sessions. New persistence introduced by this change (users, students, templates) is greenfield-within-brownfield: there is no historical data to backfill or migrate, no rollback plan needed for prior data.

### Backward compatibility for existing users

The four existing form types continue to produce visually-equivalent PDFs for the same form inputs. There is no documented external consumer (no public API contract, no external integration) that this change must preserve.

The one deliberate regression is the removal of unauthenticated public-URL access, captured in `## Scope of Change` (Removed capabilities) and FR-004.

## Business Logic Changes

**No domain logic change. This is an infrastructure / technical change with UX additions.**

The existing system is a structured form-to-PDF tool that records the teacher's input and lays it out — it does not classify, score, recommend, prioritize, or otherwise decide anything about the user's data. This change preserves that property: the application remains a recorder and renderer, with sign-in, persistence, and template-merge mechanics added around it.

Two mechanical (non-domain) interaction policies introduced by this change are documented within the FRs that own them, not as separate domain logic:

- **Template-apply field merge** (FR-011) — applying a template overwrites all non-student template-controlled fields; if any of those fields are non-empty at the moment of apply, the teacher is prompted to confirm before the overwrite. Student-identity fields are never touched by template apply.
- **Picker / template field-domain disjoint** (FR-013) — student-identity fields are populated by the student picker; boilerplate fields are populated by the template. The two never write to the same field.
- **Sex-variant mark re-map** (FR-013, amended 2026-08-03) — a third, smaller mechanism, and deliberately not a pre-fill one: when `sex` changes, the six descriptive-mark fields are rewritten to the same sentence in the matching gendered variant. It is keyed on the value of `sex` rather than on the picker, so it applies equally to a manual change. It substitutes wording; it does not choose, score, or alter what the teacher assessed.

These are syntactic interaction policies for the pre-fill mechanism, not domain decisions about the user's data.

**Amended 2026-12-02 — v2 adds one domain rule.** FR-027 proposes a decision text from a score, so "does not classify, score, recommend" above no longer holds in full. The thresholds are fixed and the school already applies them in its spreadsheet. The teacher can still change the result. Nothing else is calculated or recommended by the app.

## Access Control Changes

**Current model.** No authentication. The app is served at a public URL; anyone with the URL can open any form and produce a PDF. There are no user identities, no role separation, and no enforced permission boundaries.

**Planned change.** A two-role authenticated model.

- **Credential.** Sign-in uses a Google identity. The same identity is intended to underpin Google Drive distribution in a later release, but Google Drive distribution itself is out of scope for MVP (see `## Non-Goals`).
- **Provisioning.** For the MVP only, teacher identities are added by the developer to the backing store (FR-003). There is no in-app invite UI; the director's gatekeeping behavior is deferred. This is a deliberate scope cut documented in both `## Non-Goals` and FR-003's Socratic resolution.
- **Roles.**
  - **Teacher** — creates reports, manages their own students and templates, downloads PDFs.
  - **Director (administrator)** — every capability a teacher has, plus role anchor for v2 admin features (invite UI, central report access, configurable form content). The MVP-visible director-specific behavior is sign-in only; the role exists primarily to scaffold v2 capabilities without a future role-system retrofit.
- **Out of scope for the access model in MVP.** Class-level access boundaries (a teacher restricted to seeing only their own classes' students is a UX scoping choice, not an enforced security boundary), additional read-only roles, and multi-tenant separation across schools.

**Backward-compatibility note.** The current public URL becomes a sign-in landing page. Any visitor who is not on file as either a teacher or the director cannot use the app. This is a deliberate access regression for the unauthenticated path; preserving public access would defeat templates, per-teacher student rosters, and director oversight.

## Non-Goals

> **Amended 2026-12-02 (v2).** Three items below are back in scope: responsive layout, template editing, and templates for other report types; each is marked. Report history stays out, and so does a student archive, although the mockups show both. They are recorded as future ideas in `context/foundation/roadmap.md` → Parked.

The MVP explicitly does NOT do the following. Each item has a one-line rationale so the decision is preserved if the question recurs.

### From the original idea-notes

- **No report history / no PDF archive in the application.** Reports are generate-and-go; generated PDFs are not stored server-side or available for later in-app retrieval. Rationale: keeps the data footprint minimal, makes template deletion provenance-safe (FR-012), and avoids a v2-sized retention / access-control surface.
  > **Confirmed 2026-12-02:** still out of scope in v2. If it is revived, the preferred direction is storing form answers without names rather than PDF files.
- **No mobile or responsive layout.** Desktop browsers only. Rationale: teachers do this work at school computers or home desktops; a separate mobile UI doubles the testing surface for marginal benefit.
  > **Back in scope 2026-12-02:** FR-019.
- **No template sharing between teachers.** Templates are strictly per-teacher. Rationale: shared-template governance (ownership, edit rights, version drift) is a v2-sized problem; the MVP unlock is per-teacher reuse, not cross-teacher reuse.
- **No PDF format alternatives.** PDF only — no Word, plain-text, or HTML output. Rationale: a single-format pipeline keeps the PDF fidelity guardrail tractable and matches the existing system's only output format.

### From scope cuts during shaping

- **No Google Drive save in MVP.** Deferred to a later release. The end-of-MVP flow ends at PDF download; the teacher distributes the file manually. Rationale: removes an entire additional identity-provider scope and a Drive integration from the 3-week delivery budget.
- **No admin-editable form fields in MVP.** Form labels, options, and field defaults stay developer-managed. The director's administrator role exists but its only MVP-visible behavior is sign-in. Rationale: form-schema editing is itself a small CMS — out of scope for the 3-week budget.
- **No multi-tenant / multiple schools.** Britannia school only. Rationale: locked as primary persona scope in shaping; multi-tenant is a different product.
- **No class entity and no class-CRUD UI.** Class is a free-text label on a student (FR-005). Rationale: the shaping Socratic round identified a second-level CRUD surface as too heavy for MVP; a per-school canonical class taxonomy can land in v2 if real demand emerges.
- **No template editing.** Templates are write-once; to change a template, the teacher deletes it and saves a new one. Rationale: the shaping Socratic round identified three management surfaces for one entity (save / edit / delete) as over-complex for MVP.
  > **Back in scope 2026-12-02:** FR-020.
- **No templates for forms other than trimester/semester.** Year-end, Cambridge, and Teddy Eddie forms remain template-free in MVP. Rationale: cuts template UI work by approximately three-quarters and lets MVP prove the template concept on the most-used form type before generalizing.
  > **Back in scope 2026-12-02:** FR-021.
- **No student archive.** Added 2026-12-02. A student is either on the roster or deleted (FR-008). Rationale: an archive only has value together with report history, which is out of scope.
- **No over-detailed student or teacher records.** Minimal personal data only — students have a name and a free-text class label; teachers have a Google identity and a display name. Rationale: from the original idea-notes; aligns with EU minor-data minimization principles.

  > **Amended 2026-07-31 by `S-03` (`student-roster`).** The non-goal stands — a student record is still four fields and nothing else, with no contact details, no date of birth, no guardian data, no notes, and no report history — but the record is **wider than this bullet described**: `studentName`, `name` (display first name), `sex`, and `class`. `sex` is stored because it is a required control on the report form and drives gendered PDF wording, so omitting it would mean re-entering it per report; `class` is a value from the report form's own thirteen-item select rather than free text, because a free-text label could not pre-fill that control. Both are recorded in full under FR-005. Data minimization is unchanged as a principle and the deletion path (FR-008) is unchanged; what changed is the honest description of the stored shape. Open Question #2 (the GDPR baseline) is **not** affected by this amendment and stays open — see `context/foundation/roadmap.md` → Open Roadmap Question #1 for what is now live.

## Open Questions

Numbered list. Each entry names what's unknown, who needs to resolve it, and the latest acceptable resolution date (or stage).

### Still open

2. **GDPR / EU minor data baseline.** The only privacy commitment this PRD makes is data minimization — see `## Non-Goals`, "No over-detailed student or teacher records" (students hold a name and a free-text class label; teachers hold a Google identity and a display name). There is no privacy NFR and no privacy guardrail beyond that; specific GDPR safeguards — data export on request, data deletion on request, retention windows, consent-flow language — were not pinned during shaping. Owner: user (school director). Resolution latest: before any non-Britannia user touches the system.
4. **Cutover communication to existing bookmarked-link users.** FR-004 removes public-URL access; the script for telling existing visitors who have the URL bookmarked that they need a seeded account is not specified. Owner: school director. Resolution latest: at deploy time.

   **Status 2026-07-30 — OVERTAKEN BY EVENTS, not answered.** `S-02`'s final phase ran on 2026-07-30 and deployed `S-05b` + `S-01` + `S-02` in one release, **so the FR-004 regression is live and the cutover message never shipped**. Anyone holding a bookmark to `britannia-reports.web.app` now meets a sign-in screen with no advance notice. This was decided deliberately during `S-02`'s planning — the decision was to accept the cost, not to discover it — and the window in which the director could have supplied a message in advance has closed.

   What is left is a support obligation rather than an open question: someone will eventually ask why the URL stopped working, and the answer is that their address needs seeding in `allowedUsers` (`docs/teacher-allowlist-runbook.md`). A retroactive note to existing visitors is still the director's call, but it would be new work, not a resolution of this question.

5. **When teachers write semester reports.** Late January is a guess. It affects only the v2 release date. Owner: user (with the client). Resolution latest: before the production release. Added 2026-12-02.
8. **Lists of allowed courses and classes in the school's spreadsheet.** Until they match the app's lists, the import matches what it can and warns about the rest. Owner: school director. Not blocking. Added 2026-12-02.

### Resolved since this PRD was written

Kept in place, with original numbering, so that references from downstream documents stay valid and each question sits next to its answer.

1. **Visual-language consolidation (Angular Material vs Bootstrap).** RESOLVED 2026-07-20 → new surfaces use Material; existing mixed report layouts keep their current stack; Bootstrap 5 remains wired in `angular.json`. Convention recorded in `src/CLAUDE.md`; see `## Constraints & Compatibility`. Was owned by: implementer.

   Extended 2026-07-27 — the resolution above covers new surfaces only. Existing-surface drift (three of the four report forms carry an older design than Teddy Eddie) is now owned by roadmap slice `S-05`, on-screen presentation only. See `## Constraints & Compatibility` → Visual-language convention.
3. **Backend persistence platform.** RESOLVED 2026-07-20 → **Firestore**, as part of selecting Firebase (Hosting + Authentication + Firestore) as the platform; runner-up was Cloudflare (Pages + D1 + Access). Decision and its rationale live in `context/foundation/infrastructure.md`. Was owned by: implementer during `/10x-infra-research`.

   Executed 2026-07-23 by `F-01`: the Firestore database exists in `eur3` (a one-way choice, now shut) and the Google sign-in provider is enabled. `S-01` added the first collection and the first conditional security rule on 2026-07-28. FR-005 / FR-009 are no longer gated on infrastructure.

   Confirmed closed 2026-07-30 by `S-02`, which added the first per-teacher collection (`users/{uid}/reportTemplates/{templateId}`), the Firebase emulator suite, and a rules-testing harness (`npm run test:rules`). FR-009…FR-012 are implemented against Firestore. Roadmap Open Question #3 — which existed only because this PRD had not yet recorded the resolution — is closed with it.
6. **Decision in the CSV versus the thresholds (FR-027).** RESOLVED 2026-12-14 → the decision from the file wins, also when it disagrees with the thresholds. An empty decision next to a score is proposed from the thresholds. A decision that is none of the five texts stays empty and is listed as a warning. The thresholds also apply when a score is typed or changed in the app. Was owned by: user, at planning of `S-15`.
7. **Automatic exam recommendation.** RESOLVED 2026-12-14 → the recommendation comes from the file only; the app calculates nothing from the average. Was owned by: user, at planning of `S-15`.
