# Cambridge group PDFs in one action — Plan Brief

> Full plan: `context/changes/cambridge-group-pdf/plan.md`

## What & Why

A teacher downloads the PDFs of every non-skipped student of a CSV group in one action, as one ZIP or
as separate files (S-16, issue #91, US-02, FR-026). It is the last step of the Cambridge group flow and
precedes the third client demo.

## Starting Point

S-15 opens a group, shows each student in the one Cambridge form and downloads the PDF of the student
on screen. `generatePDF` builds the pdfmake definition from the form and downloads it at once.

## Desired End State

"Generuj N PDF" in the overview opens a dialog: counts and the ZIP / separate-files switch, then
"Tworzę: <name>, N z M" with a bar and "Przerwij", then "Pobierz ZIP" / "Pobierz N plików". Each PDF
equals the single download of the same student. Three widths, PL and EN.

## Key Decisions Made

| Decision | Choice | Why |
| --- | --- | --- |
| ZIP library | `fflate` (MIT, no deps, `zipSync` level 0) | one file also on phones; a few kB |
| Format | Teacher picks ZIP (default) or separate files | mockup and FR-026 |
| Switch location | In the confirm dialog, not in shared settings | the choice is made when downloading; settings stay report fields |
| Who gets a PDF | Every non-skipped student, unreviewed too; no name → no PDF, listed | FR-026; same rule as the single button |
| Dialog | Stays open until done; "Przerwij" cancels; download on click | a click is a gesture iOS needs; no edits mid-run |
| Reuse | Build split from download in `generatePDF`; group writes each student through `writeReport` | one PDF builder, proven seam |
| Slowness | Collect synchronously, render one file at a time with a yield, progress and cancel | no flicker, responsive UI; Worker only if measurements demand |
| Tests | Unit + definition equality per student + one Playwright ZIP download | the real blob download only a browser checks |

## Scope

**In scope:** builder split, `collectPdfs`, renderer, ZIP and save helpers, header button, dialog,
PL/EN keys, specs, e2e with a two-student fixture, `src/CLAUDE.md` and PRD note.

**Out of scope:** any PDF definition change, Web Worker, background generation, storing the format,
report history, other report types.

## Architecture / Approach

Click → `CambridgeGroup.collectPdfs()` (sync: save form, write each student, `pdfDocument(form)`,
restore) → `renderPdfs()` (async pdfmake `getBuffer`, one by one, progress, abort) → `zipPdfs()` or
the list → `saveFile()` on the teacher's click.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. One PDF builder | `pdfDocument`, `collectPdfs`, equality spec, fidelity check | losing the selected student's edit |
| 2. Rendering and ZIP | `fflate`, names, renderer with abort, save | main-thread blocking |
| 3. Button and dialog | three widths, PL/EN, measurement | slowness on a phone |
| 4. E2E and documents | ZIP download test, CLAUDE.md, PRD | e2e download timing |

**Prerequisites:** S-15 merged (done).
**Estimated effort:** ~4 sessions, one per phase.

## Open Risks & Assumptions

- A Cambridge PDF takes a few hundred ms on desktop; on a slow phone a class of 30 may take tens of
  seconds. Measured in Phase 3; a Worker becomes a follow-up if it is unacceptable.
- Chrome asks once to allow multiple downloads for separate files.

## Success Criteria (Summary)

- One click and a confirmation give a ZIP (or files) with one PDF per non-skipped student.
- Progress and "Przerwij" are visible throughout.
- Each PDF equals the single download of the same student.
