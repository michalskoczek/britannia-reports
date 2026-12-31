<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Report page fits a phone with long names

- **Plan**: context/changes/report-phone-overflow/plan.md
- **Scope**: Phase 1 of 1
- **Date**: 2026-12-30
- **Verdict**: APPROVED
- **Findings**: 0 critical 1 warning 4 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | PASS |
| Safety & Quality | WARNING |
| Architecture | PASS |
| Pattern Consistency | PASS |
| Success Criteria | PASS |

Success criteria, run again for this review: lint, `tsc --noEmit`, build, 1169 unit tests and all 16 e2e tests pass.
The red run of the new test before the fix (1.1) was not repeated. In the browser, turning the fix off made the page 440 px wide at 360 and 390 px in all four reports.

## Findings

### F1 — Test lookups read only the first page of a collection

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: test/e2e/fixtures/app.ts, `Roster.findByName` and `TemplateStore.findByName`
- **Detail**: Both read the collection once and ignore `nextPageToken`. With a long local list, a test document on a later page would be neither deleted nor reported. The lookups were there before this change; the emulator's page size was not checked. CI starts empty.
- **Fix**: Page through the results, as `test/perf/lib/firestore-rest.mjs` does.
- **Decision**: SKIPPED — not changed by this branch; named in the PR

### F2 — Width compared with the viewport, not with `clientWidth`

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: test/e2e/report-phone-width.spec.ts:80
- **Detail**: In a headed run on Windows a visible scrollbar would probably narrow the page and fail the test. Headless runs, local and CI, are not affected.
- **Fix**: Compare `scrollWidth` with `clientWidth`.
- **Decision**: SKIPPED — the suite runs headless; named in the PR

### F3 — One failed delete skips the other

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: test/e2e/report-phone-width.spec.ts:43
- **Detail**: If deleting the student throws, the template is not deleted. This needs the emulator to fail during the teardown.
- **Fix**: `Promise.allSettled` for the two deletes.
- **Decision**: SKIPPED — low risk

### F4 — `realizedMaterial` is required but unused for two kinds

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: test/e2e/fixtures/app.ts, `TestTemplate`
- **Detail**: Cambridge and Teddy Eddie templates have no such field, so the seed drops it. The comment says so.
- **Fix**: Make the field optional.
- **Decision**: SKIPPED — documented in the comment

### F5 — The test plan still counts four e2e tests

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: context/foundation/test-plan.md:139
- **Detail**: "Four tests" was out of date before this branch, and the new spec adds to it. The plan limits this edit to one sentence in §7.
- **Fix**: Update the description of the e2e layer in one pass.
- **Decision**: SKIPPED — older documentation debt; named in the PR
