# School years follow today's date in file names and the Teddy Eddie path — Implementation Plan

## Overview

Since S-10 (#85) the year-end report's development path starts at the school year the report is
written in (`schoolYearsFrom(inject(TODAY)(), …)`). Three places still assume 2025-2026: the year-end
PDF file name, the Teddy Eddie PDF file name, and the Teddy Eddie development path. This change makes
all three follow the same date, so both reports agree with each other and each file name agrees with
the first row of its own PDF. Issue: #121.

## Current State Analysis

- `src/app/helper/school-year/school-years.ts` exports `schoolYearsFrom(today, count)` (unit-tested in
  `school-years.spec.ts`); `src/app/shared/today.ts` exports the `TODAY` token (`() => Date`).
- `src/app/year-report/year-report.component.ts:178` reads the years once, when the form opens.
  `:840` builds the file name from the literal `'Raport końcowy 2025-26 - '`.
- `src/app/teddy-eddie-report/teddy-eddie-report.component.ts:73` uses the static `schoolYears` list
  from `src/app/shared/development-path.ts:18` (`'2025-2026'` … `'2040-2041'`). The immersion table
  reads `schoolYears[i]` (`initTableTE`, up to `ageTE.length` = 4 rows), the Cambridge path reads
  `schoolYears[i + yearsCount]` (`initClassesFromFirstSelectedClass`, up to `studentsAgeTE.length` = 2
  rows). So it needs at most 6 years. `:334` has the same file-name literal.
- The static `schoolYears` list has no other users.
- PDF-fidelity capture (`src/app/shared/testing/pdf-fidelity/pdf-fidelity-capture.spec.ts:61`) already
  provides `TODAY = 2026-06-12` (school year 2025-2026) for every report type, and saves files under
  its own names (`downloadDefinition(definition, filename)`), so the file name never reaches the
  captured PDFs.
- The Teddy Eddie smoke specs (`teddy-eddie-report.component.spec.ts`) do not provide `TODAY`.
- `capturePdfDefinition` (`render-pdf.ts:45`) swaps `pdfMake.createPdf` and returns an inert handle
  whose `download` ignores its argument — the file name is not observable in tests today.
- Cambridge and semester file names carry no year (`*_cambridge_report`, `*_semester_report`).

## Desired End State

- Year-end and Teddy Eddie PDFs are named `Raport końcowy <YYYY-YY> - <student>`, where `<YYYY-YY>` is
  the short form of the first development-path year (`2026-2027` → `2026-27`).
- The Teddy Eddie immersion and Cambridge-path rows start at the school year the form was opened in,
  the same as the year-end report.
- The static `schoolYears` list is gone from `development-path.ts`.
- With `TODAY` pinned inside 2025-2026, every recorded PDF is visually identical to before.

### Key Discoveries:

- Years are read once at form open (`year-report.component.ts:174-178` doc comment) — owner confirmed
  this stays (a form opened on 31 August and downloaded on 1 September keeps the earlier year).
- The capture harness pins `TODAY` globally, so no fixture change is needed for the fidelity check.

## What We're NOT Doing

- No change to the PDF content of the year-end report.
- No use of the report's "Data" field for the school year (owner: first path year wins).
- No recomputation at download time.
- No change to the Cambridge or semester file names.
- No change to fixtures or committed reference PDFs.

## Implementation Approach

One small pure helper next to `schoolYearsFrom` shortens a `YYYY-YYYY` year. Both components build
their file name from `this.schoolYears[0]` through it. Teddy Eddie switches to
`schoolYearsFrom(inject(TODAY)(), ageTE.length + studentsAgeTE.length)`. A test-only helper in
`render-pdf.ts` records the file name passed to `download`, so component specs can assert it.

## Phase 1: File name helper and the year-end file name

### Overview

Add the shortening helper and use it in the year-end report; make the download file name observable
in specs.

### Changes Required:

#### 1. Short school year helper

**File**: `src/app/helper/school-year/school-years.ts` (+ `school-years.spec.ts`)

**Intent**: Turn a path year into the form used in file names.

**Contract**: `shortSchoolYear(schoolYear: string): string` — `'2026-2027'` → `'2026-27'`,
`'2099-2100'` → `'2099-00'`. Input is always produced by `schoolYearsFrom`.

#### 2. File name capture for specs

**File**: `src/app/shared/testing/pdf-fidelity/render-pdf.ts`

**Intent**: Let a spec see the file name a component passes to `download`, without downloading.

**Contract**: `captureDownloadFileName(generate: () => void): string | null` — same swap-and-restore
pattern as `capturePdfDefinition`, with a handle whose `download(filename)` records the name.
`capturePdfDefinition` stays unchanged.

#### 3. Year-end file name

**File**: `src/app/year-report/year-report.component.ts:840` (+ `year-report.component.spec.ts`)

**Intent**: Name the file after the first path year instead of the literal.

**Contract**: `'Raport końcowy ' + shortSchoolYear(this.schoolYears[0]) + ' - ' + studentName`.
Spec (in the existing "school years follow today" block): with `TODAY` = 2026-12-09 the name is
`Raport końcowy 2026-27 - <name>`; with `TODAY` = 2026-06-12 it is `Raport końcowy 2025-26 - <name>`.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm test -- --watch=false --browsers=ChromeHeadless`
- Type check passes: `npx tsc --noEmit`
- Lint passes: `npm run lint`

#### Manual Verification:

- In the browser, downloading a year-end report names the file `Raport końcowy 2026-27 - <student>`.

---

## Phase 2: Teddy Eddie on the date

### Overview

Teddy Eddie derives its years and file name from `TODAY`; the static list goes away.

### Changes Required:

#### 1. Teddy Eddie years and file name

**File**: `src/app/teddy-eddie-report/teddy-eddie-report.component.ts`

**Intent**: Use the same date-driven years as the year-end report, with enough years for both tables.

**Contract**: `schoolYears = schoolYearsFrom(inject(TODAY)(), ageTE.length + studentsAgeTE.length)`
with a short doc comment saying why that count; file name as in Phase 1 from `this.schoolYears[0]`.
Remove the `schoolYears` import.

#### 2. Remove the static list

**File**: `src/app/shared/development-path.ts:18`

**Intent**: Drop the now unused `schoolYears` export so nothing can drift back to it.

**Contract**: `schoolYears` export removed; no other symbol changes.

#### 3. Specs

**File**: `src/app/teddy-eddie-report/teddy-eddie-report.component.spec.ts`

**Intent**: Pin `TODAY` in the existing smoke/edge setups (inside 2025-2026, like the capture spec)
and add a "school years follow today" block.

**Contract**: New tests — with `TODAY` = 2026-12-09 and age `5 lat`: first immersion row
`2026-2027`, first Cambridge-path row continues after the last immersion row; with
`TODAY` = 2027-06-20 the first row is still `2026-2027`; with age `4 lata` (most rows) every row has a
year (no `undefined`); file name `Raport końcowy 2026-27 - <name>`.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm test -- --watch=false --browsers=ChromeHeadless`
- Type check passes: `npx tsc --noEmit`
- Lint passes: `npm run lint`
- Build passes: `npm run build`
- No reference to the static list remains: `git grep -n "schoolYears," src/app/shared/development-path.ts` is empty

#### Manual Verification:

- In the browser, the Teddy Eddie tables for a 4-year-old start at 2026-2027 and run without gaps;
  the downloaded file is named `Raport końcowy 2026-27 - <student>`.

---

## Phase 3: PDF fidelity check

### Overview

The PDF guardrail: Teddy Eddie content now comes from a different source, and both builders were
edited. Prove the recorded PDFs are unchanged.

### Changes Required:

#### 1. Fidelity run

**File**: none in `src/` (result recorded in the PR body, per `docs/pdf-fidelity-check.md` §8)

**Intent**: Follow `docs/pdf-fidelity-check.md` for `year-*` and `teddy-eddie-*`: "before" from a
worktree at `origin/develop` (`c1176b3`), "after" from this branch, both with the capture spec's
pinned `TODAY` (2026-06-12), headed Chrome, `pl-PL` locale. Expected result: identical.

**Contract**: §6 comparison shows no visual difference for `year-minimal`, `year-maximal`,
`teddy-eddie-minimal`, `teddy-eddie-maximal`. The intended content change (years from 2026-2027
when `TODAY` is in 2026-2027) is covered by the Phase 2 unit tests, not by a reference PDF.

### Success Criteria:

#### Automated Verification:

- Capture runs for both sides: `npm run test:capture`

#### Manual Verification:

- The four PDFs compare as identical (§6), and the result is written in the PR body (§8).

---

## Testing Strategy

### Unit Tests:

- `shortSchoolYear`: ordinary year and the century rollover.
- Year-end: file name for a December and a June `TODAY`.
- Teddy Eddie: first rows for December and June `TODAY`, all rows filled for the youngest age, file name.

### Manual Testing Steps:

1. Open the year-end report, pick a class, download — check the file name.
2. Open Teddy Eddie, pick `4 lata`, check both tables' years, download — check the file name.

## References

- Issue: https://github.com/michalskoczek/britannia-reports/issues/121
- Pattern: `src/app/year-report/year-report.component.ts:174-178`, `year-report.component.spec.ts:739`
- Guardrail: `docs/pdf-fidelity-check.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: File name helper and the year-end file name

#### Automated

- [x] 1.1 Unit tests pass: `npm test -- --watch=false --browsers=ChromeHeadless` — 5090635
- [x] 1.2 Type check passes: `npx tsc --noEmit` — 5090635
- [x] 1.3 Lint passes: `npm run lint` — 5090635

#### Manual

- [x] 1.4 In the browser, downloading a year-end report names the file `Raport końcowy 2026-27 - <student>`. — 5090635

### Phase 2: Teddy Eddie on the date

#### Automated

- [x] 2.1 Unit tests pass: `npm test -- --watch=false --browsers=ChromeHeadless` — f85518c
- [x] 2.2 Type check passes: `npx tsc --noEmit` — f85518c
- [x] 2.3 Lint passes: `npm run lint` — f85518c
- [x] 2.4 Build passes: `npm run build` — f85518c
- [x] 2.5 No reference to the static list remains — f85518c

#### Manual

- [x] 2.6 Teddy Eddie tables start at 2026-2027 without gaps; file named `Raport końcowy 2026-27 - <student>`. — f85518c

### Phase 3: PDF fidelity check

#### Automated

- [x] 3.1 Capture runs for both sides: `npm run test:capture` — 4a41589

#### Manual

- [x] 3.2 The four PDFs compare as identical (§6), and the result is written in the PR body (§8). — 4a41589

### PDF fidelity check

- Date: 2026-12-09
- Report types compared: year-end (both fixtures), Teddy Eddie (both fixtures); semester and Cambridge captured too
- Before: worktree at c1176b3; after: this branch; `TODAY` pinned to 2026-06-12, headed Chrome, pl-PL
- Supporting signal (§7): all eight pairs have identical sizes and differ only in `/CreationDate` seconds and the trailer `/ID`
- Verdict: no visible differences (owner confirmed §6)

## Addendum (2026-12-09)

File names changed by owner decision during the Phase 1 and Phase 2 manual checks (see change.md
Notes): `<Student-Name>_year_report_<YYYY-YY>` and `<Student-Name>_teddy_eddie_report_<YYYY-YY>`,
following the Cambridge and semester pattern, instead of `Raport końcowy <YYYY-YY> - <student>`. An
empty name downloads as `_year_report_<YYYY-YY>` / `_teddy_eddie_report_<YYYY-YY>`.
