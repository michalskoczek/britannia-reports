---
change_id: remove-standalone-flag
title: Remove standalone: true from component decorators
status: archived
created: 2026-12-21
updated: 2026-12-21
archived_at: 2026-12-21T09:42:16Z
---

## Notes

Drop `standalone: true` from every component decorator (the default since Angular 20; the official
Angular best practices say not to write it) and drop the pending-clean-up sentence in `src/CLAUDE.md`.

Issue: https://github.com/michalskoczek/britannia-reports/issues/125 (not a roadmap slice, no PRD
requirement, no mockups).

Acceptance criteria (from the issue):

- [ ] `grep -rn "standalone: true" src` finds nothing
- [ ] Lint, types, build and unit tests are green
- [ ] The generated PDFs are unchanged: the four `*-report.component.ts` files change only in their
      decorator, so the PDF document definition and its inputs are not touched (state this in the PR;
      no capture run needed)

Guardrail: touches `*-report.component.ts` decorators only.

Scope note 2026-12-21: the issue counted 16 files; on `develop` at `b739bf0` the grep lists 14
(13 components and one test host component in `input-text.component.spec.ts`). The two missing ones
lost the flag in earlier slices.

Plan approved 2026-12-21.

After the last phase continue with `/task 125` from step 5.
