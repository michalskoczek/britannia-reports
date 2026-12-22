# Report Date Defaults to Today Implementation Plan

## Overview

A report date that is not filled in becomes today's date in the form, the live preview and the PDF, without
the prefilled date reaching templates or the unsaved and overwrite prompts (#163, S-26).

## Current State Analysis

All four builders run `new Date(form.value.date).toLocaleDateString('pl-PL')`, and `new Date(null)` is
01.01.1970. The `date` control starts at `null` in all four forms. The live preview, the single download
and the Cambridge group download all go through `pdfDefinition(form)`, so one place per report covers them.

### Key Discoveries:

- `UnsavedReportService` reads `form.dirty`; an initial control value does not make a form dirty.
- `TemplatesService.diff` skips a current value equal to the kind's default (`date: null`), so collecting
  the prefilled date as `null` keeps it out of both the prompt and the saved template.
- `CambridgeGroup` compares students' dates (`sharedSettings`) and `openWarnings` checks `date !== null`, so
  a prefilled date must not reach `CambridgeGroup.reports`.
- `TODAY` (`src/app/shared/today.ts`) already exists and is pinned in the capture harness.

## Desired End State

Every acceptance criterion in `change.md` holds. With a date filled in, the PDFs equal those from before.

## What We're NOT Doing

- No change to exam-row dates: a cleared one still prints `-`.
- No required validator, no new text or translation, no change to `app-date`.
- No clean-up of the duplicate `toNativeDate` copies in the year-end and Cambridge components.
- No edits in `src/app/students/` or `src/app/shell/`.

## Implementation Approach

One small plain class, `ReportDate`, owns the three rules: prefill, recognise the prefill, print. Each report
component holds one instance built from `TODAY`.

## Critical Implementation Details

- **State sequencing**: `CambridgeReportComponent.writeReport` clears rows before it patches values, and each
  clear emits `valueChanges`, which calls `readReport`. `closeGroup` passes the new prefill in the report it
  writes, so the field and the remembered date change together.

## Phase 1: Shared helper and the four reports

### Overview

The behaviour and its tests, in one phase, because no part is useful alone.

### Changes Required:

#### 1. Shared helper

**File**: `src/app/helper/report-date/report-date.ts` (and spec)

**Intent**: One implementation of "not filled in means today" for all four reports.

**Contract**: `class ReportDate(today: () => Date)` with `prefill(): Date`, `orPrefill(date: Date | null): Date`,
`chosen(value: unknown): unknown` (`null` for the prefill, otherwise the value) and
`print(value: unknown): string`. `print` keeps `new Date(value).toLocaleDateString('pl-PL')` for a filled value.

#### 2. The four report components

**File**: `src/app/{semestr,year,teddy-eddie,cambridge}-report/*-report.component.ts`

**Intent**: Prefill the control, print through the helper, and keep the prefill out of templates.

**Contract**: the `date` control starts at `prefill()`; `collectTemplateFields` stores `chosen(value)`;
`applyTemplateFields` writes `orPrefill(toControlDate(fields.date))`; `pdfDefinition` uses `print`. Nothing
else in the document definitions changes.

#### 3. Cambridge group seam

**File**: `src/app/cambridge-report/cambridge-report.component.ts`

**Intent**: A student without a date prints today; closing the group gives a blank report dated today.
(Changed after the review; see decision 4 in `change.md`.)

**Contract**: `writeReport` and `readReport` are unchanged; `closeGroup` writes the blank report with
`prefill()` as its date.

### Success Criteria:

#### Automated Verification:

- Unit tests pass, with an empty-date test for each report type
- Lint, type check and build pass

#### Manual Verification:

- Browser check of every visible criterion at 390, 820 and 1280 px, in Polish and English

---

## Phase 2: PDF fidelity and documentation

### Overview

Prove that only an empty date changed, and bring the documents in line.

### Changes Required:

#### 1. Fidelity check

**File**: `docs/pdf-fidelity/reference/semestr-minimal.pdf`, `docs/pdf-fidelity-check.md`

**Intent**: Compare all eight fixtures with the PDFs captured from unchanged code; replace the one reference
that recorded 1970 and correct the fixture's description.

**Contract**: the four `maximal` files differ only in the timestamp and ID bytes; the four `minimal` files
differ only in the printed date.

#### 2. Conventions

**File**: `src/CLAUDE.md`, `src/app/templates/template-domain.ts` (comments)

**Intent**: Record that the date control is the one control whose fresh value differs from its template default.

**Contract**: prose only.

### Success Criteria:

#### Automated Verification:

- `npm run test:capture` writes eight PDFs
- The byte and content-stream comparison shows only the printed date, and only in the `minimal` files

#### Manual Verification:

- Before and after pages compared by eye

---

## Testing Strategy

Unit: the helper; for each report the prefilled control, a cleared date, a filled date, the template round trip
and `form.dirty`; for Cambridge also a group without dates, its warnings and shared settings.

## References

- `src/app/helper/templates/calendar-date.ts`, `src/app/shared/today.ts`, `docs/pdf-fidelity-check.md`

## PDF fidelity check

Done by the agent on 2026-12-22 with `npm run test:capture`, all eight fixtures. The owner has not looked at
the PDFs.

- **Date filled in** (four `maximal` files), before against after: same size; only the creation time and the
  file ID differ.
- **Date empty** (four `minimal` files), before against after: the only text that differs is `1.01.1970`, now
  the capture's pinned day, 12.06.2026. All four pairs were also compared by eye.
- **Old builders with the date set to 12.06.2026** against the new code: all eight files are the same apart
  from the creation time and the file ID.
- Captured again after the review fix (`37f6b54`): the same as before that fix, apart from those two stamps.

## Browser check

Done by the agent on 2026-12-22 against the local emulators. The owner has not checked by hand.

- All four reports open with today's date at 390, 820 and 1280 px, in Polish and English: the date is fully
  visible, nothing scrolls sideways, no prompt appears.
- At 1280 px in Polish: a cleared date prints today; a template without a date is stored with `date: null`, and
  a chosen date is stored as chosen; applying either to a fresh report asks nothing; leaving an untouched report
  asks nothing; a CSV group with an empty and an unreadable date prints today for both students.
- Console: no new errors. The only ones came from a page load before the emulators had started.
- Not checked: Firefox, Safari and a real phone; the group and template flows at 390 and 820 px or in English.

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: Shared helper and the four reports

#### Automated

- [x] 1.1 Unit tests pass, with an empty-date test for each report type — 911a1bf
- [x] 1.2 Lint, type check and build pass — 911a1bf

#### Manual

- [x] 1.3 Browser check of every visible criterion at 390, 820 and 1280 px, in Polish and English — 37f6b54

### Phase 2: PDF fidelity and documentation

#### Automated

- [x] 2.1 `npm run test:capture` writes eight PDFs — eb010aa
- [x] 2.2 The byte and content-stream comparison shows only the printed date, and only in the `minimal` files — eb010aa

#### Manual

- [x] 2.3 Before and after pages compared by eye — eb010aa
