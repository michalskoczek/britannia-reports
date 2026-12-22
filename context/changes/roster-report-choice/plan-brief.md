# Choose the Report from the Roster — Plan Brief

> Full plan: `context/changes/roster-report-choice/plan.md`

## What & Why

"Write a report" on the student roster always opens the semester report. All four reports have had the student picker since S-12, so the teacher should choose which one to write (owner feedback, 2026-12-21).

## Desired End State

The button opens a menu with the four reports; on a phone or tablet the row's actions sheet leads to the same choice. The chosen report opens with the student filled in.

## Key Decisions Made

| Decision | Choice | Why |
| --- | --- | --- |
| List of reports | `TabData.tabs` | One registry, so names, icons and order match the report nav |
| From 1024 px | Material menu on the row's button | Same pattern as the account menu; the keyboard comes free |
| Below 1024 px | The existing report-type sheet opens after the actions sheet | No new screen to build or keep in step |
| What is handed over | The student and the report's tab id | Same shape as the template hand-off |
| English name of the Cambridge report | "Cambridge Report" | It was Polish in `en.json` and shows in the new menu |

## Scope

**In scope:** hand-off, shell start tab, roster menu and sheet, one translation, specs, `src/CLAUDE.md`.

**Out of scope:** report components, PDFs, the picker, the unsaved prompt's rules, a new e2e spec.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Report choice on the roster | The whole change | A superseded navigation clearing a newer choice |

## Success Criteria (Summary)

- Each of the four reports opens from the menu and from the sheet with the student filled in.
- The menu works with the keyboard, in both languages, at all three widths.
