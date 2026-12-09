# Angular 22 Upgrade Implementation Plan

## Overview

Move the app from Angular 21.2 to the newest Angular 22 with matching dependencies, so the remaining report forms (S-10 onwards) are written once, on the current version. Teachers see no difference. Issue #114, roadmap F-04.

## Current State Analysis

Installed (from `npm ci` on 2026-12-09): Angular 21.2.27, CLI/build 21.2.31, Material/CDK/moment adapter 21.2.14, `@angular/fire` 21.0.0, `firebase` 12.19.0, `angular-eslint` 21.4.0, `typescript-eslint` 8.74.0, TypeScript 5.9.3, zone.js 0.16.3, `@ngx-translate/*` 18.1.0.

Target versions, checked on npm on 2026-12-09:

| Package | From | To |
| --- | --- | --- |
| `@angular/{common,compiler,compiler-cli,core,forms,platform-browser,router}` | 21.2.27 | 22.3.2 |
| `@angular/cli`, `@angular/build` | 21.2.31 | 22.3.0 |
| `@angular/{cdk,material,material-moment-adapter}` | 21.2.14 | 22.3.2 |
| `@angular/fire` | 21.0.0 | 22.0.0 |
| `typescript` | 5.9.3 | 6.0.3 |
| `angular-eslint` | 21.4.0 | 22.8.0 |
| `typescript-eslint` | 8.74.0 | 8.75.0 |
| `istanbul-lib-instrument` (new devDependency, added by `ng update`) | — | as the migration writes it |
| `@angular/animations`, `@angular/platform-browser-dynamic` | 21.2.27 | removed |
| `firebase` | 12.19.0 | unchanged (newest 12.x, inside fire 22's `^12.18.0 \|\| ^13.0.0`) |
| `zone.js` | 0.16.3 | unchanged (newest; core 22 accepts `~0.15.0 \|\| ~0.16.0`) |
| `@ngx-translate/core`, `@ngx-translate/http-loader` | 18.1.0 | unchanged (newest; peer `@angular/core >=18`) |

Peer ranges checked: core/compiler-cli/build 22 and fire 22 need TypeScript `>=6.0 <6.1`; `typescript-eslint` 8.75.0 accepts `<6.1.0`; `angular-eslint` 22.8.0 accepts any TypeScript and `typescript-eslint ^8`. Node: `^22.22.3 || ^24.15.0 || >=26.0.0` (core and build `engines`). `'22'` in `actions/setup-node` resolves to the newest 22.x, 22.23.5 on 2026-12-09; local Node is 22.22.3.

## Desired End State

`package.json` and `package-lock.json` hold the target versions, `npm ci` works without flags, every CI gate is green, the eight captured PDFs look the same as before, and the living docs name Angular 22 and the Node requirement. `pdfmake` stays at 0.3.9 and `pdfkit` at 0.18.0.

### Key Discoveries:

- Angular 22 makes `OnPush` the default. The non-optional core migration `change-detection-eager` adds `ChangeDetectionStrategy.Eager` to every component that declares no strategy: 39 of 41 components, including the four `*-report.component.ts` PDF builders (decorator only). This keeps today's behaviour and is accepted as is.
- Other non-optional core migrations (`http-xhr-backend`, `strict-templates-default`, `can-match-snapshot-required`, `incremental-hydration`, `strict-safe-navigation-narrow`, `model-output`, `safe-optional-chaining`) find little or nothing here: `strictTemplates` is already `true`, there is no `canMatch`, no `HttpXhrBackend`, no hydration. Only two template expressions use `?.` (`report-nav.component.html:79,82`); `safe-optional-chaining` may wrap them.
- CLI migration `add-istanbul-instrumenter` adds `istanbul-lib-instrument` to `devDependencies` because the project uses Karma (accepted by the owner, 2026-12-09). Optional CLI migrations `migrate-karma-to-vitest`, `use-application-builder`, `use-library-builder` are declined.
- TypeScript 6.0 deprecates `baseUrl`. `tsconfig.json:5` sets `"baseUrl": "./"`, nothing imports through it (no `paths`, no `from 'src/...'`), so it is removed rather than silenced with `ignoreDeprecations`.
- `@angular/animations` is only reached through `provideNoopAnimations()` from `@angular/platform-browser/animations` in 8 specs. Material 22 does not need it; its own animations are switched off in tests with the `MATERIAL_ANIMATIONS` token from `@angular/material/core` (`{ animationsDisabled: true }`). `@angular/platform-browser-dynamic` is not imported anywhere.
- `provideZoneChangeDetection()` is already in `src/app/app.config.ts` (F-03) and must survive.
- Keeping `firebase` at 12.19.0 means the browser SDK (sign-in, App Check, Firestore) does not change; `@firebase/rules-unit-testing` stays on 5.x, which needs `firebase ^12`.

## What We're NOT Doing

- `firebase` 13 and `@firebase/rules-unit-testing` 6 (owner decision 2026-12-09: separate change).
- Redesign work, optional migrations (Signal Forms, `@Service`, zoneless, Vitest, switching components to `OnPush`).
- Updating packages Angular does not need: `pdfmake`, `bootstrap`, `moment`, `rxjs`, Karma and Jasmine packages, ESLint, Prettier, Playwright, lefthook.
- Touching PDF builders beyond what `ng update` writes into the decorator.
- The official Angular AI resources (agent skills, MCP server): separate change after this one.
- Changes to `firestore.rules`, manual deploys, anything on `master`.

## Implementation Approach

Capture the reference PDFs first. Then upgrade Angular and its companions in one `ng update`, because their peer ranges tie them together. Remove the two deprecated packages in their own phase, so a spec failure from the provider swap cannot be confused with a framework regression. Then prove nothing changed and update the docs.

## Critical Implementation Details

- **Order:** the "before" PDFs must exist outside the repo before any file changes. Run `rm -rf docs/pdf-fidelity/captured` before each capture, since Chrome does not overwrite. Capture headed and on a `pl-PL` locale (`docs/pdf-fidelity-check.md` §3).
- **`ng update` and peer ranges:** pass all packages in one command (`@angular/core @angular/cli @angular/cdk @angular/material @angular/fire angular-eslint`), without `--force`. If npm fails with ERESOLVE because of old lock entries, remove only the `@angular*`, `angular-eslint`, `@angular-eslint`, `@typescript-eslint`, `typescript-eslint`, `@schematics`, `typescript` entries from the lock and run `npm install` (what worked in F-03). Never delete the whole lock: `pdfmake ^0.3.9` would move.
- **`ng update` needs a clean git tree.** Phase 1 ends with a commit.

## Phase 1: Reference PDFs and baseline

### Overview

Record what the app does before the first change.

### Changes Required:

#### 1. "Before" PDFs

**File**: outside the repo, `C:\Users\Michał\AppData\Roaming\Claude\side-session-notes\local_f6fff097-b328-4a5e-841f-527b4f3bcf32\angular-22-before-pdfs\`

**Intent**: Run `npm run test:capture` on unmodified code (Angular 21.2.27) and keep all eight PDFs outside the repo for the comparison in Phase 4.

**Contract**: Eight files with the fixture ids as names, none with ` (1)`.

#### 2. Baseline gates

**Intent**: Run lint, type check, build and unit tests once on the old version, so an existing failure is not blamed on the upgrade. Record results and the initial bundle size in `change.md`.

### Success Criteria:

#### Automated Verification:

- Eight "before" PDFs exist outside the repo
- Baseline lint, type check, build and unit tests recorded

---

## Phase 2: Angular 22 and its dependencies

### Overview

All packages in the table except the two removals, with the `ng update` migrations.

### Changes Required:

#### 1. Versions

**File**: `package.json`, `package-lock.json`

**Intent**: Move the packages with `ng update` (issue criterion), all in one command, without `--force`; then `typescript-eslint` to 8.75.0 with `npm install`. `firebase`, `zone.js` and `@ngx-translate/*` stay.

**Contract**: Versions from the table. Keep the current range style (`~` for framework packages and CLI, `^` for CDK, Material, fire, build). `pdfmake` and `pdfkit` unchanged in the lock.

#### 2. Migration results

**File**: the 39 component `.ts` files, `angular.json`, `tsconfig*.json`, `package.json`, others `ng update` touches

**Intent**: Accept the non-optional migrations, decline every optional one, and review each changed file.

**Contract**: Every component either keeps its explicit `OnPush` or gets `ChangeDetectionStrategy.Eager`. `provideZoneChangeDetection()` stays in `app.config.ts`. `karma-capture.conf.js` and the `capture` configuration in `angular.json` still exist. In `*-report.component.ts` only the decorator changes.

#### 3. TypeScript 6

**File**: `tsconfig.json`

**Intent**: Remove the deprecated, unused `baseUrl`. Fix any other TypeScript 6 error the gates report.

**Contract**: No `ignoreDeprecations` in any tsconfig.

#### 4. Fixes for breaking changes

**Intent**: Fix only what the gates report. A spec changes only when the framework behaviour it relied on changed; the reason goes into the commit.

### Success Criteria:

#### Automated Verification:

- `rm -rf node_modules && npm ci` works without flags
- `npm ls` shows no invalid peer dependency and one `firebase` version (12.19.0)
- `npm run lint`, `npx tsc --noEmit` and the unit tests pass
- Production, development and staging builds pass
- `pdfmake` is 0.3.9 and `pdfkit` 0.18.0 in the lock
- No component without a change-detection strategy (`grep` over `@Component` files)

---

## Phase 3: Remove the deprecated packages

### Overview

Drop `@angular/animations` and `@angular/platform-browser-dynamic` (owner decision 2026-12-09).

### Changes Required:

#### 1. Specs

**File**: the 8 specs importing `provideNoopAnimations` (`sign-in`, `cambridge-report`, `semestr-report`, `date`, `select`, `header`, `pdf-fidelity-capture`, `shell`)

**Intent**: Replace `provideNoopAnimations()` with Material's own switch, so the specs keep running without animations.

**Contract**: `{ provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }` from `@angular/material/core`. Assertions stay as they are. In `pdf-fidelity-capture.spec.ts` only the provider line changes.

#### 2. Packages

**File**: `package.json`, `package-lock.json`

**Intent**: Uninstall both packages.

**Contract**: Neither package in `package.json`; `npm ls @angular/animations` finds nothing at the top level.

### Success Criteria:

#### Automated Verification:

- `grep -rn "platform-browser/animations\|@angular/animations\|platform-browser-dynamic" src` finds nothing
- `npm ci` works without flags
- `npm run lint`, `npx tsc --noEmit`, unit tests and all three builds pass

---

## Phase 4: Proof that nothing changed

### Overview

PDF comparison, rules tests and e2e on the upgraded app.

### Changes Required:

#### 1. PDF comparison

**File**: `context/changes/angular-22-upgrade/plan.md`

**Intent**: Follow `docs/pdf-fidelity-check.md`: capture again, compare all eight pairs with the §6 checklist, use `cmp -l` and a rendered comparison as supporting signals, and record the outcome under `## Progress` as §8 asks.

**Contract**: No visible difference. The committed references in `docs/pdf-fidelity/reference/` are not replaced.

#### 2. Rules and e2e

**Intent**: Run `npm run test:rules` and the e2e suite the way CI does, with emulators and the empty seed.

### Success Criteria:

#### Automated Verification:

- `npm run test:rules` passes
- The e2e suite passes on emulators

#### Manual Verification:

- All eight PDF pairs compared with the §6 checklist, no visible differences

---

## Phase 5: Documentation

### Overview

Make the living documents name the versions in use and the Node requirement.

### Changes Required:

#### 1. Docs

**File**: `README.md`, `src/CLAUDE.md`, `context/foundation/infrastructure.md`, `context/foundation/prd.md`, `context/foundation/roadmap.md`

**Intent**: Update every statement in these living documents that names Angular 21, TypeScript 5.9, the Node requirement or the change-detection default. Historical records (`health-check.md`, `stack-assessment.md`, `shape-notes.md`, `context/deployment/`, `context/archive/`) stay as they are. Per `lessons.md`, a section the edit makes contradictory is in scope.

**Contract**: `src/CLAUDE.md`: the Project line, the `provideZoneChangeDetection()` paragraph (Angular 22), and a short rule that a component without an explicit strategy is `OnPush` in Angular 22, so new components state theirs. Roadmap: the brownfield baseline line (`roadmap.md:83`); F-04 status is set by the 10x skills, not by hand. Node: the requirement `^22.22.3 || ^24.15.0 || >=26` where the docs name Node; workflows keep `'22'` (resolves to 22.23.5).

### Success Criteria:

#### Automated Verification:

- No living document names Angular 21 as current
- `npm run lint` passes

---

## Testing Strategy

### Unit Tests:

- The existing suite, unchanged assertions apart from the provider swap in Phase 3. Watch specs that rely on change detection after `fixture.detectChanges()` once `Eager` is in place.

### Integration Tests:

- Rules tests and the four PDF download e2e tests.

### Manual Testing Steps:

1. After the last phase, `/task 114` step 6: `docs/local-browser-check.md` at 390, 820 and 1280 px in PL and EN. Sign-in, roster, templates, all four report forms, the language switch, the console.
2. After the merge, on staging: sign-in, roster, semester report and templates with App Check enforced. Not possible before the merge; goes into the PR body as not checked yet.

## Performance Considerations

None expected. Compare the initial bundle size with the Phase 1 baseline; removing `@angular/animations` should not change it (it was not in the app bundle), a large jump is worth a look.

## Migration Notes

No data changes. Rollback is a revert of the PR.

## References

- Issue: https://github.com/michalskoczek/britannia-reports/issues/114
- Roadmap: `context/foundation/roadmap.md` F-04
- Previous upgrade: `context/archive/2026-12-03-angular-upgrade/plan.md`
- PDF check: `docs/pdf-fidelity-check.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Reference PDFs and baseline

#### Automated

- [ ] 1.1 Eight "before" PDFs exist outside the repo
- [ ] 1.2 Baseline lint, type check, build and unit tests recorded

### Phase 2: Angular 22 and its dependencies

#### Automated

- [ ] 2.1 `rm -rf node_modules && npm ci` works without flags
- [ ] 2.2 `npm ls` shows no invalid peer dependency and one `firebase` version (12.19.0)
- [ ] 2.3 `npm run lint`, `npx tsc --noEmit` and the unit tests pass
- [ ] 2.4 Production, development and staging builds pass
- [ ] 2.5 `pdfmake` is 0.3.9 and `pdfkit` 0.18.0 in the lock
- [ ] 2.6 No component without a change-detection strategy

### Phase 3: Remove the deprecated packages

#### Automated

- [ ] 3.1 `grep` for the removed packages in `src` finds nothing
- [ ] 3.2 `npm ci` works without flags
- [ ] 3.3 `npm run lint`, `npx tsc --noEmit`, unit tests and all three builds pass

### Phase 4: Proof that nothing changed

#### Automated

- [ ] 4.1 `npm run test:rules` passes
- [ ] 4.2 The e2e suite passes on emulators

#### Manual

- [ ] 4.3 All eight PDF pairs compared with the §6 checklist, no visible differences

### Phase 5: Documentation

#### Automated

- [ ] 5.1 No living document names Angular 21 as current
- [ ] 5.2 `npm run lint` passes
