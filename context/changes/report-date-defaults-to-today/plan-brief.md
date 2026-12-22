# Report Date Defaults to Today — Plan Brief

> Full plan: `context/changes/report-date-defaults-to-today/plan.md`

## What & Why

A report without a date prints 01.01.1970, also in downloaded PDFs. A date that is not filled in becomes
today's date in the form, the preview and the PDF.

## Key Decisions Made

| Decision | Choice | Why |
| --- | --- | --- |
| Recognising the prefilled date | By object identity | A chosen or template date equal to today still counts as chosen |
| Template without a date | Puts today back in the field | "Not filled in" looks the same everywhere |
| Cleared date | Field stays empty, prints today | The "×" keeps working |
| Group student without a date | Field stays empty, prints today | Matches the file's warning and shared settings |

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Helper and four reports | The behaviour and its tests | The prefill leaking into templates or the group |
| 2. PDF fidelity and documents | Proof that filled-in dates print the same | A stale "before" set |

## Scope

**Out of scope:** exam-row dates, a required date, new texts, `src/app/students/`, `src/app/shell/`.

## Success Criteria (Summary)

No path prints 01.01.1970, no prompt appears because of the prefilled date, and a report with a date gives the
same PDF as before.
