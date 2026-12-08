# Semester report in the new layout — Implementation Plan

## Overview

Rebuild the on-screen layout of the trimester/semester report to the v2 mockup (`Raport Semestralny.dc.html`), and replace the shell's report-type tab bar with the mockup's side panel, which all four report types sit in. What the form collects and the PDF it produces do not change. The live PDF preview and the "Generate PDF" visibility rule are out of scope (moved to #104–#107); the desktop grid reserves a place for the preview column.

## Current State Analysis

- `ShellComponent` (`src/app/shell/shell.component.html:1-5`) renders `app-tab-group` above an `NgComponentOutlet`. The tab group is controlled: it emits `clickTabEvent`, and `requestTab()` (`shell.component.ts:43-47`) switches only after `UnsavedReportService.confirmLeave()`. `app-tab-group` has no other consumer.
- The semester form (`src/app/semestr-report/semestr-report.component.html`) is a stack of cards: a row of three (picker, template panel, report type radios), basic information, a 20/80 row of the grade-scale table and the descriptive marks, exam recommendations, a row of the read-only Cambridge accordion and the signature, and a fixed "Generuj PDF" button disabled on `form.invalid`.
- The control set is frozen: `template-domain.ts` partitions the 48 controls into four sets, and `semestr-report.component.spec.ts` asserts the union equals `Object.keys(form.controls)`.
- `generatePDF()` reads `form.value` only. The fidelity fixtures (`src/app/shared/testing/pdf-fidelity/fixtures/semestr-report.fixture.ts`) write control values directly, so they do **not** exercise the widgets. A widget that writes a different value than today would pass the fidelity check and still change real PDFs — the widget swap is guarded by specs, not by the capture.
- Three controls carry odd values that a widget swap can break:
  - `ownEducationMaterial`: the three book radios end at `'1'`, `'2'` and `undefined` (the third radio binds no `value`), each after its handler (`onCheckboxChangeBook` / `OwnTitle` / `OwnMaterialEducation`) has set `false` / `true` and cleared the other title. `toStored` / `toControl` translate `undefined` ↔ `true` for templates.
  - `reportType`: `ReportType.SEMESTER` / `ReportType.TRIMESTER`, default trimester.
  - `sex`: values from `sexes`; its child `valueChanges` drives the descriptive-mark remap (`onSexChange`).
- `LayoutService.isDesktop` (1024 px) chooses `MatMenu` vs `MatBottomSheet` in the header; the same split serves the scale dialog.

## Desired End State

- **Shell:** a grid with a report-type side panel and the active report. From 1500 px the panel is expanded (256 px: "Typ raportu", the four report types, a "Skala ocen" button); 1024–1499 px it starts collapsed to icons and can be expanded; below 1024 px it is replaced by a bar above the report with the active type ("Raport semestralny ▾", opening a bottom sheet with the four types) and a "Skala ocen" icon button. A third grid area for the future preview exists and is empty. Switching type still goes through `confirmLeave()`.
- **Skala ocen:** the percent → mark table opens in a `MatDialog` on desktop and a `MatBottomSheet` below 1024 px. It is gone from the semester form.
- **Semester form:**
  1. **Context card** (Phase 5, as in the mockup; collapsible; collapsed it is one line "JK Jan Kowalski · Klasa 5 SP · 🔖 <template> · <period> · Zmień"): a strip of three columns — "Uczeń" (the picker as a dropdown with initials and a "Jaś · Uczeń · Klasa 5…" line), "Szablon" (the templates as a dropdown, plus "Zapisz jako szablon"), "Okres" (`reportType` as `app-segment`). The four identity fields (`studentName`, `name`, `sex` as `app-segment`, `class`) sit behind an "Edytuj dane ucznia" toggle under the strip. Phase 4 placed the unchanged picker, fields and panel in an `app-report-section` as an intermediate step.
  2. **Podstawowe informacje** — date, course, teachers (chips), book as three choice cards with the matching title field, realized material.
  3. **Ocena opisowa** — six `app-rating` rows, frequency, avg mark, the Cambridge recommendation checkbox (semester only), additional comment.
  4. **Rekomendacje egzaminacyjne** — the switch-like checkbox, the three cards, the exam select.
  5. The read-only **Cambridge information accordion**, in the same place as today (after the recommendations), collapsed by default.
  6. **Podpis** — the signature select.
  - Sections 2–4 and 6 are `app-report-section` cards: collapsible, with a status tag after the title (✓ / count of missing required fields / "opcja" for an empty optional section) and a one-line summary when collapsed. Section 1 is `app-report-context` (Phase 5).
  - "Generuj PDF" behaves exactly as today (fixed, `disabled` on `form.invalid`).
- Works below 640 px, 640–1023 px (mobile layout, content centred, max 760 px) and from 1024 px; every new label in `pl.json` and `en.json`.
- For identical user input, every control holds the value it held before, and the PDF is visually identical (`docs/pdf-fidelity-check.md`).

### Key Discoveries:

- `src/app/semestr-report/semestr-report.component.ts:620-661` — the book and recommendation handlers; the book's final control values come from the radio writeback after the handler (comment at `:517-523`).
- `src/app/shared/components/form/choice-cards/choice-cards.component.ts` — CVA over `string | null`; it cannot hold `undefined`, so the book cards cannot bind `ownEducationMaterial` directly.
- `src/app/shared/components/UI/header/header.component.ts` — the `isDesktop` → menu/sheet split to copy for the scale.
- `test/e2e/semester-download.spec.ts:71,82` — locates the report by `getByRole('button', { name: 'Raport semestralny' })` and sets sex through a select helper. The Playwright project is `Desktop Chrome` (1280 px → collapsed panel), so icon-only buttons need the report name as their accessible name.
- Mockup decisions (`C:\dev\britannia-redesign-review\CLAUDE.md`): breakpoints 640/1024, tablet uses the mobile layout centred at max 760 px, desktop 1024–1499 has the side panel collapsed to icons, no wizard, tokens unchanged.

## What We're NOT Doing

- No live PDF preview and no change to when "Generuj PDF" shows (S-17…S-20, #104–#107). Only an empty grid area is reserved.
- No change to `generatePDF()`, its helpers, the document definition, or any other report's builder.
- No new form controls, no new validators, no change to control names or values; the partition in `template-domain.ts` stays as is.
- No change to what the picker and the template panel *do* (pick, confirm-before-overwrite, quick-add, the handed-over student, template apply with its diff, save, name validation). Phase 5 redesigns their markup to the mockup's context strip (owner decision 2026-12-08); the one behaviour that leaves the panel is deleting a template, which stays on the `/templates` route.
- No layout change inside the year-end, Cambridge and Teddy Eddie forms; they only move into the new shell grid.
- No change to the header (`AppComponent`), so the known header issues at 820/390 px stay as they are.
- No new e2e scenario; existing e2e specs change only where a locator changes.

## Implementation Approach

Safety net first, then outside-in: pin today's control values and capture the "before" PDFs, build the shell frame and the scale, build the reusable section card, then recompose the semester form inside them. Every phase leaves the app building and the four reports usable.

## Critical Implementation Details

- **Book cards keep today's value sequence.** Bind the cards to a component-local selection, not to the control. On a choice, call the same handler as today and then write `'1'`, `'2'` or `undefined` into `ownEducationMaterial` — the value the radio writeback leaves today. Derive the selected card from the control (`'1'`, `'2'`, `undefined`/`true` → own materials, `false`/`null` → none) so a template apply and `syncBookVisibility` still show the right card. Phase 1's characterization spec is the contract.
- **`sex` as a segment must keep the child `valueChanges` emission** that the mark remap hangs off. `app-segment` is a CVA, so a user click goes through `onChange` → `setValue` → child emission, same as the select; the existing remap specs must stay green unchanged.
- **Collapsing must not destroy controls' DOM state that matters.** Collapse with content kept in the DOM (hidden), not with `@if`, so a collapsed section with an invalid control still counts and the `@if` blocks that gate `studentBookTitle` / `ownTitleStudentBook` / the exam select keep their current semantics.
- **Missing count is read from the form, not re-declared:** a section is given the list of its control names; the count is how many of them are `invalid`. Today only `reportType`, `studentName`, `sex` and the six marks are required, so the context card and "Ocena opisowa" are the only sections that can show a count.

## Phase 1: Safety net

### Overview

Pin what must not change before any markup moves.

### Changes Required:

#### 1. Characterization specs for widget-written values

**File**: `src/app/semestr-report/semestr-report.component.spec.ts`

**Intent**: Through the DOM, as a teacher would, choose each book option, each report type, each sex, each recommendation card and a rating, and assert the exact control values and side effects (`studentBookTitle` / `ownTitleStudentBook` cleared, `examRecommendationResult` cleared, `isCheckedBook` / `isCheckedOwnTitle` / `isChecked`). Written against today's markup, then kept green across Phase 4 by changing only how each spec reaches the control, never the asserted values.

**Contract**: asserted values: book → `'1'` / `'2'` / `undefined`; `reportType` → `ReportType.*`; `sex` → the `Sex` member; recommendation → `'1'` / `'2'` / `'3'`.

#### 2. "Before" PDF capture

**Intent**: Run `npm run test:capture` on the unmodified branch and copy all eight PDFs outside the repo (`../br-before-pdfs`), so the comparison in Phase 6 can include the `cmp -l` signal for every report type.

### Success Criteria:

#### Automated Verification:

- New characterization specs pass on unchanged code: `npm test -- --watch=false --browsers=ChromeHeadless`
- Lint passes: `npm run lint`

#### Manual Verification:

- Eight "before" PDFs exist outside the repo, none named `(1)`

---

## Phase 2: Shell side panel and grade scale

### Overview

Replace the tab bar with the side panel / mobile type bar and move the grade scale into a dialog or sheet.

### Changes Required:

#### 1. Report navigation

**File**: `src/app/shared/components/UI/report-nav/` (new, replaces `tab-group/`)

**Intent**: The side panel (expanded / collapsed rail) and the below-1024 type bar with its bottom sheet, both controlled like the tab group: input `activeTabId`, output `requestTab(Tab)` silent for the active one. Icons per type (mockup: `description`, `event_available`, `workspace_premium`, `child_care`) live in the `Tab` registry. Every type button's accessible name is the translated report name, also when collapsed. The collapsed/expanded state is per visit (signal, default from width), not stored.

**Contract**: `Tab` gains `icon: string`. `TabGroupComponent` and its folder are deleted; `ShellComponent` imports `ReportNavComponent`.

#### 2. Shell grid

**File**: `src/app/shell/shell.component.html`, new `shell.component.scss`

**Intent**: Grid areas `nav | report | preview`; `preview` has zero width until S-17. Below 1024 px a single column with the type bar on top. The tablet layout centres the report at max 760 px.

#### 3. Grade scale

**File**: `src/app/rating-scale/grade-scale/` (new component for the table), opened from the nav

**Intent**: The `ELEMENT_DATA` table and the "* Ocena celująca" note, opened in `MatDialog` (desktop) or `MatBottomSheet` (below 1024 px) by "Skala ocen" in the panel / type bar, for every report type as in the mockups.

#### 4. Translations

**File**: `src/assets/i18n/pl.json`, `en.json`

**Intent**: Keys for "Typ raportu", "Skala ocen", expand/collapse panel, close.

### Success Criteria:

#### Automated Verification:

- Specs for `ReportNavComponent` (silent for active tab, emits for others, accessible names when collapsed) and the shell (switch still asks `confirmLeave`) pass
- Lint, `npx tsc --noEmit`, `npm run build` pass

#### Manual Verification:

- All four reports open from the panel at 1500+, 1280 and 390 px; the unsaved prompt appears when switching with a typed report
- "Skala ocen" opens a dialog on desktop and a sheet on a phone

**Implementation Note**: pause for manual confirmation after this phase.

---

## Phase 3: Collapsible report section

### Overview

The card every redesigned form section uses (S-10…S-12 reuse it).

### Changes Required:

#### 1. `app-report-section`

**File**: `src/app/shared/components/form/report-section/` (new)

**Intent**: Title, status icon, collapse toggle (a real `button` with `aria-expanded` / `aria-controls`), a summary line shown only when collapsed, content projected and hidden (not destroyed) when collapsed. Missing count from a given `FormGroup` and a list of control names; an `optional` flag shows "opcja" when nothing is filled.

**Contract**: inputs `title`, `summary`, `form`, `requiredControls: string[]`, `optional`, `expanded` (default true).

### Success Criteria:

#### Automated Verification:

- Specs: toggle and `aria-expanded`, summary only when collapsed, missing count follows control validity, content stays in the DOM when collapsed
- Lint and build pass

#### Manual Verification:

- Keyboard: Tab reaches the toggle, Enter/Space collapses and expands

---

## Phase 4: Semester form in the new layout

### Overview

Recompose `semestr-report.component.html` / `.scss` into the context card and sections.

### Changes Required:

#### 1. Template and styles

**File**: `src/app/semestr-report/semestr-report.component.html`, `.scss`

**Intent**: The order and contents in "Desired End State". `reportType` and `sex` become `app-segment`; the book becomes `app-choice-cards` per Critical Implementation Details; the inline scale section and its Material table imports go; the accordion stays after the recommendations, collapsed by default. The retained root `::ng-deep .mat-mdc-row` block stays (it sizes the Teddy Eddie tables).

#### 2. Component class

**File**: `src/app/semestr-report/semestr-report.component.ts`

**Intent**: Only what the template needs: segment options, book card options and the selection mapping, section summaries as `computed`/signals fed from `form.valueChanges`. `generatePDF()`, `createForm()`, the remap and the template/picker methods are not touched.

#### 3. Translations

**File**: `src/assets/i18n/pl.json`, `en.json`

**Intent**: Section titles and summary pieces, "Okres", book card sub-labels, "Nie dodano", missing-count text.

### Success Criteria:

#### Automated Verification:

- Phase 1 characterization specs pass with only their DOM access changed
- Partition, picker, template-apply and sex-remap specs pass unchanged
- Lint, `npx tsc --noEmit`, `npm run build`, `npm test -- --watch=false --browsers=ChromeHeadless` pass

#### Manual Verification:

- At 390, 820 and 1280/1600 px: the form reads in the mockup order with no sideways scroll
- Pick a student, apply a template, switch sex: fields fill and marks follow as today
- PL/EN switch shows no raw keys

**Implementation Note**: pause for manual confirmation after this phase.

---

## Phase 5: Context card as in the mockup

### Overview

Added 2026-12-08 at the owner's request, after the Phase 4 manual check: the top of the report must look like the mockup's context strip, not like the picker and template panel cards placed side by side. Two owner decisions shape it: the identity fields go behind an "Edytuj dane ucznia" toggle, and the template panel becomes a dropdown plus a save dialog, with deleting left to `/templates`.

### Changes Required:

#### 1. `app-report-context`

**File**: `src/app/shared/components/form/report-context/` (new)

**Intent**: The context card shell the S-10…S-12 forms can reuse. Expanded: a white card whose projected content is the strip, and a collapse button (`unfold_less`). Collapsed: one button-line with the student's initials, name, class, the template (bookmark icon) and the period, and "Zmień" (`unfold_more`); a red count instead when required identity fields are missing. Content hidden, not destroyed, when collapsed (same rule as `app-report-section`). Below 1024 px the columns stack, as in the mobile mockup.

**Contract**: inputs `studentName`, `classLabel`, `templateName`, `periodLabel` (already translated strings), `form`, `requiredControls`, `expanded` (default true); content projection for the strip.

#### 2. Student picker as the "Uczeń" column

**File**: `src/app/students/student-picker/student-picker.component.html`, `.scss`, `.ts`

**Intent**: Drop the `app-form-wrapper`, title and lead. The column shows a small "UCZEŃ" label, the dropdown with the initials avatar (`studentInitials`), and under it one line from `currentIdentity` ("Jaś · Uczeń · Klasa 5 szkoły podstawowej"). "Dodaj ucznia" stays as a small secondary action; the quick-add form opens under the strip. Loading, empty and failure states keep their messages, shortened to fit the column. `pick()`, the confirm dialog, quick-add and the hand-off are untouched.

#### 3. Template panel as the "Szablon" column

**File**: `src/app/templates/template-panel/`, new `src/app/templates/template-name-dialog/`

**Intent**: A dropdown of the teacher's templates (bookmark icon); choosing one runs today's `applyTemplate` (with its overwrite confirmation) and, when applied, shows that name; a dismissed confirmation reverts the dropdown. Under it the line "Wypełnia: datę, kurs, podręcznik, lektorów, materiał i podpis". "Zapisz jako szablon" (`bookmark_add`; icon-only below 1024 px) opens a small dialog with the name field; the dialog stays open on a refused name (empty, duplicate, failed save) and shows the reason, closes on success with today's snackbar. The delete button and `remove()` leave the panel; `/templates` keeps list and delete.

**Contract**: the panel gains `output appliedName: string` (the applied template's name), so the report can show it in the collapsed line. `currentFields` / `apply` unchanged.

#### 4. Identity fields behind "Edytuj dane ucznia"

**File**: `src/app/semestr-report/semestr-report.component.html`, `.ts`, `.scss`

**Intent**: Under the strip, a toggle button (`aria-expanded`, `aria-controls`) "Edytuj dane ucznia" over the four identity fields, hidden not destroyed. Open on a blank form (required fields missing); opens by itself whenever a required identity field becomes invalid; never closes by itself while the teacher types; closes after a pick that leaves nothing missing. The Phase 4 `app-report-section` for the context is replaced by `app-report-context`.

#### 5. Translations

**File**: `src/assets/i18n/pl.json`, `en.json`

**Intent**: Column labels, "Zmień", "Edytuj dane ucznia", the template subline, the save dialog (title, field, save, cancel), the shortened picker states.

### Success Criteria:

#### Automated Verification:

- Specs: `ReportContextComponent` (collapse/expand, collapsed line, missing count, content kept in the DOM); picker (pick, confirm, quick-add, hand-off — DOM access changed only); template panel (apply through the dropdown with confirm and revert, `appliedName`, save through the dialog incl. a refused name); the identity toggle rules
- Phase 1 characterization, partition, template-apply and sex-remap specs still pass
- Lint, `npx tsc --noEmit`, `npm run build`, `npm test -- --watch=false --browsers=ChromeHeadless` pass

#### Manual Verification:

- At 390, 820 and 1280/1600 px the top of the report matches the mockup (expanded and collapsed), no sideways scroll
- Pick a student, quick-add a student, apply a template, save a template, write a report for a student not on the list
- PL/EN shows no raw keys

**Implementation Note**: pause for manual confirmation after this phase.

---

## Phase 6: Fidelity, e2e and documentation

### Overview

Prove nothing reached the PDF, keep e2e green, and make the conventions file true again.

### Changes Required:

#### 1. PDF fidelity check

**Intent**: `docs/pdf-fidelity-check.md` §5–§8 against the Phase 1 "before" set, all eight fixtures; record the result under `## Progress`.

#### 2. e2e locators

**File**: `test/e2e/semester-download.spec.ts`, `test/e2e/seed.spec.ts` (and others only if a shell locator changed)

**Intent**: Sex through the segment instead of the select; the picker and quick-add through the context strip; anything else the new markup renamed. Assertions unchanged.

#### 3. Documentation

**File**: `src/CLAUDE.md`, `docs/design-language.md`

**Intent**: Replace the tab-bar description (navigation, folder map: `report-nav`, `report-section`, `report-context`, `grade-scale`, `template-name-dialog`; `Tab.icon`); note the reserved preview area; note that the book cards write the radio's old values; the picker and template panel as context columns, deleting templates only on `/templates`.

### Success Criteria:

#### Automated Verification:

- `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npm test -- --watch=false --browsers=ChromeHeadless` pass
- e2e passes in CI

#### Manual Verification:

- Fidelity: all eight pairs show no visible difference (and `cmp -l` differs only in the two stamp regions)

## Testing Strategy

### Unit Tests:

- Characterization of widget-written values (Phase 1), kept as the contract
- `ReportNavComponent`, shell switching, `ReportSectionComponent`, `ReportContextComponent`, grade-scale opener (dialog vs sheet by `isDesktop`), template name dialog

### Integration Tests:

- Existing e2e download flows (semester, seed, year-end, Cambridge, Teddy Eddie) through the new shell

### Manual Testing Steps:

1. Follow `docs/local-browser-check.md` at 390, 820 and 1280 px, PL and EN.
2. Fill a semester report by hand, then with a picked student and an applied template; download; compare with the fixture expectations.
3. Switch report type with a typed report and check the prompt.

## Performance Considerations

None beyond today; summaries are computed from `valueChanges`, not per change-detection pass.

## References

- Issue: https://github.com/michalskoczek/britannia-reports/issues/84
- Mockup: `C:\dev\britannia-redesign-review\Raport Semestralny.dc.html`
- Shared controls: `context/archive/2026-12-04-report-form-components/`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Safety net

#### Automated

- [x] 1.1 New characterization specs pass on unchanged code — b6fa9f7
- [x] 1.2 Lint passes — b6fa9f7

#### Manual

- [x] 1.3 Eight "before" PDFs exist outside the repo, none named (1) — b6fa9f7

### Phase 2: Shell side panel and grade scale

#### Automated

- [x] 2.1 ReportNav and shell specs pass — 986feca
- [x] 2.2 Lint, tsc and build pass — 986feca

#### Manual

- [x] 2.3 All four reports open from the panel at 1500+, 1280 and 390 px; unsaved prompt on switch — 986feca
- [x] 2.4 Skala ocen opens a dialog on desktop and a sheet on a phone — 986feca

### Phase 3: Collapsible report section

#### Automated

- [x] 3.1 ReportSection specs pass — c2d02b1
- [x] 3.2 Lint and build pass — c2d02b1

#### Manual

- [x] 3.3 Keyboard collapse and expand work — 298c73d

### Phase 4: Semester form in the new layout

#### Automated

- [x] 4.1 Characterization specs pass with only DOM access changed — 1ea50d0
- [x] 4.2 Partition, picker, template-apply and sex-remap specs pass unchanged — 1ea50d0
- [x] 4.3 Lint, tsc, build and unit tests pass — 1ea50d0

#### Manual

- [x] 4.4 Mockup order at 390, 820 and 1280/1600 px, no sideways scroll — 1ea50d0
- [x] 4.5 Picker, template apply and sex switch work as today — 1ea50d0
- [x] 4.6 PL/EN shows no raw keys — 1ea50d0

### Phase 5: Context card as in the mockup

#### Automated

- [x] 5.1 ReportContext, picker, template panel and identity toggle specs pass — 4b16901
- [x] 5.2 Characterization, partition, template-apply and sex-remap specs still pass — 4b16901
- [x] 5.3 Lint, tsc, build and unit tests pass — 4b16901

#### Manual

- [x] 5.4 Top of the report matches the mockup at 390, 820 and 1280/1600 px, no sideways scroll — 4b16901
- [x] 5.5 Pick, quick-add, apply and save a template, student not on the list — 4b16901
- [x] 5.6 PL/EN shows no raw keys — 4b16901

### Phase 6: Fidelity, e2e and documentation

#### Automated

- [x] 6.1 Lint, tsc, build and unit tests pass — 298c73d
- [x] 6.2 e2e passes in CI — 606864d

#### Manual

- [x] 6.3 PDF fidelity: no visible difference in all eight pairs — 298c73d

### PDF fidelity check

- Date: 2026-12-08
- Report types compared: all four, all eight fixtures (trimester/semester, year-end, Cambridge, Teddy Eddie — minimal and maximal)
- Before: `C:\Users\Michał\Documents\Projects_Front_Github\br-before-pdfs-84`, captured from `d28e368` (Phase 1); after: `npm run test:capture` on this branch at `c73cfe9` + the Phase 6 edits (which touch no `src/app` code), same machine, same dependencies, `pl-PL` locale, eight files with no `(1)`
- `cmp -l`: every pair has the same size; each differs only in 4 bytes inside `/CreationDate (D:…)` and in the trailer's `/ID` (last ~100 bytes) — all content streams byte-identical
- Verdict (§6 by eye): no visible differences — confirmed by the owner 2026-12-08

### e2e (local, 2026-12-08)

- `npx playwright test` against the local emulators and `ng serve` from this worktree (session from `test/e2e/ci-session.mjs` into a scratch file): 4/4 passed
- `seed.spec.ts` (excluded from runs) run once through a temporary config: passed
- CI on PR #110 (2026-12-08, head `606864d`): Lint/types/build, Unit tests, Firestore rules and E2E all green; row 6.2 ticked
