---
change_id: angular-upgrade
title: Upgrade Angular and its dependencies to the newest Angular 21
status: implementing
created: 2026-12-03
updated: 2026-12-03
archived_at: null
---

## Notes

The app runs on the newest Angular 21 and matching dependencies before the redesign starts; teachers see no difference.

Issue: https://github.com/michalskoczek/britannia-reports/issues/93. Roadmap: F-03 (MS-01). Branch: `chore/93-angular-upgrade`.

### Acceptance criteria (from the issue)

- [ ] All Angular packages (core, CLI, build, CDK, Material, moment adapter) are on the newest 21.x release, upgraded with `ng update`
- [ ] Packages Angular depends on are on matching versions: TypeScript, zone.js, `@angular/fire`, `firebase`, `angular-eslint`, `typescript-eslint`, `@ngx-translate/*`
- [ ] `npm ci` works without `--force` or `--legacy-peer-deps`
- [ ] Node in CI and in the deploy workflows meets the Angular 21 requirement
- [ ] Lint, type check, build, unit tests, rules tests and e2e are green
- [ ] The PDFs of all four report types are visually identical to the ones before the upgrade
- [ ] Sign-in, the roster and templates work on staging with App Check enforced
- [ ] Docs that name the Angular version are updated (`README.md`, `src/CLAUDE.md`)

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
