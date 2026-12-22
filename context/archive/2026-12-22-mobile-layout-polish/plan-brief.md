# Phone Layout Polish: Plan Brief

> Full plan: `context/changes/mobile-layout-polish/plan.md`

## What & Why

On a phone the forms are loose, the buttons are small, and the floating "Generuj PDF" covers fields. The owner asked for a tighter layout on 2026-12-22 (#167).

## Starting Point

Material reserves an error line under every field, buttons are 30 px high, the PDF button floats inside each report form, and the group review's bars always take their full height.

## Desired End State

Below 640 px fields sit 20 px apart, action buttons fill the width, the PDF comes from a round button beside the report's name, and the group review's bars collapse. Nothing changes from 640 px.

## Key Decisions Made

| Decision | Choice | Why |
| --- | --- | --- |
| Missing fields on a phone | A tap on the disabled-looking button shows "Uzupełnij: …" | Takes no room; the app already shows such messages (owner) |
| Button height | 36 px | Owner's choice |
| Order of stacked buttons | Main action at the bottom | Owner's choice |
| Buttons beside a heading | Keep place and size | Owner's choice; an exception to add to #167 |
| Error line | Reserved only from 640 px, through Material's own input | No overrides of Material's styles |
| PDF hand-over | A new service beside the preview one | A group has no preview but does have a download |
| Collapsed bars | Kept while the group is open | What #167 asks; nothing stored |

## Scope

**In scope:** the five parts of #167, tests, translations, documents.

**Out of scope:** tablet and desktop, PDF output, Firestore rules, new dependencies, the known header issues.

## Architecture / Approach

One new signal (`LayoutService.isPhone`) drives field sizing, the choice of PDF button and the collapse buttons. The active report registers its download with a service; the shell passes it to the report row. The rest is styles below 640 px.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Gaps | 20 px between fields | Styles that relied on the reserved line overlap |
| 2. Buttons | Full width, 36 px, stacked | A button changed where it should not be |
| 3. Round PDF button | Download from the report's row | Stale disabled state after the hand-over |
| 4. Group review | Collapsible bars, one-row filters, documents | The frame's height |

**Prerequisites:** S-22 and S-23, both merged.

## Open Risks & Assumptions

- On a phone, Enter in a field no longer downloads the PDF, because the form has no submit button there.
- With the bottom bar collapsed the back arrow is hidden, as #167 lists; the teacher expands the bar to return to the list.

## Success Criteria (Summary)

- Every criterion in #167 holds at 360 and 390 px in both languages.
- 820 and 1280 px look as before.
