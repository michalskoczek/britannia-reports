---
change_id: angular-upgrade
title: Upgrade Angular and its dependencies to the newest Angular 21
status: planned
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
