# Cambridge group PDFs in one action — Implementation Plan

## Overview

S-16, issue #91, US-02, FR-026. In the group overview opened from a CSV file (S-15), the teacher
clicks "Generuj N PDF", confirms, watches the progress and downloads the PDFs of every student who
is not skipped, as one ZIP file or as separate files. Every PDF comes from the same document builder
as the single "Generuj PDF", through the same `writeReport` seam.

## Current State Analysis

- `CambridgeReportComponent.generatePDF(form)` (`src/app/cambridge-report/cambridge-report.component.ts:782`)
  builds the pdfmake definition from the form and ends with `pdfMake.createPdf(dd).download(fileName)`
  (`:1019-1020`). File name: `studentName.split(' ').join('-') + '_cambridge_report'`; the browser adds
  `.pdf` from the blob's MIME type.
- The table generators (`helper/cambridge/static-function/`) read the `FormGroup`, so a definition can
  only be built from a form, and the one form is the component's.
- `CambridgeGroup` (`cambridge-report/group/cambridge-group.ts`) holds every student's report
  (`reports`), `skipped`, `reviewed` and `selectedIndex`, and reaches the form only through
  `CambridgeGroupForm { readReport, writeReport }`. `select()` saves the form into the current student,
  then writes the next one. S-15's spec (`cambridge-report.component.spec.ts:978`) proves that a report
  written by `writeReport` prints the same definition as the same values typed in.
- The single button is `[disabled]="form.invalid"`; the only required control is `studentName`.
- The overview header (`group/cambridge-group-overview/`) has the close button, title, file, review
  progress and, below 1024 px, the settings button. Nothing downloads the whole group.
- pdfmake 0.3.9 renders on the main thread; `createPdf(dd).getBuffer()` / `getBlob()` return promises.
  No ZIP library is installed; `file-saver` is only a transitive dependency of pdfmake.
- Mockup `Raport Cambridge - przeglad grupy.dc.html`: header button "Generuj N PDF" (icon `download`
  only below 1024 px), modal with three states — confirm ("Wygenerować N raportów PDF?", counts of
  reviewed / unreviewed / skipped, "Generuj N PDF"), running ("Tworzę: <name>", "3 z 20", bar),
  done ("Raporty gotowe", file card, "Wróć do przeglądu", "Pobierz ZIP" / "Pobierz N plików") — and a
  "Jeden plik ZIP / Osobne pliki" segment.

## Desired End State

From the overview at any width the teacher opens the generate dialog, sees how many reports will be
made (and which students get none: skipped, or without a name), picks ZIP (default) or separate files,
starts, sees "<name>, N z M" with a bar and can stop, and finally downloads one
`Raporty_Cambridge_<csv name>.zip` or N PDFs with a click. Each PDF's definition equals the one the
single button makes for the same student. All labels exist in PL and EN.

### Key Discoveries:

- `generatePDF` is the only place the definition is built; extracting it as a function of the form,
  without touching its body, keeps one builder (`cambridge-report.component.ts:782-1020`).
- `writeReport` + building a definition is synchronous, so collecting every student's definition in
  one task never repaints the form; rendering bytes is the slow, asynchronous part.
- `capturePdfDefinition` (`shared/testing/pdf-fidelity/render-pdf.ts`) intercepts `createPdf`, so the
  existing fidelity harness keeps working as long as `generatePDF` still calls `createPdf(...).download`.
- The e2e fixture `test/e2e/fixtures/cambridge-a2-b1.csv` has one student; the existing test asserts
  "Uczeń 1 z 1", so the group download needs its own two-student fixture.

## What We're NOT Doing

- No change to any pdfmake definition, table generator or asset.
- No Web Worker for pdfmake (bigger change; reconsidered only if the measurement in Phase 3 is bad).
- No generation in the background after the dialog closes, no automatic download (owner decision).
- No storing of the format choice; no "Pobieranie" field in the shared settings (owner decision: the
  switch is in the confirm dialog).
- No report history, no roster matching, no other report type.

## Implementation Approach

Two steps behind one click. **Collect** (synchronous): save the form into the selected student, write
each non-skipped student through `writeReport`, build the definition, then write the selected student
back. **Render** (asynchronous): turn each definition into bytes one after another, yielding to the
browser between files so the progress paints, stopping on cancel. Then **pack**: ZIP with `fflate`
(`zipSync`, level 0 — PDFs are already compressed) or keep the files, and **save** on the teacher's
click. The dialog owns the run; the group owns who is in it.

## Critical Implementation Details

- **State sequencing.** Collecting must start with `saveSelected()` and end by writing the selected
  student back, in the same task, or the teacher's last unsaved edits are lost or the form shows the
  last student of the group. A student whose form is invalid after `writeReport` (no name) gets no
  definition and is reported by name/row instead of throwing in `split`.
- **User experience spec.** Download happens only from a click in the done state (iOS Safari drops
  downloads without a gesture). The dialog cannot be dismissed by the backdrop or Escape while running;
  "Przerwij" stops at the next file. The dialog closes on navigation (MatDialog default), which aborts
  the run.
- **Performance constraints.** One file at a time, a macrotask yield between files. Measure the time per
  PDF on desktop and with 4× CPU throttling (phone proxy) for the 20-ish student example file and record
  it in Progress.
- **Accessible names.** The group button must not contain "Generuj PDF" as a substring (the single
  button's name, used by the existing e2e with substring matching): label "Generuj {{count}} PDF",
  icon-only aria-label "Pobierz PDF-y całej grupy".

## Phase 1: One PDF builder for the form and the group

### Overview

The definition is built by one function used by the single button and by the group; the group can
collect the definitions of its non-skipped students without changing what is on screen.

### Changes Required:

#### 1. Split building from downloading

**File**: `src/app/cambridge-report/cambridge-report.component.ts`

**Intent**: Move the body of `generatePDF` into a public `pdfDocument(form)` that returns the
definition and the file name; `generatePDF` becomes "build, then `createPdf(...).download(name)`".
The definition's code is moved, not edited.

**Contract**: `pdfDocument(form: FormGroup): CambridgePdfDocument` with
`CambridgePdfDocument { definition: unknown; fileName: string }` (file name without `.pdf`, as today).
`generatePDF(form)` keeps its signature and behaviour.

#### 2. The group's seam builds a PDF

**File**: `src/app/cambridge-report/group/cambridge-group.ts`, `src/app/model/cambridge-import.interface.ts`

**Intent**: `CambridgeGroupForm` gains `buildPdf(): CambridgePdfDocument | null` (null when the form is
invalid), implemented by the component. `CambridgeGroup.collectPdfs()` saves the selected student,
walks the non-skipped students in file order, writes each and builds its PDF, then writes the selected
student back; it returns the documents (with index and name) and the students left without a PDF.

**Contract**: `collectPdfs(): { documents: GroupPdfDocument[]; unnamed: number[] }`, where
`GroupPdfDocument { index: number; name: string; document: CambridgePdfDocument }`. Also a computed
`pdfCount` (non-skipped students) for the button label.

#### 3. Specs

**File**: `cambridge-group.spec.ts`, `cambridge-report.component.spec.ts`

**Intent**: With a fake form: skipped students are left out, order is file order, the selected student
and their unsaved edit are back in the form afterwards, an invalid student lands in `unnamed`. With the
real component and the three CSV fixtures: every collected definition equals `pdfDocument` of the same
student selected on screen (JSON compare, as the S-15 spec does).

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm test -- --watch=false --browsers=ChromeHeadless`
- Lint passes: `npm run lint`
- Types pass: `npx tsc --noEmit`
- Build passes: `npm run build`

#### Manual Verification:

- PDF-fidelity check (`docs/pdf-fidelity-check.md`) for `cambridge-minimal` and `cambridge-maximal`: before and after are visually identical
- The single "Generuj PDF" in a group and in a single report still downloads the same file name

**Implementation Note**: pause for manual confirmation after this phase.

---

## Phase 2: Rendering, ZIP and saving

### Overview

The definitions become files, one after another, with progress and cancel, then one ZIP or a list of
files, saved on request. `fflate` is added (owner approval 2026-12-15).

### Changes Required:

#### 1. Dependency

**File**: `package.json`, `package-lock.json`

**Intent**: Add `fflate` `^0.8.4` to `dependencies`. Import only `zipSync` / `strToU8` as needed so the
bundle takes a few kB.

#### 2. Pure helpers

**File**: `src/app/helper/cambridge/group-pdf/` (`pdf-file-names.ts`, `zip-pdfs.ts`, specs)

**Intent**: Unique `.pdf` names inside one download (a repeated name gets ` (2)`, ` (3)`); the ZIP name
`Raporty_Cambridge_<csv base name>.zip` with characters a file system refuses replaced; `zipPdfs`
packs `{ name, bytes }[]` with `zipSync` at level 0.

**Contract**: `uniquePdfNames(fileNames: string[]): string[]`, `zipFileName(csvFileName: string): string`,
`zipPdfs(files: PdfFile[]): Uint8Array`.

#### 3. Renderer and saver

**File**: `src/app/cambridge-report/group/group-pdf-renderer.ts`, `src/app/shared/save-file.ts` (or the
helper folder if it has no Angular dependency)

**Intent**: `renderPdfs(documents, onProgress, signal)` renders one definition at a time with pdfmake's
`getBuffer()`, yields a macrotask between files, reports `{ done, total, currentName }`, and rejects
with an abort when the signal fires. `saveFile(blob, name)` downloads through an object URL and a
temporary link, then revokes the URL.

**Contract**: `renderPdfs(...): Promise<PdfFile[]>`; pdfmake is imported here the same way the report
components import it.

### Success Criteria:

#### Automated Verification:

- Unit tests pass (names, ZIP round-trip with `unzipSync`, progress order, abort stops before the next file): `npm test -- --watch=false --browsers=ChromeHeadless`
- Lint, types and build pass: `npm run lint`, `npx tsc --noEmit`, `npm run build`

#### Manual Verification:

- The build's bundle size grows by only a few kB (compare `npm run build` output before and after)

**Implementation Note**: pause for manual confirmation after this phase.

---

## Phase 3: The generate button and dialog

### Overview

The teacher can do it at every width, in PL and EN.

### Changes Required:

#### 1. Button in the overview header

**File**: `group/cambridge-group-overview/*`

**Intent**: "Generuj {{count}} PDF" (`app-button`, icon `picture_as_pdf`) from 1024 px; an icon button
(`download`) with aria-label and title "Pobierz PDF-y całej grupy" below. Disabled when `pdfCount` is 0.
It opens the dialog.

#### 2. Dialog

**File**: `src/app/cambridge-report/group/cambridge-group-download/` (new standalone component,
`OnPush`, opened with `MatDialog`)

**Intent**: States `confirm` → `running` → `done`, plus `cancelled` and `failed`. Confirm: title
"Wygenerować N raportów PDF?", count lines (reviewed, unreviewed "wygenerują się z danymi z pliku",
skipped "bez PDF", without a name "bez PDF — brak imienia i nazwiska", lines with 0 hidden), the
format `app-segment` "Jeden plik ZIP / Osobne pliki" (ZIP default), "Generuj N PDF". Running:
"Tworzę: <name>", "N z M", `<progress>`, "Przerwij"; `disableClose` while running. Done: file card
(ZIP name or "N osobnych plików PDF", size), "Wróć do przeglądu", "Pobierz ZIP" / "Pobierz N plików".
Failed: the reason and "Spróbuj ponownie". The collect step runs on "Generuj", rendering right after.

**Contract**: dialog data `{ group: CambridgeGroup }`; the group's `collectPdfs()` is the only way to
the definitions. State held in signals.

#### 3. Translations

**File**: `src/assets/i18n/pl.json`, `src/assets/i18n/en.json`

**Intent**: New keys under `cambridgeGroup.download.*`, both files in the same commit.

#### 4. Specs

**Intent**: Overview: label with count, disabled at 0, icon variant below 1024 px. Dialog: confirm
counts, format choice, progress text, cancel, done label per format, failed state (renderer faked).

### Success Criteria:

#### Automated Verification:

- Unit tests, lint, types and build pass (same four commands)
- i18n parity: every new key exists in both files

#### Manual Verification:

- Below 640 px, 640–1023 px and from 1024 px the button and dialog fit and work, PL and EN
- ZIP and separate files both download; the PDFs open and match the single download of the same student
- Time per PDF measured on desktop and with 4× CPU throttling, recorded in Progress
- No console errors

**Implementation Note**: pause for manual confirmation after this phase.

---

## Phase 4: E2E and documents

### Changes Required:

#### 1. E2E

**File**: `test/e2e/fixtures/cambridge-group.csv` (two students from the YLE test export), new
`test/e2e/cambridge-group-download.spec.ts`

**Intent**: Upload the file, skip nobody, open the dialog, start and download the ZIP; assert the file name, that it unzips (`fflate.unzipSync`) to two entries ending in
`.pdf`, each starting with `%PDF`. Role/label locators only, no `waitForTimeout`.

#### 2. Documents

**File**: `src/CLAUDE.md`, `context/foundation/prd.md`, `context/foundation/roadmap.md`

**Intent**: `src/CLAUDE.md`: the S-15 bullet "Downloading the whole group is S-16" becomes the S-16
property (one builder, collect then render, dialog, fflate) and the folder map lists the new folders.
PRD: an amendment note under FR-026 (format chosen in the dialog, unnamed students get no PDF, download
on click). Roadmap status flips are done by the skills.

### Success Criteria:

#### Automated Verification:

- E2E passes locally: `npx playwright test test/e2e/cambridge-group-download.spec.ts`
- Unit tests, lint, types and build pass

#### Manual Verification:

- `src/CLAUDE.md` and the PRD agree with what was built

## Testing Strategy

### Unit Tests:

- `CambridgeGroup.collectPdfs`: skipped out, order, selected student and unsaved edit restored, unnamed
- Equality of every collected definition with the single path, for all three CSV variants
- Names: duplicates, characters, ZIP name; ZIP round-trip; renderer progress and abort
- Dialog states and overview button

### Integration Tests:

- Playwright: two-student file → ZIP with two PDFs

### Manual Testing Steps:

1. Upload `przyklad-yle.csv`, skip one student, approve two, open the dialog: counts match.
2. Generate as ZIP, stop half way, start again, finish, download, open two PDFs.
3. Generate as separate files, download, allow multiple downloads in Chrome.
4. Repeat the dialog at 390, 820 and 1280 px, PL and EN; read the console.

## Performance Considerations

pdfmake blocks the main thread while it lays out one PDF. Sequential rendering with a yield keeps the
progress moving and makes "Przerwij" respond between files; the measured time per PDF decides whether a
Worker is a follow-up. Memory: N PDFs in memory (~0.15 MB each per the mockup), fine for a class.

## Migration Notes

None: nothing is stored.

## References

- S-15 plan: `context/archive/2026-11-07-cambridge-csv-import/plan.md`
- Mockup: `C:\dev\britannia-redesign-review\Raport Cambridge - przeglad grupy.dc.html` (not in the repo)
- PDF builder: `src/app/cambridge-report/cambridge-report.component.ts:782`
- Equality spec pattern: `src/app/cambridge-report/cambridge-report.component.spec.ts:978`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: One PDF builder for the form and the group

#### Automated

- [x] 1.1 Unit tests pass — 470f57c
- [x] 1.2 Lint passes — 470f57c
- [x] 1.3 Types pass — 470f57c
- [x] 1.4 Build passes — 470f57c

#### Manual

- [x] 1.5 PDF-fidelity check for cambridge-minimal and cambridge-maximal — 470f57c
- [x] 1.6 Single "Generuj PDF" still downloads the same file name — 470f57c

### Phase 2: Rendering, ZIP and saving

#### Automated

- [x] 2.1 Unit tests pass — ac416f5
- [x] 2.2 Lint, types and build pass — ac416f5

#### Manual

- [x] 2.3 Bundle grows by only a few kB — ac416f5

### Phase 3: The generate button and dialog

#### Automated

- [x] 3.1 Unit tests, lint, types and build pass — 2e81798
- [x] 3.2 i18n parity — 2e81798

#### Manual

- [x] 3.3 Three widths, PL and EN — 2e81798
- [x] 3.4 ZIP and separate files download and match the single PDF — 2e81798
- [x] 3.5 Time per PDF measured and recorded — 2e81798
- [x] 3.6 No console errors — 2e81798

### Phase 4: E2E and documents

#### Automated

- [x] 4.1 E2E passes locally — 9676379
- [x] 4.2 Unit tests, lint, types and build pass — 9676379

#### Manual

- [x] 4.3 src/CLAUDE.md and the PRD agree with what was built — 9676379

### PDF fidelity check

- Date: 2026-12-15
- Report types compared: all four, both fixtures each (`semestr`, `year`, `cambridge`, `teddy-eddie`)
- Before: clean worktree at `c15ee18` (merge base with `develop`); after: clean worktree at `4625d0b`;
  both captured with `npm run test:capture` on the same machine and dependencies, `pl-PL` locale
- `cmp -l`: every pair has the same size, and the only differing bytes are the `CreationDate` digits and
  the two trailer `/ID` strings (§7), so all content streams are byte-identical
- Verdict: no visible differences

### Notes from the full review (2026-12-15)

- **Time per PDF** (3.5): desktop, 25-student file in the browser pane, about 1 s for all 25 (around
  40 ms per PDF, progress sampled every 150 ms). The 4× CPU throttling run was not measured: the pane
  has no throttling control. At this speed a Worker is not needed; re-measure on a real phone if a
  teacher reports a stall.
- **Deviation, collect step:** the PDFs are collected when the dialog opens, not on "Generuj" (line
  231), so the confirm counts are those of the PDFs made; the dialog is modal, so nothing changes in
  between. pdfmake writes into a definition while it renders it, so every run after "Przerwij" or a
  failure collects fresh definitions (review finding F1).
