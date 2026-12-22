# Choose the Report from the Roster Implementation Plan

## Overview

"Write a report" on the student roster asks which of the four reports to write. From 1024 px it opens a menu on the row's button, below it the report-type bottom sheet. The chosen report opens with the student filled in.

## Current State Analysis

- `StudentRosterComponent.writeReport(student)` puts an id into `ReportStudentHandoffService` and navigates to `/`.
- `ShellComponent.initialTab()` opens the semester tab whenever a student waits.
- `StudentPickerComponent` sits in all four reports and takes the waiting id whichever report mounts it, so nothing changes there.
- Below 1024 px the row's actions are in `StudentActionsSheetComponent`, which closes with an action the roster carries out.

## Desired End State

A teacher picks a report from the menu or the sheet and lands on that report with the student filled in. Closing the menu or the sheet without a choice does nothing.

### Key Discoveries:

- `ReportTemplateHandoffService` already carries an id together with its report; the student hand-off takes the same shape.
- `ReportTypeSheetComponent` (`report-nav/report-type-sheet/`) already lists the four types below 1024 px and closes with the chosen `Tab`.
- `TabData.tabs` holds the names and icons, and importing it from the roster creates no cycle.
- `en.json` holds the Polish text "Raport Cambridge" under `cambridge`, the report's name in the nav and therefore in the new menu.

## What We're NOT Doing

- No change to the four `*-report.component.*` files, `src/app/helper/`, `src/app/templates/`, the picker, or any PDF.
- No change to when the unsaved-report prompt appears: it still guards leaving the shell, which is the only way from an open report to the roster.
- No remembered "last chosen report" and no report-specific filtering of students.
- No new e2e spec: specs cover each piece, and the whole path is checked in the browser.

## Implementation Approach

One phase. The registry (`TabData.tabs`) is the only list of reports, so the menu, the sheet and the nav agree on names, icons and order, and a fifth report would appear in all of them.

## Critical Implementation Details

**State sequencing** — A superseded navigation resolves `false` after a newer choice has already been requested. Only the request that made the call may be cleared, so the check compares the student and the report.

## Phase 1: Report choice on the roster

### Overview

The hand-off carries the report, the shell opens it, and the roster asks for it.

### Changes Required:

#### 1. Hand-off

**File**: `src/app/students/report-student-handoff.service.ts`

**Intent**: Carry the chosen report beside the student.

**Contract**: `request(studentId, reportId)`, with a new readonly `reportId` signal; `studentId`, `take()` and `clear()` keep their meaning. `reportId` is a `Tab.id`.

#### 2. Shell

**File**: `src/app/shell/shell.component.ts`

**Intent**: Start on the report the student was handed over for.

**Contract**: `initialTab()` reads the hand-off's `reportId`; an unknown id falls back to the first tab, as today. A waiting template still wins.

#### 3. Roster from 1024 px

**File**: `src/app/students/student-roster/student-roster.component.{html,ts}`

**Intent**: The row's report button opens one shared Material menu with the four reports.

**Contract**: The button keeps its accessible name and tooltip. Items carry the report's icon (hidden from assistive technology) and translated name. `writeReport(student, report)` requests and navigates.

#### 4. Roster below 1024 px

**File**: `student-roster.component.ts`, `report-type-sheet.component.ts`

**Intent**: "Write a report" in the actions sheet opens the existing report-type sheet, named after the student.

**Contract**: `ReportTypeSheetData.activeTabId` accepts `null` when no report is open. Closing without a choice does nothing.

#### 5. Translation

**File**: `src/assets/i18n/en.json`

**Intent**: The Cambridge report has its English name.

**Contract**: `cambridge` becomes "Cambridge Report". The Polish text, which the e2e specs match, is unchanged.

#### 6. Documents

**File**: `src/CLAUDE.md`

**Intent**: The hand-off paragraphs describe the choice instead of "the semester tab".

### Success Criteria:

#### Automated Verification:

- Specs pass for the hand-off, the shell opening each of the four reports, the roster menu and the roster sheet
- Unit tests pass: `npm test -- --watch=false --browsers=ChromeHeadless`
- Lint, types and build pass: `npm run lint`, `npx tsc --noEmit`, `npm run build`

#### Manual Verification:

- Each of the four reports opens from the menu and from the sheet with the student filled in
- The menu works with the keyboard alone, and closing it returns the focus to the row's button
- The menu and the sheet look right at 390, 820 and 1280 px, in Polish and English
- The unsaved prompt appears when leaving a typed report for the roster

---

## Testing Strategy

### Unit Tests:

- Hand-off: both values are kept, taken once and cleared together
- Shell: one spec per report
- Roster: menu items and names, the choice handed over, a refused and a superseded navigation (including the same student with another report), the sheet's choice and its dismissal

### Manual Testing Steps:

1. Follow `docs/local-browser-check.md`; add a student and write each report from the roster.
2. Repeat below 1024 px through the actions sheet.

## References

- Issue: https://github.com/michalskoczek/britannia-reports/issues/153
- Decisions: `change.md` in this folder

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Report choice on the roster

#### Automated

- [x] 1.1 Specs pass for the hand-off, the shell opening each of the four reports, the roster menu and the roster sheet — c3a8326
- [x] 1.2 Unit tests pass — c3a8326
- [x] 1.3 Lint, types and build pass — c3a8326

#### Manual

- [x] 1.4 Each of the four reports opens from the menu and from the sheet with the student filled in — c3a8326
- [x] 1.5 The menu works with the keyboard alone, and closing it returns the focus to the row's button — c3a8326
- [x] 1.6 The menu and the sheet look right at 390, 820 and 1280 px, in Polish and English — c3a8326
- [x] 1.7 The unsaved prompt appears when leaving a typed report for the roster — c3a8326
