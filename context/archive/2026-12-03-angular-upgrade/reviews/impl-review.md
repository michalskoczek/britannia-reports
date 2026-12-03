<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Angular 21 Upgrade

- **Plan**: context/changes/angular-upgrade/plan.md
- **Scope**: Phases 1-5 of 5 (`c6c99eb..9f6c30c`)
- **Date**: 2026-12-03
- **Verdict**: APPROVED
- **Findings**: 0 critical, 1 warning, 4 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | PASS |
| Safety & Quality | WARNING |
| Architecture | PASS |
| Pattern Consistency | PASS |
| Success Criteria | WARNING |

## Success criteria, run again for this review

| Check | Result |
|---|---|
| `npm ci` without flags | pass |
| `npm ls` | no invalid peer dependency, one `firebase` (12.19.0) |
| `pdfmake` / `pdfkit` in the lock | 0.3.9 / 0.18.0 |
| `npm run lint`, `npx tsc --noEmit` | pass |
| Development, staging and production builds | pass; initial total 4.22 MB (1.13 MB transfer) in staging and production |
| Unit tests | 267 of 267 |
| Hook tests | 7 of 7 |
| `npm run test:rules` | 36 of 36 |
| `TranslateModule` in `src/**/*.ts` | none |
| E2e | **not run again**: port 8080 was held by the Firestore emulator left over from `test:rules`, and stopping it was denied. Phase 4 recorded 4 of 4; no code or config file has changed since 30c6acf |
| PDF comparison (manual 4.3) | not repeated; the record in `plan.md` is from 257c7e3, and no code changed since |

## Findings

### F1 — App Check with the new SDK has not run anywhere yet

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/app/app.config.ts (`provideAppCheck`)
- **Detail**: E2e and local development run on emulators, which skip App Check. The upgrade moves the runtime `firebase` from 11.10 to 12.19. The review found no defect in the code. The plan already defers this check to staging.
- **Fix**: State it as unchecked in the PR body. After the merge, check sign-in, the roster and templates on staging, before any release to production.
- **Decision**: PENDING (goes into the PR body)

### F2 — A failed translation file is remembered as empty

- **Severity**: 🔍 OBSERVATION
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/app/app.config.ts (`provideTranslateHttpLoader`)
- **Detail**: The ngx-translate 18 loader answers a failed request with `{}`. According to the safety review, the core then treats the language as loaded and does not request it again until the page is reloaded, and version 17 did not retry either. `change.md` records that the app keeps the default.
- **Fix**: Keep the default in this change. Consider `failOnError: true` in a separate one.
  - Strength: Keeps the upgrade free of behaviour decisions.
  - Tradeoff: A network error on the first load still needs a page reload.
  - Confidence: MED — the loader source was read; the retry behaviour was not run.
  - Blind spot: No test covers a failed translation request.
- **Decision**: PENDING

### F3 — The special-marks conversion also made its options render

- **Severity**: 🔍 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/app/rating-scale/special-marks/special-marks.component.html
- **Detail**: The old component imported `NgIf` but not `NgFor`, so its `*ngFor` options could not render. With `@for` they would. Nothing mounts this component, so teachers see no difference, but `change.md` does not say it.
- **Fix**: Add one line to the phase 2 notes in `change.md`.
- **Decision**: FIXED

### F4 — The empty `Temporal.Instant` type accepts almost any value

- **Severity**: 🔍 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/temporal.d.ts:8
- **Detail**: With an empty interface, `Timestamp.fromInstant('x')` would pass the type check. The app does not use that API.
- **Fix**: Add `readonly epochNanoseconds: bigint;` to the interface and remove the `eslint-disable` line.
- **Decision**: FIXED (lint, type check, three builds and 267 unit tests pass after the fix)

### F5 — Older false statements in living documents

- **Severity**: 🔍 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: README.md (Tests), src/CLAUDE.md (Folder map, ESLint paragraph), context/foundation/test-plan.md §5
- **Detail**: They predate this branch. Three places say there is no CI, although `.github/workflows/ci.yml` exists. `src/CLAUDE.md` says the rating-scale components are reused by the reports, but no report imports them.
- **Fix**: Correct them in a separate documentation change, not in this one.
- **Decision**: PENDING
