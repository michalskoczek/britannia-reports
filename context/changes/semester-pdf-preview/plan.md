# Semester report PDF preview Implementation Plan

## Overview

Roadmap slice S-17 (issue #104, FR-022, FR-023). The teacher sees the semester report's PDF next to the
form while typing, and the "Generuj PDF" button tells them why it is not available yet. The preview is a
shared piece hosted by the shell, so S-18 to S-20 only have to make their builders tolerant and register
a definition.

## Current State Analysis

- `SemestrReportComponent.generatePDF(form)` (`src/app/semestr-report/semestr-report.component.ts:763`)
  builds the `pdfmake` definition inline and ends with `pdfMake.createPdf(docDefinition).download(fileName)`.
  The fidelity harness (`shared/testing/pdf-fidelity/render-pdf.ts`) intercepts exactly that call.
- The builder throws on an incomplete form: the six descriptive-mark helpers call `textValue.replace(...)`
  on `null` (lines 772–782), and the file name calls `studentName.split` (line 1093). Every throwing state
  is an invalid form (all seven controls are `Validators.required`).
- Empty optional fields print `null` (class, course, realized material, attendance) and an empty date
  prints `01.01.1970`. That is today's PDF, and the committed `semestr-minimal.pdf` reference contains it.
- `ShellComponent` (`src/app/shell/shell.component.html`) already has an empty
  `<aside class="preview">`, zero wide from 1024 px and hidden below. `src/CLAUDE.md` says: put the
  preview there, do not reshape the grid.
- The shell reads the active report through `NgComponentOutlet.componentInstance`; a register/clear
  service (`UnsavedReportService`) is the existing pattern for a page handing state to the shell.
- "Generuj PDF" is a floating `app-button` with `[disabled]="form.invalid"`
  (`semestr-report.component.html:356`). The e2e spec `test/e2e/semester-download.spec.ts` finds it by name.
- `S-16` split Cambridge's builder into `pdfDocument(form)` + `generatePDF`; the same split is the seam here.
- Mockup (`Raport Semestralny.dc.html`): from 1024 px a right column `clamp(340px, 30vw, 540px)` titled
  "Podgląd PDF" with a "na żywo" dot, collapsible to a 56 px rail ("Pokaż podgląd PDF"); below 1024 px a
  `picture_as_pdf` icon in the report-type bar opens a bottom sheet.

## Desired End State

- From 1024 px the shell shows a preview column beside the semester report. It renders the real PDF
  (the same `pdfmake` definition the download uses) in an `<iframe>` with the browser's own PDF viewer,
  refreshes about half a second after the teacher stops typing, and renders on a blank form too.
  The column can be collapsed to a rail and opened again (per-visit state, never stored).
- Below 1024 px the report-type bar shows a "Podgląd PDF" icon button; it opens the current PDF in a new
  browser tab (pdfmake `open()`, which opens the window inside the click so popup blockers allow it).
  Not live: a fresh snapshot per tap (owner's decision 2026-12-16).
- "Generuj PDF" stays visible. While the form is incomplete it looks disabled and a tooltip names the
  missing required fields ("Uzupełnij: Imię i nazwisko ucznia, Wymowa, …"); the same text is the
  button's accessible description. When complete it downloads as today.
- Year-end, Teddy Eddie and Cambridge register nothing yet, so for them the shell looks exactly as today
  (no column, no icon). S-18 to S-20 add one `register` call plus their own empty-field guards.
- Every PDF that could be downloaded before is byte-identical in content: fidelity check recorded.

### Key Discoveries:

- `src/CLAUDE.md` "Hard rules": a guard that changes behaviour only in states that throw today keeps every
  downloadable PDF identical. The mark-helper guards here are of that kind; the full fidelity procedure
  still runs because the builder is restructured.
- `pdfmake` 0.3.9 `OutputDocumentBrowser` has `getBlob()` and `open(win)`; `open()` pre-opens the window
  synchronously (`node_modules/pdfmake/src/browser-extensions/OutputDocumentBrowser.js:9`).
- `group-pdf-renderer.ts` already wraps pdfmake behind a small interface for specs; the preview reuses
  that idea so Karma never renders real PDFs in the preview specs.
- No Content-Security-Policy is set (`firebase.json`, `src/index.html`), so a `blob:` iframe is allowed.
- The Teddy Eddie e2e spec matches the button name `PDF` as a substring; Teddy Eddie gets no preview
  control in S-17, so it is unaffected. S-19 must keep that in mind.

## What We're NOT Doing

- No PDF viewer library (owner's decision 2026-12-16: iframe, no new dependency).
- No live preview below 1024 px (snapshot in a new tab instead).
- No change to the PDF content: `null` / `01.01.1970` for empty optional fields stay; a separate change
  is proposed for that (owner's decision 2026-12-16).
- No preview for year-end, Teddy Eddie, Cambridge (S-18 to S-20).
- No change to the shell grid areas or breakpoints; no stored preview state.

## Implementation Approach

1. Split the semester builder into `pdfDefinition(form)` and `generatePDF(form)`, and make the definition
   survive a blank form with guards that only touch today's throwing states.
2. Build the shared preview: `PdfPreviewService` (the active report registers a `Signal` of its
   definition, clears on destroy), `PdfPreviewComponent` (debounced render to a blob URL in an iframe,
   collapse rail), shell wiring, and the icon in the report-type bar below 1024 px.
3. Wire the semester report in, add the FR-023 tooltip, record the FR-023 amendment in the PRD.

## Critical Implementation Details

**Timing & lifecycle.** Each refresh creates a blob URL; revoke the previous one after the iframe has
loaded the new one, and revoke the last one on destroy, or every keystroke leaks a PDF. Render only the
latest definition: a slower earlier `getBlob()` must not overwrite a newer one (sequence number).
Below 1024 px the column is not rendered at all, so nothing renders in the background on phones.

**User experience spec.** Swapping the iframe `src` resets the viewer's scroll to page 1 on every refresh.
Accepted limitation of the iframe approach; mention it in the PR. The viewer URL gets
`#toolbar=0&navpanes=0&view=FitH` (honoured by Chrome/Edge, ignored elsewhere).

**Disabled button tooltip.** A disabled `<button>` gets no pointer events, so the `matTooltip` sits on a
wrapper element; touch users get it on long-press. The reason is also the button's `aria-describedby`.

## Phase 1: Tolerant semester builder

### Overview

Separate building the definition from downloading it, and let the definition be built from any form state.

### Changes Required:

#### 1. Builder split

**File**: `src/app/semestr-report/semestr-report.component.ts`

**Intent**: Move the body of `generatePDF` into `public pdfDefinition(form: FormGroup): unknown` (the
definition object, unchanged); `generatePDF` becomes "file name as today + `pdfMake.createPdf(
this.pdfDefinition(form)).download(fileName)`", so the fidelity harness keeps intercepting it.

**Contract**: `pdfDefinition(form)` never throws for any value the form can hold. The three mark helpers
return `''` when their input is `null`/`undefined` (only reachable while a required mark is empty, i.e.
the form is invalid and the download is blocked). Nothing else in the definition changes.

#### 2. Specs

**File**: `src/app/semestr-report/semestr-report.component.spec.ts`

**Intent**: `pdfDefinition` of a blank form does not throw; for both fidelity fixtures,
`pdfDefinition(form)` deep-equals the definition `capturePdfDefinition(() => generatePDF(form))` records
(one builder, two callers).

### Success Criteria:

#### Automated Verification:

- Semester spec passes: `npm test -- --include='**/semestr-report.component.spec.ts' --watch=false --browsers=ChromeHeadless`
- Lint and types: `npm run lint`, `npx tsc --noEmit`

#### Manual Verification:

- PDF fidelity check (`docs/pdf-fidelity-check.md`): semester fixtures against the committed references,
  plus the other three report types against a capture from `origin/develop` (only the semester builder
  changes, so they serve as a control); recorded under Progress

---

## Phase 2: Shared PDF preview

### Overview

The reusable preview: a service the report registers with, the column component, shell wiring and the
mobile entry point.

### Changes Required:

#### 1. Registration service

**File**: `src/app/shell/pdf-preview.service.ts` (new, `@Service`)

**Intent**: The active report hands its definition to the shell without the shell knowing report types.

**Contract**: `register(source: Signal<unknown | null>): void`, `clear(): void`, read-only
`definition: Signal<unknown | null>` and `available: Signal<boolean>`. Last registration wins; `clear`
on the report's destroy.

#### 2. Renderer seam

**File**: `src/app/shared/components/pdf-preview/pdf-preview-renderer.ts` (new)

**Intent**: The only place the preview calls pdfmake; an injection token with the real implementation as
default, so specs pass a fake.

**Contract**: `blob(definition): Promise<Blob>` (pdfmake `getBlob()`), `open(definition): Promise<void>`
(pdfmake `open()`).

#### 3. Preview column

**Files**: `src/app/shared/components/pdf-preview/pdf-preview.component.{ts,html,scss,spec.ts}` (new)

**Intent**: Header "Podgląd PDF" with a "na żywo" marker and a collapse button; the iframe; a quiet
"Odświeżam…" state while rendering; an error line if rendering fails ("Nie udało się pokazać podglądu").
Collapsed: the 56 px rail from the mockup with "Pokaż podgląd PDF". Input: the definition signal;
debounce 500 ms; latest-wins; blob URL revocation as described above.

**Contract**: `<app-pdf-preview [definition]="…" [(collapsed)]="…">`; iframe has a `title`
("Podgląd PDF") for screen readers.

#### 4. Shell

**Files**: `src/app/shell/shell.component.{html,scss,ts,spec.ts}`

**Intent**: When `PdfPreviewService.available()`, the `preview` area holds `app-pdf-preview` from
1024 px: column width `clamp(340px, 30vw, 540px)` open, 56 px collapsed, the report column keeps
`minmax(0, 1fr)`; when nothing is registered the column stays zero wide as today. The collapsed state is
a per-visit signal on the shell. Below 1024 px the shell passes `previewAvailable` to the nav and opens
the PDF through the renderer's `open()` on its `openPreview` event.

#### 5. Report-type bar

**Files**: `src/app/shared/components/UI/report-nav/report-nav.component.{html,scss,ts,spec.ts}`

**Intent**: Below 1024 px, when `previewAvailable` is true, a `picture_as_pdf` icon button with the
accessible name "Podgląd PDF" sits at the end of the type bar and emits `openPreview`.

#### 6. Translations

**Files**: `src/assets/i18n/pl.json`, `src/assets/i18n/en.json`

**Intent**: `pdfPreview.*`: title, live, collapse, expand, refreshing, failed, open (PL and EN).

### Success Criteria:

#### Automated Verification:

- Preview, shell and nav specs pass (fake renderer: debounce, latest wins, revoke, collapsed rail,
  nothing rendered when nothing is registered)
- Full gates: `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npm test -- --watch=false --browsers=ChromeHeadless`

#### Manual Verification:

- Covered by Phase 3's browser check (nothing registers until then)

---

## Phase 3: Semester report wiring and FR-023

### Overview

The semester report registers its definition, the button explains itself, the PRD records the decision.

### Changes Required:

#### 1. Register

**File**: `src/app/semestr-report/semestr-report.component.ts`

**Intent**: A `computed` over the existing `formValue` signal returns `pdfDefinition(this.form)`; it is
registered in `ngOnInit` and cleared on destroy.

#### 2. Button with reason

**Files**: `src/app/semestr-report/semestr-report.component.{html,scss,ts,spec.ts}`

**Intent**: Keep `[disabled]="form.invalid"` (owner's decision 2026-12-16). Wrap the button so a
`matTooltip` and a visually hidden description list the missing required fields by their existing
labels, in form order (`semesterForm.missingForPdf`: "Uzupełnij: {{fields}}" / "Fill in: {{fields}}").
Kept current from the `formValue` / status signals. No tooltip when the form is valid.

#### 3. PRD amendment

**File**: `context/foundation/prd.md`

**Intent**: Dated amendment under FR-023: the button stays visible; it is disabled while the PDF cannot be
downloaded, and says why (owner's decision 2026-12-16). Applies to all four reports; S-18 to S-20
follow it.

#### 4. Docs

**Files**: `src/CLAUDE.md` (shell paragraph and folder map: the preview area, the service, the
component), `docs/architecture.md` if it lists shell parts.

### Success Criteria:

#### Automated Verification:

- Full gates green; `test/e2e/semester-download.spec.ts` unchanged and still valid (button found by name)
- Spec: the tooltip text lists exactly the invalid required controls; empty when valid

#### Manual Verification:

- Browser check (`docs/local-browser-check.md`) at 390, 820 and 1280 px (plus 1440 with the nav
  expanded), PL and EN: column renders on a blank form, refreshes while typing, collapses and reopens;
  the icon below 1024 px opens the PDF in a new tab; the tooltip names missing fields; the download of a
  complete form still works; switching to the other three reports shows no preview column; console clean

---

## Testing Strategy

### Unit Tests:

- Builder: blank form does not throw; fixture definitions equal through both callers.
- Preview component with a fake renderer: debounce, latest-wins, revoke on replace and destroy, error
  state, collapsed rail.
- Shell: column only while registered; `clear` removes it; tab switch to another report removes it.
- Nav: icon only with `previewAvailable`, emits `openPreview`.
- Semester: tooltip text and `aria-describedby`.

### Manual Testing Steps:

1. Blank semester form at 1280 px: the column shows a PDF (with today's `null` placeholders).
2. Type a name and choose marks: the preview follows within about a second.
3. Collapse, switch report type, switch back: column state resets per visit as specified.
4. 390 px: tap the PDF icon, the PDF opens in a new tab.
5. Hover the disabled button: the missing fields are named; complete the form and download.

## Performance Considerations

One `getBlob()` per pause in typing (debounced), only from 1024 px and only while the column is open.
A two-page document renders in well under a second on a desktop.

## References

- Issue: https://github.com/michalskoczek/britannia-reports/issues/104
- Mockup: `C:\dev\britannia-redesign-review\Raport Semestralny.dc.html` (lines 63–70, 76, 92)
- Similar seam: `src/app/cambridge-report/cambridge-report.component.ts:784`, `src/app/cambridge-report/group/group-pdf-renderer.ts`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Tolerant semester builder

#### Automated

- [x] 1.1 Semester spec passes — e50f51e
- [x] 1.2 Lint and types — e50f51e

#### Manual

- [x] 1.3 PDF fidelity check — e50f51e

### Phase 2: Shared PDF preview

#### Automated

- [x] 2.1 Preview, shell and nav specs pass — 7ecc1bf
- [x] 2.2 Full gates — 7ecc1bf

#### Manual

- [x] 2.3 Covered by Phase 3's browser check — 7ecc1bf

### Phase 3: Semester report wiring and FR-023

#### Automated

- [x] 3.1 Full gates green; semester e2e spec still valid — aa3e8e5
- [x] 3.2 Tooltip spec — aa3e8e5

#### Manual

- [x] 3.3 Browser check — aa3e8e5

### PDF fidelity check (Phase 1)

- Date: 2026-12-16
- Report types compared: all four, both fixtures each (`semestr`, `year`, `cambridge`, `teddy-eddie`);
  the other three as a control, since only the semester builder changed
- Before: clean worktree at `ff3f459` (= `origin/develop`, merge base); after: the same worktree with the
  Phase 1 `semestr-report.component.ts`; both captured with `npm run test:capture` on the same machine and
  dependencies, `pl-PL` locale
- `cmp -l`: every pair has the same size, and the only differing bytes are the `CreationDate` digits and
  the two trailer `/ID` strings (§7), so all content streams are byte-identical
- Verdict: no visible differences
