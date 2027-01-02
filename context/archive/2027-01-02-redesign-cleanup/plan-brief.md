# Redesign Clean-up: Plan Brief

> Full plan: `context/changes/redesign-cleanup/plan.md`

## What & Why

The v2 redesign left translations, styles and code that nothing uses, plus blocks copied between files. Issue #130 collected them to be cleaned up once, after the last slice. This is that pass.

## Starting Point

All v2 slices are on `develop`. Every collected item, and four more deferred in archived reviews, was checked again against today's code.

## Desired End State

The app looks and prints exactly as before. Unused items are gone, each copied block has one definition, and everything kept has a written reason.

## Key Decisions Made

| Decision | Choice | Why |
| --- | --- | --- |
| Dead code the issue does not list | Remove all of it (owner) | No known dead code is left after #130 |
| `-20px` offset in the group settings | Keep it, derived from one shared constant (owner) | The issue's `subscriptSizing="dynamic"` would change field spacing |
| `yearForm.*` keys read by Teddy Eddie | Keep (owner) | The issue moves them only if Cambridge needs them, and it does not |
| `year` branch of the e2e seed | Keep | The S-30 phone-width spec uses it |
| `-20px` in the student form | Keep | It is a label's height, not Material's subscript |
| Shared report styles | Only the listed blocks | Smaller change to styles all reports use |

## Scope

**In scope:** 34 translation keys, unused styles and components, shared patterns for the context strip, path cards and screen-reader text, spacing tokens, shared constants and helpers, a spec helper, convention documents.

**Out of scope:** any visible or PDF change, rules, dependencies, #182, other repeated style blocks.

## Architecture / Approach

Remove first, then share styles, then share code, then update documents. Compiled CSS and the eight PDFs are compared with baselines taken before the first edit.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Remove what has no reader | Unused keys, styles and components gone | A key built at runtime removed by mistake |
| 2. Share the copied styles | Three patterns, new tokens | Losing the S-30 phone fix |
| 3. Share the copied code | One definition per rule and constant | Import cycles |
| 4. Documents and full verification | Conventions match the code, proof of no change | None beyond the checks |

**Prerequisites:** none; the baselines are recorded.

## Open Risks & Assumptions

- Found along the way and not fixed here: a checkbox in the semester form, `recommendationToCambridgeExam`, has had no effect on the PDF since January 2026. It needs the owner's decision.

## Success Criteria (Summary)

- Teachers see no difference on any screen or in any PDF
- All gates and e2e tests pass
- Every item of #130 is removed, merged, or kept with a reason
