# Report page fits a phone with long names: Implementation Plan

## Overview

On a phone the report page scrolls sideways once a long student or template name is chosen (#183, S-30, FR-019). The fix is one CSS declaration in each of the four report forms, below 640 px only, guarded by one browser test.

## Current State Analysis

Reproduced on 2026-12-30 on the local emulators, in the built-in browser, with made-up names:

| Report (all four gave the same numbers) | 390 px | 360 px |
| --- | --- | --- |
| Short names or nothing chosen | 390 (semester, nothing chosen) | not measured |
| `PERF-my78qq6z Adam Sekundowy` + `PERF-my78qq6z <kind> 01` | **417** | not measured |
| 69-character student name + about 95-character template name | **440** | **440** |
| The same long names with the fix injected | 390 | 360 |

**The cause guessed in #183 is not the cause.** Adding `min-width: 0` to `.template-panel-select`, and also to both selects and `.student-picker-main`, leaves the page at 417 px.

**The confirmed cause** is `flex-wrap: wrap` on `.context-strip`. Below 1024 px the strip turns into a column but keeps `wrap` from the desktop row. A column that may wrap sizes its line by the widest item's content, not by the container, so one long name makes the student column, the template column and the period column all wider than the card. With `flex-wrap: nowrap` the columns get the card's width, and Material's own ellipsis shortens the name.

Checked and already fine, so not touched: the collapsed context card (long names wrap inside it), the Cambridge group view from a CSV file at 360 px.

### Key Discoveries:

- The `.context-strip` rule is repeated in `semestr-report`, `year-report`, `cambridge-report` and `teddy-eddie-report` `.component.scss`. It already has a `breakpoint-max-desktop()` block with `flex-direction: column`.
- `ds.breakpoint-max-tablet()` is `width < 640px`, the phone of FR-019.
- The shortened name is cut by CSS only (`text-overflow: ellipsis` in Material). The combobox keeps the whole name in the DOM, so a screen reader gets all of it. No ARIA change is needed.
- At 640 px (Teddy Eddie, long names, quick-add open) every box in the strip has the same position with and without the fix.
- Karma cannot see this: its window is wider than 640 px, so the phone rules never apply. A browser test with a phone viewport is the cheapest layer that can.

## Desired End State

At 360 and 390 px, with a long student name and a long template name, `document.documentElement.scrollWidth` equals the viewport width in all four reports. The names end with an ellipsis on screen and are complete in the accessibility tree. From 640 px up nothing changes. PDFs do not change.

## What We're NOT Doing

- No change to tablet or desktop styles.
- No merging of the four copies of `.context-strip` into a shared style (a refactor of its own).
- No change to `template-panel` or `student-picker`: they are not the cause.
- No change to PDF definitions, so no PDF fidelity run.
- Not the message that covers the bottom navigation (noted in #183 as "for a decision"), not #182, not #130.

## Implementation Approach

Test first: write the browser test, see it fail in all four reports, then add the declaration.

## Phase 1: Keep the stacked context strip inside the phone

### Overview

The regression test, the fix, and the two documents that would otherwise be out of date.

### Changes Required:

#### 1. Regression test

**File**: `test/e2e/report-phone-width.spec.ts` (new)

**Intent**: For 360 and 390 px, open each of the four reports, choose a long student name and a long template name, and check that the page does not scroll sideways and that both comboboxes still hold the full names.

**Contract**: Follows `test/e2e/seed.spec.ts` and the root `CLAUDE.md` e2e rules (role locators, no fixed waits, own data, own cleanup). The names carry a per-run stamp.

#### 2. Test fixtures

**File**: `test/e2e/fixtures/app.ts`

**Intent**: Let the test put a student and a template of any kind straight into the emulator, as `template` already does for two kinds.

**Contract**: `Roster` gains `seed`; `SeedTemplateKind` and `seedFields` also cover `cambridge` and `teddyEddie`. Existing fixtures and specs behave as before.

#### 3. The fix

**Files**: `src/app/semestr-report/semestr-report.component.scss`, `src/app/year-report/year-report.component.scss`, `src/app/cambridge-report/cambridge-report.component.scss`, `src/app/teddy-eddie-report/teddy-eddie-report.component.scss`

**Intent**: Stop the stacked strip from taking its width from the longest name.

**Contract**: Inside `.context-strip`, a `ds.breakpoint-max-tablet()` block with `flex-wrap: nowrap` and a short comment with the reason.

#### 4. Documents

**Files**: `docs/design-language.md` (table of breakpoint uses), `context/foundation/test-plan.md` §7

**Intent**: Name the new use of the phone breakpoint, and record that a phone-width check is allowed in e2e because no cheaper layer can see it.

**Contract**: One table cell and one dated sentence.

### Success Criteria:

#### Automated Verification:

- The new test fails before the fix in all four reports and passes after it
- The whole e2e suite passes: `npm run e2e`
- Lint passes: `npm run lint`
- Types pass: `npx tsc --noEmit`
- Build passes: `npm run build`
- Unit tests pass: `npm test -- --watch=false --browsers=ChromeHeadless`

#### Manual Verification:

- On a phone, or at 360 and 390 px, a report with long names does not scroll sideways and the names end with an ellipsis
- At 820 and 1280 px the context card looks the same as before

---

## Testing Strategy

One e2e spec, as above. In the built-in browser: four reports, 360, 390, 820 and 1280 px, Polish and English, quick-add open, collapsed card, Cambridge group from a file, console. At 820 and 1280 px the positions of all boxes in the strip are compared with and without the fix.

## References

- Issue: https://github.com/michalskoczek/britannia-reports/issues/183
- Roadmap: `context/foundation/roadmap.md`, S-30

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Keep the stacked context strip inside the phone

#### Automated

- [x] 1.1 The new test fails before the fix in all four reports and passes after it — 3fe7e70
- [x] 1.2 The whole e2e suite passes: `npm run e2e` — 3fe7e70
- [x] 1.3 Lint passes: `npm run lint` — 3fe7e70
- [x] 1.4 Types pass: `npx tsc --noEmit` — 3fe7e70
- [x] 1.5 Build passes: `npm run build` — 3fe7e70
- [x] 1.6 Unit tests pass: `npm test -- --watch=false --browsers=ChromeHeadless` — 3fe7e70

#### Manual

- [x] 1.7 On a phone, or at 360 and 390 px, a report with long names does not scroll sideways and the names end with an ellipsis — 3fe7e70
- [x] 1.8 At 820 and 1280 px the context card looks the same as before — 3fe7e70
