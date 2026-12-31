# Report page fits a phone with long names: Plan Brief

> Full plan: `context/changes/report-phone-overflow/plan.md`

## What & Why

With a long student or template name the report page is 417 to 440 px wide on a 390 px phone and scrolls sideways (#183). FR-019 says every screen works on a phone.

## Starting Point

Reproduced in all four reports. The cause guessed in the issue (`min-width` in the template panel) was tested and is wrong. The real cause: the context strip keeps `flex-wrap: wrap` when it becomes a column, so its width follows the longest name.

## Desired End State

At 360 and 390 px the page never scrolls sideways. Long names end with an ellipsis, and a screen reader still gets them in full.

## Key Decisions Made

| Decision | Choice | Why |
| --- | --- | --- |
| Fix | `flex-wrap: nowrap` on `.context-strip` in the four report styles | It removes the cause; measured 390 and 360 px in all four reports |
| Range | Below 640 px only | The slice is phone only |
| Regression test | One e2e spec, 4 reports at 2 widths | Unit tests run in a wide window and cannot see it |
| Four copies of the style | Left as they are | Merging them is a separate refactor |

## Scope

**In scope:** four stylesheets, one e2e spec with its fixtures, two short document updates.

**Out of scope:** tablet and desktop, PDFs, #182, #130, the message over the bottom navigation.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Keep the stacked strip inside the phone | Test, fix, documents | The e2e suite in CI takes a little longer |

## Success Criteria (Summary)

- No sideways scroll at 360 and 390 px with long names, in all four reports
- Full names available to a screen reader
- 820 and 1280 px unchanged
