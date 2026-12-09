# Year-end report in the new layout — Plan Brief

> Full plan: `context/changes/year-report-redesign/plan.md`

## What & Why

A teacher writes the year-end report in the v2 layout on a phone, a tablet and a desktop, and picks
the student from the roster (FR-015, FR-019, FR-024; issue #85, S-10). The PDF does not change.

## Starting Point

The form is the S-05b layout (cards and three `mat-table`s) inside the S-09 shell, which already has
the side panel, "Skala ocen" and a reserved preview column. A reference capture on 2026-12-09 shows
the year-end PDF identical at `49f9fd9` and at `develop`, closing Open Roadmap Question #2 for the
fixture path. Choosing a class in the UI, however, has built a one-row path since S-05b.

## Desired End State

Context card (picker, name, class), collapsible sections with summaries, "Pomiń w raporcie" toggles
on grade and path rows, a material segment, book cards, teacher chips, PL/EN, three widths. Picking
a class builds the right path again. Eight fidelity pairs unchanged.

## Key Decisions Made

| Decision | Choice | Why (1 sentence) |
| --- | --- | --- |
| Class bug (one path row since S-05b) | Fix in S-10, no production hotfix | Owner's choice; picker and manual pick must agree |
| Identity fields | Context card, as in S-09 | One layout across reports |
| Row toggles | "Pomiń w raporcie", not inverted, on grade and path rows | Owner: grade-row hiding is live in production and stays |
| Material | Segment: first half / all / own text | Every PDF result reachable today stays reachable |
| Picked student without class | Clear class and path rows | Same rule as the semester form |
| Templates, preview, PDF button rule | Out (S-14, S-18) | Issue scope |
| Tests | Unit + existing e2e | Same as S-09 |

## Scope

**In scope:** year form template/styles/summaries, picker wiring, class fix, shared book-card helper,
material and toggle adapters, PL/EN labels, fidelity check, roadmap Question #2.

**Out of scope:** preview, "Generuj PDF" visibility, templates, validators, PDF builders, mockup's
option lists and add/remove path rows, `firestore.rules`, production hotfix.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Behaviour | Class fix, picker, adapters, pinned by specs | A widget writes a different value |
| 2. Layout | New form at three widths, PL/EN | e2e locators, phone layout of path rows |
| 3. Proof and records | Fidelity note, roadmap update | Stale capture directory |

**Prerequisites:** S-09 and F-04 merged (done); baseline PDFs captured (done).
**Estimated effort:** 2–3 sessions.

## Open Risks & Assumptions

- The class fix changes what a teacher gets after picking a class by hand (back to the 49f9fd9
  behaviour); fixtures do not move.
- Mockup and PRD differ on grade options and path rows; the PRD is followed.

## Success Criteria (Summary)

- The four acceptance criteria of #85 hold.
- All eight fidelity pairs differ only in `CreationDate` and `/ID`.
