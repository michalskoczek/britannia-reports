# Templates for all reports — Plan Brief

> Full plan: `context/changes/templates-for-all-reports/plan.md`

## What & Why

A teacher can use templates in all four report types (FR-021, roadmap S-14, issue #89). Today only the semester report has them. The second client demo follows this slice.

## Starting Point

Templates are stored in `users/{uid}/reportTemplates`, keyed by the normalized name, with the semester form's ten fields and no report kind. The panel exists only in the semester form. The `/templates` page (S-13) lists, edits, duplicates and deletes semester templates and hands one to the semester report.

## Desired End State

Each report has a "Szablon" column that lists only its own kind's templates, saves new ones, and applies them with the overwrite confirmation, never touching student identity or assessment. `/templates` shows every template with a type label and type filter chips, edits each kind's own fields, and "Use in a new report" opens the matching report. Existing semester templates work unchanged.

## Key Decisions Made

| Decision | Choice | Why |
| --- | --- | --- |
| Same name in two kinds | Allowed; unique within one kind | Teachers name templates after the class for every report type |
| Kind in the document | Top-level `kind`; absent = semester | Every existing document stays valid, no migration |
| Document id | Semester unchanged; others `<kind>\|<nameKey>`; `\|` invalid in names | Keeps uniqueness by id and the rules' duplicate backstop |
| Teddy Eddie template | Date and age | Groups are one age; age is written only when it differs, since it rebuilds the paths |
| Cambridge template | Date, course, teachers, signature, exam type | A group sits one exam; apply acts like a chip click (seed one test per skill), asking first when it would change a chosen type |
| Year-end template | Ten cohort fields incl. material completion | Mirrors the semester set; book-title visibility synced after apply |
| Templates page | Type filter chips + type label | Mockup; deferred from S-13 |
| Browser test | One Playwright spec for the year-end flow | Protects the page → report handoff by kind |
| `firestore.rules` | Unchanged | Rules check ownership and `createdAt`, not ids or fields |

## Scope

**In scope:** kind-aware model, domains, partitions and service; panel in three forms; type chips, labels and per-kind editor on `/templates`; handoff by kind; PL/EN labels; unit specs per form; one e2e; `docs/architecture.md` and `src/CLAUDE.md`.

**Out of scope:** "New template" on the page, rules hardening, PDF definition changes, path rows in templates, moving a template between kinds, header issues at 820/390 px.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Model and service | Kind, four domains, partitions with tests, per-kind service | Breaking semester templates on read |
| 2. Panel in three reports | Save and apply in year-end, Teddy Eddie, Cambridge | Side effects of `age` and `typeOfExam` writes |
| 3. Templates page | Chips, labels, per-kind editor, handoff to the right report | Editor size; dirty tracking per kind |
| 4. E2E and docs | Year-end flow test; architecture and conventions docs | e2e seed must build ids like the service |

**Prerequisites:** S-10…S-13 merged (done).
**Estimated effort:** ~4 sessions, one per phase.

## Open Risks & Assumptions

- No PDF definition changes; apply writes values a teacher's own choices write, so the PDF-fidelity check is not required.
- A semester template whose name starts with `year|` etc. could collide with a prefixed id; new names cannot contain `|`.

## Success Criteria (Summary)

- Templates can be saved, applied, edited and deleted for all four reports, with the confirmation before overwriting.
- Existing semester templates still work.
- Tests check the template / student / assessment split for every form.
