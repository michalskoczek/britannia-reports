# Semester report in the new layout — Plan Brief

> Full plan: `context/changes/semester-report-redesign/plan.md`

## What & Why

A teacher writes the semester/trimester report in the v2 layout on a phone, a tablet and a desktop. It is the most-used form, so it shows the client first whether the new way of working is better. The PDF does not change.

## Starting Point

The form is a stack of cards under a four-tab report bar. The control set is frozen by a partition spec, and the PDF builder reads `form.value` only. The fidelity fixtures write values directly, so they do not test the widgets.

## Desired End State

A side panel (collapsed to icons from 1024 to 1499 px, a type bar with a sheet below 1024 px) replaces the tab bar for all four reports and opens "Skala ocen" in a dialog or sheet. The semester form is a context card (picker, identity fields, template, period) plus collapsible sections with summaries and missing counts. The Cambridge accordion stays where it is, collapsed. "Generuj PDF" behaves as today. An empty grid area waits for the preview.

## Key Decisions Made

| Decision | Choice | Why (1 sentence) |
| --- | --- | --- |
| Preview and the PDF button rule | Out; grid area reserved | Owner moved them to #104–#107 on 2026-12-08 |
| Report-type navigation | Side panel in S-09, for all four reports | Owner's choice; follows the mockup now |
| Grade scale | Button → dialog (desktop) / sheet (phone) | Follows the mockup and frees room for the preview |
| Sections | Collapsible, summary and missing count | The teacher sees what is missing while the button rule waits |
| Cambridge accordion | Stays in place, collapsed | Owner's choice |
| Identity fields | In the context card under the picker | "Who" lives in one place; manual entry still works |
| Book choice | Choice cards writing the radios' old values (`'1'`, `'2'`, `undefined`) | Templates and the PDF read those values |
| Tests | Unit + existing e2e (locators only) | Covers the risk without a new e2e suite |

## Scope

**In scope:** shell side panel and mobile type bar, grade-scale dialog/sheet, `app-report-section`, the semester form layout, PL/EN labels, the fidelity check, e2e locator updates, `src/CLAUDE.md` and `docs/design-language.md`.

**Out of scope:** the preview, the "Generuj PDF" visibility rule, PDF builders, new controls or validators, the picker's and template panel's internals, the year-end/Cambridge/Teddy Eddie forms, the header.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Safety net | Specs pinning widget-written values; "before" PDFs | A spec that pins today's quirk wrongly |
| 2. Shell panel + scale | Side panel, type bar, scale dialog/sheet | Unsaved prompt or e2e locators break |
| 3. Report section | Reusable collapsible card | Hidden content still has to validate |
| 4. Semester form | New layout with segments, cards, sections | A widget writes a different value → silent PDF change |
| 5. Fidelity, e2e, docs | Proof and the updated conventions | Stale capture directory |

**Prerequisites:** S-08 merged (done); mockups in `C:\dev\britannia-redesign-review`.
**Estimated effort:** about 3 to 4 sessions over 5 phases.

## Open Risks & Assumptions

- The roadmap rewrite (PR #108) is not merged; the issue text is followed, and the roadmap status flip is left to `/10x-implement` after #108 merges.
- At 1024 px the panel plus a reserved preview column will be tight; the preview slice may need to collapse the panel.

## Success Criteria (Summary)

- The four acceptance criteria of #84 hold (picker and templates as today, identical PDF, three widths, PL/EN).
- All eight fidelity pairs show no visible difference.
