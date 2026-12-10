# Cambridge report in the new layout — Implementation Plan

## Overview

A teacher writes the Cambridge mock-exam report (FR-016) in the v2 layout on a phone, a tablet and a
desktop (FR-019), picks the student from the roster, which fills only this form's identity fields
(FR-024), gets one test per skill with today's date when choosing the exam type (FR-028), and gets the
decision proposed from each test's score (FR-027). The PDF does not change. Issue #87, roadmap S-12.

## Current State Analysis

- `src/app/cambridge-report/cambridge-report.component.html` (289 lines) is the S-05 layout: four
  `app-form-wrapper` cards plus two `mat-accordion` info panels inside `.container`, the exam type as
  an `app-select` with `(selectionChange)="onSelectTypeOfExam($event)"`, the skills as
  `app-exam-term-rows` (one per skill `FormArray`), the recommendation as a `mat-radio-group`, and the
  fixed submit button "Generuj PDF" (`[disabled]="form.invalid"`).
- `selectedTypeOfExam` and `isChecked` are component fields set only in event handlers
  (`onSelectTypeOfExam`, `onCheckboxChange`, `onCheckboxChangeRecommendation`); a programmatic
  `patchValue` of `typeOfExam` does not render the skill blocks (`cambridge-csv-import/change.md`,
  "Ustalenia techniczne" 2). `onCheckboxChangeRecommendation` also clears `examRecommendationResult`.
- `addNextExamTerm(name)` pushes `{ date: null, score: null, result: null }`; the twelve skill arrays
  start empty and switching the exam type keeps the other types' rows (the PDF reads only the arrays
  of `typeOfExam`, `cambridge-report.component.ts:196-233`).
- The form's only validator is `studentName`. `class` holds the plain string of a `classes` option
  (the shared select stores `item.value`), the same string the roster stores. `name` and `sex` exist
  but no template shows them and the PDF does not read them.
- The PDF reads `studentName`, `date`, `class`, `teachers`, `course`, `typeOfExam`, the selected
  type's arrays (`date`, `score`, `result` per row), `comments`, `examRecommendationOptions`,
  `examRecommendationResult` and `signature`.
- The five decision texts are `resultOfExam` in `src/app/shared/exams.ts:17-23` (highest band first).
  No code maps a score to them today.
- Shared pieces from S-08 to S-11: `app-report-context`, `app-report-section` (`expanded`,
  `requiredControls`), `app-student-picker` (`currentIdentity`, `apply`), `app-chips` (single or
  multiple, a `ControlValueAccessor` with no output), `app-choice-cards` (`string | null`,
  `selectionChange`), compact wrappers, `TODAY` (`src/app/shared/today.ts`), the year form's identity
  toggle and `collectStudentIdentity` / `applyStudentIdentity` (`year-report.component.ts:417-450`)
  and its `bookChoice` seam (a component-local control outside `form`).

### Key Discoveries

- **The maximal fidelity fixture writes rows before the type.** `cambridge-report.fixture.ts` calls
  `addNextExamTerm` twice per A2/B1 array and then patches `typeOfExam` and the arrays in one
  `patchValue`. If the exam-type reset ran on `typeOfExam.valueChanges`, it would cut each array to one
  row before the two terms are written, and the PDF would lose a row per skill. The reset must run on
  the teacher's choice only (the `bookChoice` seam), never on a write to `typeOfExam`.
- **The fixture's decisions do not follow the thresholds** (68 → `resultOfExam[2]`, 84 →
  `resultOfExam[0]`). `FormGroup.patchValue` writes `date`, `score`, `result` in key order, so a
  proposal fired by `score` is overwritten by the fixture's `result` right after. The PDF stays the
  same; the capture proves it.
- `TODAY` is pinned to 2026-06-12 in the capture spec; the fixtures overwrite every row date they
  create, so the new default date never reaches a recorded PDF.
- `test/e2e/cambridge-download.spec.ts` finds the textbox "Imię i nazwisko ucznia" and the button
  "Generuj PDF". The identity fields are open while the name is empty (year-end pattern), so both
  locators keep working.
- The decision rule is needed again by S-15 (CSV rows arrive as strings, and an unscored part is
  empty, never 0: `cambridge-csv-import/research.md` §6.1). It belongs in `src/app/helper/cambridge/`
  as a pure function that accepts a number or a numeric string.

## Desired End State

The Cambridge tab shows the context card with the student picker and, behind "Edytuj dane ucznia",
the full name and the class (collapsed line: student and class). Below it, collapsible sections with
summaries: **Podstawowe informacje** (date, course, teachers as chips), **Poziom biegłości** (the two
info paragraphs, collapsed by default), **Wyniki próbnych egzaminów Cambridge** (the exam type as
seven chips; one card per skill with its test count, "Dodaj test", rows of date, score in % and
decision, an empty state "Brak testu — dodaj pierwszy wynik"; the comments), **Rekomendacje
egzaminacyjne** (three choice cards, the exam select under the third), **Dodatkowe informacje
egzaminacyjne** (collapsed by default) and **Podpis**. Choosing an exam type clears the test rows and
adds one row per skill of that type dated today; "Dodaj test" also dates the new row today. Typing a
score proposes the decision by the thresholds; a decision the teacher changed by hand stays when the
score changes again. Picking a student fills only the full name and the class. It works at < 640,
640–1023 and ≥ 1024 px, every new label is in `pl.json` and `en.json`, "Generuj PDF" behaves as
today, and every fidelity pair differs only in `CreationDate` and `/ID`.

## What We're NOT Doing

- The PDF preview (S-20) and any change to "Generuj PDF" (visibility is #107, label and offset stay).
- The template panel (S-14) and the CSV button (S-15) that the mockup shows in the context strip.
- New validators or required markers (the mockup's "Data *", "Lektor *", "Rodzaj egzaminu *").
- The mockup's decision texts, or a confirmation before the exam-type reset (owner decision
  2026-12-10: reset without asking, as the mockup).
- Changes to the `pdfmake` document definition, `helper/cambridge/static-function/*`,
  `src/app/shared/exams.ts`, `firestore.rules`, the picker, the shell, or
  `context/changes/cambridge-csv-import/`.
- Letting the picker write `name` or `sex`, or showing those controls.
- A shared stylesheet refactor: styles the year and Teddy Eddie forms also have are copied, as S-10
  and S-11 did.

## Implementation Approach

Capture the "before" PDFs from unchanged code first. Then add the pure decision rule and the form
behaviour (row factory, proposal, exam-type seam, picker, recommendation, summaries), each pinned by
specs, while the old template still renders. Then swap the layout. Last, prove the PDF and update the
records. Follow the year-end and Teddy Eddie patterns rather than new ones.

## Critical Implementation Details

- **Two writers of `typeOfExam`, one reset.** The chips bind a component-local `examTypeChoice`
  control. Its `valueChanges` (only the teacher's click) writes `typeOfExam`, clears all twelve skill
  arrays, seeds one row per skill of the new type and marks the form dirty. A write to `typeOfExam`
  from anywhere else (fixtures, S-14 templates, S-15 import) only syncs `examTypeChoice` with
  `emitEvent: false` and never touches the rows. Which skill blocks render is derived from the
  `typeOfExam` value (a signal), not from a handler-set field.
- **The proposal keys on the previous score.** Each row subscribes to its own `score.valueChanges`
  (`takeUntilDestroyed`) and remembers the last score. On a new score it writes
  `result = proposeDecision(newScore)` only if the current `result` is `null` or equals
  `proposeDecision(previousScore)`; otherwise the teacher's choice stays. A score that becomes empty or
  invalid therefore clears a proposed decision and keeps a hand-picked one. Rows are created only
  through one factory (`addNextExamTerm` and the seed both use it), so every row is wired.

## Phase 1: Baseline and behaviour

### Overview

Record the "before" PDFs, then build the decision rule and the new form behaviour with specs, without
touching the layout.

### Changes Required

#### 1. "Before" PDFs

**File**: none in the repo (scratchpad copy of `docs/pdf-fidelity/captured/`)

**Intent**: Run `npm run test:capture` on the branch before any source change and copy the eight files
outside the repo, per `docs/pdf-fidelity-check.md` §4.

**Contract**: eight files, no " (1)" duplicates; the base commit and the path go in this plan's
fidelity note.

#### 2. Decision rule

**File**: `src/app/helper/cambridge/propose-decision.ts` (+ `.spec.ts`)

**Intent**: The FR-027 rule as a pure function S-15 can import.

**Contract**: `proposeDecision(score: number | string | null | undefined): string | null`. Empty,
`null`, non-numeric, below 0 or above 100 → `null`. Otherwise the highest band whose lower bound is
`<= score`: 90 "Brawo! Możesz śmiało zdawać!", 80 "Kciuk w górę! Powinno Ci dobrze pójść!", 70
"Jesteś na dobrej drodze!", 60 "Już niewiele Ci brakuje!", 0 "Jeszcze warto trochę popracować.".
The texts are taken from `resultOfExam` (no copies). Specs: 0, 59, 59.9, 60, 69, 70, 79, 80, 89, 90,
100 → their bands; `'85'` (string) → the 80 band; `''`, `null`, `'abc'`, -1, 101 → `null`; every
returned text is a member of `resultOfExam`.

#### 3. Row factory, today's date and the proposal

**File**: `src/app/cambridge-report/cambridge-report.component.ts`

**Intent**: Every new row is dated today (`inject(TODAY)()`) and proposes its decision from its score.

**Contract**: `addNextExamTerm(name)` keeps its signature and inner controls (`date`, `score`,
`result`) and now sets `date` to today; a private factory wires the proposal as described above.
Specs: a new row's date is the pinned `TODAY`; score 75 on an empty decision → "Jesteś na dobrej
drodze!"; 75 → 90 follows to "Brawo!…"; a hand-picked decision survives 75 → 76; clearing the score
clears a proposed decision and keeps a hand-picked one; 105 proposes nothing.

#### 4. Exam-type seam

**File**: `src/app/cambridge-report/cambridge-report.component.ts`

**Intent**: Replace `onSelectTypeOfExam` / `selectedTypeOfExam` with the seam described above, and
the skill list per exam group as data (array name + heading key) so the template loops instead of
three `@if` blocks.

**Contract**: `examTypeChoice: FormControl<string | null>` outside `form`;
`selectedExamGroup: Signal<…>` from `typeOfExam`. Specs: choosing A2 Key via `examTypeChoice` leaves
exactly one row, dated today, in each of the four A2/B1 arrays and empties every other array;
choosing FLYERS after typing scores starts over; patching `typeOfExam` directly adds and removes no
rows but shows the matching skill blocks and syncs `examTypeChoice`; the maximal fixture still ends
with two rows per A2/B1 skill and its own decisions.

#### 5. Student picker wiring

**File**: `src/app/cambridge-report/cambridge-report.component.ts`

**Intent**: As `year-report.component.ts:417-450`, without the path rebuild: the picker gets
`{ studentName, name: null, sex: null, class }` and a pick writes `studentName` and `class` only
(`class` is the plain string; an unknown class becomes `null`); the identity fields close after a pick
that fills the name.

**Contract**: `studentIdentity: Signal<StudentIdentity>`, `applyStudentIdentity(identity)`,
`identityOpen: WritableSignal<boolean>`. Specs: a pick fills both fields and leaves every other
control (including `name`, `sex`, the arrays) untouched; the identity handed over has the two
defaults.

#### 6. Recommendation and summaries

**File**: `src/app/cambridge-report/cambridge-report.component.ts`

**Intent**: Drop `isChecked` and the two radio handlers: the exam select shows while
`examRecommendationOptions === '3'`, and choosing '1' or '2' clears `examRecommendationResult` (same
values as today's handlers). Add computed summaries for the collapsed context card and sections.

**Contract**: the choice cards bind `examRecommendationOptions` directly (values '1', '2', '3');
summaries: context (student, class), basic (date · course · teachers), results (exam type without
"Cambridge " · test count, or "no exam type"), recommendation (short label of the chosen option),
signature. Specs: choosing '3', an exam, then '1' leaves the result `null`; the summaries for the
maximal fixture.

### Success Criteria

#### Automated Verification

- Unit tests pass: `npm test -- --watch=false --browsers=ChromeHeadless`
- Lint passes: `npm run lint`
- Types pass: `npx tsc --noEmit`

#### Manual Verification

- "Before" PDFs saved outside the repo and their path recorded

**Implementation Note**: after the automated checks pass, pause for the manual confirmation.

---

## Phase 2: Cambridge form in the new layout

### Overview

Swap the template and styles for the two-card layout and add the translations.

### Changes Required

#### 1. Template and styles

**File**: `src/app/cambridge-report/cambridge-report.component.{html,scss,ts}`

**Intent**: The layout of "Desired End State", built like `year-report.component.html`: `.report`
wrapper (the shell's `report` area; the reserved `preview` column is left alone), context card,
`app-report-section` per section (`expanded=false` for the two info sections), `app-chips` for the
exam type (labels without "Cambridge ") and teachers, `app-choice-cards` for the recommendation,
compact wrappers in rows. Rows stack on a phone, sit in one line from 640 px. The `mat-accordion`,
`mat-radio` and `app-form-wrapper` imports go. The fixed "Generuj PDF" button keeps its markup and
its `bottom: 10px` offset.

**Contract**: control names unchanged (the control-name specs stay green); the button stays
`[type]="'submit'"`, `[disabled]="form.invalid"`, `(ngSubmit)="generatePDF(form)"`.

#### 2. Skill card

**File**: `src/app/cambridge-report/exam-term-rows/exam-term-rows.component.{html,scss,ts}`

**Intent**: Restyle the existing component as the mockup's skill card: heading with the test count
("1 test", "2 testy", "5 testów"; none → "brak testów"), "Dodaj test", one row per test ("Test N",
date, score in %, decision select, delete), the empty state. Inputs and outputs unchanged.

**Contract**: a pure `testCountKey(n)` in `src/app/helper/cambridge/` picks the Polish plural key
(spec: 0, 1, 2, 4, 5, 12, 22, 25).

#### 3. Translations

**File**: `src/assets/i18n/pl.json`, `src/assets/i18n/en.json`

**Intent**: Every new label (section titles that are new keys, empty state, counts, row labels, short
recommendation labels, summaries) in both files; `i18n-parity.spec.ts` stays green.

#### 4. Docs and comments

**Files**: `src/CLAUDE.md` (S-09 two-card note: "the Cambridge form does not yet (S-12)"; folder map
`helper/cambridge/`), `docs/design-language.md` (consumer references to the Cambridge template lines),
comments that cite old Cambridge line numbers (`test/e2e/cambridge-download.spec.ts`, the fixtures).

**Intent**: The documents agree with the new form (lessons: update the sections the change
contradicts). `docs/architecture.md` gains no box (no route, folder, gateway or collection).

### Success Criteria

#### Automated Verification

- Unit tests pass: `npm test -- --watch=false --browsers=ChromeHeadless`
- Lint passes: `npm run lint`
- Types pass: `npx tsc --noEmit`
- Build passes: `npm run build`

#### Manual Verification

- The form reads as in "Desired End State" at 390, 820 and 1280 px, in Polish and English, with no
  console errors
- Choosing an exam type adds one row per skill dated today; changing it starts over
- A score proposes the decision; a hand-changed decision stays after editing the score
- Picking a student fills the full name and the class only

**Implementation Note**: after the automated checks pass, pause for the manual confirmation.

---

## Phase 3: Fidelity and records

### Overview

Prove the PDF is unchanged and record the result.

### Changes Required

#### 1. PDF fidelity

**Intent**: `npm run test:capture` on the final code; compare all eight pairs per
`docs/pdf-fidelity-check.md` (Cambridge is the one reached; the other six are compared as the doc
asks).

**Contract**: every pair differs only in `CreationDate` and `/ID`; the result goes in this plan's
fidelity note.

#### 2. Records

**Intent**: `change.md` notes and roadmap status follow the 10x flow; nothing else.

### Success Criteria

#### Automated Verification

- `npm run test:capture` writes eight files

#### Manual Verification

- All eight pairs compared; only `CreationDate` and `/ID` differ

---

## Testing Strategy

- **Unit:** `propose-decision.spec.ts` and the plural helper spec (bands, boundaries, strings, empty,
  out of range); component specs for the row factory, the proposal and its override rule, the
  exam-type seam (teacher's choice vs programmatic write), the picker domain, the recommendation and
  the summaries. The control-name and FormArray specs stay as they are.
- **PDF:** the fidelity capture and comparison; the existing smoke and edge specs still render.
- **E2E:** `test/e2e/cambridge-download.spec.ts` runs unchanged in CI.
- **Manual:** the browser check of `docs/local-browser-check.md` at three widths, both languages.

## References

- Issue #87; roadmap S-12; PRD FR-016, FR-019, FR-024, FR-027, FR-028
- Pattern: `context/archive/2026-12-09-year-report-redesign/`, `context/archive/2026-12-09-teddy-eddie-report-redesign/`
- Decision background: `context/changes/cambridge-csv-import/change.md`, `research.md` §4.2, §6.1
- Mockup: `C:\dev\britannia-redesign-review\Raport Cambridge.dc.html` (read-only)

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Baseline and behaviour

#### Automated

- [x] 1.1 Unit tests pass — eccfacd
- [x] 1.2 Lint passes — eccfacd
- [x] 1.3 Types pass — eccfacd

#### Manual

- [x] 1.4 "Before" PDFs saved outside the repo and their path recorded — eccfacd

### Phase 2: Cambridge form in the new layout

#### Automated

- [x] 2.1 Unit tests pass — b028cad
- [x] 2.2 Lint passes — b028cad
- [x] 2.3 Types pass — b028cad
- [x] 2.4 Build passes — b028cad

#### Manual

- [x] 2.5 The form reads as in "Desired End State" at 390, 820 and 1280 px, in Polish and English, with no console errors — b028cad
- [x] 2.6 Choosing an exam type adds one row per skill dated today; changing it starts over — b028cad
- [x] 2.7 A score proposes the decision; a hand-changed decision stays after editing the score — b028cad
- [x] 2.8 Picking a student fills the full name and the class only — b028cad

### Phase 3: Fidelity and records

#### Automated

- [x] 3.1 `npm run test:capture` writes eight files — 0336d6e

#### Manual

- [x] 3.2 All eight pairs compared; only `CreationDate` and `/ID` differ — 0336d6e

### Notes

### PDF fidelity check

- "Before" set: captured 2026-12-10 with `npm run test:capture` from unchanged code at base commit
  `9d0764d` (same machine, pl-PL locale, eight files, no " (1)" duplicates), copied outside the repo to
  `C:\Users\Michał\Documents\Projects_Front_Github\br-before-pdfs-cambridge-report-redesign\`.
- "After" set: captured 2026-12-10 with `npm run test:capture` at `b028cad` (same machine, pl-PL
  locale, captured folder emptied first, eight files, no " (1)" duplicates).
- Report types compared: trimester/semester, year-end, Cambridge, Teddy Eddie (both fixtures each).
- `cmp -l` (§7): every pair has an identical file size; the only differing bytes are four digits
  inside the `(D:…Z)` creation-date string and the two hex strings of the trailer `/ID`.
- Verdict: no differences outside `CreationDate` and `/ID`.
- Later commits (`b8a6e57`, the skill card's `markForCheck`; the signal read of the exam select under
  the third recommendation card) change only change detection, never the form values or the `pdfmake`
  path, so the "after" set at `b028cad` still stands for them.
