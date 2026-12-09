# School years follow today's date — Plan Brief

> Full plan: `context/changes/school-years-from-date/plan.md`

## What & Why

Since S-10 the year-end development path starts at the current school year, but both report file
names still say `2025-26` and the Teddy Eddie path still starts at 2025-2026. Two reports written the
same day disagree, and a file name can contradict the PDF's own first row (#121).

## Starting Point

`schoolYearsFrom(today, count)` and the `TODAY` token exist and drive the year-end path. Teddy Eddie
reads a static 16-year list; both components hard-code `'Raport końcowy 2025-26 - '`.

## Desired End State

Both reports start their path at the school year the form was opened in and name the file
`Raport końcowy 2026-27 - <student>` from that first year. The static list is gone.

## Key Decisions Made

| Decision | Choice | Why |
| --- | --- | --- |
| Teddy Eddie | Follows the date too | Owner, 2026-12-09 — consistency with the year-end report |
| File name year source | First path year | File name always matches the PDF's first row |
| Format | Short `2026-27` | The format teachers already know |
| 31 Aug → 1 Sep | Years fixed at form open | Same as S-10, no extra logic |
| Tests | Helper + file name asserted in both components | Catches a literal creeping back in either report |

## Scope

**In scope:** `shortSchoolYear` helper, year-end and Teddy Eddie file names, Teddy Eddie years from
`TODAY`, removal of the static list, spec helper to observe the file name, PDF-fidelity check.

**Out of scope:** report "Data" field, recomputation at download, Cambridge/semester file names,
fixtures and reference PDFs.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Helper + year-end file name | `2026-27` in the year-end file name, observable in specs | Swap helper leaking between specs |
| 2. Teddy Eddie on the date | Date-driven years and file name, static list removed | Too few years → empty row cells |
| 3. PDF fidelity check | Proof the recorded PDFs are unchanged | Needs headed Chrome and a pl-PL locale |

**Prerequisites:** PR #120 merged (done, `c1176b3`).
**Estimated effort:** one session, three small phases.

## Open Risks & Assumptions

- The capture spec already pins `TODAY` to 2026-06-12, so the Teddy Eddie PDFs should be identical
  without touching fixtures.

## Success Criteria (Summary)

- A report downloaded today is named `Raport końcowy 2026-27 - <student>` in both report types.
- Teddy Eddie rows start at 2026-2027; the fidelity check shows no difference with `TODAY` pinned.
