<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Phone Layout Polish

- **Plan**: context/changes/mobile-layout-polish/plan.md
- **Scope**: Phases 1-4 of 4
- **Date**: 2026-12-22
- **Verdict**: APPROVED
- **Findings**: 0 critical, 0 warnings, 5 observations

Two agents (plan drift; safety and patterns) and the `pr-reviewer` agent read the branch at 622e7b3. The triage was done under the owner's standing answers. Lint, type check, build and 1154 unit tests passed, and the browser check found no defect.

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | PASS |
| Safety & Quality | PASS |
| Architecture | PASS |
| Pattern Consistency | PASS |
| Success Criteria | PASS |

## Findings

### F1 — A collapsed student bar hides that the student is skipped

- **Severity**: OBSERVATION
- **Impact**: LOW
- **Dimension**: Safety & Quality
- **Location**: src/app/cambridge-report/group/cambridge-group-overview/cambridge-group-overview.component.html:186
- **Detail**: On a phone with the bar collapsed, the arrows can reach a skipped student. The round "Generuj PDF" is then gone and the "Pominięty" tag is hidden, so nothing says why. This is what #167 asks for ("Collapsed, it shows only…").
- **Fix**: Keep the tag in the collapsed row.
- **Decision**: PENDING (the owner decides, it changes a criterion of #167)

### F2 — Quick-add focus order is the reverse of the visual order on a phone

- **Severity**: OBSERVATION
- **Impact**: LOW
- **Dimension**: Safety & Quality
- **Location**: src/app/students/student-picker/student-picker.component.scss (`column-reverse`)
- **Detail**: Keyboard and screen-reader focus reaches the lower button before "Anuluj" above it. A DOM change would reorder the buttons at 640 px and above, which #167 forbids.
- **Decision**: SKIPPED (chosen in the plan)

### F3 — The comment in `PdfDownloadService` said nothing reads it from 640 px

- **Severity**: OBSERVATION
- **Impact**: LOW
- **Dimension**: Pattern Consistency
- **Location**: src/app/shell/pdf-download.service.ts
- **Detail**: The shell binds it at every width; only the button is limited to a phone.
- **Decision**: FIXED

### F4 — The folder map did not list `pdf-download.service.ts`

- **Severity**: OBSERVATION
- **Impact**: LOW
- **Dimension**: Pattern Consistency
- **Location**: src/CLAUDE.md, folder map
- **Decision**: FIXED

### F5 — Merged SCSS rules and re-wrapped lines outside the plan

- **Severity**: OBSERVATION
- **Impact**: LOW
- **Dimension**: Scope Discipline
- **Location**: src/app/cambridge-report/group/cambridge-group-overview/cambridge-group-overview.component.scss:35, 80-89, 179-185
- **Detail**: Shared title and focus rules were merged. Two agents compared the cascade and found the same result from 640 px. The reason is not recorded; it is probably the 6 kB component style budget.
- **Decision**: ACCEPTED (named in the PR body)
