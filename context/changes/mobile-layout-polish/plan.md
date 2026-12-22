# Phone Layout Polish Implementation Plan

## Overview

Below 640 px: the same small gap between form fields everywhere, full-width action buttons, "Generuj PDF" as a round button in the row with the report's name, and a Cambridge group review whose top and bottom bars collapse. Issue #167, roadmap S-28. Tablet and desktop do not change.

## Current State Analysis

- Material reserves about 22 px under every field for its error (`subscriptSizing="fixed"`), and the forms add a 24 px row gap. The school-year cards use `appearance="compact"`, which switches to `dynamic`, plus a 20 px grid gap: that is the target look.
- `app-date` and `app-textarea` have no way to drop the reserved line.
- `LayoutService` knows only `isDesktop` (1024 px); there is no phone signal.
- "Generuj PDF" is a fixed button inside each of the four report forms. The row with the report's name belongs to `report-nav.component` (`.bar`), rendered by the shell. In the group review the button reaches the bottom bar through the `groupBarAction` slot.
- The group frame has a height computed from the window; inside it the header and the bottom bar are `flex: none` and the body is `flex: 1`, so a lower bar gives its height to the body without touching the computed height.

## Desired End State

Every criterion of #167 holds at 360 and 390 px in Polish and English, and 820 and 1280 px look as before.

### Key Discoveries

- `src/app/shared/components/form/select/select.component.html:19`: the existing `dynamic` switch, driven by a public Material input, so no Material CSS needs overriding.
- `src/app/shell/pdf-preview.service.ts`: the hand-over pattern to copy (register a signal, clear on destroy, last registration wins).
- `src/app/cambridge-report/cambridge-report.component.ts:616`: opening a group clears the preview registration, so the download cannot share that service: it must stay available in a group.
- `cambridge-group-settings.component.scss` and `student-form.component.scss` use negative margins (-20 px) that assume the reserved line. Without a reset on a phone they would overlap the field.
- Several specs replace `LayoutService` with `{ isDesktop }`; they need the new signal as well.

## What We're NOT Doing

- No change at 640 px and above, to PDF output, `firestore.rules`, dependencies, fonts, colours or radii.
- "Dodaj test", "Dodaj komentarz" and the roster's "Dodaj ucznia" stay beside their headings at today's size (owner, 2026-12-22). This exception is added to #167.
- The collapsed state of the group bars is not stored in the browser; it lasts while the group is open.
- The known header issues (820 px overlap, 390 px scroll of the top bar) stay out unless they make the page scroll sideways in the group review, which #167 forbids.
- No merging of the four report forms' duplicated styles.

## Implementation Approach

One new signal, `LayoutService.isPhone`, the exact complement of the SCSS `$tablet` breakpoint, drives what CSS cannot: the subscript sizing, which PDF button exists, and the collapse buttons. Everything else is SCSS under `breakpoint-max-tablet`.

## Critical Implementation Details

- **User experience spec**: while fields are missing the round button uses `aria-disabled`, not `disabled`, because a disabled button gets no tap. A tap downloads nothing and shows the "Uzupełnij: …" snack bar. The same text describes the button for screen readers.
- **State sequencing**: each collapse button is one DOM element in both states, outside any `@if` that depends on the state, so focus is not lost on toggle.
- **Behaviour change on a phone**: without a submit button inside the form, Enter in a field no longer downloads the PDF there.

## Phase 1: Small, even gaps between fields

### Overview

One 20 px gap from box to box on a phone, errors still readable.

### Changes Required:

#### 1. Phone signal

**File**: `src/app/shared/services/layout.service.ts` and its spec; specs that replace the service

**Intent**: Let components know they are below 640 px.

**Contract**: `TABLET_QUERY = '(min-width: 640px)'`; `isPhone: Signal<boolean>` is true when it does not match. Comments in the service and in `_breakpoints.scss` name each other.

#### 2. Field components

**File**: `input-text`, `select`, `textarea`, `date` components under `src/app/shared/components/form/`, with specs

**Intent**: Reserve no error line on a phone.

**Contract**: `subscriptSizing` is `dynamic` when compact or `isPhone()`, otherwise `fixed`. An error still renders under its field and pushes the next one down.

#### 3. Form spacing

**File**: `src/assets/styles/patterns/_form-row.scss`; the four `*-report.component.scss`; `cambridge-group-settings`, `template-editor`, `student-form`, `template-name-dialog` styles

**Intent**: Use the same 20 px between rows and between stacked fields, and undo the negative margins that assume a reserved line.

**Contract**: a shared `$phone-field-gap: 20px`, applied only inside `breakpoint-max-tablet`. The exam test cards already use a 20 px grid, so they are fixed by change 2.

### Success Criteria:

#### Automated Verification:

- Unit tests pass, including the sizing of each field component on a phone and above it
- Lint and type check pass

#### Manual Verification:

- At 360 and 390 px the box-to-box gap is about 20 px in the four reports, the exam cards, the shared settings, the template editor and the student panel
- A shown error is readable and does not overlap the next field
- 820 and 1280 px look unchanged

---

## Phase 2: Full-width buttons

### Overview

Action buttons fill their container on a phone, 36 px high, one under another, the main one at the bottom (owner, 2026-12-22).

### Changes Required:

#### 1. Shared button

**File**: `src/app/shared/components/button/button.component.{ts,html,scss,spec.ts}`

**Intent**: Full width becomes the phone default; a caller can opt out.

**Contract**: `phoneWidth = input<'full' | 'auto'>('full')`. `full`: host and button at 100 %, 36 px high. `auto`: today's size, 30 px. Nothing changes from 640 px.

#### 2. Opt-outs

**File**: templates of `cambridge-report` (comments), `exam-term-rows`, `student-roster` ("Dodaj ucznia"), `cambridge-group-overview` (bottom bar)

**Intent**: Buttons beside a heading and in the bottom bar keep their size.

**Contract**: `[phoneWidth]="'auto'"`.

#### 3. Containers

**File**: styles of `template-editor`, `student-panel`, `student-picker`, `confirm-dialog`, `template-name-dialog`, `cambridge-group-download`, `cambridge-group-settings`, `csv-upload`, and the retry rows

**Intent**: Stack the buttons with the main action last.

**Contract**: column layout below 640 px. Editor: "Użyj w nowym raporcie", "Odrzuć", "Zapisz zmiany". Dialogs and panels: cancel above confirm. The picker's quick add has the main button first in the DOM, so it is reversed.

#### 4. Issue text

**Intent**: Add the heading-side exception to the criteria of #167, so the issue and the result agree.

**Contract**: one line in part 2 of the issue body.

### Success Criteria:

#### Automated Verification:

- Unit tests pass, including both `phoneWidth` values
- Lint and type check pass

#### Manual Verification:

- At 360 and 390 px the buttons in the editor, student panel, quick add, dialogs, CSV upload and group download are full width and stacked in the agreed order
- Heading-side and bottom-bar buttons keep their size
- 820 and 1280 px look unchanged

---

## Phase 3: Round "Generuj PDF"

### Overview

The report hands its download to the shell, which shows it in the row with the report's name.

### Changes Required:

#### 1. Hand-over service

**File**: `src/app/shell/pdf-download.service.ts` and spec

**Intent**: Let the active report offer its download without the shell knowing report types.

**Contract**: `register(source: Signal<PdfDownload | null>)`, `clear(source?)`, `current: Signal<PdfDownload | null>`, with `PdfDownload = { disabled: boolean; missingMessage: string; download: () => void }`. `null` means no button. Same ownership rules as `PdfPreviewService`.

#### 2. The four reports

**File**: `*-report.component.{ts,html,scss}` and specs

**Intent**: Register the download, and drop the floating button and the padding kept for it on a phone.

**Contract**: `download` calls the existing `generatePDF` / `downloadPDF`; the PDF definitions are not touched. Year-end and Teddy Eddie are never disabled. The floating button renders only when `!isPhone()`. Cambridge offers `null` in a group while the list is on screen or the student is skipped, and its bottom bar has no PDF button on a phone.

#### 3. Group view state

**File**: `cambridge-group-overview.component.ts`, `cambridge-report.component.{ts,html}`

**Intent**: Tell the report whether the list or a student is on screen.

**Contract**: `view` becomes a `model<'list' | 'detail'>('list')`, bound by the report and reset to `list` when a group opens.

#### 4. The row

**File**: `report-nav.component.{ts,html,scss,spec.ts}`, `shell.component.{ts,html,spec.ts}`

**Intent**: Show the round button last in the row, only on a phone.

**Contract**: input `pdfDownload`, output `downloadPdf`. 44 px round (as in the mockup), dark fill, white `download` icon, accessible name `downloadPDF`. The preview keeps `picture_as_pdf`. The three buttons keep 44 px; on a phone the name uses a smaller font and may take two lines instead of being cut. The disabled behaviour is under Critical Implementation Details.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: the service, all four registrations, the group cases (list, student, skipped), and the row's enabled and disabled tap
- PDF smoke tests pass unchanged
- Lint, type check and build pass

#### Manual Verification:

- At 360 px the name and three buttons fit on one row for every report type, in Polish and English
- A tap downloads the PDF; with missing fields it names them and downloads nothing
- In a group the button shows for the open student only, and never over the list
- 820 and 1280 px keep today's button

---

## Phase 4: Group review bars, filters and documents

### Overview

Collapsible bars, a full-width header, filters on one row, and documents that match.

### Changes Required:

#### 1. Bars

**File**: `cambridge-group-overview.component.{ts,html,scss,spec.ts}`

**Intent**: Let the teacher trade the bars for form or list height on a phone.

**Contract**: two signals, both starting expanded, applied only while `isPhone()`, kept while the group is open. Top collapsed: "Przegląd grupy" and the expand button only. Bottom collapsed: "Uczeń 1 z 2", previous, next and the expand button on one row; the back arrow returns when expanded. Both buttons carry `aria-expanded` and a translated name. The frame's computed height is not touched.

#### 2. Header layout

**File**: same styles

**Intent**: Use the card's full width.

**Contract**: on a phone the first row holds close, title, download-all and collapse; the file details, the progress and "Wspólne ustawienia" each take a full row under it, with the bottom padding equal to the side padding.

#### 3. Filters

**File**: `cambridge-group-list.component.scss`

**Intent**: One row that scrolls sideways, as on the roster.

**Contract**: the `.chips` rules of `student-filters.component.scss`, on a phone only.

#### 4. Labels and documents

**File**: `src/assets/i18n/{pl,en}.json`, `src/CLAUDE.md`, `docs/design-language.md`, `docs/architecture.md`, `context/foundation/prd.md` (note under FR-023)

**Intent**: Name the new buttons in both languages and correct every sentence the change makes stale.

**Contract**: four new keys under `cambridgeGroup` (collapse and expand, for each bar).

### Success Criteria:

#### Automated Verification:

- Unit tests pass: both bars (start state, what stays, kept between students, `aria-expanded`), absent from 640 px; i18n parity
- Lint, type check, full test run and build pass

#### Manual Verification:

- At 360 and 390 px collapsing each bar gives its height to the list or the form, and the bottom bar stays above the bottom navigation
- The filters scroll on one row and the page does not scroll sideways
- Polish and English
- 820 and 1280 px look unchanged

---

## Testing Strategy

Unit tests cover the logic (phone signal, hand-over, disabled tap, collapse state, opt-outs). Sizes and overlaps are measured in the built-in browser by `docs/local-browser-check.md`, at 360, 390, 820 and 1280 px. No new e2e test: no risk here needs one, and the existing e2e downloads run on a desktop viewport that keeps today's buttons.

## References

- Issue: https://github.com/michalskoczek/britannia-reports/issues/167
- Hand-over pattern: `src/app/shell/pdf-preview.service.ts`
- Filter scroll: `src/app/students/student-roster/student-filters/student-filters.component.scss`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Small, even gaps between fields

#### Automated

- [x] 1.1 Unit tests pass, including the sizing of each field component on a phone and above it — a0370e8
- [x] 1.2 Lint and type check pass — a0370e8

#### Manual

- [x] 1.3 Box-to-box gap is about 20 px at 360 and 390 px on every listed screen — a0370e8
- [x] 1.4 A shown error is readable and does not overlap the next field — a0370e8
- [x] 1.5 820 and 1280 px look unchanged — a0370e8

### Phase 2: Full-width buttons

#### Automated

- [x] 2.1 Unit tests pass, including both `phoneWidth` values — 5c52299
- [x] 2.2 Lint and type check pass — 5c52299

#### Manual

- [x] 2.3 Buttons are full width and stacked in the agreed order at 360 and 390 px — 5c52299
- [x] 2.4 Heading-side and bottom-bar buttons keep their size — 5c52299
- [x] 2.5 820 and 1280 px look unchanged — 5c52299

### Phase 3: Round "Generuj PDF"

#### Automated

- [x] 3.1 Unit tests pass: service, registrations, group cases, enabled and disabled tap — 158f75b
- [x] 3.2 PDF smoke tests pass unchanged — 158f75b
- [x] 3.3 Lint, type check and build pass — 158f75b

#### Manual

- [x] 3.4 The name and three buttons fit on one row at 360 px for every report type, in both languages — 158f75b
- [x] 3.5 A tap downloads the PDF; with missing fields it names them and downloads nothing — 158f75b
- [x] 3.6 In a group the button shows for the open student only — 158f75b
- [x] 3.7 820 and 1280 px keep today's button — 158f75b

### Phase 4: Group review bars, filters and documents

#### Automated

- [x] 4.1 Unit tests pass: both bars, absent from 640 px, i18n parity — 9cecfbe
- [x] 4.2 Lint, type check, full test run and build pass — 9cecfbe

#### Manual

- [x] 4.3 Collapsing each bar gives its height to the list or the form at 360 and 390 px — 9cecfbe
- [x] 4.4 Filters scroll on one row and the page does not scroll sideways — 9cecfbe
- [x] 4.5 Polish and English checked — 9cecfbe
- [x] 4.6 820 and 1280 px look unchanged — 9cecfbe
