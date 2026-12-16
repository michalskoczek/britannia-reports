# Teddy Eddie report PDF preview Implementation Plan

## Overview

Roadmap slice S-19 (issue #106, FR-017, FR-022, FR-023 amended 2026-12-16). The teacher sees the Teddy Eddie
report's PDF next to the form while typing, through the shared preview S-17 built and S-18 reused. "Generuj PDF"
stays visible and enabled, and gets the same translated label as the other three reports (absorbs
`teddy-eddie-pdf-button-label`).

## Current State Analysis

- `TeddyEddieReportComponent.generatePDF(form)` (`src/app/teddy-eddie-report/teddy-eddie-report.component.ts:406`)
  builds the `pdfmake` definition inline and ends with `pdfMake.createPdf(docDefinition).download(fileName)`;
  `downloadPDF()` calls it with `this.form`. The fidelity harness (`shared/testing/pdf-fidelity/render-pdf.ts`)
  intercepts exactly that call.
- The form declares no validators and the button no `[disabled]`. The edge fixtures
  (`fixtures/edge/teddy-eddie-report.edge.fixture.ts`) already render an untouched form, so every reachable state
  downloads a PDF without errors.
- The button (`teddy-eddie-report.component.html:209`) passes `[translateKey]="'PDF'"`, a key in neither locale
  file, so ngx-translate echoes `PDF`; `ButtonComponent` has no `<ng-content>`, so nothing else would show. The
  other reports use `downloadPDF` ("Generuj PDF" / "Generate PDF").
- `test/e2e/teddy-eddie-download.spec.ts:65` finds the button by the exact name `PDF`.
- S-17 built the whole preview (`PdfPreviewService` `register` / `clear(source)`, `app-pdf-preview`, shell wiring,
  the "Podgląd PDF" icon below 1024 px). The year-end report is the model: `pdfDefinition(form)` + `generatePDF`
  (`year-report.component.ts:690-708`), a `previewDefinition` computed over `formValue` (`:349`), `register` in
  `ngOnInit` and `clear(previewDefinition)` through `DestroyRef` (`:376-386`).
- The Teddy Eddie component already keeps a `formValue` signal from `form.valueChanges`.
- Mockup `Raport Teddy Eddie.dc.html` shows the same column, rail and `picture_as_pdf` icon as the others.

## Desired End State

- On the Teddy Eddie tab the shell shows the live preview from 1024 px and the "Podgląd PDF" icon below 1024 px,
  exactly as on the semester and year-end tabs. The preview renders a blank form too.
- "Generuj PDF" / "Generate PDF" is visible and enabled in every state (owner's decision 2026-12-16: no required
  fields, every state downloads).
- The downloaded PDF and its file name are unchanged: fidelity check recorded.
- `context/changes/teddy-eddie-pdf-button-label/` is gone; its notes live in this change.

### Key Discoveries:

- `src/CLAUDE.md` "Hard rules": the builder is restructured, so the full fidelity procedure runs.
- `capturePdfDefinition` and the year-end spec's "one builder, two callers" test
  (`year-report.component.spec.ts:84-135`) are the pattern for the Teddy Eddie spec.

## What We're NOT Doing

- No change to the shared preview, the shell, the nav, the renderer or `ButtonComponent` (no `<ng-content>`).
- No required fields and no tooltip on the Teddy Eddie button (owner's decision 2026-12-16).
- No change to the PDF content (`null` / `01.01.1970` for empty fields stay, as decided in S-17).
- No new translation keys (`downloadPDF` and the preview's labels exist).
- Cambridge preview (S-20).

## Implementation Approach

1. Split the builder into `pdfDefinition(form)` and `generatePDF(form)`, definition unchanged; fidelity check.
2. Register the definition with `PdfPreviewService`, fix the button label with its e2e locator in the same commit,
   update the docs, drop the absorbed change folder.

## Phase 1: Teddy Eddie builder split

### Overview

Separate building the definition from downloading it.

### Changes Required:

#### 1. Builder split

**File**: `src/app/teddy-eddie-report/teddy-eddie-report.component.ts`

**Intent**: Move the definition out of `generatePDF` into `public pdfDefinition(form: FormGroup): unknown`,
unchanged; `generatePDF` keeps the file name as today and calls
`pdfMake.createPdf(this.pdfDefinition(form)).download(fileName)`, so the fidelity harness still intercepts it.

**Contract**: `pdfDefinition(form)` never throws for any value the form can hold (already true; the spec pins it).

#### 2. Specs

**File**: `src/app/teddy-eddie-report/teddy-eddie-report.component.spec.ts`

**Intent**: A blank form's `pdfDefinition` does not throw; for both fidelity fixtures `pdfDefinition(form)`
deep-equals what `capturePdfDefinition(() => generatePDF(form))` records.

### Success Criteria:

#### Automated Verification:

- Teddy Eddie spec passes: `npm test -- --include='**/teddy-eddie-report.component.spec.ts' --watch=false --browsers=ChromeHeadless`
- Lint and types: `npm run lint`, `npx tsc --noEmit`

#### Manual Verification:

- PDF fidelity check (`docs/pdf-fidelity-check.md`): Teddy Eddie fixtures before (`origin/develop`) and after,
  the other three report types as a control; recorded under Progress

---

## Phase 2: Preview wiring and button label

### Overview

The Teddy Eddie report registers its definition; its button reads like the others; the docs say so.

### Changes Required:

#### 1. Register

**File**: `src/app/teddy-eddie-report/teddy-eddie-report.component.ts`

**Intent**: A `computed` over `formValue` returns `pdfDefinition(this.form)`; registered in `ngOnInit`, cleared
with `clear(previewDefinition)` through `DestroyRef`, as in the year-end report.

#### 2. Button label and its e2e locator (one commit)

**Files**: `src/app/teddy-eddie-report/teddy-eddie-report.component.html`, `test/e2e/teddy-eddie-download.spec.ts`

**Intent**: `[translateKey]="'downloadPDF'"`, drop the dead projected content and the comment pointing at the
old change; the e2e spec finds the button by `{ name: 'Generuj PDF' }` like the other download specs, its comment
rewritten.

#### 3. Specs

**File**: `src/app/teddy-eddie-report/teddy-eddie-report.component.spec.ts`

**Intent**: After init the service is `available` and its definition equals `pdfDefinition(form)`; it follows a
typed value; destroy clears it. The button reads "downloadPDF"'s translation, is enabled on a blank form and has
no description.

#### 4. Docs and the absorbed change

**Files**: `src/CLAUDE.md` (shell paragraph: semester, year-end and Teddy Eddie register; S-20 adds Cambridge),
`context/foundation/prd.md` (FR-023 note: the Teddy Eddie form has no required fields, so its button is always
enabled; owner's decision 2026-12-16), `context/changes/teddy-eddie-pdf-button-label/` removed (owner's decision
2026-12-16; its notes are in this change's `change.md`).

### Success Criteria:

#### Automated Verification:

- Full gates: `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npm test -- --watch=false --browsers=ChromeHeadless`
- `test/e2e/teddy-eddie-download.spec.ts` finds the button by "Generuj PDF" and no spec refers to the name `PDF`

#### Manual Verification:

- Browser check (`docs/local-browser-check.md`) at 390, 820 and 1280 px, PL and EN: the column renders on a
  blank Teddy Eddie form, refreshes while typing (name, age with both paths, a skipped row), collapses and
  reopens; below 1024 px the icon opens the PDF in a new tab; "Generuj PDF" / "Generate PDF" is visible and
  downloads; switching to the semester and year-end tabs keeps their previews, to Cambridge shows none; console
  clean

---

## Testing Strategy

### Unit Tests:

- Builder: blank form does not throw; fixture definitions equal through both callers.
- Wiring: registered on init, follows the form, cleared on destroy; button enabled, translated, no description.

### Manual Testing Steps:

1. Blank Teddy Eddie form at 1280 px: the column shows a PDF.
2. Type a name, choose an age: the preview follows within about a second, both tables fill.
3. Skip a row; collapse and reopen; switch tabs and back.
4. 390 and 820 px: tap the PDF icon, the PDF opens in a new tab.
5. Download a filled form; the file name is as before.

## Performance Considerations

Same as S-17: one render per pause in typing, only from 1024 px while the column is open.

## References

- Issue: https://github.com/michalskoczek/britannia-reports/issues/106
- S-17: `context/archive/2026-12-16-semester-pdf-preview/plan.md`; S-18: `context/archive/2026-12-16-year-pdf-preview/plan.md`
- Pattern: `src/app/year-report/year-report.component.ts:349-386`, `:690-708`
- Mockup: `C:\dev\britannia-redesign-review\Raport Teddy Eddie.dc.html`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Teddy Eddie builder split

#### Automated

- [x] 1.1 Teddy Eddie spec passes — b047d41
- [x] 1.2 Lint and types — b047d41

#### Manual

- [x] 1.3 PDF fidelity check — b047d41

### Phase 2: Preview wiring and button label

#### Automated

- [x] 2.1 Full gates — 607137f
- [x] 2.2 Teddy Eddie e2e locator updated — 607137f

#### Manual

- [x] 2.3 Browser check — 607137f

### PDF fidelity check (Phase 1)

- Date: 2026-12-16
- Report types compared: all four, both fixtures each (`semestr`, `year`, `cambridge`, `teddy-eddie`);
  the other three as a control, since only the Teddy Eddie builder changed
- Before: this worktree with `teddy-eddie-report.component.ts` and its spec at `019d4d6` (the plan commit on
  `origin/develop` `8ed7481`, no code change); after: the same worktree with the Phase 1 builder split; both
  captured with `npm run test:capture` on the same machine and dependencies, `pl-PL` locale, into an emptied
  `captured/` (eight files each, no ` (1)`)
- `cmp -l`: every pair has the same size, and the only differing bytes are the `CreationDate` seconds digits
  and the two trailer `/ID` strings (§7), so all content streams are byte-identical
- Verdict: no visible differences (confirmed by the owner)
