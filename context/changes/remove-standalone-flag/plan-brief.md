# Remove `standalone: true` from component decorators — Plan Brief

> Full plan: `context/changes/remove-standalone-flag/plan.md`

## What & Why

Delete the redundant `standalone: true` from every component decorator and the `src/CLAUDE.md`
sentence that tracks this clean-up. It is the default since Angular 20 and the official best
practices say not to write it (issue #125, owner's decision 2026-12-09).

## Starting Point

14 decorators in `src/` still carry the flag (the issue counted 16; two lost it in later slices),
one of them a test host component in `input-text.component.spec.ts`.

## Desired End State

`grep -rn "standalone: true" src` finds nothing; each touched file differs by one deleted line;
all gates green; the app renders as before.

## Key Decisions Made

| Decision | Choice | Why |
| --- | --- | --- |
| File count | 14, not 16 | The grep on `develop` is the truth; two were already cleaned. |
| Spec test host | Included (decorator line only) | The acceptance grep covers all of `src`; no assertion changes. |
| PDF guardrail | Stated in the PR, no capture run | The report files change only in the decorator. |

## Scope

**In scope:** the 14 decorator lines; the last sentence of the "Standalone-only." paragraph in `src/CLAUDE.md`.

**Out of scope:** anything else in those files, #130 clean-up, roadmap, `docs/architecture.md`.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Drop the flag and the sentence | Clean decorators, updated convention | None real; the property is the default |

**Estimated effort:** one short session.

## Success Criteria (Summary)

- Grep clean; lint, types, build, unit tests green.
- App starts and the report pages render in the browser check.
