# Redesign Clean-up Implementation Plan

## Overview

One clean-up pass over what the v2 redesign left behind (issue #130): translation keys, styles and code with no reader are removed, copies are merged into shared code, and every item that stays gets a written reason. Nothing a teacher sees changes, on screen or in a PDF.

## Current State Analysis

Every item in the issue, and the four deferred to it in archived reviews, was checked again on 2027-01-02 against `develop` at `bfec058`. Result per item:

| # | Item | Found today | Outcome |
| --- | --- | --- | --- |
| 1 | Teddy Eddie table keys (`wayInLevel`, `schoolPurpose`, `withoutThisLine`, `selectStudentsClassToShowTable`, `studentAge`) | no reader | remove |
| 2 | `cambridgeReport` key | no reader | remove, `cambridge` stays |
| 3 | Any other key without a reader | 28 more, listed in Phase 1 | remove |
| 4 | `::ng-deep .mat-mdc-row` in the semester and year-end styles | only `RatingScaleComponent`, itself unused, has a `mat-table` | remove |
| 5 | `patterns/_data-table.scss` | no consumer | remove |
| 6 | Path-card styles in year-end and Teddy Eddie | identical blocks | shared pattern |
| 7 | `$type-bar-room`, `$shell-extra-top-desktop` | copies of sizes in `report-nav` and `shell` | tokens in `_spacing.scss` |
| 8 | Literal 32 px and 8 px in the group overview | present | tokens |
| 9 | `margin-top: -20px` in the group settings | tied to Material's 22 px subscript line | **changed from the issue:** keep the offset, derive it from one shared constant (owner, 2027-01-02) |
| 9b | `margin-top: -20px` in `student-form` | not the same offset: it is the 20 px label of the segment | keep, its comment already says so |
| 10 | `resultOfExam` on `CambridgeReportComponent` | no reader of the member; the constant itself is used | remove the member |
| 11 | `yearForm.*` keys read by Teddy Eddie | the Cambridge form never needed them, so the issue's condition is not met | keep (owner, 2027-01-02) |
| 12 | `animationsDisabledTestingProviders` | literal repeated in 23 spec files | shared helper |
| 13 | `RECOMMENDATION_TAKE_EXAM` | defined three times | one definition |
| 14 | `isSet` | defined twice | one definition |
| 15 | `report-material-choice.ts`, `report-book-choice.ts` in `shared/` | pure helpers | move to `helper/` |
| 16 | `year` branch of the e2e template seed | **used since S-30** by `report-phone-width.spec.ts` | keep |
| 17 | Context-strip styles | identical in **four** report forms, not three | shared pattern, S-30 phone rule included |
| 18 | `pluralForm` and `testCountKey` | the same rule twice | `testCountKey` calls `pluralForm` |
| 19 | `.visually-hidden` | three copies: semester, Cambridge and `report-nav` | shared mixin |
| 20 | `$header-pinned-offset` | has a user since S-22; `student-panel` still holds 88 px | use the token there |

The scan also found dead code the issue does not name. The owner decided on 2027-01-02 to remove all of it; it is listed in Phase 1.

## Desired End State

- No translation key, stylesheet, mixin, component or class member known to be unused remains, except those listed above as kept.
- Each repeated block above has one definition.
- All gates are green, the eight fidelity PDFs are unchanged, and the compiled CSS differs only where this plan says so.

### Key Discoveries:

- Keys are also built at runtime: `templates.fields.*`, `templates.fills.*`, `templates.kinds.*`, `templates.saveDialog.lead.*`, `students.fields.*`, `cambridgeGroup.filter.*`, `cambridgeGroup.status.*`, `cambridgeGroup.download.*`. A literal search reports them as unused; all of them are used and stay.
- `schoolYear`, `certificationPurpose` and `reportType` appear in code only as form control names, so their top-level keys have no reader.
- The lowercase key `osoba dorosła` is not the stored class value `Osoba dorosła`, which reads the key `adult`.
- `csv/` helpers cannot import from `cambridge-report.component.ts` without a cycle, and the `csv/` folder already imports from `shared/exams.ts`.
- `mat-radio-button` has no user left, so the second escaping block in `semestr-report.component.scss` is dead too.

## What We're NOT Doing

- No visible change, no change to a PDF definition or its inputs, no `firestore.rules` change, no new dependency.
- No new namespace for the `yearForm.*` keys, no `subscriptSizing` input on the shared controls.
- No removal of `::ng-deep .mat-mdc-form-field-flex` in `date.component.scss`: it sizes every form field.
- No sharing of blocks nobody listed (`.report`, `.form-section`, `.field-row`, `.identity-toggle`, `.generate-btn`), and no reviving of #182.
- No fix for the semester form's `recommendationToCambridgeExam` checkbox (see Open finding). Archived documents are not edited.

## Open finding, outside this change

The semester form shows the checkbox `recommendationToCambridgeExam`, but its text has not reached the PDF since `4eabc63` (2026-01-11), which dropped the only call of `recommendationToExamCambridge`. Printing it again would change a PDF, so it is reported to the owner and not touched. Phase 1 removes only the uncalled method.

## Implementation Approach

Remove first, then share styles, then share code, then update documents and verify. Style sharing is proved by comparing compiled CSS: a mixin that replaces a copied block must compile to the same rules.

## Critical Implementation Details

- **Debug & observability**: the baselines were taken from unchanged code at `bfec058`. They are in the sessions' shared notes folder, `C:\Users\Michał\AppData\Roaming\Claude\side-session-notes\local_b564a5b0-a71c-423b-b91b-255ba2c038af\redesign-cleanup`: `before-pdfs/`, `before-css/` and `compile-css.cjs` (run from the repo root with an output folder). Before the "after" capture, move `docs/pdf-fidelity/captured` away, because Chrome does not overwrite files.

## Phase 1: Remove what has no reader

### Overview

Delete unused translations, styles and code.

### Changes Required:

#### 1. Translation keys

**File**: `src/assets/i18n/pl.json`, `src/assets/i18n/en.json`

**Intent**: Remove the 34 keys without a reader from both files, after one more scan.

**Contract**: `cambridgeReport`, `semesterTrimesterReport`, `reportType` (top level only), `tables`, `Oceny`, `Uzyskane oceny`, `frequencyPercentage`, `Informacje egzaminacyjne`, `Dodatkowe rekomendacje egzaminacyjne`, `Organizacja kolejnego roku`, `W przyszłym roku szkolnym rekomenduję naukę w trybie:`, `Tryb`, `Usuń`, `Dodatkowe informacje`, `Test`, `Wynik testu nr`, `w %`, `osoba dorosła`, the whole `learningMode` group (5 keys), `schoolYear`, `studentAge`, `withoutThisLine`, `wayInLevel`, `certificationPurpose`, `schoolPurpose`, `topic`, `toChoose`, `deleteLine`, `studentClassInSchool`, `selectStudentsClassToShowTable`. Three of them (`Oceny`, `Uzyskane oceny`, `frequencyPercentage`) lose their last reader with item 3.

#### 2. Unused styles

**File**: `semestr-report.component.scss`, `year-report.component.scss`, `src/assets/styles/patterns/_data-table.scss`, `src/assets/styles/mixins.scss`, `src/assets/styles/custom-theme/_tab.scss`, `src/styles.scss`

**Intent**: Remove both `.mat-mdc-row` blocks, the `.mat-mdc-radio-button` block, the data-table pattern with its `@forward`, the `default-button` mixin, and the tab theme with its `@use`.

**Contract**: no `mat-table`, `mat-radio-button` or `mat-tab` exists in any rendered template.

#### 3. Unused components and code

**File**: `src/app/rating-scale/rating-scale.component.*`, `src/app/rating-scale/special-marks/`, `src/app/shared/components/form/form-wrapper/`, `src/app/shared/components/UI/section-title/`, `src/assets/styles/patterns/_section-title.scss`, `src/app/teddy-eddie-report/model/teddy-eddie-report.interface.ts`, `src/app/shared/exams.ts`, the semester, Cambridge and year-end report components

**Intent**: Remove the components no template renders, the interface and constants (`kindOfCourses`, `examsCount`) nobody imports, the uncalled `recommendationToExamCambridge`, and class members that neither the class, its template, a spec nor a fixture reads.

**Contract**: `rating-scale/table-elements.ts` and `grade-scale/` stay. Member candidates: Cambridge `marks`, `resultOfExam`, `examsSelect`, `learningRecommendations`; semester `sexes`, `Sex`, `frequencyMarks`, `learningRecommendations`; year-end `marks`, `parentDecisionValues`, `certificationPurposeOnThisYear`, `markEvaluations`, `recommendationsInNextYear`. Each is removed only if the strict template build and the specs confirm no reader. Form controls and document definitions stay as they are.

### Success Criteria:

#### Automated Verification:

- No removed key or symbol is referenced in `src/` or `test/`
- `npm run lint`, `npx tsc --noEmit` and `npm run build` pass
- Unit tests pass, i18n parity included
- Compiled CSS differs only by the removed blocks and files

---

## Phase 2: Share the copied styles

### Overview

Replace copies with patterns and tokens, without changing a computed style.

### Changes Required:

#### 1. Report form patterns

**File**: `src/assets/styles/patterns/_context-strip.scss`, `_path-card.scss`, `_visually-hidden.scss` (new), `src/assets/styles/mixins.scss`, the four report stylesheets, `report-nav.component.scss`

**Intent**: One definition each for the context strip (four forms), the school-year path cards (year-end, Teddy Eddie) and the screen-reader-only text (three places).

**Contract**: Mixins `context-strip`, `path-cards` and `visually-hidden`. The first two emit their class selectors, since the whole block is shared; the last emits declarations only. `context-strip` includes the S-30 rule `flex-wrap: nowrap` below 640 px. `.context-column--period` and `--upload` stay in their own forms. Path-card gaps that match a token use it; the others stay literal, now in one place.

#### 2. Spacing tokens

**File**: `src/assets/styles/utils/_spacing.scss`, `report-nav.component.scss`, `shell.component.scss`, `cambridge-group-overview.component.scss`, `student-panel.component.scss`

**Intent**: The frame height and the phone panel's offset follow the sizes they depend on.

**Contract**: New tokens `$report-bar-height` (44 px), `$shell-gap` (14 px) and `$shell-top-desktop` (20 px), used by their owners and by the overview. The overview also uses `$distance-32` and `$distance-8`; `student-panel` uses `$header-pinned-offset`.

#### 3. Subscript height

**File**: `src/assets/styles/patterns/_form-row.scss`, `semestr-report.component.scss`, `cambridge-group-settings.component.scss`

**Intent**: Move `$mat-subscript-height` (22 px) next to `$phone-field-gap` and derive the settings note's offset from it.

**Contract**: the offset still compiles to `-20px`.

### Success Criteria:

#### Automated Verification:

- Compiled CSS of every touched component holds the same rules as after Phase 1, order of unrelated rules aside
- `npm run lint` and `npm run build` pass
- Unit tests pass

---

## Phase 3: Share the copied code

### Overview

One definition per constant, rule and test helper.

### Changes Required:

#### 1. Cambridge constants and helpers

**File**: `src/app/shared/exams.ts`, `cambridge-report.component.ts`, `helper/cambridge/csv/read-cambridge-csv.ts`, `helper/cambridge/csv/open-warnings.ts`, `cambridge-report/group/cambridge-group.ts`, `cambridge-group-settings.component.ts`

**Intent**: Keep one set of recommendation values and one `isSet`.

**Contract**: The three `RECOMMENDATION_*` constants move together to `shared/exams.ts`. `isSet` is exported from `cambridge-group.ts`.

#### 2. Plural rule

**File**: `src/app/helper/plural-form.ts` (moved from `helper/cambridge/group-pdf/`, with its spec), `helper/cambridge/test-count-key.ts`, the two group components

**Intent**: `testCountKey` keeps its "none" case and takes the rest from `pluralForm`.

**Contract**: both specs keep their cases unchanged.

#### 3. Report choice helpers

**File**: `src/app/helper/report-choices/report-material-choice.ts`, `report-book-choice.ts` (moved from `shared/`), their importers

**Intent**: Pure helpers live in `helper/`, as `src/CLAUDE.md` says. A move only, content unchanged apart from import paths.

#### 4. Spec helper

**File**: `src/app/shared/testing/animations-testing.ts` (new), 23 spec files

**Intent**: Replace the repeated `MATERIAL_ANIMATIONS` provider literal.

**Contract**: exports `animationsDisabledTestingProviders: Provider[]`, spread like `translateTestingProviders`.

### Success Criteria:

#### Automated Verification:

- One definition each of `RECOMMENDATION_TAKE_EXAM`, `isSet`, the plural rule and the animations provider
- `npm run lint`, `npx tsc --noEmit` and `npm run build` pass
- Unit tests pass, with no case lost except the removed `form-wrapper` spec

---

## Phase 4: Documents and full verification

### Overview

Bring the conventions in line with the code and prove that nothing visible changed.

### Changes Required:

#### 1. Conventions

**File**: `src/CLAUDE.md`, `docs/design-language.md`

**Intent**: Remove statements about deleted code (table mixins, `cell-field`, rating-scale leftovers, `app-form-wrapper`, `app-section-title`, the two `.mat-mdc-row` leaks) and name the new patterns, tokens, helpers and spec provider. Sections the change makes false are in scope too (`lessons.md`).

#### 2. Issue and fidelity record

**File**: this plan, the PR body

**Intent**: Record the PDF check under Progress and the outcome of every item, with reasons for those kept, in the PR body.

### Success Criteria:

#### Automated Verification:

- `npm run lint`, `npx tsc --noEmit`, `npm run build` and the development build pass
- Unit tests pass
- E2E pass on the local stack, `report-phone-width.spec.ts` included
- Eight "after" PDFs match the "before" set (`docs/pdf-fidelity-check.md`)
- Documents name no removed file, mixin or component
- Built-in browser check at 390, 820 and 1280 px in Polish and English, with a clean console

#### Manual Verification:

- The four report forms, a Cambridge group from a CSV file, the student panel and the grade scale look as before

**Implementation Note**: Phases 1 to 3 have no manual step, because nothing visible may change and the checks above compare before with after. The one manual check is here.

---

## Testing Strategy

### Unit Tests:

- No new logic, so no new cases. Existing specs of `pluralForm`, `testCountKey`, the CSV import, the group and the report forms protect the merged code.

### Integration Tests:

- The whole Playwright suite. The S-30 phone-width spec covers the shared context strip in all four forms.

### Manual Testing Steps:

1. Open each report at phone, tablet and desktop width, in Polish and English.
2. Import a CSV group, open the shared settings and compare the "different in the file" note and the frame height.
3. Open the student panel on a phone width.

## References

- Issue: https://github.com/michalskoczek/britannia-reports/issues/130
- Deferred findings: `context/archive/2026-12-14-templates-for-all-reports/reviews/impl-review.md` (F7), `2026-12-15-cambridge-group-pdf` (F8), `2026-12-16-cambridge-pdf-preview` (F3), `2026-12-21-group-review-fixed-layout` (F4 to F6), `2026-12-21-pinned-frame-and-panel-memory` (F2)

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Remove what has no reader

#### Automated

- [x] 1.1 No removed key or symbol is referenced in `src/` or `test/` — 0333b39
- [x] 1.2 `npm run lint`, `npx tsc --noEmit` and `npm run build` pass — 0333b39
- [x] 1.3 Unit tests pass, i18n parity included — 0333b39
- [x] 1.4 Compiled CSS differs only by the removed blocks and files — 0333b39

### Phase 2: Share the copied styles

#### Automated

- [x] 2.1 Compiled CSS of every touched component holds the same rules as after Phase 1, order of unrelated rules aside — 80ff90c
- [x] 2.2 `npm run lint` and `npm run build` pass — 80ff90c
- [x] 2.3 Unit tests pass — 80ff90c

### Phase 3: Share the copied code

#### Automated

- [x] 3.1 One definition each of `RECOMMENDATION_TAKE_EXAM`, `isSet`, the plural rule and the animations provider — 222bc47
- [x] 3.2 `npm run lint`, `npx tsc --noEmit` and `npm run build` pass — 222bc47
- [x] 3.3 Unit tests pass, with no case lost except the removed `form-wrapper` spec — 222bc47

### Phase 4: Documents and full verification

#### Automated

- [x] 4.1 `npm run lint`, `npx tsc --noEmit`, `npm run build` and the development build pass — c8b0ce2
- [x] 4.2 Unit tests pass — c8b0ce2
- [x] 4.3 E2E pass on the local stack, `report-phone-width.spec.ts` included — c8b0ce2
- [x] 4.4 Eight "after" PDFs match the "before" set (`docs/pdf-fidelity-check.md`) — c8b0ce2
- [x] 4.5 Documents name no removed file, mixin or component — c8b0ce2
- [x] 4.6 Built-in browser check at 390, 820 and 1280 px in Polish and English, with a clean console — c8b0ce2

#### Manual

- [x] 4.7 The four report forms, a Cambridge group from a CSV file, the student panel and the grade scale look as before — c8b0ce2

### PDF fidelity check

- Date: 2027-01-02
- Report types compared: all four, both fixtures each
- Before: captured from unchanged code at `bfec058`, same machine and dependencies
- Verdict: no differences. In all eight pairs the size is equal and the only differing bytes are the
  `CreationDate` digits and the trailer's `/ID`, so every content stream is byte-identical
  (`docs/pdf-fidelity-check.md` §7)

### Document check

- `src/CLAUDE.md` and `docs/design-language.md` name no removed file, mixin or component. The design language
  still says, as history, that two `.mat-mdc-row` rules were removed.
- `context/foundation/health-check.md` still names the `form-wrapper` spec. It is a dated audit of an earlier
  state, so it is kept as it was.

### Addition after the last phase

- On the owner's request (2027-01-02) the grade scale row `75-79%` (4-) moved to its place under `80-84%` (4).
  It is the one visible change of this branch. The PDF has its own scale table and is not affected.
  A new case in `grade-scale.component.spec.ts` guards the order.

### Removed and kept beyond the lists above

Found while implementing or in the review, under the same rule (no reader, or a reader that stays):

- Translation keys: 41 removed, not 34. The seven more are the texts `grupowym BRITANNIA Fast/Regular/Support Track.`,
  `indywidualnym.` and `indywidualnym BRITANNIA Fast/Regular/Support Track.`
- `learningMode`: five keys removed. `learningMode.list.newFirstElement`, `newSecondElement` and `newThirdElement` stay,
  because the year-end form shows them.
- Members: semester `marks`, year-end `readinessToContinueOnNextLevelOptions` and `examsRecommendations`, and 26
  `FormArray` getters (14 in the semester form, 12 in the Cambridge form).
- Teddy Eddie `additionalComment()` and `realizedMaterial()`: no caller, removed after the review.
- The constants `learningRecommendations` and `marks` stay: the semester PDF-fidelity fixture reads them.

### Test count

1169 unit tests on the whole suite. The 1176 reported after phases 1 to 4 came from two halves run with `--exclude`,
which replaces the exclusion in `angular.json` and so added the eight cases of `pdf-fidelity-capture.spec.ts`.
