# Cambridge group review with a fixed frame — Plan Brief

> Full plan: `context/changes/group-review-fixed-layout/plan.md`

## What & Why

S-22 (#151): in the Cambridge group review the teacher scrolls only the student's form; the group
header, the student list and the bottom bar stay put, the student's PDF button sits on that bar, and the
warnings about unrecognised file values go away once the fields are filled.

## Starting Point

The page scrolls under the S-21 pinned top bar; only the list column is sticky from 1024 px. The student
bar sits above the form and scrolls away; the PDF button floats bottom-right over it. Warnings are fixed at
import and never shrink.

## Desired End State

A frame of fixed height under the pinned bar: header on top, the student area as the only scroll area, the
bottom bar (place, previous/next, skip, approve, PDF) at the bottom, at every width. The warnings box and the
list's red triangle show only fields still empty.

## Key Decisions Made

| Decision | Choice | Why (1 sentence) |
| --- | --- | --- |
| Clearing a filled field | Its warning comes back | Open warnings are a pure function of the current values (roadmap expects yes). |
| How "filled" is known while typing | The form feeds the group a live copy tagged with the student's index | Saved reports change only on a switch; the tag keeps `collectPdfs` safe. |
| Recommended-exam warning | Resolved by an exam chosen, or by option 1/2 (no exam field then) | Otherwise the warning could never go away. |
| Part warnings | Resolved when the part's array under the current exam type has the value in any test | The teacher may add tests; a part the type lacks stays open. |
| Layout | Fixed-height frame with an inner scroll area, same at all widths | Matches "only the form scrolls" literally; sized from the S-21 tokens. |
| PDF button in a group | Projected into the bar; the floating one only for a single report | Nothing covers the bar; S-20's disabled-with-reason stays. |

## Scope

**In scope:** open-warnings helper, group live value, overview layout, PDF button on the bar, specs, docs.

**Out of scope:** PDF output, CSV matching, `firestore.rules`, the single report's layout, header issues at 820/390 px.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Warnings that follow the values | helper + group signals + overview/list reading them | stale live value after a switch or during `collectPdfs` |
| 2. Fixed frame, PDF on the bar | layout at three widths, button projected into the bar | height under the pinned bar and the bottom nav; short windows |

**Prerequisites:** S-21 merged (done).
**Estimated effort:** two phases, one session each.

## Open Risks & Assumptions

- Below 1024 px the type bar above the overview scrolls away first, then the frame fills the screen.
- On a very short window the frame keeps a minimum height and the page scrolls.

## Success Criteria (Summary)

- Only the student area scrolls; header, list and bottom bar stay, at three widths.
- The PDF button is on the bar; nothing floats over it.
- Warnings and triangles disappear as fields are filled, and return when cleared.
