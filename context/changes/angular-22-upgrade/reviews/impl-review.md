<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Angular 22 Upgrade

- **Plan**: context/changes/angular-22-upgrade/plan.md
- **Scope**: All phases (6 of 6), commits b326a35..8a9a5a9
- **Date**: 2026-12-09
- **Verdict**: NEEDS ATTENTION
- **Findings**: 0 critical, 2 warnings, 4 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | WARNING |
| Safety & Quality | WARNING |
| Architecture | PASS |
| Pattern Consistency | WARNING |
| Success Criteria | PASS |

Success criteria re-run at 8a9a5a9: no `Eager`, every `@Component` file names `OnPush`, no removed package in `src`, `eslint.config.js` unchanged against b326a35, no `ignoreDeprecations`, one `firebase` (12.19.0), lint exit 0, `tsc --noEmit` clean, 486/486 unit tests, production, development and staging builds pass. Rules 36/36 and e2e 4/4 ran in Phase 5. Manual 3.5 and 5.3 confirmed by the owner. No `expect(...)` line changed anywhere in the range.

## Findings

### F1 — Material error state goes stale in four form controls under OnPush

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/app/shared/components/form/input-text/input-text.component.ts:9-16,57; textarea/textarea.component.ts; select/select.component.ts:89; date/date.component.ts:81
- **Detail**: All four show the red error through a `ParentErrorStateMatcher` that reads the parent control's `invalid`/`touched`/`dirty`. Material recomputes `errorState` in `MatInput`/`MatSelect` `ngDoCheck`, which runs only when the wrapper's view is checked. Under OnPush that happens after an event inside the wrapper or an input change; `writeValue` only calls `control.setValue(..., { emitEvent: false })` and marks nothing. Before this change the wrappers were Default, so it ran every cycle. Scenario: on the semester form, touch the empty "student name" field (it turns red), then pick a student in the picker (`patchValue`): the field shows the name and stays red with "field is required". Same after applying a template to a touched empty field, and on the roster when "Edit" fills a panel whose empty field was touched. The reverse (a template clearing a touched field) shows no error. `rating.component.ts` got exactly this fix in Phase 3 (an `isError` signal fed by `control.events`); these four were missed. The Phase 3 manual check did not cover "touched empty field, then filled from outside".
- **Fix**: In each of the four wrappers, subscribe to the parent control's `events` (`this.ngControl?.control?.events`, cleaned up with the file's existing `takeUntil(destroy$)`) and call `ChangeDetectorRef.markForCheck()`; add one spec per wrapper: "a touched invalid field clears its error when the parent patches a value".
  - Strength: Same signal as the rating fix (`control.events`), smallest change that restores the Default-era behaviour; `markForCheck` is what src/CLAUDE.md names as the fallback when a signal would reshape code (the matcher is a value handed to a Material API).
  - Tradeoff: Four near-identical edits; the matcher is already copied in four files, so a shared helper would be cleaner but is a refactor beyond what OnPush needs.
  - Confidence: MED — mechanism verified in the code and in Material's `ngDoCheck`; the stale screen itself is not yet reproduced in the browser.
  - Blind spot: `control.events` does not fire for writes with `emitEvent: false` (same limitation noted for rating at rating.component.ts:131).
- **Correction (triage, 2026-12-09)**: The scenario in Detail does not happen in the app today. Every app control with `Validators.required` also passes `[required]="true"`, which puts a required validator on the wrapper's inner control; Angular 22 keeps that control's status in a signal the inner `NgControlStatus` host binding reads, so a parent write flips the inner status and refreshes the OnPush view. Confirmed in specs (with `[required]` the stale state does not occur) and in the browser. The gap is real but latent: a parent validator without a matching `[required]` (or any non-required validator, or a touched change made from outside) leaves the error stale. Two of the new specs failed before the fix (input-text, textarea), all pass after.
- **Decision**: FIXED — `watchParentControl()` in the four wrappers marks the view for check on every parent control event; four spec blocks (8 specs) under a host without `[required]`; textarea gets its first spec file. Lint, `tsc`, 494/494 unit tests and three builds pass; browser check: a touched empty "Imię i nazwisko ucznia" turns red, "Dodaj i wybierz" fills it and the error clears.

### F2 — Formatting changes outside the contract, PDF builders included

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: src/app/year-report/year-report.component.ts:476-482,507-512,706,748; src/app/semestr-report/semestr-report.component.ts:1-11,458-464; app.component.ts; app.config.ts:85; tsconfig.app.json; tsconfig.spec.json; unsaved-report.guard.spec.ts
- **Detail**: The Phase 2 commit (90af81e) re-wrapped and re-indented code the plan said only the decorator would touch, including lines inside the year-end `pdfmake` definition (indentation, `}, {` split, trailing comma, a `;`). Every hunk is formatting only, nothing semantic, and the Phase 5 comparison shows all eight PDFs byte-identical apart from the date stamp and `/ID`. The commit message does not mention it. Also outside the written contract, disclosed at the time: Phase 4 changed 16 specs (plan listed 8) and one src/CLAUDE.md sentence; Phase 6 corrected two more stale src/CLAUDE.md paragraphs (CLI alignment, `withXhr`).
- **Fix**: State in the PR body that `ng update` reformatted these files and that the PDF check covers the builders.
- **Decision**: ACCEPTED — goes into the PR body: `ng update` reformatted these files; the Phase 5 PDF check covers the builders (see follow-ups/review-fixes.md).

### F3 — Stale "Angular 21" comment in app.config.ts

- **Severity**: 🔍 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/app/app.config.ts:54
- **Detail**: The comment still reads "Angular 21 is zoneless without this line"; src/CLAUDE.md now says 22.
- **Fix**: Change "Angular 21" to "Angular 22" in the comment.
- **Decision**: FIXED — comment now reads "Angular 22".

### F4 — Plan's range-style sentence does not match the baseline

- **Severity**: 🔍 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: context/changes/angular-22-upgrade/plan.md:109
- **Detail**: The Phase 2 contract says "`~` for framework packages". At b326a35 `@angular/core`, `common`, `compiler` and `compiler-cli` were already `^`; no package changed range style. The code is right, the sentence is wrong.
- **Fix**: Note it in the PR body; leave the plan block as written.
- **Decision**: ACCEPTED — goes into the PR body; the plan block stays as written (see follow-ups/review-fixes.md).

### F5 — MATERIAL_ANIMATIONS provider literal repeated in 16 specs

- **Severity**: 🔍 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: 16 `*.spec.ts` files under src/app (31 occurrences)
- **Detail**: The plan's contract asked for the literal. `translateTestingProviders` in `shared/testing/translate-testing.ts` shows the project already shares spec providers through a helper; several of the new provider lines exceed 120 characters.
- **Fix**: Leave as is for this change; a shared `animationsDisabledTestingProviders` helper is a candidate for a later cleanup.
- **Decision**: ACCEPTED — the literal stays for this change; a shared spec helper is a later cleanup.

### F6 — rating's isError misses writes with emitEvent: false

- **Severity**: 🔍 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/app/shared/components/form/rating/rating.component.ts:131
- **Detail**: `control.events` does not emit for a parent write with `{ emitEvent: false }`, so `isError` would keep its old value. No such write reaches a rating control today.
- **Fix**: None now; keep in mind if a silent write to a rating control is added.
- **Decision**: ACCEPTED — noted; no silent write reaches a rating control today.
