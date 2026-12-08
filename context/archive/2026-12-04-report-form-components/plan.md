# Shared report controls (choice cards, chips, rating) Implementation Plan

## Overview

Roadmap S-08 (enabling slice, PRD FR-014 and FR-019). Three shared form controls — **rating**,
**chips** and **choice cards** — are added next to `app-segment`, and replace the first long selects
in the trimester/semester form: the six descriptive marks, the teachers multi-select and the three
exam-recommendation radios. Control names and values stay exactly as they are, so the PDF and stored
templates do not notice. Consumers of the controls: S-09 (semester), S-10 (year-end), S-11 (Teddy
Eddie) and S-12 (Cambridge, exam type as single-choice chips). Issue: #83.

## Current State Analysis

- `app-select` (`src/app/shared/components/form/select/`) wraps `mat-select`; the semester form uses
  it for the six descriptive marks (`semestr-report.component.html:200-256`), each fed by
  `markOptions(list)` (`semestr-report.component.ts:305-321`), which returns four options whose
  `value` is a whole Polish sentence (male or female variant by `sex`) and whose `label` is a
  translate key rendering as "5 – sentence…" (`pl.json:50`, `en.json:50`).
- Every descriptive-mark list in `src/app/shared/marks.ts` has exactly four entries, ordered 5, 4, 3, 2
  (`…MarkFiveViewValue` … `…MarkTwoViewValue`).
- `teachers` is an `app-select` with `[multiple]="true"` over 11 names (`select-values.ts:21-33`);
  `mat-select` multiple emits its values in option order and `[]` when everything is deselected.
- Exam recommendation is a `mat-radio-group` on `examRecommendationOptions` with values `"1"`, `"2"`,
  `"3"`, each radio disabled while `isExamRecommendation` is false, and each wired to a side effect
  (`onCheckboxChangeRecommendation()` for 1 and 2, `onCheckboxChange()` for 3) that drives `isChecked`
  (`semestr-report.component.html:314-345`, `.ts:605-612`).
- `app-segment` (`shared/components/form/segment/`) is the pattern: a `ControlValueAccessor` over
  native radio inputs laid across each option, so the keyboard is native; touched on leaving the whole
  group; tokens from `assets/styles/utils/index`.
- Breakpoints are already 640 / 1024 (`_breakpoints.scss`), `LayoutService.isDesktop` at 1024.
- `test/e2e/semester-download.spec.ts` fills the six marks through `getByRole('combobox', …)` — it
  must move to the new control's roles in the same change.
- PDF-fidelity fixtures (`shared/testing/pdf-fidelity/fixtures/semestr-*.ts`) patch values directly,
  including `teachers: [teachers[0], teachers[3]]` and `examRecommendationOptions: '3'`.

## Desired End State

- `app-rating`, `app-chips` and `app-choice-cards` exist under `src/app/shared/components/form/`, are
  standalone `ControlValueAccessor`s built on native inputs, work with Tab, arrow keys and Space, and
  have specs.
- In the semester form, the six marks are rating rows (buttons 5/4/3/2 plus the chosen sentence),
  teachers are multi-select chips, and the exam recommendation is three choice cards. Frequency,
  signature and every other select stay selects.
- For identical user choices `form.value` is identical to before; the PDFs match the references.
- All three widths render without horizontal scroll; every new label exists in `pl.json` and `en.json`.

### Key Discoveries:

- Mark sentences are values, not labels — the control must write `option.value`, never the label.
- `sex` remap (`helper/marks/sex-variant.ts`) rewrites the six controls through the form; the rating
  must reflect `writeValue` and accept that its option list changes when `sex` flips.
- Template apply never touches the marks, teachers belong to `TEMPLATE_DOMAIN` — chips must render a
  template's `teachers` array and accept `null` (blank form) as "nothing chosen".

## What We're NOT Doing

- No new form layout, accordion sections, live PDF preview, or "Generate PDF" visibility (S-09+).
- No change to frequency, signature, sex, class, course, book or exam selects; no book choice cards
  (its stored values are fragile — S-09).
- No change to the year-end, Cambridge or Teddy Eddie forms.
- No change to the pdfmake builder, control names, values, validators or `marks.ts` data.
- Re-clicking a chosen rating does not clear it.

## Implementation Approach

Build the three controls first, isolated and tested against a host component (like
`segment.component.spec.ts`), then adopt them in the semester form in one phase, then run the PDF
check and the documentation sync.

## Critical Implementation Details

- **Rating error state:** shown only when the control is invalid and touched or dirty (owner decision,
  same as `app-select`), not from the start like `app-segment`.
- **Rating sentence:** under the buttons, the translated label of the chosen option with its leading
  score prefix (`"5 – "`, en dash or hyphen) removed; empty shows a translated hint. Scores come from
  the list position (5, 4, 3, 2), and a spec asserts every descriptive list's `viewValue` keys run
  Five, Four, Three, Two, so a reordered list fails a test rather than mislabelling buttons.
- **Chips value order:** multi mode emits the selected values in option order and `[]` when all are
  cleared, matching `mat-select`, so `teachers.join(', ')` in the PDF is unchanged for the same picks.
- **Choice cards side effects:** the semester form keeps calling its existing handlers, chosen by the
  card's value, from a `selectionChange` output that fires only on a user choice (not on `writeValue`).

## Phase 1: Shared controls

### Overview

Three standalone controls with specs and their translations.

### Changes Required:

#### 1. Rating

**File**: `src/app/shared/components/form/rating/rating.component.{ts,html,scss,spec.ts}`

**Intent**: One descriptive mark as a row: label, a group of score buttons, the chosen sentence.

**Contract**: `selector: 'app-rating'`; inputs `options: RatingOption[]` (`{ score: string; label: string; value: string }`, exported from the component folder), `label`, `required`, `errorMessage`; CVA over `string | null`; `role="radiogroup"` named by the label; one native radio per option showing `score`; error frame when invalid and (touched or dirty); touched when focus leaves the group; row wraps — label, buttons, sentence on one line from 1024 px, stacked below.

#### 2. Chips

**File**: `src/app/shared/components/form/chips/chips.component.{ts,html,scss,spec.ts}`

**Intent**: Wrapping pill buttons for multi-select (teachers) and single-select (S-12 exam type).

**Contract**: `selector: 'app-chips'`; inputs `options: SelectOptions<string>[] | string[]`, `multiple` (default `false`), `label`, `ariaLabel`, `required`; CVA over `string[] | null` (multiple, native checkboxes, emits option order, `[]` when cleared) or `string | null` (single, native radios); selected chip filled `$britannia-blue` like the segment.

#### 3. Choice cards

**File**: `src/app/shared/components/form/choice-cards/choice-cards.component.{ts,html,scss,spec.ts}`

**Intent**: Single choice among a few longer options, each a card with a radio mark.

**Contract**: `selector: 'app-choice-cards'`; inputs `options: SelectOptions<string>[]`, `label`, `ariaLabel`, `disabled` (ORed with the control's disabled state); output `selectionChange` (user choice only); CVA over `string | null`; native radios; cards in a grid `repeat(auto-fit, minmax(…, 1fr))`, one column below 640 px.

#### 4. Translations

**File**: `src/assets/i18n/pl.json`, `src/assets/i18n/en.json`

**Intent**: The rating's empty hint and any other new visible or accessible string, in both files.

### Success Criteria:

#### Automated Verification:

- Specs for the three controls pass: `npm test -- --watch=false --browsers=ChromeHeadless`
- Lint and types pass: `npm run lint` and `npx tsc --noEmit`

#### Manual Verification:

- None separate — the controls are first seen on screen in Phase 2.

---

## Phase 2: Adopt the controls in the semester form

### Overview

Swap the six marks, teachers and the recommendation radios; keep every value.

### Changes Required:

#### 1. Semester form

**File**: `src/app/semestr-report/semestr-report.component.{html,ts,scss}`

**Intent**: Replace the three groups with the new controls; build rating options from `markOptions`.

**Contract**: `markOptions` (or a sibling) returns `RatingOption[]` with the same `label`/`value` as today plus `score`; same caching rule (stable array per list and `sex`); recommendation cards keep `[disabled]="!isExamRecommendation"` and call the existing handlers by value; the six marks stack one per row inside the descriptive-grade section.

#### 2. Specs

**File**: `src/app/semestr-report/semestr-report.component.spec.ts`, `test/e2e/semester-download.spec.ts`

**Intent**: Prove values are unchanged (pick a rating, a chip set and a card through the DOM and compare `form.value` with the values `app-select` / radios produced); assert the five/four/three/two order of each mark list; move the e2e fill from comboboxes to the rating's radios by accessible name.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm test -- --watch=false --browsers=ChromeHeadless`
- Lint, types and build pass: `npm run lint`, `npx tsc --noEmit`, `npm run build`
- E2E spec still finds its controls (runs in CI)

#### Manual Verification:

- In the browser at < 640, 640–1023 and ≥ 1024 px, PL and EN: marks, chips and cards are usable by mouse and keyboard, no horizontal scroll, no console errors
- Sex switch after choosing marks keeps the chosen score and shows the other-gender sentence
- Applying a template with teachers shows them as selected chips

---

## Phase 3: PDF fidelity and documentation

### Overview

Prove the PDF is unchanged and record the new controls.

### Changes Required:

#### 1. PDF fidelity

**File**: `docs/pdf-fidelity-check.md` (procedure only, no edit)

**Intent**: Capture all eight fixtures with `npm run test:capture` and compare the two semester PDFs with the committed references and the other six with a pre-change capture.

#### 2. Documentation

**File**: `src/CLAUDE.md`, `docs/design-language.md`, `context/foundation/roadmap.md`

**Intent**: Folder map lists the three controls and when to use each (segment / choice cards / chips / rating / select); roadmap S-08 status.

### Success Criteria:

#### Automated Verification:

- `npm run test:capture` produces eight PDFs

#### Manual Verification:

- PDF comparison per `docs/pdf-fidelity-check.md` shows no difference outside the non-deterministic regions

## Testing Strategy

### Unit Tests:

- Each control: writes the clicked value and marks dirty; shows a form-set value without dirtying; disabled; accessible name; touched on leaving the group; keyboard (arrow keys move the radio selection, Space toggles a chip).
- Rating: error frame only after touch; sentence with the score prefix stripped; hint when empty.
- Chips: option order on emit; `[]` after clearing; `null` renders as none; single mode.
- Choice cards: `selectionChange` fires on click, not on `writeValue`; `disabled` input.
- Semester: DOM picks give the same `form.value` as before; mark list order.

### Manual Testing Steps:

1. Fill the semester form with the keyboard only and download the PDF.
2. Repeat at the three widths in PL and EN.

## References

- Mockups: `C:\dev\britannia-redesign-review\Raport Semestralny.dc.html` (rating rows, book cards), `Britannia Redesign.dc.html` (chips, design notes)
- Pattern: `src/app/shared/components/form/segment/`

## Addendum 2026-12-04 (browser check before the PR)

- The choice-cards input `disabled` is named `locked`. With `formControlName` on the same element, a
  `[disabled]` binding also reached Angular's `FormControlName` and logged its dev-mode
  "disabled attribute with a reactive form directive" warning. Wherever this plan says `disabled` for
  choice cards, read `locked`.
- Class names in the controls carry the control's name (`.choice`, `.choice-mark`, `.rating-row`).
  Bootstrap 5 is loaded globally, and its `.card`, `.mark` and `.row` rules leaked into the
  components: the card stacked its mark above the text, the unchecked mark was filled yellow and every
  rating cell got a 12 px gutter. New shared controls must avoid Bootstrap class names.

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Shared controls

#### Automated

- [x] 1.1 Specs for the three controls pass — 983fc46
- [x] 1.2 Lint and types pass — 983fc46

### Phase 2: Adopt the controls in the semester form

#### Automated

- [x] 2.1 Unit tests pass — b499d73
- [x] 2.2 Lint, types and build pass — b499d73
- [x] 2.3 E2E spec still finds its controls (CI E2E job on PR #102, head b5baa3a)

#### Manual

- [x] 2.4 Three widths, PL and EN, mouse and keyboard, no console errors — b499d73
- [x] 2.5 Sex switch keeps the chosen score — b499d73
- [x] 2.6 Template teachers show as selected chips — b499d73

### Phase 3: PDF fidelity and documentation

#### Automated

- [x] 3.1 test:capture produces eight PDFs — 70e0d2d

#### Manual

- [x] 3.2 PDF comparison shows no difference — 70e0d2d

### PDF fidelity check

- Date: 2026-12-04
- Report types compared: all four, all eight fixtures
- Before: trimester/semester — committed references; all eight — capture from `src/` at 528c358
  (checked out in this worktree, same machine and dependencies, then restored to HEAD)
- Byte check (§7, `cmp -l`): every pair has identical size; every differing byte lies in the
  creation-date string or the trailer `/ID` — content streams byte-identical, including against the references
- Visual check (§6): owner's side-by-side review, 2026-12-04
- Verdict: no visible differences
