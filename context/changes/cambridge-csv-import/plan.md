# Cambridge group from a CSV file — Implementation Plan

## Overview

S-15 (issue #90, US-02, FR-019, FR-025, FR-027). A teacher uploads the CSV export of the school's
Cambridge results spreadsheet into the Cambridge report. The app recognises the file by itself, then
shows the whole group: a list of students with search and filters, the settings common to the group
set once, and the selected student in the existing Cambridge form, where the teacher corrects data,
marks the student as reviewed, skips or restores them, and may download that one student's PDF.
The file is read in the browser and never stored. Group PDF download is S-16.

## Current State Analysis

- `CambridgeReportComponent` (`src/app/cambridge-report/cambridge-report.component.ts`) is the
  registered tab component. Since S-12 it is built from `app-report-context` (strip with the
  student picker and the template panel) and `app-report-section` cards, and since S-14 it applies a
  `CambridgeTemplateFields` payload (date, course, teachers, signature, typeOfExam).
- `examTypeChoice` is a component-local control: only the teacher's chip click starts the tests
  over; a programmatic write to `typeOfExam` keeps the rows (`:198`). Rows must exist before a
  `patchValue` can fill them (`addNextExamTerm`), and `createExamTerm` (`:590`) proposes a decision
  from the score unless the decision was written after the score (patch order date, score, result).
- `proposeDecision` (`src/app/helper/cambridge/propose-decision.ts`) already accepts a numeric
  string and returns `null` for an empty score: the FR-027 rule S-15 reuses.
- `GenerateTable.formatScore` prints `-` for an empty score and `formatDate` prints the date, so a
  row with a date and no score prints `date | - | -` in the PDF.
- The shell reads `componentInstance.form` for the unsaved-report prompt
  (`src/app/shell/shell.component.ts`), with one wording (`UNSAVED_REPORT_COPY`).
- The CSV contract, the mapping to the form and the pitfalls are in `research.md`; the fixtures are
  test data (owner, 2026-12-02). The YLE fixture mixes STARTERS and MOVERS with different courses in
  one file, and no `Klasa` value of the fixtures matches one of the 13 classes unambiguously.
- Breakpoints are already 640 / 1024 (`src/assets/styles/utils/_breakpoints.scss`,
  `LayoutService.isDesktop`).

## Desired End State

- The Cambridge context strip has a third action "Cała grupa z pliku CSV" (upload icon). Choosing a
  file of any of the three variants opens the group overview; an unreadable file shows one clear
  message and changes nothing. A typed single report is replaced only after a confirmation.
- The overview shows the file name, the student count, the exam type(s) and "reviewed N of M"; the
  list with search (diacritics-folding) and filters All / To review / Reviewed (with counts); the
  shared settings (date, course, teachers, signature); and the selected student in the existing
  form, without the "Uczeń" and "Szablon" columns, under a student bar: position "Uczeń 3 z 12",
  file row, previous / next, skip / restore, "Zatwierdź i dalej", the student's warnings.
- Every unmatched value stays empty and is listed with its original text; an unmarked part is a row
  with its date and no score or decision; a file decision wins over the threshold, an empty file
  decision with a score is proposed from the thresholds; the recommendation is taken from the file.
- A skipped student has no "Generuj PDF"; a student who is not skipped has the form's own button,
  so their PDF is produced by the same code as a typed one.
- Leaving an open group (close group, report-type switch, another section, sign-out) always asks,
  with wording about the group.
- Works below 640 px (list ⇄ detail, shared settings in a bottom sheet), 640–1023 px (same, centred,
  max 760 px) and from 1024 px (list column 300 px + detail). Every new label in PL and EN.

### Key Discoveries:

- Shared settings are the template domain minus `typeOfExam`: `CambridgeTemplateFields` in
  `src/app/model/report-template.interface.ts`, applied without touching rows.
- `capturePdfDefinition` (`src/app/shared/testing/pdf-fidelity/render-pdf.ts`) lets a spec compare the
  document definition of an imported student with the same values typed in, without rendering.
- `confirm-dialog/` is the only dialog component and stays content-free; all wording is keys.

## What We're NOT Doing

- Group PDF download, ZIP, the "Generuj N PDF" button and its dialog, the file-name pattern: S-16.
- Matching students to the roster ("z Twojej listy uczniów") and the mockup's issues filter based on it.
- A recommendation calculated from the average (PRD Open Question #7: from the file only).
- Exam type as a shared setting (owner, 2026-12-14): it stays per student, from the file.
- Keyboard shortcuts (arrows, Ctrl+Enter) from the mockup.
- `.xlsx` import, column mapping, separator choice, any storage of the file or of the group.
- Any change to a `pdfmake` document definition or to `GenerateTable*`.
- Mockup decision texts ("Poziom osiągnięty"): rejected by the PRD.

## Implementation Approach

Pure helpers read the file into a list of `ImportedCambridgeStudent` records, each carrying the
complete form value of one report plus its warnings and file row. A group object (signals, created per
upload, owned by `CambridgeReportComponent`, dropped on destroy) holds the records, their status
(to review / reviewed), skip flags, the selected index and the shared settings. One instance of the
existing form shows the selected student: switching saves the form's raw value into the current
record and writes the next record into the form through a new seam. The overview is a new component
in `src/app/cambridge-report/group/` that projects the form into its detail area, so the form stays the
one `form` the shell already watches.

## Critical Implementation Details

- **State sequencing on a switch.** Save `form.getRawValue()` into the current record first, then
  clear every skill array, add one row per stored row, patch the value with each row's `date`,
  `score`, `result` in that key order (a recorded decision must be written after its score), write
  the recommendation option before `examRecommendationResult` (the option subscription clears the
  result for options 1 and 2), and finally mark the form dirty (an open group always asks before
  leaving). `typeOfExam` is written as a value, never through `examTypeChoice`, so no reset dialog runs.
- **Dates.** Build local dates `new Date(y, m - 1, d)` from `YYYY-MM-DD`; never `new Date(string)`.

## Phase 1: Reading the CSV

### Overview

Pure TypeScript: text → records with warnings, or one file-level error. No Angular.

### Changes Required:

#### 1. CSV parser

**File**: `src/app/helper/cambridge/csv/parse-csv.ts` (+ spec)

**Intent**: RFC 4180 parser for quoted fields, doubled quotes, CRLF/LF, a leading BOM, a trailing
empty line. The separator is detected from the header row: comma, else semicolon, else tab, so a
file re-saved with Polish regional settings still reads.

**Contract**: `parseCsv(text: string): string[][]`.

#### 2. Cambridge file reader and mapping

**File**: `src/app/helper/cambridge/csv/read-cambridge-csv.ts` (+ spec), interfaces in
`src/app/model/cambridge-import.interface.ts`

**Intent**: Validate the header (reject: empty file, header only, no `Imie_nazwisko`, no `*_wynik`
column); read columns by name; skip rows with an empty name silently; derive the parts from the
`*_wynik` columns; map each row to the form value of `CambridgeReportComponent` (one test row per
part present in the file and in the exam type's skills, one comment when present, teachers as an
array, recommendation option `'1'|'2'|'3'` by text, recommended exam only with option `'3'`).
Unknown columns are ignored. Never rejects a row for a value.

**Contract**: `readCambridgeCsv(text: string, fileName: string): CambridgeCsvResult` =
`{ ok: true, students: ImportedCambridgeStudent[] } | { ok: false, errorKey: string }`;
`ImportedCambridgeStudent = { row: number; report: CambridgeReportValue; warnings: ImportWarning[] }`;
`ImportWarning = { field: string; original: string }` (field is a translate key).

#### 3. Matching to the closed lists

**File**: `src/app/helper/cambridge/csv/match-options.ts` (+ spec)

**Intent**: Robust matching (trim, case, optional `Cambridge ` prefix, bracket abbreviation and final
dot for the recommended exam, the course's suffix after the last `/` compared whole, so `A1.1` never
matches `Pre-A1.1`). Class matches only the full value or a label; `3b` stays empty with a warning.
A decision matches `resultOfExam` exactly after trimming. A score: comma to dot, `0–100`, else empty
with a warning. File decision wins (Open Question #6); an empty file decision with a valid score is
proposed by `proposeDecision`; an unmatched decision stays empty with a warning.

**Contract**: one exported function per field, each returning `{ value, warning? }`.

### Success Criteria:

#### Automated Verification:

- Unit specs for parser, reader and matching pass, covering all three fixtures (YLE 2 students,
  A2-B1 unmarked Speaking and a different Reading date, B2-C1 five parts), quoted commas, semicolon
  separator, BOM, every rejection, unknown column, empty-name row, `0` vs empty score, `Pre-A1.1`
- `npm test -- --watch=false --browsers=ChromeHeadless` passes
- `npm run lint` and `npx tsc --noEmit` pass

**Implementation Note**: no manual check gate in this phase: nothing is on screen yet.

---

## Phase 2: Form seam and PDF equivalence

### Overview

`CambridgeReportComponent` learns to show and give back one complete report, and to hide its
picker and template columns in a group. No PDF definition changes.

### Changes Required:

#### 1. Write and read a whole report

**File**: `src/app/cambridge-report/cambridge-report.component.ts` (+ spec)

**Intent**: `writeReport(value)` replaces everything the form holds with one student's report in the
order described above, and `readReport()` returns `form.getRawValue()`. Shared settings are applied
by `applyGroupSettings(fields)`: date, course, teachers, signature, never `typeOfExam` or rows.

**Contract**: public methods `writeReport(report: CambridgeReportValue): void`,
`readReport(): CambridgeReportValue`; `CambridgeReportValue` is the raw value of `createForm()`.

#### 2. Group mode of the form

**File**: `src/app/cambridge-report/cambridge-report.component.{ts,html,scss}`

**Intent**: While a group is open the strip shows neither the picker nor the template panel and the
"Generuj PDF" button is hidden for a skipped student. The form markup moves into an
`<ng-template>` rendered either alone or projected into the group overview.

**Contract**: signal `group: WritableSignal<CambridgeGroup | null>`; no new form control, so the
Cambridge partition spec stays unchanged.

#### 3. PDF equivalence spec

**File**: `src/app/cambridge-report/cambridge-report.component.spec.ts`

**Intent**: For one student of each fixture, `capturePdfDefinition(generatePDF)` after
`writeReport(imported)` equals the definition after typing the same values through
`addNextExamTerm` + `patchValue` (the fixture pattern), and an unmarked part prints `date | - | -`.

### Success Criteria:

#### Automated Verification:

- PDF equivalence spec passes for the three fixtures
- Existing Cambridge specs, partition spec and PDF-fidelity capture spec stay green
- `npm test -- --watch=false --browsers=ChromeHeadless`, `npm run lint`, `npx tsc --noEmit` pass

**Implementation Note**: no manual check gate in this phase: the seam is not reachable from the UI yet.

---

## Phase 3: Group overview

### Overview

Upload, group state and the overview at three widths, PL and EN.

### Changes Required:

#### 1. Group state

**File**: `src/app/cambridge-report/group/cambridge-group.ts` (+ spec)

**Intent**: Plain class with signals: records, `status` (`toReview` | `reviewed`), `skipped`, selected
index, search text, filter, shared settings derived from the records (a value when every student
agrees, else empty with "różne w pliku"). Operations: select, previous / next within the filtered
list, skip / restore, approve (mark reviewed, move to the next student not reviewed and not skipped),
set a shared field for every record. Reviewed stays after a later edit.

**Contract**: `new CambridgeGroup(fileName, students)`; counts as computed signals.

#### 2. Upload entry and confirmations

**File**: `src/app/cambridge-report/cambridge-report.component.{ts,html}`, `src/app/cambridge-report/group/csv-upload/`

**Intent**: A third column in the context strip, a button that opens a hidden
`<input type="file" accept=".csv,text/csv">`; the file is read with `file.text()` and passed to
`readCambridgeCsv`. A rejected file shows its message under the button. A dirty single form asks first
(`confirm-dialog`, "Import zastąpi dane w formularzu"). A file with zero students is rejected.

#### 3. Overview component

**File**: `src/app/cambridge-report/group/cambridge-group/` (`.ts`, `.html`, `.scss`, spec)

**Intent**: Header (back / close group, file name, count, exam types, reviewed N of M with progress),
shared settings card (desktop, collapsible) or bottom sheet (below 1024 px), list (search, filter
chips with counts, rows with number, name, scores, status icon, skipped struck through, a warning
mark), the student bar and warnings above the projected form. Below 1024 px a list view and a detail
view with a back arrow; 640–1023 px centred, max 760 px. Tokens only (`docs/design-language.md`).

#### 4. Leaving a group

**File**: `src/app/shell/shell.component.ts`, `src/app/shell/unsaved-report.service.ts` (+ specs)

**Intent**: While a group is open the form is kept dirty, so every leave asks; the copy comes from the
active report when it offers one (`unsavedCopy` signal on the component), here `cambridgeGroup.leave.*`.
"Close group" asks the same and returns to a blank single form.

#### 5. Translations

**File**: `src/assets/i18n/pl.json`, `src/assets/i18n/en.json`

**Intent**: Every new key in both files under `cambridgeGroup.*`; `i18n-parity.spec.ts` guards it.

### Success Criteria:

#### Automated Verification:

- Specs for `CambridgeGroup`, the overview component, the upload path (rejected file, confirmation
  before replacing a typed form) and the leave prompt pass
- i18n parity spec passes
- `npm test -- --watch=false --browsers=ChromeHeadless`, `npm run lint`, `npx tsc --noEmit`,
  `npm run build` pass

#### Manual Verification:

- Each fixture loads; the three variants show the right skills; warnings list class and other
  unmatched values with original text; Zuza's Speaking has a date and no score
- Skip / restore, approve and next, filters, search, shared settings applied to every student
- A non-skipped student downloads a PDF identical to the same values typed in; a skipped one cannot
- Leaving the group asks; a broken file shows a message and changes nothing
- Layout correct at 390, 820 and 1280 px, in PL and EN, with no console errors

**Implementation Note**: after automated verification passes, pause for the owner's manual check.

---

## Phase 4: End-to-end test and documentation

### Overview

One browser test of the real upload, and the documents that the slice makes stale.

### Changes Required:

#### 1. E2E

**File**: `test/e2e/cambridge-group-import.spec.ts`, fixture copied to `test/e2e/fixtures/`

**Intent**: Signed in, open "Raport Cambridge", `setInputFiles` with the A2-B1 fixture, see the
student, skip and restore, download the student's PDF (`%PDF`, filename from the name), no uncaught
errors. Locators by role, label and text; no `waitForTimeout`. Built through `/10x-e2e`.

#### 2. Documents

**File**: `context/foundation/prd.md`, `context/foundation/roadmap.md`, `src/CLAUDE.md`,
`docs/architecture.md`, `context/changes/cambridge-csv-import/change.md`

**Intent**: Close PRD Open Questions #6 and #7 with the owner's answers; record shared settings without
exam type; describe `cambridge-report/group/` and `helper/cambridge/csv/` in `src/CLAUDE.md`; add the
group overview to the architecture diagram only if it is a new box (a sub-folder of the Cambridge
feature is not); roadmap S-15 status.

### Success Criteria:

#### Automated Verification:

- `npx playwright test test/e2e/cambridge-group-import.spec.ts` passes locally against the emulator
- All gates of Phase 3 pass again

#### Manual Verification:

- Owner reads the PRD and `src/CLAUDE.md` edits

---

## Testing Strategy

### Unit Tests:

- Parser and reader: the three fixtures, every rejection and tolerance listed in SPEC §6.7.
- Matching: each list, the ambiguous class, the `Pre-A1.1` trap, decision file-vs-threshold rule.
- Seam: switch round-trip keeps edits; option 1/2 clears the recommended exam; PDF definition equality.
- Group: counts, filters, approve order, skip excludes from "to review", shared settings write all.

### Integration Tests:

- E2E upload → skip/restore → single PDF download.

### Manual Testing Steps:

1. Upload each fixture; check skills, dates, scores, decisions and warnings per student.
2. Edit a student, go next and back: the edit is kept.
3. Change a shared setting: every student shows it; exam types and scores unchanged.
4. Skip a student: no PDF button; restore: back.
5. Upload a non-export CSV: message, nothing changes. Leave the group: prompt.
6. 390 / 820 / 1280 px, PL and EN.

## Performance Considerations

At most 100 rows; one form instance, switching rewrites at most 15 rows. Nothing to optimise.

## Migration Notes

None: nothing is stored.

## References

- Contract and fixtures: `context/changes/cambridge-csv-import/SPEC-import-csv.md`, `research.md`, `fixtures/`
- Mockup: `C:\dev\britannia-redesign-review\Raport Cambridge - przeglad grupy.dc.html` (outside the repo)
- Rule reused: `src/app/helper/cambridge/propose-decision.ts`
- Template apply pattern: `CambridgeReportComponent.applyTemplateFields`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Reading the CSV

#### Automated

- [x] 1.1 Unit specs for parser, reader and matching pass, covering all three fixtures and edge cases — 9f5fd82
- [x] 1.2 `npm test -- --watch=false --browsers=ChromeHeadless` passes — 9f5fd82
- [x] 1.3 `npm run lint` and `npx tsc --noEmit` pass — 9f5fd82

### Phase 2: Form seam and PDF equivalence

#### Automated

- [x] 2.1 PDF equivalence spec passes for the three fixtures — 7b6bc7d
- [x] 2.2 Existing Cambridge specs, partition spec and PDF-fidelity capture spec stay green — 7b6bc7d
- [x] 2.3 `npm test`, `npm run lint`, `npx tsc --noEmit` pass — 7b6bc7d

### Phase 3: Group overview

#### Automated

- [x] 3.1 Specs for `CambridgeGroup`, the overview component, the upload path and the leave prompt pass — 75ca673
- [x] 3.2 i18n parity spec passes — 75ca673
- [x] 3.3 `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build` pass — 75ca673

#### Manual

- [x] 3.4 Each fixture loads with the right skills, warnings and unmarked part — 75ca673
- [x] 3.5 Skip / restore, approve and next, filters, search, shared settings — 75ca673
- [x] 3.6 Single PDF identical to typed; none for a skipped student — 75ca673
- [x] 3.7 Leaving asks; broken file shows a message — 75ca673
- [x] 3.8 Layout at 390, 820, 1280 px, PL and EN, no console errors — 75ca673

### Phase 4: End-to-end test and documentation

#### Automated

- [x] 4.1 E2E spec passes locally — 6def1e1
- [x] 4.2 All gates of Phase 3 pass again — 6def1e1

#### Manual

- [x] 4.3 Owner reads the PRD and `src/CLAUDE.md` edits — 6def1e1
