<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Student Roster Redesign Implementation Plan

- **Plan**: context/changes/student-roster-redesign/plan.md
- **Scope**: All phases (1–5 of 5)
- **Date**: 2026-12-04
- **Verdict**: NEEDS ATTENTION
- **Findings**: 0 critical, 2 warnings, 6 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | WARNING |
| Safety & Quality | WARNING |
| Architecture | PASS |
| Pattern Consistency | WARNING |
| Success Criteria | PASS |

Success criteria evidence:
- lint: 0 errors
- `tsc --noEmit` for app and spec: 0 errors
- unit tests: 372 SUCCESS
- build: OK
- e2e: 4/4 passed
- pl/en key parity: identical
- Progress: 24/24 `[x]`, manual items confirmed by the user

## Findings

### F1 — Report marked pristine before the leave actually happens

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/app/shell/unsaved-report.service.ts:60 (callers: shell `requestTab`, `unsavedReportGuard`, header `signOut`)
- **Detail**: `confirmLeave()` calls `form.markAsPristine()` as soon as the teacher confirms. It does not wait for the navigation, tab switch or sign-out to happen. If that step does not complete, the typed report stays on screen but counts as saved, and the next leave drops it without asking. Two ways this can happen:
  - the navigation is superseded by another one;
  - `session.signOut()` rejects while the session is still authorized, and `signInGuard` sends the teacher back to `''`.

  This is an edge case, but it is exactly the silent loss S-06 set out to prevent.
- **Fix**: Have `confirmLeave()` only answer, and let each caller mark the form pristine after its own action succeeds (tab set, navigation resolved `true`). Add a spec for the case "sign-out rejects".
  - Strength: The prompt is then tied to what actually happened, not to the click.
  - Tradeoff: Three call sites change. The guard path needs care, because the navigation completes after `canDeactivate` returns.
  - Confidence: MED — the guard path may need a `NavigationEnd` check rather than a simple await.
  - Blind spot: How often supersession really happens in practice has not been measured.
- **Decision**: FIXED — `confirmLeave()` only answers; new `release()` called by the header after a successful `session.signOut()`; specs for service and header (failed sign-out keeps the report unsaved); `src/CLAUDE.md` updated.

### F2 — A superseded hand-off navigation wipes the next student

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/app/students/student-roster/student-roster.component.ts:316
- **Detail**: `writeReport` calls `handoff.clear()` whenever `navigateByUrl` resolves `false`, and a superseded navigation also resolves `false`. A double click, or a second "Write a report" during the first navigation, lets the first call clear the id the second one wrote. The shell then opens on the default tab with no student and no message.
- **Fix**: Clear only when the waiting id is still this call's: `if (!ok && this.handoff.studentId() === student.id) this.handoff.clear();`, plus a spec for it.
- **Decision**: FIXED — `writeReport` clears only its own student id; spec for a superseded first navigation.

### F3 — Picker can take the hand-off after it was destroyed

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/app/students/student-picker/student-picker.component.ts:215-246
- **Detail**: On the not-cached path, `reload()` awaits and then runs `applyHandoff()` even if the picker was destroyed in the meantime (for example after a tab switch during the load). The dead picker takes the id and calls `pick()`. This is unlikely, because coming from the roster almost always uses the cached roster.
- **Fix**: Inject `DestroyRef` and skip `applyHandoff()` once it has fired.
- **Decision**: FIXED — `applyHandoff()` returns when `DestroyRef.destroyed`; spec for a picker removed during the load.

### F4 — Typed roster form is dropped silently when leaving /students

- **Severity**: 💡 OBSERVATION
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/app/students/student-roster/student-roster.component.ts:312 (also header nav)
- **Detail**: The unsaved prompt covers only report forms, as the plan scoped it. Now that "Write a report" sits next to an open add/edit panel, leaving `/students` mid-edit is a one-click loss.
- **Fix**: A product decision. Either accept it as in scope, or record it as a roadmap item that extends the unsaved prompt to the roster panel.
  - Strength: Recording it keeps S-06 closed without growing it.
  - Tradeoff: The loss remains until the item is built.
  - Confidence: HIGH — the behaviour matches the plan's stated scope.
  - Blind spot: How often teachers edit and then jump to a report has not been checked.
- **Decision**: DEFERRED — Parked entry "Ask before dropping a typed student form" in `context/foundation/roadmap.md` (user decision 2026-12-04).

### F5 — Unplanned global router setting and report template edit

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: src/app/app.config.ts:73; src/app/semestr-report/semestr-report.component.html:56,64
- **Detail**: The plan does not mention either change.
  - `withRouterConfig({ canceledNavigationResolution: 'computed' })` changes every cancelled navigation. It is needed for manual check 3.5, the Back button followed by "stay".
  - The semester template swaps `field-half` for `field-name`. The plan said layout fixes would be "SCSS only". The `.ts` and PDF guardrail held.
- **Fix**: Name both in the PR description so the reviewer sees them.
- **Decision**: QUEUED — name both changes in the PR description (`follow-ups/review-fixes.md`).

### F6 — Breakpoint values shift screens this branch did not touch

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: src/assets/styles/utils/_breakpoints.scss:2-3
- **Detail**: `$tablet` moves from 768 to 640 px and `$desktop` from 1200 to 1024 px. Consumers this branch did not change, such as `button.component.scss:41`, now switch at different widths. This is planned and screen-only, and the PDF is unaffected.
- **Fix**: List the moved thresholds in the PR so staging checks cover the old screens.
- **Decision**: QUEUED — list the moved thresholds in the PR description (`follow-ups/review-fixes.md`).

### F7 — Hardcoded px font sizes in new SCSS

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/app/shared/components/form/segment/segment.component.scss:88,93; src/app/shared/components/UI/header/header.component.scss:149,168
- **Detail**: `src/CLAUDE.md` requires new component SCSS to use the typography tokens instead of px font sizes. The four places above hardcode 12, 13, 20 and 14 px.
- **Fix**: Replace them with the closest `ds` typography tokens, or note why no token fits.
- **Decision**: CORRECTED FINDING — there is no type scale (`docs/design-language.md`), so inline px font sizes are the documented practice; the contradicting `src/CLAUDE.md` sentence was reworded instead of the SCSS.

### F8 — Template delete buttons share one accessible name

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/app/templates/template-list/template-list.component.html:132-139
- **Detail**: Every row's button is announced as "Delete" (`templates.delete`), so screen-reader users cannot tell the rows apart. The roster names the student in each button (`students.deleteStudent` with `nameParams`).
- **Fix**: Add an `[attr.aria-label]` with a `templates.deleteNamed` key (pl/en) that carries the template name.
- **Decision**: FIXED — optional `ariaLabel` input on `app-button`; `templates.deleteNamed` (pl/en) names the template; spec added.
