# Cambridge report in the new layout — Plan Brief

> Full plan: `context/changes/cambridge-report-redesign/plan.md`

## What & Why

The Cambridge report is the last form still in the S-05 layout. S-12 (issue #87) moves it to the v2
cards for phone, tablet and desktop (FR-019), lets the teacher pick the student from the roster
(FR-024), adds one test per skill dated today when the exam type is chosen (FR-028), and proposes each
test's decision from its score (FR-027). The PDF must stay identical (FR-016).

## Starting Point

Four old wrapper cards, two accordions, an exam-type select whose handler sets a component field, empty
skill arrays, radios for the recommendation. No code maps a score to a decision; the five texts are in
`shared/exams.ts`.

## Desired End State

Context card with the picker and the identity fields; sections with summaries: basic info, proficiency
(info), results (exam type chips, one card per skill, rows of date / score / decision), recommendation
(choice cards), additional info, signature. The decision follows the score until the teacher changes it.

## Key Decisions Made

| Decision | Choice | Why |
| --- | --- | --- |
| Complexity | Medium, 4 questions | S-10/S-11 set the layout patterns |
| Hand-changed decision, then score edited | Teacher's choice stays | A manual change never disappears silently |
| What the picker fills | Full name and class | Only what is on screen and in the PDF, as S-10 |
| Changing the exam type | Start over, as the mockup (clear rows, one per skill, today) | Owner decision |
| Score outside 0–100 | No proposal | A typo must not print "Brawo!" |
| Where the reset runs | On the teacher's chip click only, not on writes to `typeOfExam` | Keeps the fidelity fixture, templates (S-14) and CSV import (S-15) from wiping rows |
| Where the rule lives | `helper/cambridge/propose-decision.ts`, accepts strings | S-15 reuses it on CSV values |
| Validators | None added | The form collects what it does today |
| "Generuj PDF" | Unchanged | Visibility is #107, preview is S-20 |

## Scope

**In scope:** decision rule, row factory with today's date, exam-type seam, picker, recommendation cards,
summaries, new template and styles, restyled skill card, translations, docs, PDF fidelity check.

**Out of scope:** PDF preview, button changes, template panel, CSV button, validators, `pdfmake` and
table helpers, `exams.ts`, the CSV-import change folder.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Baseline and behaviour | "Before" PDFs; rule, rows, seam, picker, summaries with specs | A reset on `valueChanges` would cut the fixture's rows |
| 2. New layout | Template, skill card, styles, i18n, docs | e2e locators and control-name specs |
| 3. Fidelity and records | Eight pairs compared; notes | Capture needs headed Chrome and `pl-PL` |

**Prerequisites:** `npm ci` done; headed Chrome for the capture.
**Estimated effort:** ~3 sessions.

## Open Risks & Assumptions

- The reset clears entered results without asking (owner's choice); only a chip click triggers it.
- The fixture's decisions do not follow the thresholds; key order in `patchValue` keeps them, the
  capture confirms it.

## Success Criteria (Summary)

- A teacher fills the Cambridge report on a phone, picks a student, and gets tests and decisions proposed.
- The downloaded PDF is the same as before for every fixture.
