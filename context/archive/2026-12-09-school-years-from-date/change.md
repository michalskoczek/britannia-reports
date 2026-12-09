---
change_id: school-years-from-date
title: School years in file names and the Teddy Eddie path follow today's date
status: archived
created: 2026-12-09
updated: 2026-12-09
archived_at: 2026-12-09T16:46:42Z
---

## Notes

Derive the school years in the year-end and Teddy Eddie PDF file names, and in the Teddy Eddie development path, from today's date (first row = current school year from 1 September), consistent with the year-end development path since S-10 (#85).

Issue: https://github.com/michalskoczek/britannia-reports/issues/121

Acceptance criteria (from the issue, "Done when"):
- File names follow the first path year in both reports.
- Unit tests for the helper(s) and for the date-driven years in Teddy Eddie (with `TODAY` overridden).
- Fidelity check results in the PR.

Owner decision 2026-12-09: Teddy Eddie follows the date too (not kept fixed).


Owner decision 2026-12-09 (Phase 1 manual check): file names follow the Cambridge/semester pattern
with the year appended, e.g. `Anna-Nowak_year_report_2026-27`, instead of `Raport końcowy 2026-27 - Anna Nowak`.
An empty name must not break the download (it printed `null` before). Phase 2 applies the same
pattern to Teddy Eddie.

Owner confirmed 2026-12-09 (Phase 2 manual check): the Teddy Eddie file is named
`<Student-Name>_teddy_eddie_report_<YYYY-YY>`, e.g. `Anna-Nowak_teddy_eddie_report_2026-27`.

Plan approved 2026-12-09.

After the last phase continue with `/task 121` from step 5.
