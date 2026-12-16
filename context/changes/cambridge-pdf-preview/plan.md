# Cambridge report PDF preview Implementation Plan

## Overview

Roadmap slice S-20 (issue #107, FR-022, FR-023 amended 2026-12-16), the last slice of M-2. The teacher sees the
Cambridge report's PDF next to the form while typing, through the shared preview S-17 built and S-18/S-19
reused. "Generuj PDF" stays visible; while the student's name is missing it is disabled and says so
("Uzupełnij: Imię i nazwisko ucznia"), as the semester report does. While a CSV group is open there is no
preview (owner's decision 2026-12-16).

## Current State Analysis

- S-16 already split the builder: `pdfDocument(form)` returns `{ definition, fileName }`
  (`src/app/cambridge-report/cambridge-report.component.ts:803`), `generatePDF(form)` is that plus
  `pdfMake.createPdf(definition).download(fileName)` (`:784`), and the group reaches it through `buildPdf()`
  (`:795`, `null` while the form is invalid). The fidelity harness intercepts `download`.
- On a blank form only the file name throws: `form.value.studentName.split(' ')` (`:1040`) on `null`. The
  definition itself survives empty fields (`addSpaceAfterTeacher` returns early on `null`, the table helpers
  format a missing date as `-`, an untouched form has no exam type so no table). Empty fields print `null` /
  `undefined` exactly as a downloaded PDF does for its optional fields.
- `studentName` is the form's only `Validators.required` control (`:1061`); its label key is
  `nameAndLastNameStudent` (`cambridge-report.component.html:74`).
- The button (`cambridge-report.component.html:266-282`) has `[disabled]="form.invalid"`, no tooltip, and is
  hidden for a student skipped in a group (S-15).
- The component keeps a `formValue` signal from `form.valueChanges` (`:288`, `:385-392`) and a `group` signal
  (`:277`), set only in `openGroup` (`:554`) and `closeGroup` (`:564`).
- S-17 pattern to copy: semester `REQUIRED_FOR_PDF`, `missingForPdf`, `missingForPdfLabels`, the tooltip
  wrapper and visually hidden description (`semestr-report.component.ts:152-162`, `:393-419`;
  `semestr-report.component.html:350-378`); year-end registration with `clear(previewDefinition)` through
  `DestroyRef` (`year-report.component.ts:349`, `:385-386`).
- Mockups: `Raport Cambridge.dc.html` shows the same column, 56 px rail and `picture_as_pdf` icon as the other
  reports; `Raport Cambridge - przeglad grupy.dc.html` shows no preview.

## Desired End State

- On the Cambridge tab with no group open the shell shows the live preview from 1024 px and the "Podgląd PDF"
  icon below 1024 px, as on the other three tabs. A blank form renders too.
- Opening a CSV group removes the column and the icon; closing it brings them back.
- "Generuj PDF" / "Generate PDF" is visible in a single report and for every non-skipped student of a group.
  While the name is empty it is disabled, a tooltip on the wrapper reads "Uzupełnij: Imię i nazwisko ucznia" /
  "Fill in: Student's Name and Surname", and the same text is the button's
  accessible description. A skipped student still has no button (owner's decision 2026-12-16).
- Every PDF that could be downloaded before (single and group) is unchanged: fidelity check recorded.

### Key Discoveries:

- `src/CLAUDE.md` "Hard rules": the builder is restructured, so the full fidelity procedure runs; the issue
  ticks the PDF guardrail.
- Splitting the definition out of `pdfDocument` means the preview never computes a file name, so no guard is
  needed and the definition code is moved, not changed.
- `PdfPreviewService.available` is `source !== null`; a source that returns `null` would still show an empty
  column, so the group case must `clear`, not return `null`.
- e2e: `cambridge-download.spec.ts` finds `{ name: 'Generuj PDF' }`; the group header reads "Generuj N PDF".
  The preview icon's name "Podgląd PDF" does not contain "Generuj PDF", so no locator changes.

## What We're NOT Doing

- No change to the shared preview, the shell, the nav, the renderer, `ButtonComponent` or the semester report.
- No change to the PDF content: `null` / `undefined` placeholders on empty fields stay (owner's decision
  2026-12-16, as in S-17); `GenerateTable.formatScore` (0 prints "-") and the five decision texts in
  `src/app/shared/exams.ts` stay.
- No preview while a group is open, no preview per group student, no button for a skipped student.
- No change to the group download, `buildPdf()` or `CambridgeGroup`.

## Implementation Approach

1. Move the definition out of `pdfDocument` into `pdfDefinition(form)`; `pdfDocument` returns it with the file
   name as today. Fidelity check.
2. Register the definition with `PdfPreviewService` outside a group, add the FR-023 reason to the button, record
   the decisions in the PRD and `src/CLAUDE.md`.

## Critical Implementation Details

**State sequencing.** Register in `ngOnInit` after the form exists; `openGroup` clears before (or right after)
`group.set(group)`, `closeGroup` registers again after `group.set(null)`; `DestroyRef` clears with the same
signal, so a Cambridge component destroyed after another report registered does not take its preview away.

## Phase 1: Cambridge builder split

### Overview

Separate the definition from the file name so the preview can build it from any form state.

### Changes Required:

#### 1. Builder split

**File**: `src/app/cambridge-report/cambridge-report.component.ts`

**Intent**: Move the body that builds `docDefinition` into `public pdfDefinition(form: FormGroup): unknown`,
unchanged; `pdfDocument(form)` returns `{ definition: this.pdfDefinition(form), fileName }` with the file name
line as today. `generatePDF` and `buildPdf` unchanged.

**Contract**: `pdfDefinition(form)` never throws for any value the form can hold; `pdfDocument` keeps its
signature and result.

#### 2. Specs

**File**: `src/app/cambridge-report/cambridge-report.component.spec.ts`

**Intent**: `pdfDefinition` of a blank form, and of a form with only an exam type chosen (one seeded row per
skill, no scores), does not throw; for both fidelity fixtures `pdfDefinition(form)` deep-equals what
`capturePdfDefinition(() => generatePDF(form))` records.

### Success Criteria:

#### Automated Verification:

- Cambridge spec passes: `npm test -- --include='**/cambridge-report.component.spec.ts' --watch=false --browsers=ChromeHeadless`
- Lint and types: `npm run lint`, `npx tsc --noEmit`

#### Manual Verification:

- PDF fidelity check (`docs/pdf-fidelity-check.md`): Cambridge fixtures before (`origin/develop`) and after, the
  other three report types as a control; recorded under Progress

---

## Phase 2: Preview wiring and the button's reason

### Overview

The Cambridge report registers its definition outside a group; its button explains itself; the docs say so.

### Changes Required:

#### 1. Register

**File**: `src/app/cambridge-report/cambridge-report.component.ts`

**Intent**: A `previewDefinition` computed over `formValue` returns `pdfDefinition(this.form)`; registered in
`ngOnInit`, cleared through `DestroyRef` with `clear(previewDefinition)`; `openGroup` clears it, `closeGroup`
registers it again once the group is dropped.

#### 2. Button with reason

**Files**: `src/app/cambridge-report/cambridge-report.component.{ts,html,scss}`, `src/assets/i18n/{pl,en}.json`

**Intent**: Keep `[disabled]="form.invalid"` and the skipped-student `@if`. Copy S-17's pattern: a
`REQUIRED_FOR_PDF` list (`studentName` → `nameAndLastNameStudent`), `missingForPdf` / `missingForPdfLabels`
computed (language-aware through `onLangChange`), `matTooltip` on the `.generate-btn` wrapper, a visually hidden
`<span id="cambridge-pdf-missing">` as `ariaDescribedBy`. New key `cambridgeForm.missingForPdf`:
"Uzupełnij: {{fields}}" / "Fill in: {{fields}}" (owner's decision 2026-12-16).

#### 3. Specs

**File**: `src/app/cambridge-report/cambridge-report.component.spec.ts`

**Intent**: After init the service is `available` and its definition equals `pdfDefinition(form)`; it follows a
typed value; opening a group makes it unavailable, closing it makes it available again; destroy clears it. The
missing list is `['nameAndLastNameStudent']` on a blank form and empty once a name is typed; the button's
`aria-describedby` follows it.

#### 4. Docs

**Files**: `src/CLAUDE.md` (shell paragraph: all four reports register; Cambridge only outside a group),
`context/foundation/prd.md` (FR-023 note 2026-12-16, S-20: Cambridge follows the amendment; a student skipped in
a CSV group has no button, a skip is a decision rather than a missing field; FR-022 note: no preview while a
group is open, owner's decision).

### Success Criteria:

#### Automated Verification:

- Full gates: `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npm test -- --watch=false --browsers=ChromeHeadless`
- `test/e2e/cambridge-download.spec.ts` and `cambridge-group-download.spec.ts` unchanged and still valid

#### Manual Verification:

- Browser check (`docs/local-browser-check.md`) at 390, 820 and 1280 px, PL and EN: the column renders on a
  blank Cambridge form, refreshes while typing (name, exam type with its seeded rows, a score, a recommendation),
  collapses and reopens; below 1024 px the icon opens the PDF in a new tab; the disabled button names the missing
  field and enables once a name is typed; download works; opening a CSV group removes the preview, closing it
  brings it back; switching to the other tabs keeps their previews; console clean

---

## Testing Strategy

### Unit Tests:

- Builder: blank and type-only forms do not throw; fixture definitions equal through both callers.
- Wiring: registered on init, follows the form, cleared on group open, back on group close, cleared on destroy.
- Button: missing list and its description.

### Manual Testing Steps:

1. Blank Cambridge form at 1280 px: the column shows a PDF; the button is disabled and its tooltip names the name.
2. Type a name, choose an exam type, enter a score: the preview follows within about a second.
3. Collapse and reopen; switch tabs and back.
4. 390 and 820 px: tap the PDF icon, the PDF opens in a new tab.
5. Import the test CSV (`test/e2e/fixtures` or the Cambridge CSV fixtures): no preview; close the group: preview back.
6. Download a filled form; the file name is as before.

## Performance Considerations

Same as S-17: one render per pause in typing, only from 1024 px while the column is open; nothing during a group.

## References

- Issue: https://github.com/michalskoczek/britannia-reports/issues/107
- S-17: `context/archive/2026-12-16-semester-pdf-preview/plan.md`; S-19: `context/archive/2026-12-16-teddy-eddie-pdf-preview/plan.md`
- Pattern: `src/app/semestr-report/semestr-report.component.ts:152-162`, `:393-419`, `:490-491`
- Mockups: `C:\dev\britannia-redesign-review\Raport Cambridge.dc.html`, `Raport Cambridge - przeglad grupy.dc.html`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Cambridge builder split

#### Automated

- [x] 1.1 Cambridge spec passes — 86eb601
- [x] 1.2 Lint and types — 86eb601

#### Manual

- [x] 1.3 PDF fidelity check — 86eb601

### Phase 2: Preview wiring and the button's reason

#### Automated

- [x] 2.1 Full gates — f1ac490
- [x] 2.2 Cambridge e2e specs unchanged and still valid — f1ac490

#### Manual

- [x] 2.3 Browser check — f1ac490

### PDF fidelity check (Phase 1)

- Date: 2026-12-16
- Report types compared: all four, both fixtures each (`semestr`, `year`, `cambridge`, `teddy-eddie`);
  the other three as a control, since only the Cambridge builder changed
- Before: a worktree at `9823697` (the plan commit on top of `origin/develop` `87d2e47`, no code change),
  `npm ci`; after: this worktree with the Phase 1 builder split; both captured with `npm run test:capture`
  on the same machine and lockfile, `pl-PL` locale, into an empty `captured/` (eight files each, no ` (1)`)
- `cmp -l`: every pair has the same size, and the only differing bytes are the `CreationDate` seconds digits
  and the two trailer `/ID` strings (§7), so all content streams are byte-identical
- Verdict: no visible differences (confirmed by the owner)

### Fix found by the browser check (`/task` step 6)

- Symptom: after "Generuj PDF" downloaded a report, the next preview refresh showed "Nie udało się pokazać
  podglądu". Cause: the builder handed pdfmake the module-level `additionalExamInformations` array; pdfmake
  replaces the items of a list it renders with its own layout nodes (functions included), so every later
  definition carried them and the preview's `structuredClone` threw `DataCloneError`. The semester builder
  hands pdfmake the same `exams.ts` list, so a semester download broke the Cambridge preview too (and the
  semester's own S-17 preview). Fix: both builders pass a copy (`[...this.additionalExamInformations]`), the
  only two places a builder handed pdfmake shared data; a Cambridge spec renders with the real pdfmake and
  then clones the next definition, a semester spec checks the shared list is still text after a render.

### PDF fidelity check (the fix)

- Date: 2026-12-16
- Report types compared: all four, both fixtures each
- Before: the Phase 1 "after" capture (17:34); after: this worktree with the fix, `npm run test:capture` into an
  empty `captured/` (eight files, no ` (1)`), same machine, lockfile and `pl-PL` locale
- `cmp -l`: every pair has the same size; the only differing bytes are the `CreationDate` digits and the
  trailer `/ID` strings (§7), so all content streams are byte-identical
- Verdict: no differences (the list holds the same strings; only its identity changed). Recaptured after the
  semester builder got the same copy: again eight pairs of equal size, only `CreationDate` and `/ID` differ
