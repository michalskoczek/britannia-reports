---
change_id: angular-22-upgrade
title: Upgrade Angular and its dependencies to the newest Angular 22
status: planned
created: 2026-12-09
updated: 2026-12-09
archived_at: null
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

Plan approved 2026-12-09.

After the last phase continue with `/task 114` from step 5.
