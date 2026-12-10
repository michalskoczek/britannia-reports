# Teddy Eddie report in the new layout — Plan Brief

> Full plan: `context/changes/teddy-eddie-report-redesign/plan.md`

## What & Why

The Teddy Eddie report is the last-but-one form still in the S-05 layout. S-11 (issue #86) moves it to
the v2 cards, makes it work on a phone, a tablet and a desktop, and lets the teacher pick the student
from the roster (FR-017, FR-019, FR-024). The PDF must stay identical.

## Starting Point

A child form (name, age, date) and two `mat-table` children (immersion, Cambridge path) inside the
old wrapper; age builds both tables; a "PDF" button outside any form. The shell already has the S-09
frame and a reserved preview column.

## Desired End State

Context card with the picker; sections "Podstawowe informacje" (name, date, age), "Metoda Teddy
Eddie" and "Ścieżka Cambridge" as per-year cards with "Pomiń w raporcie"; summaries when collapsed;
PL/EN; three widths; same PDF.

## Key Decisions Made

| Decision | Choice | Why |
| --- | --- | --- |
| Complexity | Low | S-09/S-10 set every pattern |
| What the picker fills | Full name only | Roster class is a school class, the form works from a pre-school age |
| Where the name field lives | "Podstawowe informacje" (as the mockup) | Owner decision |
| Row switch | "Pomiń w raporcie", not inverted | Same meaning as the year-end form |
| Cambridge "Kurs" (not printed) | Stays on screen | FR-017: the form collects what it does today |
| Row layout | Cards at every width | One layout, as the year-end path; room for the preview column |
| Old child components | Deleted | One template, as S-09/S-10 |
| Download button | Unchanged ("PDF", click) | Label and visibility belong to #104/#106 |

## Scope

**In scope:** layout, picker wiring, summaries, translations, deleting three child components and
fixing their references, PDF fidelity check.

**Out of scope:** PDF preview, button label/visibility, templates, validators, row add/delete,
`pdfmake` changes, the semester/year `.mat-mdc-row` blocks (follow-up).

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Baseline and behaviour | "Before" PDFs; picker, age wiring, summaries with specs | Age must still react to programmatic writes |
| 2. New layout | Template, styles, i18n, deleted children, docs | e2e locators and shell spec |
| 3. Fidelity and records | Eight pairs compared; notes | Capture needs headed Chrome and `pl-PL` |

**Prerequisites:** `npm ci` done; headed Chrome for the capture.
**Estimated effort:** ~3 sessions.

## Open Risks & Assumptions

- The picker's quick-add may suggest a class; it is not written to this form.
- The disabled `schoolExam` select must render readable in the compact card.

## Success Criteria (Summary)

- A teacher fills the form on a phone and picks a student from the roster.
- The downloaded PDF is the same as before for every fixture.
