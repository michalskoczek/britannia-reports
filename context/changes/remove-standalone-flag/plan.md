# Remove `standalone: true` from component decorators Implementation Plan

## Overview

Drop the redundant `standalone: true` property from every `@Component` decorator in `src/`, and drop
the `src/CLAUDE.md` sentence that tracks this pending clean-up. Standalone is the default since
Angular 20 and the official Angular best practices say not to write it, so after this change the code
base uses one style. Issue #125.

## Current State Analysis

`grep -rn "standalone: true" src` on `develop` (`b739bf0`) lists 14 hits, each on its own line
directly inside a `@Component({ ... })` literal:

- `src/app/app.component.ts:12`
- `src/app/auth/sign-in/sign-in.component.ts:49`
- `src/app/cambridge-report/cambridge-report.component.ts:192`
- `src/app/rating-scale/rating-scale.component.ts:11`
- `src/app/rating-scale/special-marks/special-marks.component.ts:18`
- `src/app/semestr-report/semestr-report.component.ts:172`
- `src/app/shared/components/form/input-text/input-text.component.spec.ts:41` (a test host component)
- `src/app/shell/shell.component.ts:49`
- `src/app/students/student-form/student-form.component.ts:70`
- `src/app/students/student-picker/student-picker.component.ts:68`
- `src/app/teddy-eddie-report/teddy-eddie-report.component.ts:86`
- `src/app/templates/confirm-dialog/confirm-dialog.component.ts:61`
- `src/app/templates/template-panel/template-panel.component.ts:66`
- `src/app/year-report/year-report.component.ts:118`

The issue counted 16; two components lost the flag in later slices, so 14 remain. No `standalone:
false` exists anywhere, and there are no NgModules, so removing the property changes nothing at
compile time or run time.

`src/CLAUDE.md:53` ends with: "Until #125 lands, 16 older components still carry it: when you copy
one of them, drop the flag in the copy."

## Desired End State

- `grep -rn "standalone: true" src` finds nothing.
- The diff of every touched `.ts` file is exactly one deleted line (`standalone: true,`).
- The `src/CLAUDE.md` paragraph keeps "do not write `standalone: true` in new decorators" and loses
  only the "Until #125 lands…" sentence.
- Lint, `npx tsc --noEmit`, build and unit tests are green.

### Key Discoveries:

- All 14 hits are single lines `  standalone: true,` (verified by grep), so a line deletion is safe.
- The spec hit is a test host `@Component` inside `input-text.component.spec.ts`; the acceptance grep
  covers all of `src`, so it changes too. Only its decorator line changes; no test, assertion or
  setup changes.
- The four `*-report.component.ts` files lose only the decorator line, so the pdfmake definition
  builders and their inputs are untouched (the issue's PDF guardrail; no capture run needed).

## What We're NOT Doing

- No other edits in the touched files (formatting, imports, `changeDetection`, etc.).
- No clean-up from #130 (unused keys, styles, dead code).
- No roadmap entry: this is not a roadmap slice.
- No change to `docs/architecture.md` (no box moves; its "standalone Angular app" sentence stays true).
- No PDF capture run (the issue says so).

## Implementation Approach

One phase: delete the 14 lines, edit the one `src/CLAUDE.md` sentence, run the gates, then the
browser check of `/task` step 6 (the app starts, signs in on emulators, the four report pages and
the shell render at three widths in PL and EN, with no new console errors).

## Phase 1: Drop the flag and the clean-up sentence

### Overview

Mechanical removal plus the one documentation sentence.

### Changes Required:

#### 1. Component decorators

**File**: the 14 files listed under Current State Analysis

**Intent**: remove the redundant default so the code base matches the best practices.

**Contract**: each file loses exactly the `standalone: true,` line inside its `@Component` literal;
nothing else in the file changes.

#### 2. Project conventions

**File**: `src/CLAUDE.md`

**Intent**: the pending clean-up is done, so the reminder goes.

**Contract**: in the "Standalone-only." paragraph (line 53) delete the last sentence ("Until #125
lands, 16 older components still carry it: …"); the rest of the paragraph stays word for word.

### Success Criteria:

#### Automated Verification:

- `grep -rn "standalone: true" src` finds nothing
- `git diff --stat origin/develop -- src/app` shows 14 files, one deletion each, no insertions
- Lint passes: `npm run lint`
- Types pass: `npx tsc --noEmit`
- Build passes: `npm run build`
- Unit tests pass: `npm test -- --watch=false --browsers=ChromeHeadless`

#### Manual Verification:

- The app starts on emulators and the four report pages, the shell and the rating scale render as
  before (built-in browser, 390/820/1280 px, PL and EN, no new console errors)

**Implementation Note**: after the automated checks pass, pause for the owner's manual confirmation.

## Testing Strategy

### Unit Tests:

- No new tests: no logic changes. The existing suite, including the edited `input-text` spec, must
  pass unchanged.

### Manual Testing Steps:

1. Sign in on emulators per `docs/local-browser-check.md`.
2. Open each of the four reports and the rating scale; confirm they render and the PDF preview column
   appears from 1024 px.
3. Repeat at 390, 820 and 1280 px, in Polish and English; read the console.

## References

- Issue: https://github.com/michalskoczek/britannia-reports/issues/125
- Convention: `src/CLAUDE.md:53`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Drop the flag and the clean-up sentence

#### Automated

- [x] 1.1 `grep -rn "standalone: true" src` finds nothing — 503494c
- [x] 1.2 `git diff --stat origin/develop -- src/app` shows 14 files, one deletion each, no insertions — 503494c
- [x] 1.3 Lint passes: `npm run lint` — 503494c
- [x] 1.4 Types pass: `npx tsc --noEmit` — 503494c
- [x] 1.5 Build passes: `npm run build` — 503494c
- [x] 1.6 Unit tests pass: `npm test -- --watch=false --browsers=ChromeHeadless` — 503494c

#### Manual

- [x] 1.7 The app starts on emulators and the four report pages, the shell and the rating scale render as before — 503494c
