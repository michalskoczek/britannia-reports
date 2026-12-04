# Review fixes queued for the PR (impl-review 2026-12-04)

Add a "Beyond the plan" section to the PR description for `/task 81`:

- **F5** — `src/app/app.config.ts`: `withRouterConfig({ canceledNavigationResolution: 'computed' })` is global; it keeps the address right when the teacher stays on a report after the browser Back button (manual check 3.5). `semestr-report.component.html`: `field-half` → `field-name` (template class only; no `.ts`, PDF unchanged).
- **F6** — `_breakpoints.scss`: `$tablet` 768 → 640 px, `$desktop` 1200 → 1024 px (`breakpoint-desktop` now `>= 1024`). Screens this branch did not otherwise touch (e.g. `button.component.scss`, report `form-row`, Teddy Eddie layouts) switch at the new widths; check them on staging.
