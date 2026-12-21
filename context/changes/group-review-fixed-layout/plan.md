# Cambridge group review with a fixed frame — Implementation Plan

## Overview

S-22 (#151, PRD US-02, owner feedback 2026-12-21). In the Cambridge group review only the student's
area (shared settings, warnings, form) scrolls; the group header, the student list and a bottom bar stay
in place. The bottom bar carries the student's "Generate PDF". The box of unrecognised file values and the
red triangle in the list follow what the teacher has filled in, not what the file said.

## Current State Analysis

- The page scrolls with the window under the pinned top bar from S-21. In the overview only the list
  column is sticky from 1024 px (`cambridge-group-overview.component.scss:286-291`); the group header and
  the student bar (`.student-bar`, above the warnings and the form) scroll away with the form.
- The student's PDF button is the form's own `.generate-btn`, `position: fixed` bottom-right
  (`cambridge-report.component.scss:226-239`), drawn inside the projected form template
  (`cambridge-report.component.html:277-299`). In a group it floats over the student bar's area and the end
  of the form.
- Warnings are fixed at import time: `ImportedCambridgeStudent.warnings` (`cambridge-import.interface.ts:112-117`).
  The overview renders `selected.warnings` as is (`cambridge-group-overview.component.html:173-190`) and the
  list uses `warningCount: student.warnings.length` (`cambridge-group.ts:156`). Nothing ever removes one.
- The group sees the form only on a switch (`saveSelected`), so `reports()` does not follow typing in the
  selected student's form.

## Desired End State

- The overview is a frame of fixed height that starts one 16 px gap below the pinned top bar and ends 16 px
  above the bottom of the window (above the bottom navigation below 1024 px). Inside it, top to bottom:
  the group header (fixed), the body, and — in the student view — the bottom bar (fixed).
  - From 1024 px: the list column (fixed, its rows scroll inside it, as today) beside the student column,
    whose middle part (shared settings card, warnings, form) is the only thing that scrolls; the bottom
    bar closes the student column.
  - Below 1024 px (phone and tablet, 760 px centred): the list view scrolls its rows; the student view
    scrolls warnings + form; the bottom bar is at the bottom of the frame, above the bottom navigation.
- The bottom bar holds the place ("Uczeń 2 z 2", file row, skipped tag), previous/next, skip/restore,
  "Zatwierdź i dalej" and the student's PDF button (same label `downloadPDF`, same disabled-with-reason
  tooltip from S-20). The floating `.generate-btn` is not drawn while a group is open; the single report
  keeps it unchanged.
- The warnings box lists only warnings whose field is still empty in the student's current values and
  disappears when none is left. The list's red triangle and its aria count use the same rule, per student.
  The rule is a pure function of the current values: clearing a filled field brings its warning back.
- Verify: unit tests below, then the browser check at 390, 820 and 1280 px in Polish and English.

### Key Discoveries:

- `CambridgeReportComponent.readReport()` (`cambridge-report.component.ts:575`) gives the form as a
  `CambridgeReportValue` with native dates; its `form.valueChanges` subscription (`:435`) is the place to
  feed the group the live value.
- `collectPdfs` writes every student into the form in one task (`cambridge-group.ts:318-351`), so the
  live value is briefly another student's; the live copy must be tagged with the index it belongs to and
  the final write-back restores it.
- The warning field keys are in `WARNING_KEYS` (`helper/cambridge/csv/match-options.ts:17`); part warnings
  carry `part`, mapped to a skill array by `partArraysFor(typeOfExam)` (`read-cambridge-csv.ts:62`, not
  exported yet).
- Options "next test" / "not this year" clear `examRecommendationResult` (`cambridge-report.component.ts:453`),
  so a recommended-exam warning has no field to fill under them.
- Sticky offsets come from `$header-pinned-offset(-desktop)` and `$bottom-nav-height` (`_spacing.scss`).

## Addendum: owner decisions made during phase 2

Recorded after the implementation review (2026-12-21); details in `change.md` Notes.

- A: the shared-settings card is set apart, with a light blue surface, a blue edge, a scope label and a collapsed one-line summary.
- B: a "Student's report: <name>" divider opens the student's part.
- C: an "unapplied changes" note appears, and "Apply to all" turns primary while the card differs from what was applied.
- D: in a group the name and class open "Basic information"; the context card is not drawn there. The single report is unchanged.
- E: a lower group header, with 40 px icon buttons, a 36 px "Generate N PDFs" and the title and file on one line.
  The header's content is unchanged.

## What We're NOT Doing

- No change to the PDF, the CSV reader's matching, `firestore.rules` or the single report's layout.
- No change to the group header's own content ("Generuj N PDF", settings sheet, close).
- No warnings for values the teacher types wrong; a warning only ever comes from the file.
- The known header issues at 820/390 px (memory: after the redesign) stay out.

## Implementation Approach

Two phases. Phase 1 is logic only (TDD-able): a pure helper decides which warnings are still open, and
the group exposes open warnings per student from saved reports plus a live copy of the selected one.
Phase 2 is layout: the fixed frame, the bottom bar at the bottom, and the PDF button projected into it.

## Critical Implementation Details

- **State sequencing**: the live copy is `{ index, report }`; the group uses it only when `index` equals
  `selectedIndex()`. `select()` saves, moves the index, then writes the next student, whose `valueChanges`
  replaces the live copy, so no stale value is ever read for the new index.
- **Frame height**: `height` uses `100dvh` (fallback `100vh`) minus the pinned offset and the bottom gap
  (and `$bottom-nav-height` below 1024 px), `position: sticky` at the pinned offset, with a `min-height`
  (about 480 px) so a very short window falls back to page scroll instead of crushing the form.

## Phase 1: Warnings that follow the teacher's values

### Overview

Which warnings are still open becomes a function of the student's current report; the overview and the
list read it.

### Changes Required:

#### 1. Open-warnings helper

**File**: `src/app/helper/cambridge/csv/open-warnings.ts` (+ `.spec.ts`); `read-cambridge-csv.ts` exports `partArraysFor`.

**Intent**: Decide, per warning, whether the field it names is still empty in a report.

**Contract**: `openWarnings(warnings: readonly ImportWarning[], report: CambridgeReportValue): ImportWarning[]`
keeps the order. A warning is resolved when its field holds a value:
date → `date`; class → `class`; teacher → `teachers` non-empty; course → `course`; typeOfExam → `typeOfExam`;
recommendation → `examRecommendationOptions`; signature → `signature`;
recommendedExam → `examRecommendationResult` set, or a recommendation option other than "take the exam" chosen
(no field to fill then); part warnings (date / score / decision with `part`) → the part's skill array under
the report's current `typeOfExam` has a test whose `date` / `score` / `result` is set; a part the current type
does not have stays open. Unknown field keys stay open.

#### 2. Live value and open warnings on the group

**File**: `src/app/cambridge-report/group/cambridge-group.ts` (+ spec)

**Intent**: Know the selected student's values while the teacher types, and expose open warnings.

**Contract**: `trackSelected(report: CambridgeReportValue): void` stores `{ index: selectedIndex(), report }`;
`currentReport(index)` returns the live copy for the selected index, else `reports()[index]`;
`openWarnings: Signal<readonly ImportWarning[][]>` per student; `selectedWarnings: Signal<ImportWarning[]>`;
`CambridgeGroupRow.warningCount` counts open warnings.

#### 3. Feed and read it

**Files**: `cambridge-report.component.ts` (in the existing `valueChanges` subscription: `this.group()?.trackSelected(this.readReport())`),
`cambridge-group-overview.component.html` (`g.selectedWarnings()` instead of `selected.warnings`), specs.

### Success Criteria:

#### Automated Verification:

- Unit tests for `openWarnings`, the group and the overview pass: `npm test -- --watch=false --browsers=ChromeHeadless`
- Lint and types pass: `npm run lint`, `npx tsc --noEmit`

#### Manual Verification:

- Filling a listed field removes it from the box, the last one removes the box and the student's triangle; clearing it brings both back

---

## Phase 2: Fixed frame and the PDF button on the bottom bar

### Overview

The overview becomes a frame of fixed height with one scrolling area; the student bar moves to the bottom
and takes the student's PDF button.

### Changes Required:

#### 1. Overview layout

**Files**: `cambridge-group-overview.component.html/.scss`

**Intent**: Frame of fixed height below the pinned bar; header and bottom bar fixed; only the student area
(settings card, warnings, form) scrolls; the list scrolls its rows; works at <640, 640–1023 and ≥1024 px.

**Contract**: `.overview` flex column with the height in Critical Implementation Details; `.overview-body`
fills the rest; `.detail-column` = scroll area (`overflow-y: auto`, `min-height: 0`) + `.student-bar` (flex none)
at its end; the S-21 sticky rule on `.list-column` is replaced by the frame. Below 640 px the bar wraps into
two rows (place + previous/next; actions). A new `<ng-content select="[groupBarAction]">` slot sits in the bar.

#### 2. PDF button on the bar

**Files**: `cambridge-report.component.html/.scss/.ts` (+ spec)

**Intent**: While a group is open the PDF button is projected into the bar (`type="button"`, `generatePDF(form)`,
same disabled state, tooltip and described-by text); the floating `.generate-btn` and the 96 px bottom padding
are kept only for a single report.

**Contract**: the button keeps `translateKey 'downloadPDF'`; hidden for a skipped student, as today. No new
translate keys are expected; any that appear go into `pl.json` and `en.json` together.

#### 3. Documentation

**Files**: `src/CLAUDE.md` (if it describes the group overview layout or the PDF button), `docs/design-language.md`
§5 (the floating button note: not drawn in a group).

### Success Criteria:

#### Automated Verification:

- Specs: the bar holds the PDF button while a group is open and the form does not; the single report keeps its own
- `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npm test -- --watch=false --browsers=ChromeHeadless`

#### Manual Verification:

- At 1280, 820 and 390 px, in Polish and English: only the student area scrolls; header, list and bottom bar stay; the
  PDF button is on the bar and nothing floats over it; the console is clean

---

## Testing Strategy

### Unit Tests:

- `openWarnings`: each field key resolved and open; part warnings under the right array; a part missing from
  the current type stays open; recommended exam resolved by option 1/2; order kept; refill/clear round trip.
- `CambridgeGroup`: live copy used only for the selected index; switch saves and recounts; `collectPdfs` leaves the
  live copy on the selected student.
- Overview: box hidden when no open warning; list triangle hidden.
- Report: PDF button in the bar while a group is open.

### Manual Testing Steps:

1. Load a CSV fixture with unrecognised values (`test/fixtures` Cambridge CSV), open a student with warnings.
2. Fill each listed field; watch the box shrink and vanish, and the triangle go; clear one, both come back.
3. Scroll the form at the three widths; check header, list, bar; generate the student's PDF from the bar.

## References

- Issue: https://github.com/michalskoczek/britannia-reports/issues/151
- S-21 archive: `context/archive/2026-12-21-pinned-frame-and-panel-memory/`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Warnings that follow the teacher's values

#### Automated

- [x] 1.1 Unit tests for openWarnings, the group and the overview pass — 41072e4
- [x] 1.2 Lint and types pass — 41072e4

#### Manual

- [x] 1.3 Filling a listed field removes it; the last one removes the box and the triangle; clearing brings both back — 41072e4

### Phase 2: Fixed frame and the PDF button on the bottom bar

#### Automated

- [x] 2.1 Specs for the PDF button on the bar pass — bd465db
- [x] 2.2 lint, tsc, build and unit tests pass — bd465db

#### Manual

- [x] 2.3 Three widths, both languages: only the student area scrolls, the bar holds the PDF button, console clean — bd465db
