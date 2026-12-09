# Angular 22 Upgrade — Plan Brief

> Full plan: `context/changes/angular-22-upgrade/plan.md`

## What & Why

Move the app from Angular 21.2 to the newest Angular 22 (22.3.2) with matching dependencies before the remaining report forms are built, so they are written once, on the current version. Teachers see no difference. Issue #114, roadmap F-04.

## Starting Point

Angular 21.2.27, TypeScript 5.9.3, `@angular/fire` 21, `firebase` 12.19.0, upgraded in F-03 on 2026-12-03. `@angular/fire` 22.0.0 is now stable, which removed the blocker.

## Desired End State

Angular, CLI, CDK, Material and fire on 22, TypeScript 6.0.3, lint tooling to match, `npm ci` without flags, all CI gates green, every component on `OnPush`, the eight PDFs unchanged, docs naming Angular 22. Two deprecated, unneeded packages are gone.

## Key Decisions Made

| Decision | Choice | Why |
| --- | --- | --- |
| `firebase` version | stay on 12.19.0 | Browser SDK (sign-in, App Check) does not move; 13 is a separate change |
| `istanbul-lib-instrument` | accept as `ng update` adds it | It is what the Karma migration applies |
| `@angular/animations`, `platform-browser-dynamic` | remove, swap 8 specs to `MATERIAL_ANIMATIONS` | Both deprecated in 22, neither used by the app |
| Change detection | migration adds `Eager`, then every component moves to `OnPush` (amended 2026-12-09) | angular-eslint 22 rejects `Eager`; the owner chose `OnPush` over switching the rule off |
| `baseUrl` in `tsconfig.json` | remove | Deprecated in TS 6 and unused |
| Node in workflows | keep `'22'` | Resolves to 22.23.5, meets `^22.22.3` |

## Scope

**In scope:** Angular 22 packages, fire 22, TS 6.0.3, angular-eslint 22.8.0, typescript-eslint 8.75.0, every component on `OnPush`, removal of two deprecated packages, PDF/rules/e2e proof, docs.

**Out of scope:** firebase 13, redesign, optional migrations (zoneless, Vitest, Signal Forms, `@Service`), `pdfmake` and other non-Angular packages, Angular AI resources.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Reference PDFs and baseline | Eight "before" PDFs outside the repo, baseline gates | Capture on wrong locale/headless |
| 2. Angular 22 and dependencies | One `ng update`, migrations, TS 6 fixes | Peer conflicts in the lock; TS 6 errors |
| 3. Every component on OnPush | `Eager` → `OnPush`, async template state in signals, lint override gone | A screen that stops refreshing without a failing test |
| 4. Remove deprecated packages | 8 specs on `MATERIAL_ANIMATIONS` | A spec relying on noop animations behaviour |
| 5. Proof | PDF comparison, rules tests, e2e | Visible PDF difference |
| 6. Documentation | Living docs name Angular 22 and Node | Stale contradictory sections |

**Prerequisites:** headed Chrome, `pl-PL` locale, Firebase emulators for rules and e2e.
**Estimated effort:** ~3–4 sessions across 6 phases.

## Open Risks & Assumptions

- `safe-optional-chaining` may rewrite the two `?.` expressions in `report-nav.component.html`; reviewed by hand.
- Staging check with App Check enforced only possible after the merge.

## Success Criteria (Summary)

- Teachers see the same app and the same PDFs.
- `npm ci` and every CI gate pass on Angular 22 without flags.
