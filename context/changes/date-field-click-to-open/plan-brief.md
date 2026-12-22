# Date Fields That Open on a Click — Plan Brief

> Full plan: `context/changes/date-field-click-to-open/plan.md`

## What & Why

Date fields get simpler (issue #152, owner feedback 2026-12-21): a click anywhere opens the calendar and the format hint is gone. The owner also decided that a date is only ever picked, never typed.

## Starting Point

One shared control, `app-date`, serves seven places. Two of them are already readonly and open on a click; five accept typing, which reads day and month swapped.

## Desired End State

All seven behave the same: click to pick, "×" to clear, no typing, no hint. PDFs are unchanged for the same values.

## Key Decisions Made

| Decision | Choice | Why |
| --- | --- | --- |
| Typing | Removed everywhere | Owner: the calendar is the only way to set a date; replaces the issue's typing criterion |
| Emptying a date | "×" button in the field | The date is optional, and typing was the only way to empty it |
| Swapped day and month | Fixed here, own commit | Owner's choice; no longer reachable, but the setting stays wrong otherwise |
| Click area | The whole box, not the line under it | The text line covers only 24 of the box's 36 px |
| PDF fidelity run | Not run | No file on the procedure's mandatory list is touched |

## Scope

**In scope:** `app-date`, seven templates, one label in two languages, the group settings note, the parse format, documents.

**Out of scope:** report components and PDF builders, #130, Material's calendar.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Calendar-only date field | Everything above, in two commits | A date and two icons in the narrow exam row |

## Open Risks & Assumptions

- Keyboard users open the calendar with the icon button, as in the Cambridge form today.

## Success Criteria (Summary)

- Every date field opens, fills and clears by click, at three widths and in both languages.
- No hint is left, and typing changes nothing.
