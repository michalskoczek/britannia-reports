<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Cambridge group from a CSV file

- **Plan**: context/changes/cambridge-csv-import/plan.md
- **Scope**: all 4 phases
- **Date**: 2026-12-14
- **Verdict**: APPROVED
- **Findings**: 0 critical, 3 warnings, 1 observation (all fixed)
- **Method**: plan drift and safety read inline against the full diff; the independent pass is the `pr-reviewer` agent, run after this report.

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | PASS |
| Safety & Quality | WARNING (fixed) |
| Architecture | PASS |
| Pattern Consistency | PASS |
| Success Criteria | PASS |

## Findings

### F1 — A shared setting not applied yet was lost on a student switch

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/app/cambridge-report/group/cambridge-group-settings/cambridge-group-settings.component.ts
- **Detail**: Every switch saves a report, which re-ran the effect that fills the settings form and silently dropped what the teacher had typed. Found in the browser check.
- **Fix**: A changed (dirty) field keeps its value until the settings are applied. Test added.
- **Decision**: FIXED

### F2 — Scores without an exam type disappeared without a word

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/app/helper/cambridge/csv/read-cambridge-csv.ts
- **Detail**: With an unknown or empty exam type, or a part the type does not have, no test is created and the scores were not listed. An empty type gave no warning at all. The acceptance criterion asks for every unmatched value to be listed.
- **Fix**: Each such score is a warning with its part. Tests added.
- **Decision**: FIXED

### F3 — `applyGroupSettings` was used only by its own spec

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/app/cambridge-report/cambridge-report.component.ts
- **Detail**: Planned in Phase 2; Phase 3 wrote the shared settings through `CambridgeGroup.applySettings` instead, for every student at once, which left the method dead.
- **Fix**: Method and its spec removed. `CambridgeGroup.applySettings` covers the behaviour and has its own specs.
- **Decision**: FIXED

### F4 — Small display defects

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: cambridge-group-overview.component.{html,scss}, cambridge-report.component.ts
- **Detail**: The warnings icon was clipped at 390 px, a space stood before the colon of a warning with a part, and a JSDoc comment sat above the wrong constant.
- **Fix**: Corrected.
- **Decision**: FIXED

## pr-reviewer (2026-12-15)

No Blocking findings. Fixed:

- **Should fix — Windows-1250 file corrupted without a warning.** A file re-saved by Excel on a Polish Windows was read as UTF-8, so Polish letters became `�` in names and the PDF. Now decoded strictly as UTF-8 with Windows-1250 as the fallback (`helper/cambridge/csv/decode-csv.ts`, specs).
- **Should fix — an unreadable part date took the report date.** Only an empty part date takes the report date now; an unreadable one stays empty with its warning.
- **Should fix — a recommended exam was dropped without a warning** when the recommendation was empty or unrecognised. Now listed.
- **Nit — `<progress>` had no accessible name**; now labelled by "Przejrzane N z M".
- **Nit — part names printed as column tokens** (`Use_of_English`); now `Use of English`.

Left open (Nits), with reason:

- The list and the shared settings show a student's edit only after a switch: cosmetic, the switch saves; live saving on every keystroke is not worth the extra state.
- Warnings stay after the teacher fixed the field: they describe the file, which does not change.
- Focus is lost when the list hides below 1024 px: an accessibility improvement for the whole list/detail pattern, better done once for the roster and templates page too.
- `identityOpen` is not reset when a group opens: the class field is one click away and the warning names it.
- A quote after leading whitespace in a field is not treated as quoting: Google Sheets never writes it.
- Row subscriptions of cleared rows live until the component is destroyed: the existing `onRemoveExamTerm` pattern, harmless at 100 rows.
