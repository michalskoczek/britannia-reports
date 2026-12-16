# Cambridge report PDF preview — Plan Brief

> Full plan: `context/changes/cambridge-pdf-preview/plan.md`

## What & Why

S-20, the last slice of M-2 (issue #107, FR-022, FR-023 amended 2026-12-16): the teacher sees the Cambridge
report's PDF while typing, and "Generuj PDF" stays visible, disabled with the missing field named, like the
semester report. After this slice the client takes the production decision.

## Starting Point

S-17 built the shared preview (service, column, rail, mobile icon); semester, year-end and Teddy Eddie register
with it. S-16 already split the Cambridge builder into `pdfDocument` (definition + file name) and `generatePDF`.
On a blank form only the file name throws (`studentName.split` on `null`).

## Desired End State

The Cambridge tab shows the live preview (column from 1024 px, "Podgląd PDF" icon below) for a single report;
a CSV group shows none. The button names the missing name ("Uzupełnij: Imię i nazwisko ucznia") while disabled.
Every downloadable PDF is unchanged.

## Key Decisions Made

| Decision | Choice | Why |
| --- | --- | --- |
| Preview in a CSV group | None; column and icon go away while a group is open | Group mockup has none; the overview needs the room |
| Skipped student | Still no button | A skip is a decision, not a missing field (S-15); PRD note |
| Empty-field placeholders | `null` / `undefined` stay | Same builder as the download, as decided in S-17 |
| Tooltip text key | New `cambridgeForm.missingForPdf` | Cambridge does not reach into the semester's keys |
| Blank-form safety | Split `pdfDefinition` out of `pdfDocument` | The definition never throws; no guard, code moved not changed |

## Scope

**In scope:** builder split, preview registration (with group exception), FR-023 tooltip and description, PL/EN
key, specs, PRD and `src/CLAUDE.md` notes, fidelity check, browser check.

**Out of scope:** shared preview/shell/nav, PDF content, `formatScore`, decision texts, group download.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Builder split | `pdfDefinition(form)`, specs, fidelity check | A moved line changes the definition — caught by the fidelity check |
| 2. Wiring and reason | Preview outside groups, tooltip, docs | Registration left on after a group opens — covered by a spec |

**Prerequisites:** S-17 to S-19 merged (done).
**Estimated effort:** ~2 sessions, 2 phases.

## Open Risks & Assumptions

- The iframe resets its scroll to page 1 on each refresh (known S-17 limitation); the Cambridge PDF has 2 pages.

## Success Criteria (Summary)

- A teacher sees the Cambridge PDF while typing, on a blank form too, at all three widths.
- The disabled button says what is missing; downloads and group PDFs are byte-identical in content.
