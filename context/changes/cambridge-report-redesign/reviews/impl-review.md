<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Cambridge report in the new layout

- **Plan**: context/changes/cambridge-report-redesign/plan.md
- **Scope**: All phases (3 of 3)
- **Date**: 2026-12-10
- **Verdict**: APPROVED
- **Findings**: 0 critical, 2 warnings, 2 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | PASS |
| Safety & Quality | WARNING |
| Architecture | PASS |
| Pattern Consistency | PASS |
| Success Criteria | PASS |

Plan drift: every planned change matches. The pdfmake definition (`generatePDF` to the end of
`cambridge-report.component.ts`) is byte-identical to `origin/develop`; no forbidden file changed;
the 15 new `cambridgeForm.*` keys are in both language files. Extras are comment updates and the
browser-check fix `b8a6e57`, which is in the spirit of the plan. Automated criteria re-run after
`b8a6e57`: lint, `tsc --noEmit`, build and 599/599 unit tests green.

## Findings

### F1 — Per-row score subscriptions outlive their rows

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/app/cambridge-report/cambridge-report.component.ts:482-489
- **Detail**: Each row's `score.valueChanges` subscription ends only with the component
  (`takeUntilDestroyed(this.destroyRef)`). `onRemoveExamTerm` and the exam-type `clear()` leave the
  old subscriptions alive. Functionally harmless (removed controls never emit again), but they
  accumulate while the tab stays open: 3–5 per exam-type change, one per removed test.
- **Fix**: Give each row its own end signal (a `Subject` per row, completed on remove and before `clear()`).
- **Decision**: SKIPPED — bounded by user clicks, no behavioural effect; listed in the PR body as an open "should fix".

### F2 — Arrow keys on the exam-type chips wipe typed scores

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/app/cambridge-report/cambridge-report.component.ts:388-395, cambridge-report.component.html:122-127
- **Detail**: The single-choice chips are a native radio group, where arrow keys change the value at
  once. A keyboard user moving across the types resets all skill rows on every step. Reset without
  asking is the owner's decision of 2026-12-10 (as the mockup); this finding is only about the
  keyboard path making it easy to trigger.
- **Fix**: Ask through the existing `confirm-dialog` only when a row holds a score; otherwise reset as now.
  - Strength: Protects typed data; keeps the mockup behaviour for an empty form.
  - Tradeoff: Reverses part of an owner decision; adds a dialog path and specs.
  - Confidence: MED — depends on how teachers actually use the keyboard here.
  - Blind spot: Not tested with a screen reader.
- **Decision**: ACCEPTED for now — owner's decision; raised in the PR body for the owner.

### F3 — Manual check 2.6 passed with a stale-rows bug

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: src/app/cambridge-report/exam-term-rows/exam-term-rows.component.ts
- **Detail**: 2.6 ("changing it starts over") was ticked, but switching between two types that share
  arrays (A2 Key → B1 Preliminary) left the old rows on screen under OnPush. Found in the `/task`
  browser check.
- **Fix**: The card marks itself for check on its array's `valueChanges`, pinned by a spec.
- **Decision**: FIXED — b8a6e57

### F4 — Template reads non-signal form state

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/app/cambridge-report/cambridge-report.component.html:195
- **Detail**: `form.controls['examRecommendationOptions'].value` is a plain read; it refreshes only
  because the `formValue` signal is read elsewhere in the same template.
- **Fix**: Read it from `formValue()` like the summaries.
- **Decision**: FIXED — read through a `showsRecommendedExam` computed, pinned by a spec (also the pr-reviewer nit).
