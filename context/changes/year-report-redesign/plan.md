# Year-end report in the new layout — Implementation Plan

## Overview

A teacher writes the year-end report (FR-015) in the v2 layout on a phone, a tablet and a desktop
(FR-019), and picks the student from the roster, which fills only this form's identity fields
(FR-024). The PDF does not change. Issue #85, roadmap S-10.

## Current State Analysis

- `src/app/year-report/year-report.component.html` (312 lines) is the S-05b layout: `app-form-wrapper`
  cards, an inline grade-scale `mat-table`, a seven-row detail `mat-table` (select/input +
  "Usuń wiersz" checkbox), a development-path `mat-table`, an exam-paths accordion, comment, signature.
- The shell already carries the S-09 frame for all four reports: side panel / mobile type bar, the
  "Skala ocen" entry (`report-nav.component.html:55-68`) and an empty `preview` grid column
  (`shell.component.scss:19-47`). The year form only has to fill the `report` area.
- Shared pieces from S-08/S-09: `app-report-context`, `app-report-section`, `app-segment`,
  `app-choice-cards`, `app-chips`, `app-student-picker` (input `currentIdentity`, output `apply`).
- The form has no validators and no submit gate (`test/e2e/year-end-download.spec.ts` relies on it).
- `createForm()` (`year-report.component.ts:775`) holds `studentName`, `name`, `sex`, `class`, but the
  template shows only `studentName` and `class`, and the PDF reads only `studentName` and `class.value`.
  `class` holds the whole `{ label, value }` object from `classes`; the roster stores the plain string.

### Key Discoveries

- **Reference PDF (Open Roadmap Question #2), captured 2026-12-09.** `npm run test:capture` at
  `49f9fd9` (before the S-05b table conversion) and at `develop` `4f8279f` (before this change), same
  machine, `pl-PL`, pdfmake 0.3.9 both. All eight pairs: equal size, every differing byte inside the
  `CreationDate` digits or the trailer `/ID`. Fixture inputs are identical across the two commits
  (only a doc comment changed). So the conversion did not change the year-end PDF for the same form
  values. Copies: scratchpad `pdf-ref-49f9fd9/` and `pdf-develop-4f8279f/` (outside the repo).
- **Class bug since S-05b (`84b6130`, live since 2026-07-30).** *Corrected after the review: the
  binding below already passed the string on `develop`; the observed defect was NG01052 on a second
  class choice, fixed in dcc7930 with `renderRows()`, and the table is gone since phase 2.* Original note: The class `app-select` emits the
  option value, which is the `{ label, value }` object (`classOptions`, `:138`), into
  `setClasses($event.value)`. `initClassesFromFirstSelectedClass` compares it with `r.value` (a
  string), gets `-1`, and `classesInSchool.slice(-1)` builds one path row (`Klasa V TECH`) for every
  class. At `49f9fd9` the option called `setClasses(classValue.value)`. The fixtures call
  `setClasses(classes[6].value)` with the string, so they never saw it. Owner decision: fix in S-10.
- Material checkboxes: `allMaterialCompleted` is labelled "first half" and prints "Pierwsza połowa
  materiału"; `halfMaterialCompleted` is labelled "all" and prints "Cały materiał"; the textarea prints
  only when both are false (`realizedMaterial`, `:338`). Both true prints the same as first-half alone.
- Book radios: same handlers and values as the semester form before S-09; the semester's
  `toBookCard` / `onBookChoice` / `bookChoice` adapter (`semestr-report.component.ts:100-135`, `:394`,
  `:535-555`) is the pattern. The year PDF reads `studentBookTitle` / `ownTitleStudentBook` only, but
  `ownEducationMaterial` must keep its values for S-14 templates.
- `diffIdentity` compares all four `StudentIdentity` fields; a field still at its default is never
  reported, which lets the year form hand the picker `name: null, sex: null`.

## Desired End State

The year-end form shows a context card (picker, collapsible identity fields: full name and class),
then collapsible sections with summaries: Basic information, Grades, Predicted development path,
an exam-paths info panel, Additional comment, Signature. It works at < 640, 640–1023 and ≥ 1024 px
inside the S-09 shell, every new label is in `pl.json` and `en.json`, "Generuj PDF" behaves as today,
picking a class (by hand or through the picker) builds the path from that class, and the eight
fidelity pairs show no visible difference.

## What We're NOT Doing

- The PDF preview (S-18, #105) and any change to "Generuj PDF" visibility (#104, #105).
- Templates on the year-end form (S-14). No `app-template-panel` here.
- Validators or required markers (FR-015: validation untouched). Sections show summaries, not
  missing counts.
- The mockup's grade option lists, adding/removing path rows, or its grade "W raporcie" switch:
  the PRD wins; option lists and generated rows stay as they are.
- Changes to `pdfmake` document definitions, `firestore.rules`, the picker or the shell.
- A production hotfix of the class bug (owner chose to fix it in S-10 only).
- The `name` and `sex` controls: kept in the form, never shown, never written by the picker.

## Implementation Approach

Logic first, then layout, then proof. Every widget that replaces a control writes the exact value
the old control wrote; specs pin that before the template changes. Reuse S-08/S-09 components and
copy the semester's adapter pattern rather than inventing variants. The book-card mapping moves to a
shared helper so both forms use one copy.

## Critical Implementation Details

- **Picker order of writes.** On `apply`, write `studentName`, then `class` (string → the matching
  `classes` object, or `null`), then rebuild the path with `initClassesFromFirstSelectedClass(value)`
  only when the class value changed; a `null` class clears `developmentLanguageSkillsArray`. A pick
  that keeps the same class must not wipe a path the teacher already filled.
- **Toggles are not inverted.** "Pomiń w raporcie" on, control `true` = row left out of the PDF,
  for the seven `*Delete` controls and `shouldDeleteRow`. Owner decision 2026-12-09.
- **Identity toggle opens** while `studentName` is empty (no validator; the e2e fills that textbox
  right after opening the tab) and closes after a pick that fills it.

## Phase 1: Behaviour the new widgets rest on

### Overview

Fix the class bug, add the picker wiring and the value adapters, all pinned by specs, before any
layout change.

### Changes Required

#### 1. Class selection builds the path from the chosen class

**File**: `src/app/year-report/year-report.component.ts` (+ `.html` binding)

**Intent**: The select hands `setClasses` the class string again, as at `49f9fd9`.

**Contract**: `setClasses(classValue: string)` is called with `option.value.value`; a spec picks
"Klasa 5 szkoły podstawowej" through the select and expects the rows from `Klasa 5 SP` onward
(red before the fix).

#### 2. Student picker wiring

**File**: `src/app/year-report/year-report.component.ts`

**Intent**: Feed `app-student-picker` the identity this form holds and write a pick into
`studentName` and `class` only (FR-024).

**Contract**: `studentIdentity: Signal<StudentIdentity>` = `{ studentName, name: null, sex: null,
class: class?.value ?? null }`, kept current from `form.valueChanges`; `applyStudentIdentity(identity)`
per the ordering above. Specs: a pick fills both fields and leaves `name`, `sex` and every
non-identity control untouched; same class keeps path rows; new class rebuilds them; no class clears
class and rows; an unknown class string clears class.

#### 3. Book-card adapter shared

**File**: new `src/app/shared/report-book-choice.ts`; `semestr-report.component.ts`, `year-report.component.ts`

**Intent**: Move `toBookCard`, the card values and the choice → control write into one helper used by
both forms, so the year form's cards write `'1'`, `'2'` or `null` exactly like its radios.

**Contract**: pure functions plus the `bookCards` option list; semester specs stay green unchanged.

#### 4. Material segment adapter

**File**: `src/app/year-report/year-report.component.ts`

**Intent**: A three-option segment ("Pierwsza połowa materiału" / "Cały materiał" / "Własny tekst")
writing the two booleans.

**Contract**: first half → `allMaterialCompleted: true, halfMaterialCompleted: false`; all →
`false, true`; own text → `false, false`; the segment reads back from the controls, both `true`
shows first half. Specs pin all three writes.

### Success Criteria

#### Automated Verification

- New specs for class → path, picker apply, book cards and material segment pass
- Existing year and semester specs pass: `npm test -- --watch=false --browsers=ChromeHeadless`
- `npm run lint` and `npx tsc --noEmit` pass

#### Manual Verification

- None in this phase (no layout change yet)

---

## Phase 2: Year-end form in the new layout

### Overview

Replace the template with the context card and sections, responsive at three widths, PL/EN.

### Changes Required

#### 1. Template and styles

**File**: `src/app/year-report/year-report.component.html`, `.scss`

**Intent**: Follow `semestr-report.component.html`: `app-report-context` with the picker and the
identity toggle (full name, class); `app-report-section` for Basic information (date, course,
teachers as `app-chips`, book as `app-choice-cards`, material segment + textarea), Grades (seven rows:
label, select or input, "Pomiń w raporcie" toggle; card rows below 1024 px), Predicted development
path (one row per year: year and school class as read-only text, three selects, the toggle; cards on
phone and tablet), the exam-paths info as a collapsible panel, Additional comment, Signature. The
inline grade-scale table goes: the shell's "Skala ocen" covers it.

**Contract**: every `formControlName` and value unchanged; `developmentLanguageSkillsArray` row
controls unchanged; `form-section` / layout classes match the semester form so the shell's reserved
preview column needs no year-specific work.

#### 2. Section summaries

**File**: `src/app/year-report/year-report.component.ts`

**Intent**: Short lines for collapsed sections (date · course · material; end-of-year grade ·
frequency; number of path years in the report; comment yes/no; signature).

**Contract**: computed signals over `form.value`, translate keys resolved in the template.

#### 3. Translations

**File**: `src/assets/i18n/pl.json`, `src/assets/i18n/en.json`

**Intent**: Every new label under a `yearForm.*` namespace in both files; existing keys reused where
the text is the same.

**Contract**: `i18n-parity.spec.ts` stays green.

### Success Criteria

#### Automated Verification

- `npm run lint`, `npx tsc --noEmit`, `npm run build` pass
- Unit tests pass, including `i18n-parity.spec.ts` and the form-model contract spec
- `npx playwright test test/e2e/year-end-download.spec.ts` passes (locators updated if needed)

#### Manual Verification

- At 390, 820 and 1280 px the form is usable without horizontal page scroll; sections collapse
- Picking a student fills the name and class and builds the path; a second pick asks before overwriting
- Toggling "Pomiń w raporcie" on a grade and a path row removes that row from the downloaded PDF
- PL and EN show no untranslated keys

**Implementation Note**: pause after this phase for the owner's manual check.

---

## Phase 3: Fidelity, e2e and documents

### Overview

Prove the PDF is unchanged and bring the records up to date.

### Changes Required

#### 1. PDF fidelity

**File**: `docs/pdf-fidelity/captured/` (gitignored), this plan's Progress

**Intent**: Run `docs/pdf-fidelity-check.md` §5–§8 for all eight fixtures against both baselines
(`49f9fd9` and `4f8279f`); `cmp -l` plus the §6 visual checklist for the two year fixtures.

**Contract**: a "PDF fidelity check" note under `## Progress`.

#### 2. Records

**File**: `context/foundation/roadmap.md`, `src/CLAUDE.md` (only if a convention changed),
`docs/design-language.md` (only if a new pattern appears)

**Intent**: Close Open Roadmap Question #2 with the capture result; note the class-bug fix in S-10.

**Contract**: roadmap Open Question #2 marked resolved with date and evidence.

### Success Criteria

#### Automated Verification

- Eight captured files, no " (1)" in any name; every year/semester/Cambridge/Teddy Eddie pair
  differs only in `CreationDate` and `/ID`
- Full unit suite and e2e suite pass

#### Manual Verification

- The two year-end pairs show no visible difference at the same zoom

## Testing Strategy

- Unit: widget-written values (book cards, material segment, toggles), class → path rows (the bug),
  picker apply/edge cases, section summaries, i18n parity, existing fidelity smoke and form-model specs.
- E2E: the existing `year-end-download.spec.ts`, locators only.
- Manual / browser check: three widths, PL/EN, console clean, picker against the staging roster.

## References

- Issue: https://github.com/michalskoczek/britannia-reports/issues/85
- Pattern: `context/archive/2026-12-08-semester-report-redesign/plan.md`
- Mockup: `C:\dev\britannia-redesign-review\Raport Caloroczny.dc.html` (not committed)

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Behaviour the new widgets rest on

#### Automated

- [x] 1.1 New specs for class → path, picker apply, book cards and material segment pass — dcc7930
- [x] 1.2 Existing year and semester specs pass — dcc7930
- [x] 1.3 `npm run lint` and `npx tsc --noEmit` pass — dcc7930

### Phase 2: Year-end form in the new layout

#### Automated

- [x] 2.1 `npm run lint`, `npx tsc --noEmit`, `npm run build` pass — e50f0e7
- [x] 2.2 Unit tests pass, including i18n parity and the form-model contract — e50f0e7
- [x] 2.3 `year-end-download.spec.ts` passes — e50f0e7

#### Manual

- [x] 2.4 Usable at 390, 820 and 1280 px; sections collapse — e50f0e7
- [x] 2.5 Picker fills name and class and builds the path; second pick confirms — e50f0e7
- [x] 2.6 "Pomiń w raporcie" removes the row from the PDF — e50f0e7
- [x] 2.7 PL and EN show no untranslated keys — e50f0e7

### Phase 3: Fidelity, e2e and documents

#### Automated

- [x] 3.1 Eight captured files; every pair differs only in `CreationDate` and `/ID` — a207ba5
- [x] 3.2 Full unit and e2e suites pass — a207ba5

#### Manual

- [x] 3.3 The two year-end pairs show no visible difference — a207ba5

### PDF fidelity check

- Date: 2026-12-09
- Report types compared: all eight fixtures (year, trimester/semester, Cambridge, Teddy Eddie)
- Before: worktree captures at `49f9fd9` (before the S-05b table conversion) and at `develop` `4f8279f` (before this change); same machine, `pl-PL`, pdfmake 0.3.9
- After: `npm run test:capture` on this branch after phase 2; eight files, no " (1)" in any name
- `cmp -l`: all 16 pairs have equal size; the only differing bytes are the time digits of `/CreationDate` and the two trailer `/ID` hex strings
- Verdict: no differences in any content stream; §6 visual check of the two year-end pairs by the owner (3.3)
- Scope: the capture pins `TODAY` to 2026-06-12. On other dates the path's year column differs from `develop` (see Deviations), by owner decision 2026-12-09

### Deviations recorded after the implementation review

- Path school years follow the date the report is written (`helper/school-year/school-years.ts`, `shared/today.ts`): first row = the current school year. Not in the plan; owner kept it on 2026-12-09. Only the path's year column changes; the file name keeps `2025-26` and Teddy Eddie keeps the fixed list.
- The material choice uses `app-choice-cards`, not `app-segment`: three labels do not fit one line on a phone. Values match the contract.
- Review: `reviews/impl-review.md`
