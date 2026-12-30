<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Performance check with about 100 students and 100 templates

- **Plan**: context/changes/performance-check/plan.md
- **Scope**: all 4 phases (732a627..cce11cd)
- **Date**: 2026-12-28
- **Verdict**: NEEDS ATTENTION
- **Findings**: 0 critical, 4 warnings, 4 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | WARNING |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

Checked on the final content: lint, types, build, 1169 unit tests, 26 script tests, e2e list unchanged (8 tests). Every
number in the verdict tables matches the raw results. No finding changes a verdict or needs a new measurement. No
path was found for the scripts to touch production or for the clean-up to delete a document outside its run.

## Findings

### F1 — The rehearsal note can lead to an app connected to production

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: docs/performance-check.md, last paragraph
- **Detail**: It asks for an optimised build on localhost:4200 without a command. A plain `ng build` uses `environment.prod.ts`: the production project, emulators off. The spec checks only the address. It would stop before saving, because production lists hold no records of the run, but it would open the real project.
- **Fix**: Give the exact command used in the rehearsal (`npx ng build --configuration development --optimization --output-hashing all`) and warn against the `production` configuration.
- **Decision**: FIXED

### F2 — The results table of a failed run looks complete

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: test/perf/lib/results-reporter.ts, test/perf/lib/results.ts (`toMarkdown`)
- **Detail**: Rows of a failed scenario disappear and the Markdown file does not say so. It happened in the main staging run (phone T5).
- **Fix**: Write the status and the failed scenarios into the Markdown file.
- **Decision**: FIXED

### F3 — T2 does not check that the list was filtered

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: test/perf/performance.spec.ts:124
- **Detail**: Only the search box and the state of the chips are asserted. If filtering broke or gained a delay, T2 could report "met" without measuring it. Today's numbers are not affected: the filter is synchronous.
- **Fix**: Assert the narrowed list after typing and the full list after clearing. Done after the timed runs (`pr-reviewer` found that the first version ran before them and warmed the list up), so a filter that answers late is still not caught; the document says so.
- **Decision**: FIXED

### F4 — The document leaves out or blurs some conditions

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: docs/performance-check.md, src/CLAUDE.md:28 and :147, context/foundation/roadmap.md:429
- **Detail**: Lighthouse ran with the app already in the browser cache, at its own screen sizes (mobile 412 × 823) and with simulated throttling, and the document does not say so. The "10 loads" column of the reads is calculated, not measured. The steps omit the three Lighthouse runs and how to get the file sizes. `src/CLAUDE.md` says clean-up needs `--confirm` only on staging (it always does) and calls `test/rules/` the only non-Karma suite. The roadmap entry still lists settled questions.
- **Fix**: Correct the texts.
- **Decision**: FIXED

### F5 — Clean-up can get stuck without saying how to go on

- **Severity**: 🔵 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: test/perf/cleanup.mjs:50
- **Detail**: If someone adds or removes a record after the seed, the count check fails on every repeat, the run file stays and the next seed is refused. Nothing wrong is deleted.
- **Fix**: Name the manual step in the error and in the document.
- **Decision**: FIXED

### F6 — Failures at the edges are handled poorly

- **Severity**: 🔵 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: test/perf/lib/fixtures.ts:89 and :139, test/perf/lib/results-reporter.ts:49
- **Detail**: A download that never starts hangs for 30 minutes. A tab can stay open after an error. An error from git loses the results of the whole run, and the recorded commit does not show uncommitted changes.
- **Fix**: Add a 60 s limit with a clear message, close the tab in a `finally`, tolerate a git error and mark uncommitted changes.
- **Decision**: FIXED

### F7 — Three limits of the method are not stated

- **Severity**: 🔵 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: docs/performance-check.md, "Limits of the method"
- **Detail**: The spec reads LCP as soon as the list is on screen, so it can be too low. The T7 guard proves that a preview rendered, not that a key met the render. Download times compare two clocks.
- **Fix**: State them in the document.
- **Decision**: FIXED

### F8 — The script tests do not run in CI

- **Severity**: 🔵 OBSERVATION
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Success Criteria
- **Location**: .github/workflows/ci.yml
- **Detail**: `npm run perf:test` covers the target guard and the clean-up filter and needs no emulator, but nothing runs it automatically.
- **Fix**: Add it to CI.
  - Strength: catches a broken guard before the next manual run.
  - Tradeoff: changes a required CI job; the plan kept this work out of CI.
  - Confidence: MEDIUM — the scripts change rarely.
  - Blind spot: None significant.
- **Decision**: SKIPPED (owner, 2026-12-30)
