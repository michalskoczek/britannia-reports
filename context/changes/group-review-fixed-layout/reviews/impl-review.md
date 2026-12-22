<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Cambridge group review with a fixed frame

- **Plan**: context/changes/group-review-fixed-layout/plan.md
- **Scope**: Phases 1–2 of 2 (full plan)
- **Date**: 2026-12-21
- **Verdict**: APPROVED
- **Findings**: 0 critical, 2 warnings, 4 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | WARNING |
| Safety & Quality | WARNING |
| Architecture | PASS |
| Pattern Consistency | PASS |
| Success Criteria | PASS |

Success criteria: lint, `tsc --noEmit`, build and 1042 unit tests pass (2026-12-21). The browser check passed at 1280, 820 and
390 px in Polish and English, with no console errors.

## Findings

### F1 — Owner decisions not recorded in the change folder

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: cambridge-report.component.html:58-147, cambridge-group-overview.component.scss (header block)
- **Detail**: Phase 2 delivers two changes outside the plan. The name and class move into "Basic information" in a group, and
  the group header is lower. Code comments credit the owner (2026-12-21), but neither `change.md` nor `plan.md` recorded them.
  Owner decisions A–C were only in `change.md`.
- **Fix**: Record D and E in `change.md` Notes, add an addendum for A–E to `plan.md`, and list them in the PR body.
- **Decision**: FIXED

### F2 — Every keystroke recomputes the warnings and rows of the whole group

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/app/cambridge-report/group/cambridge-group.ts:129-182
- **Detail**: `live` changes on every `valueChanges`. Then `openWarnings` runs for all N students, and `rows` rebuilds every
  row. `writeReport` also emits many `valueChanges`, and each of them runs `readReport()`. With a class-sized group the cost is
  negligible. Cost at about 100 students is S-25's subject.
- **Fix**: Cache the warnings of saved reports per student, and compute only the selected student's from `live`.
  - Strength: Constant work per keystroke.
  - Tradeoff: A second code path, and more state to keep in step.
  - Confidence: MED — not measured yet.
  - Blind spot: No profile at 100 students.
- **Decision**: SKIPPED — deferred to S-25 (performance with ~100 students), where it is measured first.

### F3 — Row count follows the live form, name and scores do not

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/app/cambridge-report/group/cambridge-group.ts:174-180
- **Detail**: While the teacher types, the warning count in the row updates. The name and scores in that row update only after
  a switch.
- **Fix**: Accept. Warnings are the only row data that the acceptance criteria want live.
- **Decision**: SKIPPED

### F4 — Literal sizes copied from report-nav and shell into the frame height

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: cambridge-group-overview.component.scss (`$type-bar-room`, `$shell-extra-top-desktop`)
- **Detail**: `44px + 14px` and `4px` copy values that report-nav.component.scss and shell.component.scss own. If either file
  changes, the frame silently overflows or leaves a gap.
- **Fix**: Move both values to tokens in `_spacing.scss`, and use them in all three files. That belongs in clean-up issue #130.
- **Decision**: SKIPPED — goes to #130.

### F5 — Small duplications and spare literals

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: open-warnings.ts:11, cambridge-group-settings.component.ts:16, cambridge-group-overview.component.scss (`.settings-summary`)
- **Detail**: This is the third copy of `RECOMMENDATION_TAKE_EXAM = '3'`. `isSet` repeats the private copy in
  cambridge-group.ts. Literal 32 px and 8 px are used where `ds.$distance-32` and `ds.$distance-8` exist.
- **Fix**: Share the constant and `isSet`, and use the tokens. That belongs in #130.
- **Decision**: SKIPPED — goes to #130.

### F6 — `margin-top: -20px` relies on Material's subscript height

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: cambridge-group-settings.component.scss:51
- **Detail**: The offset depends on the 22 px subscript line inside Material. It breaks silently if Material changes.
- **Fix**: Use `subscriptSizing="dynamic"` on those selects. That belongs in #130.
- **Decision**: SKIPPED — goes to #130.
