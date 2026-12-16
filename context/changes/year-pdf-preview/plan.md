# Year-end report PDF preview Implementation Plan

## Overview

Roadmap slice S-18 (issue #105, FR-022, FR-023 amended 2026-12-16). The teacher sees the year-end report's
PDF next to the form while typing, through the shared preview S-17 built. "Generuj PDF" stays visible and,
because every state of this form downloads without errors, stays enabled.

## Current State Analysis

- `YearReportComponent.generatePDF(form)` (`src/app/year-report/year-report.component.ts:677`) builds the
  `pdfmake` definition inline and ends with `pdfMake.createPdf(docDefinition).download(fileName)`; the
  fidelity harness (`shared/testing/pdf-fidelity/render-pdf.ts`) intercepts exactly that call.
- The form has no validators and the button no `[disabled]` (`year-report.component.html:335`). Since
  `testing-pdf-input-space` (test-plan §6.6) the builder survives the untouched form (`class` null) and an
  all-suppressed detail table, so every form state downloads a PDF without errors. Empty fields print
  `null` / `undefined` / `01.01.1970`, and the committed references contain that.
- S-17 built the whole preview: `PdfPreviewService` (`src/app/shell/pdf-preview.service.ts`: `register`,
  `clear(source)`), `app-pdf-preview` (column from 1024 px, rail, debounce, latest-wins, blob revocation),
  the shell wiring and the "Podgląd PDF" icon in the report-type bar below 1024 px. The renderer copies the
  definition (`structuredClone`) before pdfmake. The shell shows the preview for whichever report
  registers; nothing in it knows report types.
- The semester report is the model: `pdfDefinition(form)` + `generatePDF` (`semestr-report.component.ts:818`),
  a `previewDefinition` computed over `formValue`, `register` in `ngOnInit`, `clear(previewDefinition)` on
  destroy (`:490`).
- The year-end component already keeps a `formValue` signal from `form.valueChanges` (`:282`).
- Mockup `Raport Caloroczny.dc.html` shows the same column, rail and `picture_as_pdf` icon as the semester
  mockup; nothing year-specific.
- `test/e2e/year-end-download.spec.ts` finds the button by name "Generuj PDF"; the icon's name "Podgląd PDF"
  does not contain it, so no locator collides.

## Desired End State

- On the year-end tab the shell shows the live preview from 1024 px and the "Podgląd PDF" icon below
  1024 px, exactly as on the semester tab. The preview renders a blank form too.
- "Generuj PDF" is visible and enabled in every state (owner's decision 2026-12-16: the form has no
  required fields and every state downloads, so FR-023's disabled-with-reason state never occurs here).
- The downloaded PDF and its file name are unchanged: fidelity check recorded.

### Key Discoveries:

- `src/CLAUDE.md` "Hard rules": the builder is restructured, so the full fidelity procedure runs.
- `capturePdfDefinition` and the semester spec's "one builder, two callers" test are the pattern for the
  year-end spec (`semestr-report.component.spec.ts:88-135`).

## What We're NOT Doing

- No change to the shared preview, the shell, the nav or the renderer.
- No required fields and no tooltip on the year-end button (owner's decision 2026-12-16).
- No change to the PDF content (`null` / `undefined` / `01.01.1970` for empty fields stay, as decided in S-17).
- No new translation keys (the preview's labels exist from S-17; the button label is unchanged).
- Teddy Eddie and Cambridge previews (S-19, S-20).

## Implementation Approach

1. Split the year-end builder into `pdfDefinition(form)` and `generatePDF(form)`, no change to the definition.
2. Register the definition with `PdfPreviewService` and clear it on destroy; update the docs and the PRD note.

## Phase 1: Year-end builder split

### Overview

Separate building the definition from downloading it.

### Changes Required:

#### 1. Builder split

**File**: `src/app/year-report/year-report.component.ts`

**Intent**: Move the definition out of `generatePDF` into `public pdfDefinition(form: FormGroup): unknown`,
unchanged; `generatePDF` keeps the file name as today and calls
`pdfMake.createPdf(this.pdfDefinition(form)).download(fileName)`, so the fidelity harness still intercepts it.

**Contract**: `pdfDefinition(form)` never throws for any value the form can hold (already true; the spec pins it).

#### 2. Specs

**File**: `src/app/year-report/year-report.component.spec.ts`

**Intent**: A blank form's `pdfDefinition` does not throw; for both fidelity fixtures `pdfDefinition(form)`
deep-equals what `capturePdfDefinition(() => generatePDF(form))` records.

### Success Criteria:

#### Automated Verification:

- Year-end spec passes: `npm test -- --include='**/year-report.component.spec.ts' --watch=false --browsers=ChromeHeadless`
- Lint and types: `npm run lint`, `npx tsc --noEmit`

#### Manual Verification:

- PDF fidelity check (`docs/pdf-fidelity-check.md`): year-end fixtures before (`origin/develop`) and after,
  the other three report types as a control; recorded under Progress

---

## Phase 2: Year-end preview wiring

### Overview

The year-end report registers its definition; the docs say so.

### Changes Required:

#### 1. Register

**File**: `src/app/year-report/year-report.component.ts`

**Intent**: A `computed` over `formValue` returns `pdfDefinition(this.form)`; registered in `ngOnInit` after
the form exists, cleared with `clear(previewDefinition)` on destroy, as in the semester report.

#### 2. Specs

**File**: `src/app/year-report/year-report.component.spec.ts`

**Intent**: After init the service is `available` and its definition equals `pdfDefinition(form)`; it follows
a typed value; destroy clears it. "Generuj PDF" is enabled on a blank form and has no description.

#### 3. Docs

**Files**: `src/CLAUDE.md` (shell paragraph: "only the semester report registers" → semester and year-end),
`context/foundation/prd.md` (FR-023 note: the year-end form has no required fields, so its button is always
enabled; owner's decision 2026-12-16).

### Success Criteria:

#### Automated Verification:

- Full gates: `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npm test -- --watch=false --browsers=ChromeHeadless`
- `test/e2e/year-end-download.spec.ts` unchanged and still valid (button found by name)

#### Manual Verification:

- Browser check (`docs/local-browser-check.md`) at 390, 820 and 1280 px, PL and EN: the column renders on a
  blank year-end form, refreshes while typing (name, class with the path table, a suppressed row), collapses
  and reopens; below 1024 px the icon opens the PDF in a new tab; "Generuj PDF" is visible and downloads;
  switching to the semester tab keeps its preview and to Teddy Eddie / Cambridge shows none; console clean

---

## Testing Strategy

### Unit Tests:

- Builder: blank form does not throw; fixture definitions equal through both callers.
- Wiring: registered on init, follows the form, cleared on destroy; button enabled without a description.

### Manual Testing Steps:

1. Blank year-end form at 1280 px: the column shows a PDF.
2. Type a name, choose a class: the preview follows within about a second, the path table appears.
3. Collapse and reopen; switch tabs and back.
4. 390 and 820 px: tap the PDF icon, the PDF opens in a new tab.
5. Download a filled form; the file name is as before.

## Performance Considerations

Same as S-17: one render per pause in typing, only from 1024 px while the column is open.

## References

- Issue: https://github.com/michalskoczek/britannia-reports/issues/105
- S-17: `context/archive/2026-12-16-semester-pdf-preview/plan.md`, PR #141
- Pattern: `src/app/semestr-report/semestr-report.component.ts:414-491`, `:818-834`
- Mockup: `C:\dev\britannia-redesign-review\Raport Caloroczny.dc.html`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Year-end builder split

#### Automated

- [x] 1.1 Year-end spec passes — bf85e98
- [x] 1.2 Lint and types — bf85e98

#### Manual

- [x] 1.3 PDF fidelity check — bf85e98

### Phase 2: Year-end preview wiring

#### Automated

- [x] 2.1 Full gates — eaf8bf7
- [x] 2.2 Year-end e2e spec still valid — eaf8bf7

#### Manual

- [x] 2.3 Browser check — eaf8bf7

### PDF fidelity check (Phase 1)

- Date: 2026-12-16
- Report types compared: all four, both fixtures each (`semestr`, `year`, `cambridge`, `teddy-eddie`);
  the other three as a control, since only the year-end builder changed
- Before: clean worktree at `b144be3` (= `origin/develop`, merge base); after: the same worktree with the
  Phase 1 `year-report.component.ts`; both captured with `npm run test:capture` on the same machine and
  dependencies, `pl-PL` locale
- `cmp -l`: every pair has the same size, and the only differing bytes are the `CreationDate` seconds digits
  and the two trailer `/ID` strings (§7), so all content streams are byte-identical
- Verdict: no visible differences (confirmed by the owner)
