---
change_id: angular-upgrade
title: Upgrade Angular and its dependencies to the newest Angular 21
status: archived
created: 2026-12-03
updated: 2026-12-03
archived_at: 2026-12-03T12:31:10Z
---

## Notes

The app runs on the newest Angular 21 and matching dependencies before the redesign starts; teachers see no difference.

Issue: https://github.com/michalskoczek/britannia-reports/issues/93. Roadmap: F-03 (MS-01). Branch: `chore/93-angular-upgrade`.

### Acceptance criteria (from the issue)

- [x] All Angular packages (core, CLI, build, CDK, Material, moment adapter) are on the newest 21.x release, upgraded with `ng update`
- [x] Packages Angular depends on are on matching versions: TypeScript, zone.js, `@angular/fire`, `firebase`, `angular-eslint`, `typescript-eslint`, `@ngx-translate/*`
- [x] `npm ci` works without `--force` or `--legacy-peer-deps`
- [x] Node in CI and in the deploy workflows meets the Angular 21 requirement
- [x] Lint, type check, build, unit tests, rules tests and e2e are green
- [x] The PDFs of all four report types are visually identical to the ones before the upgrade
- [x] Sign-in, the roster and templates work on staging with App Check enforced
- [x] Docs that name the Angular version are updated (`README.md`, `src/CLAUDE.md`)

### State

- Plan approved 2026-12-03.
- After the last phase continue with `/task 93` from step 5.
- ngx-translate 18.1.0, zone.js 0.16.x and the non-optional control-flow migration were chosen by the user at planning.

### Baseline on Angular 20.3.26 (2026-12-03, before any change)

Machine: Windows 11, Node 22.22.3, npm 11.11.1, Chrome 158, locale `pl-PL`.

| Gate | Result |
| --- | --- |
| `npm run lint` | pass |
| `npx tsc --noEmit` | pass |
| Production, development and staging builds | pass; initial total 4.02 MB (1.07 MB transfer) in production and staging, 10.69 MB in development |
| Unit tests (`ChromeHeadless`) | 267 of 267 pass |
| Deploy-guard hook tests | 7 of 7 pass |
| `npm run test:rules` | 36 of 36 pass |
| E2e on emulators (`test/e2e/run-ci.sh`) | 4 of 4 pass |

Existing production build warnings, not caused by the upgrade: five component SCSS files over the 2 kB budget (`teddy-eddie-table`, `semestr-report`, `cambridge-path-table`, `year-report`, `tab-group`) and four "is not ESM" warnings (`moment`, `moment/locale/pl`, `pdfmake`, `vfs_fonts`).

"Before" PDFs: eight files in `C:\Users\Michał\AppData\Roaming\Claude\side-session-notes\local_bc52a186-55b0-4a70-9686-d84f828a2a17\angular-upgrade-before-pdfs\`, captured with `npm run test:capture` at c6c99eb. Phase 4 compares against them. The same files are still in the gitignored `docs/pdf-fidelity/captured/`, so that directory must be emptied before the next capture.

On Windows, `emulators:exec` leaves the Firestore emulator (port 8080) running, and `run-ci.sh` also leaves `ng serve` (port 4200). Stop both before the next run and before `npm ci`.

### Phase 2 notes (2026-12-03)

- `ng update` put `provideZoneChangeDetection()` in `main.ts`. It was moved to `app.config.ts`, as the plan requires; `main.ts` is unchanged.
- The control-flow migration skipped `special-marks.component.html`: neither the app nor any spec imports `RatingScaleComponent` or `SpecialMarksComponent`. `angular-eslint` 21 rejects `*ngIf`/`*ngFor`, so the template was converted by hand. The old component imported `NgIf` but not `NgFor`, so its select options could not render; with `@for` they would. Nothing mounts the component, so teachers see no difference.
- `firebase` 12.19 types use `Temporal.Instant`, which TypeScript 5.9 does not have, and `@angular/fire` 21 requires `firebase ^12.18`. `src/temporal.d.ts` declares the type; `skipLibCheck` was not turned on.
- Sass moved from 1.90.0 to 1.97.3. In `angular.json` the obsolete `mixed-decls` entry was replaced with `if-function` (Bootstrap's own sources). Compiled with both versions, all 30 stylesheets, Bootstrap included, give identical CSS.
- The migration removed `lib` from `tsconfig.json`; the default for the `ES2022` target covers it.
- Plan step 2.1: the project denies `rm -rf` to the agent. Plain `npm ci` was run, which deletes `node_modules` itself.
- Results: lint and `tsc` pass, 267 of 267 unit tests, 7 of 7 hook tests, three builds, e2e 4 of 4. No spec changed. Initial total is 4.21 MB (1.12 MB transfer), up from 4.02 MB (1.07 MB).
- `npm audit`: 35 findings instead of 61; production dependencies 6 instead of 16.

### Phase 3 notes (2026-12-03)

- `@ngx-translate/core` and `@ngx-translate/http-loader` are at 18.1.0. No other package moved in the lock.
- `TranslateModule` became `TranslatePipe` in the components; the spec helper is now `translateTestingProviders`, spread into `providers`. No assertion changed.
- `TeddyEddieFormComponent` imports no pipe: its template never used one, and the build reported NG8113 once the module no longer hid that.
- v18 HTTP loader: a missing translation file is now logged and replaced with an empty bundle instead of failing the load. The app keeps that default.
- Results: `npm ci`, lint and `tsc` pass, 267 of 267 unit tests, three builds. Initial total is 4.22 MB (1.13 MB transfer).
- Browser check on emulators, at the pane's own width: all four report forms and the roster, PL and EN and back. No raw keys, no mixed languages, no console errors after sign-in. The three widths are checked in `/task 93` step 6.

### Phase 4 notes (2026-12-03)

- `npm run test:rules`: 36 of 36 pass. E2e on emulators (`test/e2e/run-ci.sh`, empty seed): 4 of 4 pass.
- PDF comparison: no visible differences in any of the eight pairs. The record is at the end of `plan.md`.
- The old captures were moved out of `docs/pdf-fidelity/captured/` instead of deleted, because the project denies `rm -rf` to the agent. The listing after the capture had eight new files and no ` (1)`.
- No source file changed in this phase.

### Phase 5 notes (2026-12-03)

- Updated: `README.md`, `src/CLAUDE.md`, and `infrastructure.md`, `prd.md`, `roadmap.md`, `test-plan.md` in `context/foundation/`.
- `src/CLAUDE.md` now has the rule that `provideZoneChangeDetection()` must stay in `app.config.ts`. Beyond the plan's list, its "Global providers" paragraph was corrected too, because it named ngx-translate 17 and `TranslateModule`.
- `infrastructure.md` still names `@angular/fire@20` in two dated history entries (F-01); both say that it was the version then.
- Results: lint passes. No source file changed in this phase.

### Checks and review before the PR (2026-12-03)

- The `pr-reviewer` agent found a regression that phase 3 missed: ngx-translate 18 shows raw keys (`auth.signInTitle`) until `pl.json` arrives; 17 showed nothing. Reproduced with the file delayed by 3 s. Fixed with `src/app/blank-until-loaded.handler.ts` and a spec. So "No raw keys" in the phase 3 notes held only after the file had loaded.
- If `pl.json` fails to load, the keys are still shown until a page reload. Left open, see F2 in `reviews/impl-review.md`.
- Default browser support moved with `@angular/build` 21, as the review agent read it from the installed helper: Chrome/Edge 107 to 111, Firefox 104 to 112, Safari/iOS 16.0 to 16.4.
- After the fix: lint, `tsc`, production build (4.22 MB), 269 of 269 unit tests, e2e 4 of 4. `test:rules` was last run in the implementation review (36 of 36); rules have not changed.
- Browser check on emulators at 390, 820 and 1280 px, PL and EN: all four forms, roster, templates, sign-out. No raw keys, no mixed languages, no console errors.
- Header problems seen while signed in: at 820 px the title and the account buttons overlap; at 390 px the page scrolls sideways. This branch changes no header markup or styles. Not compared side by side with Angular 20.

### Staging (2026-12-03, after the merge)

- The deploy of 3ffe51d passed and the site serves the new build. The sign-in screen works in PL and EN with a clean console (checked by the agent).
- Sign-in, the roster and templates with App Check enforced: confirmed by the user.
