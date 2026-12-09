---
change_id: angular-22-upgrade
title: Upgrade Angular and its dependencies to the newest Angular 22
status: archived
created: 2026-12-09
updated: 2026-12-09
archived_at: 2026-12-09T10:38:55Z
---

## Notes

The app runs on the newest Angular 22 and matching dependencies before the remaining report forms
are built (F-04 in `context/foundation/roadmap.md`).

Issue: https://github.com/michalskoczek/britannia-reports/issues/114

Acceptance criteria (from the issue):

- [ ] All Angular packages (core, CLI, build, CDK, Material, moment adapter) are on the newest 22.x release, upgraded with `ng update`
- [ ] Packages Angular depends on are on matching versions: TypeScript 6.0, zone.js, `@angular/fire` 22, `firebase`, `angular-eslint`, `typescript-eslint`, `@ngx-translate/*`
- [ ] `npm ci` works without `--force` or `--legacy-peer-deps`
- [ ] Node in CI, in the deploy workflows and in the docs meets the Angular 22 requirement
- [ ] Lint, type check, build, unit tests, rules tests and e2e are green
- [ ] The PDFs of all four report types are visually identical to the ones before the upgrade
- [ ] Sign-in, the roster, the semester report and templates work on staging with App Check enforced
- [ ] Docs that name the Angular version are updated (`README.md`, `src/CLAUDE.md`, the baseline in `context/foundation/roadmap.md`)

Guardrail: PDF fidelity check (output must not change). Reference PDFs are captured before the first upgrade step.

Plan approved 2026-12-09. Amended the same day during Phase 2: every component moves to `OnPush`
in a new Phase 3 (angular-eslint 22 rejects the `Eager` the migration adds); the later phases
move up by one.

## Baseline before the upgrade (Phase 1, 2026-12-09)

On unmodified code: Angular 21.2.27, Node 22.22.3, Windows, `pl-PL` locale.

- "Before" PDFs: `npm run test:capture`, headed Chrome 158, 8 of 8 rendered. Copied outside the repo to
  `side-session-notes/local_f6fff097-b328-4a5e-841f-527b4f3bcf32/angular-22-before-pdfs/`. Sizes in bytes:
  cambridge-maximal 47356, cambridge-minimal 43229, semestr-maximal 47850, semestr-minimal 43865,
  teddy-eddie-maximal 76420, teddy-eddie-minimal 73160, year-maximal 67902, year-minimal 64639.
- `npm run lint`: pass.
- `npx tsc --noEmit` (root, app, spec): pass.
- `npm run build` (production): pass. Initial total 4.33 MB raw, 1.14 MB estimated transfer
  (main 3.88 MB / 1.08 MB, styles 332.43 kB / 30.92 kB, polyfills 35.88 kB / 11.64 kB).
  Warnings already present: 12 component style budgets over 2 kB, and non-ESM `moment`,
  `moment/locale/pl`, `pdfmake/build/pdfmake`, `pdfmake/build/vfs_fonts`.
- Development and staging builds: pass.
- Unit tests (`npm test -- --watch=false --browsers=ChromeHeadless`): 486 of 486 pass.

After the last phase continue with `/task 114` from step 5.
