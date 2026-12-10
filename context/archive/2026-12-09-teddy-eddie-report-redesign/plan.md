# Teddy Eddie report in the new layout — Implementation Plan

## Overview

A teacher writes the Teddy Eddie report (FR-017, amended 2026-12-02) in the v2 layout on a phone, a
tablet and a desktop (FR-019), and picks the student from the roster, which fills only this form's
identity field, the full name (FR-024). What the form collects and the PDF it produces do not change.
Issue #86, roadmap S-11.

## Current State Analysis

- `src/app/teddy-eddie-report/teddy-eddie-report.component.html` (43 lines) is the S-05 layout: an
  `app-form-wrapper` around the child `app-teddy-eddie-form` (full name, age, date), then two
  `mat-table` children, `app-teddy-eddie-table` (immersion) and `app-cambridge-path-table`, then a
  fixed "PDF" button outside any `<form>`.
- The child form emits `ageSelected` from `age.valueChanges`; the parent calls `setTableTE(age)`,
  which builds `teddyEddieArray` from the age and then `setClasses('Klasa 2 SP')` for
  `developmentLanguageSkillsArray`. Any write to `age` (also a programmatic one) rebuilds both tables.
- The form group (`teddy-eddie-report.component.ts:54-69`) holds controls no template shows and the
  PDF does not read (`name`, `class` disabled, `course`, `avgMark`, `frequency`,
  `learningRecommendations`, `recommendations`, `additionalComment`, `signature`). They stay.
- The PDF reads `studentName`, `date` and the raw values of both arrays (`shouldDeleteRow` filters
  rows). It does not print the Cambridge row's `course`, but the form collects it (kept on screen,
  owner decision 2026-12-09).
- No validators, no submit gate. The download is `<app-button [translateKey]="'PDF'"
  (clicked)="downloadPDF()">`; the e2e spec locates it by the exact name `PDF`
  (`test/e2e/teddy-eddie-download.spec.ts`), and the label fix belongs to
  `teddy-eddie-pdf-button-label` (#104/#106).
- The shell already carries the S-09 frame for every report (side panel, "Skala ocen", the reserved
  empty `preview` column). The form only fills the `report` area.
- Shared pieces from S-08/S-09/S-10: `app-report-context`, `app-report-section`, `app-student-picker`
  (`currentIdentity` signal input, `apply` output), `app-select`/`app-input-text`/`app-date` with
  `[appearance]="'compact'"`, `mat-slide-toggle` with `yearForm.skipRow`, and the year form's
  `path-card` layout (`year-report.component.html:224-265`, `.scss:144-192`).

### Key Discoveries

- The roster's `class` is a school class ("Klasa 3 SP"); Teddy Eddie works from a pre-school age
  (`ageTE`), and the form's own `class` control is disabled and unread. So the only identity field the
  picker may write is `studentName`. `diffIdentity` never reports a field at its default, so handing the
  picker `name: null, sex: null, class: null` keeps a pick from proposing to change them
  (`year-report.component.ts` `collectStudentIdentity` is the pattern).
- Cambridge-path `schoolExam` is pre-set and disabled for most classes
  (`addSchoolExam`, `setDisabledInSchoolExam`); the card must show the disabled select, as the table
  does, without enabling it.
- Docs that name the three child components: `src/CLAUDE.md` (single-spec example, translate-testing
  note, "compact example" of SCSS tokens, the `::ng-deep` row-height note, the S-09 two-card note),
  `docs/design-language.md` (consumer lists, §3), `src/assets/styles/patterns/_form-row.scss:3`
  (comment), the TE edge fixture comments, the e2e comment, `shell.component.spec.ts:125`.
- After this change no report uses `mat-table`; the `.mat-mdc-row { height: 38px }` blocks in the
  semester and year SCSS lose their stated reason. Not removed here (they are global and outside this
  slice); recorded as a follow-up.

## Desired End State

The Teddy Eddie tab shows a context card holding the student picker (collapsed line: student and
age), then collapsible sections with summaries: **Podstawowe informacje** (full name, date, age),
**Metoda Teddy Eddie – zanurzenie w angielski** (one card per year: school year and age as read-only
text, "Pomiń w raporcie" switch, course, course level and book selects), **Ścieżka Cambridge – cele
certyfikacyjne** (one card per year: school year and class read-only, switch, course, level,
certification goal and school exam selects). Before an age is chosen both path sections show a note
instead of cards. Picking a student fills only the full name; a second pick asks before overwriting.
It works at < 640, 640–1023 and ≥ 1024 px, every new label is in `pl.json` and `en.json`, the "PDF"
button behaves and reads as today, and every fidelity pair differs only in `CreationDate` and `/ID`.

## What We're NOT Doing

- The PDF preview (#104/#106, S-17/S-19), any change to the download button's visibility or label
  (`teddy-eddie-pdf-button-label`). The button keeps `[translateKey]="'PDF'"` and `(clicked)`.
- Templates on this form (S-14): no `app-template-panel`.
- Validators, required markers or missing counts (the form has none today).
- The mockup's "W raporcie" switch (inverted), the row delete buttons and the "Z karty ucznia" chip:
  rows stay generated from the age, and the switch is "Pomiń w raporcie" as in S-10.
- Changes to the `pdfmake` document definition, `setTableTE` / `initTableTE` /
  `initClassesFromFirstSelectedClass`, `firestore.rules`, the picker or the shell.
- Showing the hidden controls listed above, or letting the picker write `name`, `sex` or `class`.
- Removing the semester/year `.mat-mdc-row` `::ng-deep` blocks (follow-up).

## Implementation Approach

Capture the "before" PDFs first, then wire behaviour with specs, then swap the layout and delete the
three child components, then prove the PDF. Follow the year form's patterns rather than new ones;
styles that both forms need are copied into the component SCSS as S-10 did (no shared stylesheet
refactor in this slice).

## Critical Implementation Details

- **Age still drives the tables through `valueChanges`.** Moving the age select into the parent
  template must keep the subscription on `form.controls.age.valueChanges` (not a `(selectionChange)`
  handler), so a programmatic write (templates in S-14, the fixtures) still builds both tables.
- **The download button stays outside the submit path.** If the template gains a `<form>`, the
  button must not become a submit button and the form must not gain `(ngSubmit)`, so nothing but the
  click calls `downloadPDF()`.

## Phase 1: Baseline and behaviour

### Overview

Capture the "before" PDFs from unchanged code, then add the picker wiring, the age subscription in the
parent and the section summaries, all pinned by specs, before any layout change.

### Changes Required

#### 1. "Before" PDFs

**File**: none in the repo (scratchpad copy of `docs/pdf-fidelity/captured/`)

**Intent**: `npm run test:capture` on the branch before any source change (= `develop` `8ce8146`),
copy the eight files outside the repo.

**Contract**: eight files, no " (1)"; the path recorded in this plan's fidelity note.

#### 2. Student picker wiring

**File**: `src/app/teddy-eddie-report/teddy-eddie-report.component.ts`

**Intent**: Feed `app-student-picker` the identity this form holds and write a pick into
`studentName` only.

**Contract**: `studentIdentity: Signal<StudentIdentity>` = `{ studentName, name: null, sex: null,
class: null }`, kept current from `form.valueChanges`; `applyStudentIdentity(identity)` sets
`studentName` and nothing else. Specs: a pick fills the name and leaves `name`, `class`, `age`, both
arrays and every other control untouched; the identity handed over has the three defaults.

#### 3. Age wiring in the parent

**File**: `src/app/teddy-eddie-report/teddy-eddie-report.component.ts`

**Intent**: Replace the child's `ageSelected` output with a subscription in the parent
(`takeUntilDestroyed`), same effect.

**Contract**: writing `age` calls `setTableTE(age)`; specs: patching `age: '5 lat'` builds the
immersion rows from 5 lat and the Cambridge path from Klasa 2 SP (row counts as today).

#### 4. Section summaries

**File**: `src/app/teddy-eddie-report/teddy-eddie-report.component.ts`

**Intent**: Short lines for the collapsed context card and sections.

**Contract**: computed signals over a `formValue` signal (getRawValue for the arrays): context
(student name, age label); basic (name · age · date `pl-PL`); immersion and Cambridge
(`null` while no age, else rows not skipped). Specs for the counts and the no-age state.

### Success Criteria

#### Automated Verification

- Eight "before" PDFs captured, no " (1)" in any name
- New specs for picker, age wiring and summaries pass
- Existing Teddy Eddie specs pass: `npm test -- --watch=false --browsers=ChromeHeadless`
- `npm run lint` and `npx tsc --noEmit` pass

#### Manual Verification

- None in this phase (no layout change yet)

---

## Phase 2: Teddy Eddie form in the new layout

### Overview

Replace the template with the context card and three sections, responsive at three widths, PL/EN;
delete the three child components and update every reference to them.

### Changes Required

#### 1. Template and styles

**File**: `src/app/teddy-eddie-report/teddy-eddie-report.component.html`, `.scss`

**Intent**: `<form [formGroup]>` without `(ngSubmit)`; `app-report-context` with only the picker in
its strip (collapsed line: name and age); `app-report-section` "Podstawowe informacje" (full name,
date, age); "Metoda Teddy Eddie" and "Ścieżka Cambridge" as `path-card` lists (cards at every width,
owner decision), each card: year and age/class as text, "Pomiń w raporcie" switch, compact selects
(Cambridge: course, level, certification goal, school exam, the last one disabled where the control
is). An empty note while no age is chosen. The "PDF" `app-button` unchanged, positioned like the year
form's `.generate-btn`.

**Contract**: every control name and value unchanged; layout classes (`report`, `form-section`)
match the year form so the shell's preview column needs nothing Teddy Eddie specific.

#### 2. Remove the child components

**File**: delete `teddy-eddie-form/`, `tables/teddy-eddie-table/`, `tables/cambridge-path-table/`
(owner decision 2026-12-09); `teddy-eddie-report.component.ts` imports.

**Intent**: The form lives in one template, as S-09/S-10.

**Contract**: no remaining import or selector of the three; `teddy-eddie-form.component.spec.ts`
goes with its component; `shell.component.spec.ts:125` asserts a field of the new form instead.

#### 3. Translations

**File**: `src/assets/i18n/pl.json`, `src/assets/i18n/en.json`

**Intent**: New labels under `teddyEddieForm.*` (empty notes, summaries); existing keys reused where
the text matches (`yearForm.skipRow`, `teddyEddie.*`, `course`, `levelOfCourse`, `book`, ...).

**Contract**: `i18n-parity.spec.ts` stays green.

#### 4. References in docs and comments

**File**: `src/CLAUDE.md`, `docs/design-language.md`, `src/assets/styles/patterns/_form-row.scss`,
`src/app/shared/testing/pdf-fidelity/fixtures/edge/teddy-eddie-report.edge.fixture.ts`,
`src/app/shared/testing/pdf-fidelity/fixtures/teddy-eddie-report.fixture.ts`,
`test/e2e/teddy-eddie-download.spec.ts`

**Intent**: Point every mention of the deleted components at the new template; say in `src/CLAUDE.md`
that the Teddy Eddie form uses the two cards since S-11.

**Contract**: comments and docs only; the e2e locators keep `Imię i nazwisko ucznia` and the exact
`PDF` name.

### Success Criteria

#### Automated Verification

- `npm run lint`, `npx tsc --noEmit`, `npm run build` pass
- Unit tests pass, including `i18n-parity.spec.ts` and the shell spec
- `npx playwright test test/e2e/teddy-eddie-download.spec.ts` passes

#### Manual Verification

- At 390, 820 and 1280 px the form is usable without horizontal page scroll; sections collapse
- Picking a student fills only the full name; a second pick asks before overwriting
- Choosing an age builds both path sections; "Pomiń w raporcie" removes that row from the PDF
- PL and EN show no untranslated keys

**Implementation Note**: pause after this phase for the owner's manual check.

---

## Phase 3: Fidelity and records

### Overview

Prove the PDF is unchanged and close the slice's records.

### Changes Required

#### 1. PDF fidelity

**File**: `docs/pdf-fidelity/captured/` (gitignored), this plan's Progress

**Intent**: `docs/pdf-fidelity-check.md` §5–§8 for all eight fixtures against the phase 1 capture;
`cmp -l` for every pair plus the §6 visual checklist for the two Teddy Eddie pairs.

**Contract**: a "PDF fidelity check" note under `## Progress`.

#### 2. Records

**File**: `context/foundation/roadmap.md` (status only, via `/10x-implement`),
`docs/design-language.md` only if a new pattern appears

**Intent**: Keep the records in step; note the `.mat-mdc-row` follow-up in the change Notes.

### Success Criteria

#### Automated Verification

- Eight captured files, no " (1)"; every pair differs only in `CreationDate` and `/ID`
- Full unit suite and e2e suite pass

#### Manual Verification

- The two Teddy Eddie pairs show no visible difference at the same zoom

## Testing Strategy

- Unit: picker apply and identity, age → tables through `valueChanges`, summaries, i18n parity,
  existing fidelity smoke, edge and school-year specs.
- E2E: the existing `teddy-eddie-download.spec.ts`, comments only.
- Manual / browser check: three widths, PL/EN, console clean, picker against the staging roster.

## References

- Issue: https://github.com/michalskoczek/britannia-reports/issues/86
- Patterns: `context/archive/2026-12-09-year-report-redesign/plan.md`,
  `context/archive/2026-12-08-semester-report-redesign/plan.md`
- Mockup: `C:\dev\britannia-redesign-review\Raport Teddy Eddie.dc.html` (not committed)

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Baseline and behaviour

#### Automated

- [x] 1.1 Eight "before" PDFs captured, no " (1)" in any name — fe48196
- [x] 1.2 New specs for picker, age wiring and summaries pass — fe48196
- [x] 1.3 Existing Teddy Eddie specs pass — fe48196
- [x] 1.4 `npm run lint` and `npx tsc --noEmit` pass — fe48196

### Phase 2: Teddy Eddie form in the new layout

#### Automated

- [x] 2.1 `npm run lint`, `npx tsc --noEmit`, `npm run build` pass — 0dd7c53
- [x] 2.2 Unit tests pass, including i18n parity and the shell spec — 0dd7c53
- [x] 2.3 `teddy-eddie-download.spec.ts` passes — 0dd7c53

#### Manual

- [x] 2.4 Usable at 390, 820 and 1280 px; sections collapse — 0dd7c53
- [x] 2.5 Picker fills only the full name; second pick confirms — 0dd7c53
- [x] 2.6 Age builds both paths; "Pomiń w raporcie" removes the row from the PDF — 0dd7c53
- [x] 2.7 PL and EN show no untranslated keys — 0dd7c53

### Phase 3: Fidelity and records

#### Automated

- [x] 3.1 Eight captured files; every pair differs only in `CreationDate` and `/ID` — cf97cf5
- [x] 3.2 Full unit and e2e suites pass — cf97cf5

#### Manual

- [x] 3.3 The two Teddy Eddie pairs show no visible difference — cf97cf5

### Notes

- "Before" PDFs (phase 1, captured 2026-12-09 from `9c31ecb`, source = `develop` `8ce8146`, pl-PL, eight
  files, no " (1)"): `C:\Users\Michał\AppData\Roaming\Claude\side-session-notes\local_12ad9e96-5869-48ed-814d-9774eb5d6799\s11-before-pdfs\`.

### PDF fidelity check

- Date: 2026-12-09
- Report types compared: all four, both fixtures each (eight pairs)
- Before: the phase 1 capture above (source `develop` `8ce8146`); after: `npm run test:capture` on
  `0dd7c53` into an emptied `docs/pdf-fidelity/captured/`, pl-PL, eight files, no " (1)"
- `cmp -l`: every pair has the same size; the only differing bytes are the `/CreationDate` digits and
  the trailer's `/ID` strings
- Verdict: content streams byte-identical; the owner compared the two Teddy Eddie pairs side by side
  (§6) and saw no visible differences
- Re-run 2026-12-10 after the age guard (PR #128 review: a write to `age` that is not an option of the
  age select now empties both paths instead of building one row): same "before" set, capture into an
  emptied `docs/pdf-fidelity/captured/`, eight files, no " (1)"; `cmp -l` again shows the same sizes
  and differences only inside `/CreationDate` and the trailer's `/ID`. The guard sits in the `age`
  subscription; `setTableTE` and the PDF builders are unchanged.
