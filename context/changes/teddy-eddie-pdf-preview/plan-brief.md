# Teddy Eddie report PDF preview — Plan Brief

> Full plan: `context/changes/teddy-eddie-pdf-preview/plan.md`

## What & Why

S-19 (issue #106): the teacher sees the Teddy Eddie report as a PDF while typing (FR-022), "Generuj PDF" stays
visible (FR-023), and the button finally reads "Generuj PDF" / "Generate PDF" instead of the raw `PDF`.

## Starting Point

The shared preview exists since S-17 and the year-end report joined it in S-18. The Teddy Eddie builder still
builds and downloads in one method, and its button names a translation key that does not exist.

## Desired End State

The Teddy Eddie tab shows the live preview like the semester and year-end tabs; the button is always enabled and
translated; the PDF is byte-identical in content to before.

## Key Decisions Made

| Decision | Choice | Why (1 sentence) |
| --- | --- | --- |
| Button state | Always enabled, no tooltip | No required fields and every state downloads (owner, 2026-12-16). |
| Label fix | `translateKey` → `downloadPDF` only | Same key as the other reports; `ButtonComponent` stays untouched. |
| Old change folder | Removed in this PR | Its work is done here; notes moved into this change. |
| Preview | Reuse S-17 unchanged | One mechanism for all reports. |

## Scope

**In scope:** builder split, preview registration, button label + e2e locator, specs, `src/CLAUDE.md`, PRD note.

**Out of scope:** shell / preview changes, `<ng-content>` in `ButtonComponent`, required fields, PDF content, Cambridge (S-20).

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Builder split | `pdfDefinition(form)` + `generatePDF` | PDF drift — fidelity check |
| 2. Wiring and label | Preview, translated button, docs | e2e locator out of step — same commit |

**Prerequisites:** S-17, S-18 merged (done).
**Estimated effort:** one session, two phases.

## Open Risks & Assumptions

- The e2e spec runs only against staging/emulators; locally it is checked by reading, CI runs the unit gates.

## Success Criteria (Summary)

- Preview follows typing on the Teddy Eddie tab at all three widths.
- "Generuj PDF" / "Generate PDF" downloads the same PDF as before.
