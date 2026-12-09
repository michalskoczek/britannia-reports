<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Year-end report in the new layout

- **Plan**: context/changes/year-report-redesign/plan.md
- **Scope**: Phases 1–3 of 3 (full plan)
- **Date**: 2026-12-09
- **Verdict**: NEEDS ATTENTION (all findings triaged 2026-12-09)
- **Findings**: 1 critical, 3 warnings, 3 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | WARNING |
| Scope Discipline | FAIL |
| Safety & Quality | PASS |
| Architecture | PASS |
| Pattern Consistency | PASS |
| Success Criteria | WARNING |

Automated gates re-run on 2026-12-09: `npm run lint`, `npx tsc --noEmit`, `npm run build` and
535/535 unit tests pass. The e2e suite was not re-run locally (it runs in CI; no code changed since
phase 3 ran it). The pdfmake document definitions and `createForm` are byte-identical to `develop`.

## Findings

### F1 — Path school years now follow today's date, so the PDF changes

- **Severity**: ❌ CRITICAL
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Scope Discipline
- **Location**: src/app/year-report/year-report.component.ts:178 (with `helper/school-year/school-years.ts`, `shared/today.ts`, `pdf-fidelity-capture.spec.ts:442-444`)
- **Detail**: `develop` printed the path years from the static `schoolYears` list (`2025-2026` first). The branch derives them from `TODAY`, so from 2026-09-01 the first row prints `2026-2027` for the same form values. The fidelity capture pins `TODAY` to 2026-06-12, so the eight pairs match only for that date. Not in the plan (which says "The PDF does not change"); mentioned only in the e50f0e7 commit body. Issue AC 2 is not met on real dates. Teddy Eddie still uses the static list. The file name stays hard-coded `Raport końcowy 2025-26` (`:840`).
- **Fix A ⭐ Recommended**: Revert to the static `schoolYears` list; drop `TODAY` and `school-years.ts` (or move them to their own change with an owner decision).
  - Strength: Restores AC 2 and the plan's promise; fidelity evidence holds without a pin.
  - Tradeoff: The current-year behaviour, if wanted, needs its own issue (with the file name and Teddy Eddie).
  - Confidence: HIGH — one constructor line plus removing the pin and two small files.
  - Blind spot: Whether the owner asked for current years during the phase 2 manual check is not recorded.
- **Fix B**: Keep date-driven years as an owner-approved PDF change; record it in plan/change, re-run fidelity unpinned, state the expected difference in the PR.
  - Strength: Path years stay current for 2026-27 reports.
  - Tradeoff: Breaks AC 2 knowingly; file name and Teddy Eddie stay inconsistent unless also changed.
  - Confidence: MEDIUM — needs an explicit owner decision.
  - Blind spot: How teachers read a path starting from the current year in a year-end report.
- **Decision**: ACCEPTED (owner 2026-12-09: keep date-driven years, Fix B; recorded in plan, change and roadmap; fidelity scope stated)

### F2 — Class-bug root cause written in the roadmap and plan is wrong

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: context/foundation/roadmap.md (S-10 note), plan.md "Key Discoveries" / P1.1
- **Detail**: On `develop` the template already called `setClasses($event.value)` and `app-select` emits the option object, so `setClasses` already got the string. The real defect fixed in dcc7930 was NG01052 on a second class choice (`renderRows()`); the table is gone after phase 2. The notes would lead someone to "fix" a binding that is fine.
- **Fix**: Correct both notes to the observed cause.
- **Decision**: FIXED (roadmap S-10 note and plan Key Discoveries corrected)

### F3 — Picking an adult student builds one `Klasa V TECH` path row

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Plan Adherence
- **Location**: src/app/year-report/year-report.component.ts:436-458, :497-504
- **Detail**: `Osoba dorosła` is a valid roster class. `initClassesFromFirstSelectedClass` drops it from the search, gets -1, and builds one `Klasa V TECH` row that prints unless switched off. Choosing the class by hand on `develop` does the same, so the PDF behaviour is unchanged; the picker only makes it one click away. No spec covers it.
- **Fix**: Record as known pre-existing behaviour in the PR; changing it would change the adult PDF and needs its own issue.
- **Decision**: ACCEPTED (pre-existing behaviour, listed in the PR)

### F4 — Picker overwrite dialog does not mention the path rows it clears

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/app/year-report/year-report.component.ts:436-458
- **Detail**: A pick with a different class rebuilds `developmentLanguageSkillsArray`, losing filled path selects. The dialog lists only "Klasa". Same as changing the class by hand; same-class picks keep rows (spec `:354`).
- **Fix**: Accept as consistent with a manual class change; follow-up issue if the dialog should say so (picker is out of scope here).
- **Decision**: ACCEPTED (same as a manual class change, listed in the PR)

### F5 — Material widget is choice cards, not a segment

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/app/year-report/year-report.component.html (~140-150)
- **Detail**: Values match the contract; cards chosen because three labels do not fit a phone segment. Textarea shows only for "Własny tekst" (the PDF ignored it otherwise).
- **Fix**: Note in the plan as a recorded deviation.
- **Decision**: FIXED (recorded as a deviation in plan.md)

### F6 — Stale line reference in src/CLAUDE.md

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/CLAUDE.md:154
- **Detail**: Cites `year-report.component.scss:111` for the retained `::ng-deep .mat-mdc-row` block, now at `:275`.
- **Fix**: Drop the line number from the reference.
- **Decision**: FIXED (line reference updated to :275)

### F7 — Collapsed Grades summary shows "95%%" when the teacher types "95%"

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/assets/i18n/pl.json:484, en.json:484
- **Detail**: Mirrors the PDF, which appends `%` on `develop` too (`year-report.component.ts:949`). Seen in the browser check.
- **Fix**: Leave; a separate issue would fix PDF and summary together.
- **Decision**: ACCEPTED (pre-existing, mirrors the PDF, listed in the PR)
