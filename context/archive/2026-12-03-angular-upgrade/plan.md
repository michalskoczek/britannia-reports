# Angular 21 Upgrade Implementation Plan

## Overview

Move the app from Angular 20.3 to the newest Angular 21 with matching dependencies, so the M-2 redesign starts on the new version. Teachers see no difference. Issue #93, roadmap F-03, requirement MS-01.

## Current State Analysis

Installed (from `npm ci` on 2026-12-03): Angular 20.3.26, CLI/build 20.3.32, Material/CDK 20.2.14, `@angular/fire` 20.0.1, `firebase` 12.16.0, `angular-eslint` 20.7.0, `typescript-eslint` 8.60.0, TypeScript 5.8.3, zone.js 0.15.1, `@ngx-translate/*` 17.0.0.

Target versions, checked on npm on 2026-12-03:

| Package | From | To |
| --- | --- | --- |
| `@angular/{animations,common,compiler,compiler-cli,core,forms,platform-browser,platform-browser-dynamic,router}` | 20.3.26 | 21.2.27 |
| `@angular/cli`, `@angular/build` | 20.3.32 | 21.2.31 |
| `@angular/{cdk,material,material-moment-adapter}` | 20.2.14 | 21.2.14 |
| `@angular/fire` | 20.0.1 | 21.0.0 |
| `firebase` | 12.16.0 | 12.19.0 |
| `typescript` | 5.8.3 | 5.9.3 |
| `zone.js` | 0.15.1 | 0.16.3 |
| `angular-eslint` | 20.7.0 | 21.4.0 |
| `typescript-eslint` | 8.60.0 | 8.74.0 |
| `@ngx-translate/core`, `@ngx-translate/http-loader` | 17.0.0 | 18.1.0 |

The whole set except `@ngx-translate/*` was resolved in a scratch folder with the other packages locked. It resolved without `--force` or `--legacy-peer-deps`. `@ngx-translate` 18.1.0 was not part of that run; its peer range is Angular `>=18`.

## Desired End State

`package.json` and `package-lock.json` hold the target versions, `npm ci` works without flags, every CI gate is green, the eight captured PDFs look the same as before, and the docs name Angular 21. `pdfmake` stays at 0.3.9 and `pdfkit` at 0.18.0.

### Key Discoveries:

- `src/app/app.config.ts` has no `provideZoneChangeDetection()`. Angular 21 is zoneless without it, so the app would silently stop refreshing the screen in places. The `ng update` core migration `bootstrap-options-migration` adds it; the plan verifies that.
- `@angular/fire` 20.0.1 brings its own nested `firebase` 11.10.0, which is what the app runs today for sign-in, App Check and Firestore. With `@angular/fire` 21 there is one `firebase`, 12.19.0. So the runtime SDK moves a major version, and this is the riskiest part for sign-in and App Check.
- Non-optional `ng update` migrations that can touch this repo: control flow (one template, `src/app/rating-scale/special-marks/special-marks.component.html`), bootstrap options. `remove-default-karma-config` can look at `karma-capture.conf.js`; it must survive.
- ngx-translate 18 removes `TranslateModule`, which 25 components and specs and the spec helper `src/app/shared/testing/translate-testing.ts` use. The `translate` directive is not used anywhere, so only the pipe matters. `setDefaultLang` is used in `semestr-report.component.ts:205` and `header.component.ts:40`; v18 names it `setFallbackLang`. `provideTranslateHttpLoader` still takes `prefix` and `suffix`.
- Node 22 is already set in `ci.yml`, both deploy workflows and `claude.yml`. `'22'` resolves to the newest 22.x, which meets `^22.12.0`. No workflow change is expected.

## What We're NOT Doing

- Angular 22, TypeScript 6, `firebase` 13.
- Redesign work, optional migrations (zoneless, Vitest, `NgModule` or signal migrations, `@angular/animations` removal).
- Updating packages Angular does not need: `pdfmake`, `bootstrap`, `moment`, `rxjs`, Karma and Jasmine packages, ESLint, Prettier, Playwright, lefthook.
- Touching PDF builders beyond the `TranslateModule` import and `setDefaultLang` lines in `*-report.component.ts`.
- New dependencies, changes to `firestore.rules`, manual deploys, anything on `master`.

## Implementation Approach

Capture the reference PDFs first. Then upgrade Angular and its companions in one step, because their peer ranges tie them together. Upgrade ngx-translate in its own phase, so a translation regression cannot be confused with an Angular one. Then run the full proof and update the docs.

## Critical Implementation Details

- **Order:** the "before" PDFs must exist outside the repo before any file changes. Run `rm -rf docs/pdf-fidelity/captured` before each capture, since Chrome does not overwrite.
- **`ng update` and peer ranges:** pass all packages in one command, otherwise `@angular/fire` 20 blocks Angular 21. Do not use `--force`. If npm still fails with ERESOLVE because of old lock entries, remove only the `@angular*`, `angular-eslint`, `@angular-eslint`, `@typescript-eslint`, `@schematics`, `typescript`, `zone.js`, `firebase`, `@firebase`, `rxfire` entries from the lock and run `npm install`. This is what worked in the scratch run. Never delete the whole lock: `pdfmake ^0.3.9` would move.
- **`ng update` needs a clean git tree.** Phase 1 ends with a commit.

## Phase 1: Reference PDFs and baseline

### Overview

Record what the app does before the first change.

### Changes Required:

#### 1. "Before" PDFs

**File**: outside the repo, `C:\Users\Michał\AppData\Roaming\Claude\side-session-notes\local_bc52a186-55b0-4a70-9686-d84f828a2a17\angular-upgrade-before-pdfs\`

**Intent**: Run `npm run test:capture` on unmodified code and keep all eight PDFs outside the repo for the comparison in Phase 4.

**Contract**: Eight files with the fixture ids as names, none with ` (1)`.

#### 2. Baseline gates

**Intent**: Run the CI gates once on the old version, so an existing failure is not blamed on the upgrade. Record the results in `change.md`.

### Success Criteria:

#### Automated Verification:

- Eight "before" PDFs exist outside the repo
- Baseline lint, type check, build and unit tests recorded

---

## Phase 2: Angular 21 and its dependencies

### Overview

All packages in the table except `@ngx-translate/*`, with the `ng update` migrations.

### Changes Required:

#### 1. Versions

**File**: `package.json`, `package-lock.json`

**Intent**: Move the packages with `ng update` (issue criterion), all in one command, without `--force`.

**Contract**: Versions from the table. Keep the current range style (`~` for the framework and CLI, `^` for CDK, Material and fire). `pdfmake` and `pdfkit` unchanged in the lock.

#### 2. Migration results

**File**: `src/app/app.config.ts`, `src/app/rating-scale/special-marks/special-marks.component.html`, others `ng update` touches

**Intent**: Accept the non-optional migrations, decline every optional one, and review each changed file. Add `provideZoneChangeDetection()` by hand if the migration did not.

**Contract**: `appConfig.providers` contains `provideZoneChangeDetection()`. `karma-capture.conf.js` and the `capture` configuration in `angular.json` still exist.

#### 3. Fixes for breaking changes

**Intent**: Fix only what the gates report. A spec changes only when the framework behaviour it relied on changed; the reason goes into the commit.

### Success Criteria:

#### Automated Verification:

- `rm -rf node_modules && npm ci` works without flags
- `npm ls` shows no invalid peer dependency and one `firebase` version
- `npm run lint`, `npx tsc --noEmit` and the unit tests pass
- Production, development and staging builds pass
- `pdfmake` is 0.3.9 and `pdfkit` 0.18.0 in the lock
- `provideZoneChangeDetection()` is in `app.config.ts`

---

## Phase 3: ngx-translate 18

### Overview

Move `@ngx-translate/core` and `@ngx-translate/http-loader` to 18.1.0. The text on every screen stays the same in both languages.

### Changes Required:

#### 1. Components

**File**: the `.ts` files that import `TranslateModule` (found with `grep -rl TranslateModule src`)

**Intent**: Replace `TranslateModule` with `TranslatePipe`. Replace `setDefaultLang` with `setFallbackLang` in `semestr-report.component.ts` and `header.component.ts`.

**Contract**: No `TranslateModule` left in `src/**/*.ts` and no template change. In `*-report.component.ts` only those lines change.

#### 2. Test helper and specs

**File**: `src/app/shared/testing/translate-testing.ts` and the 16 specs that use it, plus `student-roster.component.spec.ts`'s comment

**Intent**: v18 has no module to import, so the helper gives providers instead: `translateTestingProviders = [provideTranslateService()]`. Specs move it from `imports` to `providers`.

**Contract**: Missing keys still echo the key in specs, as they do today. Assertions stay as they are.

### Success Criteria:

#### Automated Verification:

- `npm ci` works without flags
- `npm run lint`, `npx tsc --noEmit`, unit tests and all three builds pass
- `grep -rn TranslateModule src --include=*.ts` finds nothing

---

## Phase 4: Proof that nothing changed

### Overview

PDF comparison, rules tests and e2e on the upgraded app.

### Changes Required:

#### 1. PDF comparison

**File**: `context/changes/angular-upgrade/plan.md`

**Intent**: Follow `docs/pdf-fidelity-check.md`: capture again, compare all eight pairs with the §6 checklist, use `cmp -l` as a supporting signal, and record the outcome under `## Progress` as §8 asks.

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

Make the living documents name the versions in use.

### Changes Required:

#### 1. Docs

**File**: `README.md`, `src/CLAUDE.md`, `context/foundation/infrastructure.md`, `context/foundation/prd.md`, `context/foundation/roadmap.md`, `context/foundation/test-plan.md`

**Intent**: Update every statement in these living documents that names the old Angular, TypeScript, `angular-eslint` or ngx-translate version or the old spec helper. Historical records (`health-check.md`, `stack-assessment.md`, `shape-notes.md`, `context/deployment/`, `context/archive/`) stay as they are.

**Contract**: `src/CLAUDE.md`: the Project line, the "Angular CLI is aligned" paragraph, the `translateTestingImports` paragraph, plus a short rule that `provideZoneChangeDetection()` must stay in `app.config.ts`. The roadmap's F-03 status is set by the 10x skills, not by hand.

### Success Criteria:

#### Automated Verification:

- No living document names Angular 20 or `TranslateModule` as current
- `npm run lint` passes

---

## Testing Strategy

### Unit Tests:

- The existing suite, unchanged assertions. Watch `fakeAsync` specs and `fixture.whenStable()` specs after the zone.js bump.

### Integration Tests:

- Rules tests and the four PDF download e2e tests.

### Manual Testing Steps:

1. After the last phase, `/task 93` step 6: `docs/local-browser-check.md` at 390, 820 and 1280 px in PL and EN. Sign-in, roster, templates, all four report forms, the language switch.
2. After the merge, on staging: sign-in, roster and templates with App Check enforced. This is not possible before the merge and goes into the PR body as not checked yet.

## Performance Considerations

None expected. Compare the initial bundle size before and after; a large jump is worth a look.

## Migration Notes

No data changes. Rollback is a revert of the PR.

## References

- Issue: https://github.com/michalskoczek/britannia-reports/issues/93
- Roadmap: `context/foundation/roadmap.md` F-03
- PDF check: `docs/pdf-fidelity-check.md`
- ngx-translate 18 guide: https://ngx-translate.org/getting-started/migration-guide/

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Reference PDFs and baseline

#### Automated

- [x] 1.1 Eight "before" PDFs exist outside the repo — 72b408a
- [x] 1.2 Baseline lint, type check, build and unit tests recorded — 72b408a

### Phase 2: Angular 21 and its dependencies

#### Automated

- [x] 2.1 `rm -rf node_modules && npm ci` works without flags — c325d05
- [x] 2.2 `npm ls` shows no invalid peer dependency and one `firebase` version — c325d05
- [x] 2.3 `npm run lint`, `npx tsc --noEmit` and the unit tests pass — c325d05
- [x] 2.4 Production, development and staging builds pass — c325d05
- [x] 2.5 `pdfmake` is 0.3.9 and `pdfkit` 0.18.0 in the lock — c325d05
- [x] 2.6 `provideZoneChangeDetection()` is in `app.config.ts` — c325d05

### Phase 3: ngx-translate 18

#### Automated

- [x] 3.1 `npm ci` works without flags — 30c6acf
- [x] 3.2 `npm run lint`, `npx tsc --noEmit`, unit tests and all three builds pass — 30c6acf
- [x] 3.3 `grep -rn TranslateModule src --include=*.ts` finds nothing — 30c6acf

### Phase 4: Proof that nothing changed

#### Automated

- [x] 4.1 `npm run test:rules` passes — f488c2d
- [x] 4.2 The e2e suite passes on emulators — f488c2d

#### Manual

- [x] 4.3 All eight PDF pairs compared with the §6 checklist, no visible differences — f488c2d

### Phase 5: Documentation

#### Automated

- [x] 5.1 No living document names Angular 20 or `TranslateModule` as current — 8a2895c
- [x] 5.2 `npm run lint` passes — 8a2895c

### PDF fidelity check

- Date: 2026-12-03
- Report types compared: all four, both fixtures each (eight pairs, nine pages)
- Before: captured at c6c99eb on Angular 20.3.26, same machine; the `semestr` pair also against the committed references
- After: captured at 257c7e3 on Angular 21.2.27 and ngx-translate 18.1.0
- Bytes: every pair has the same size; before and after differ only in the `CreationDate` value and the trailer `/ID`
- Rendered at the same width with the Windows PDF renderer: before and after are pixel-identical on all nine pages
- Verdict: no visible differences (checked by the agent against §6, confirmed by the user on 2026-12-03)
