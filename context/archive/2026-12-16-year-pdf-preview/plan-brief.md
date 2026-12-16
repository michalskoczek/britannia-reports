# Year-end report PDF preview — Plan Brief

> Full plan: `context/changes/year-pdf-preview/plan.md`

## What & Why

S-18 (issue #105, FR-022, FR-023): the teacher sees the year-end report's PDF while typing, through the
preview S-17 built, and "Generuj PDF" stays visible.

## Starting Point

S-17 built the shared preview; a report gets it by registering a signal of its pdfmake definition. The
year-end builder is inline in `generatePDF`, and the form has no required fields: every state downloads.

## Desired End State

The year-end tab shows the live column from 1024 px and the "Podgląd PDF" icon below. "Generuj PDF" is
always visible and enabled. The PDF is unchanged.

## Key Decisions Made

| Decision | Choice | Why |
| --- | --- | --- |
| FR-023 on the year-end form | Button always enabled, no tooltip | No required fields; every state downloads without errors (owner, 2026-12-16) |
| Preview mechanism | S-17's service, column and icon, unchanged | No second mechanism (issue, PRD) |
| Builder | `pdfDefinition(form)` + `generatePDF` | One builder for preview and download, as in the semester report |
| Empty-field output | Unchanged | S-17 decision; fidelity guardrail |

## Scope

**In scope:** builder split, registration, specs, fidelity check, docs and PRD note.

**Out of scope:** changes to the shared preview, required fields, PDF content, S-19 / S-20.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Builder split | `pdfDefinition` + specs + fidelity check | Changing the PDF by accident |
| 2. Preview wiring | Registration, specs, docs, browser check | Preview of another tab left registered |

**Estimated effort:** one session.

## Open Risks & Assumptions

- Issue #105 says "visible only when it works"; the amended FR-023 wins (stated in the PR body).

## Success Criteria (Summary)

- The year-end preview follows typing, on a blank form too, at all three widths.
- "Generuj PDF" downloads the same PDF as before.
