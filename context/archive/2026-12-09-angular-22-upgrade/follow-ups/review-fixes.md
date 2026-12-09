# Review follow-ups: angular-22-upgrade

From `reviews/impl-review.md` (2026-12-09). Both go into the PR body.

- **F2** — `ng update` (Phase 2, 90af81e) reformatted files beyond the decorators: wrapping and
  indentation in `semestr-report.component.ts` and `year-report.component.ts` (including lines inside
  the year-end `pdfmake` definition), `app.component.ts`, `app.config.ts`, `tsconfig.app.json`,
  `tsconfig.spec.json`, `unsaved-report.guard.spec.ts`. Formatting only; the Phase 5 PDF check shows
  all eight PDFs byte-identical apart from `CreationDate` and `/ID`.
- **F4** — the Phase 2 contract says "`~` for framework packages", but `@angular/core`, `common`,
  `compiler` and `compiler-cli` were already `^` before the change; no package changed range style.
