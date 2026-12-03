# Angular 21 Upgrade: Plan Brief

> Full plan: `context/changes/angular-upgrade/plan.md`

## What & Why

Move the app to the newest Angular 21 with matching dependencies before the M-2 redesign starts, so new screens are built once, on the new version. Issue #93, roadmap F-03.

## Starting Point

Angular 20.3.26, TypeScript 5.8, zone.js 0.15, ngx-translate 17. `@angular/fire` 20 carries its own older `firebase` 11.10, which is what the app runs today.

## Desired End State

Teachers see no difference. `npm ci` works without flags, all gates are green, and the PDFs of all four report types look the same.

## Key Decisions Made

| Decision | Choice | Why |
| --- | --- | --- |
| Angular version | 21.2.27, not 22 | User decision from 2026-12-03 |
| ngx-translate | 17.0.0 to 18.1.0 | User choice; Angular 21 does not require it |
| zone.js | 0.16.3 | CLI 21.2 default |
| `*ngIf`/`*ngFor` migration | Accept it | Non-optional in `ng update`, one template |
| Change detection | Keep zone.js, explicit `provideZoneChangeDetection()` | Angular 21 is zoneless without it |
| Phases | 5 instead of the 4 agreed | ngx-translate 18 gets its own phase so its regressions are easy to place |

## Scope

**In scope:** Angular packages, TypeScript, zone.js, fire, firebase, the ESLint packages, ngx-translate, code changes these force, docs.

**Out of scope:** Angular 22, redesign, optional migrations, `pdfmake` and other unrelated packages, `firestore.rules`.

## Architecture / Approach

Capture PDFs, upgrade Angular in one step, upgrade ngx-translate separately, compare PDFs and run e2e, update docs.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Reference PDFs and baseline | Eight "before" PDFs and recorded gates | Capturing after a change |
| 2. Angular 21 and its dependencies | The upgraded set with green gates | `firebase` 11 to 12 at runtime; missing zone provider |
| 3. ngx-translate 18 | Same texts on the new library | Silent missing translations |
| 4. Proof | PDF comparison, rules, e2e | A PDF difference |
| 5. Documentation | Docs name Angular 21 | A stale statement |

**Prerequisites:** headed Chrome, `pl-PL` locale, JDK and `firebase-tools`. All present on this machine.
**Estimated effort:** 1 session per phase, 5 in total.

## Open Risks & Assumptions

- App Check and sign-in on staging can only be checked after the merge.
- `ng update` may stop on peer ranges; the plan has a fallback without `--force`.

## Success Criteria (Summary)

- Teachers notice nothing on screen or in the PDFs
- CI is green on the PR into `develop`
- `npm ci` works without flags
