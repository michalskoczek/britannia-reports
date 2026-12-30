# Performance Check Implementation Plan

## Overview

Measure on staging how the app behaves for one teacher with about 100 students and 100 templates, and with Cambridge CSV groups of 30 and 100 students. The result is `docs/performance-check.md` with numbers and verdicts, plus an issue for every target not met. No app code changes.

## Current State Analysis

- Both lists load with one `getDocs` of the whole collection (`students.gateway.ts`, `templates.gateway.ts`) and are cached in memory until a reload. The report page loads the roster and the templates, so opening it reads about 200 documents.
- Every load also reads one allowlist document (`allowlist.gateway.ts`), and the rules call `exists()` on the allowlist (`firestore.rules`, `isAllowlisted`).
- Staging serves the build of PR #180 (`main-EFTBNZ3G.js`: 4.03 MB raw, 1.11 MB compressed). Later commits on `develop` touch only `context/`, which does not deploy.
- `test/e2e/` covers the flows to be timed, but its fixtures work only with the emulators, and its helpers read a stored emulator session.
- `gcloud` is not installed on the owner's machine. Nothing in the repo measures performance today.

## Desired End State

`docs/performance-check.md` answers, for desktop and phone, whether each target is met. The seed, measurement and clean-up can be repeated from that document alone. Staging holds no `PERF-` data.

### Targets (confirmed by the owner, 2026-12-28)

| # | What | Target | How it is measured |
|---|---|---|---|
| T1 | Student roster (100) and template list (100) after opening the page | under 2 s | Navigation start to the 100th row on screen, with the app already in the browser cache. A first visit with an empty HTTP cache is recorded without a verdict |
| T2 | Search and filters on both lists | up to 200 ms | Slowest interaction, key or click to the next paint (Event Timing, the INP definition) |
| T3 | Saving a student or a template | under 1 s | Click to the success message |
| T4 | Applying a template to a report form | under 1 s | Click on the option to the filled field |
| T5 | One student's PDF | under 2 s | Click to the browser's download event, for all four report types |
| T6 | Group PDFs, 30 and 100 students | total time recorded; on the phone no block longer than 1 s | Click to the "Pobierz ZIP" button; the longest main-thread task during the run |
| T7 | Typing with the live PDF preview open | up to 200 ms | Slowest key to the next paint (Event Timing) |

### Key Discoveries

- `PREVIEW_DEBOUNCE_MS` is 500 ms (`pdf-preview.component.ts`): steady fast typing never meets a render. T7 must type in bursts with pauses longer than 500 ms, or it measures nothing.
- The live preview exists only from 1024 px. T7 therefore has a verdict on desktop only; on the phone, typing without the preview and the time of the "Podgląd PDF" button are recorded.
- `renderPdfs` renders one PDF at a time and yields between files (`group-pdf-renderer.ts`), so the longest block is roughly one PDF.
- Template ids are the lowercased name, prefixed with the kind outside the semester report (`TemplatesService.templateId`). Seeded documents must follow this scheme, or an edit in the app writes a second copy.
- A CSV group is never stored, so it needs no seed and no clean-up.
- Google refuses sign-in in a browser started by Playwright, and App Check may reject one. The spec therefore attaches to a normal Chrome that the owner has signed in to.

## What We're NOT Doing

- No optimisation and no app change, however small the slow spot. Each one becomes an issue.
- No new dependency (owner decision 2026-12-28). Lighthouse runs through `npx` at a pinned version.
- No CI gate, no dead-code removal (#130), no change to rules or PDF output.
- No measurement on production.

## Implementation Approach

Plain Node scripts call the Firestore REST API with the built-in `fetch`: `Bearer owner` on the emulators, a short-lived `gcloud auth print-access-token` on staging. IAM access skips the security rules and App Check, which is why no key file is needed. A Playwright spec with its own config attaches to Chrome over the DevTools protocol, runs each scenario 5 times and reports the median and the slowest run. The verdict uses the median for times, and the slowest interaction for T2, T6 and T7.

Phone means Chrome's emulation at 390 × 844 with touch, Slow 4G (150 ms, 1.6 Mbps) and a 4x slower processor: Lighthouse's mobile profile (owner decision). It is not a real phone, and the document says so.

## Critical Implementation Details

- **Target guard**: the scripts know exactly two targets, `emulator` and `staging`, from a fixed table. There is no project parameter. The measurement spec accepts only `http://localhost:4200` and `https://britannia-reports-staging.web.app`. The emulators use the project id `britannia-reports`, so the `emulator` entry must allow only `localhost` as its host.
- **What clean-up may delete**: each run has an id, and every name starts with `PERF-<run id> `, including records the measurement saves through the app. Clean-up deletes only documents of that one account whose stored name has that exact prefix. Without `--confirm` it only lists them. The run id, uid and earlier document counts are kept in a gitignored file.
- **Account address**: passed as an environment variable at run time. It never enters the repo, the document or the PR.
- **Lighthouse and the session**: Lighthouse clears site storage by default, which would sign the account out. It needs `--disable-storage-reset`; for the first-visit number only the HTTP cache is cleared.
- **Reads quota**: staging has 50,000 free reads a day. One pass costs an estimated 15,000 to 20,000, so at most two full passes a day.

## Phase 1: Seed and clean-up scripts

### Overview

Fictional data goes in and comes out exactly, proven on the emulators.

### Changes Required:

#### 1. Shared library

**File**: `test/perf/lib/` (`targets.mjs`, `firestore-rest.mjs`, `perf-data.mjs`)

**Intent**: Hold the target guard, the REST calls and the pure data builders in one place, so the two scripts stay thin and the builders can be tested without a network.

**Contract**: 100 students with varied classes and both sexes, and 100 templates, 25 of each kind, in the shapes of `StudentDocument` and `ReportTemplateDocument` (`schemaVersion` 1, `createdAt`). Field values come from the app's own option lists, so an applied template fills every field. Also builds CSV text for 30 and 100 students in the columns `read-cambridge-csv.ts` reads.

#### 2. Scripts

**File**: `test/perf/seed.mjs`, `test/perf/cleanup.mjs`, `package.json`, `.gitignore`

**Intent**: Seed one account and remove exactly that run's documents.

**Contract**: `npm run perf:seed -- --target <emulator|staging>` finds the uid from the address, prints target, account and counts, and refuses if `PERF-` documents already exist. On staging both scripts write only with `--confirm`. `npm run perf:cleanup` afterwards checks that no document of the run is left and that the other documents' count equals the count before the seed. Outputs go to the gitignored `test/perf/.output/`.

#### 3. Tests

**File**: `test/perf/perf-tools.test.mjs`

**Intent**: Pin the parts where a mistake would cost real data.

**Contract**: Unknown and production targets are refused; the clean-up filter keeps documents without the exact run prefix, including another run's; template ids match the service's scheme; names respect the 80 and 60 character limits. Run with `node --test` as `npm run perf:test`.

### Success Criteria:

#### Automated Verification:

- Tool tests pass: `npm run perf:test`
- Lint and types pass: `npm run lint`, `npx tsc --noEmit`
- On the emulators, a seed writes 100 students and 100 templates, and a clean-up leaves a hand-made student and template untouched

#### Manual Verification:

- The seeded lists look right in the local app, and a seeded template of each kind fills its report

---

## Phase 2: Measurement spec

### Overview

One command measures T1 to T7 and writes the results; it is rehearsed on the emulators.

### Changes Required:

#### 1. Playwright config and spec

**File**: `test/perf/playwright.config.ts`, `test/perf/performance.spec.ts`, `test/perf/lib/` helpers, `package.json`

**Intent**: Time every target for both device profiles against an already signed-in Chrome.

**Contract**: `npm run perf:measure` attaches over the DevTools protocol, applies the profile through a CDP session and fails with a clear message when Chrome is not reachable, not signed in, or the lists do not hold the seeded data. Locators follow the e2e rules, with no `waitForTimeout`; typing pauses use the keyboard delay. Records saved through the app carry the run prefix. Results (all runs, median, slowest) go to `test/perf/.output/` as JSON and a Markdown table. The separate config keeps the spec out of `npm run e2e` and CI.

#### 2. INP and the group review

**File**: same spec

**Intent**: Lighthouse cannot click, so it gives no INP, and the CSV group has no address of its own to load.

**Contract**: INP for the roster, the report with the preview and the group review comes from Event Timing in the spec, the same browser data INP is defined on. For the group review, LCP is that of the report page it opens in, and the time from choosing the file to the group on screen is recorded beside it.

### Success Criteria:

#### Automated Verification:

- A full rehearsal on the emulators finishes for both profiles and yields a value for every target
- `npx playwright test --list` shows no spec from `test/perf`
- Lint and types pass: `npm run lint`, `npx tsc --noEmit`

#### Manual Verification:

- The owner reads the rehearsal table and agrees it answers the questions in the issue

---

## Phase 3: Measurement on staging

### Overview

The real run. The owner is present for the sign-ins and gives the go-ahead before the first write.

### Changes Required:

#### 1. Preparation

**Intent**: Get access without the agent handling a password or key.

**Contract**: The owner installs Google Cloud CLI, runs `gcloud auth login`, names the test account and makes sure it is on the staging allowlist. Chrome starts with a separate profile folder outside the repo and a local debugging port; the owner signs in to staging there. If App Check still refuses, stop and ask the owner about a staging debug token.

#### 2. Run

**Intent**: Seed, measure and record on one unchanged build.

**Contract**: After the owner's explicit yes, seed staging. Run `perf:measure` for both profiles, then Lighthouse (desktop and mobile) on the roster and on the report page with the preview open. Record the bundle name before and after; if a deploy changed it, repeat the run. Bundle size is recorded raw and compressed.

#### 3. Firestore reads

**Intent**: Record what one page load costs.

**Contract**: Load the roster, the templates page and the report page 10 times each in separate quiet windows. The owner reads the usage from the Firebase console, and the document compares it with the expected count from the code.

### Success Criteria:

#### Automated Verification:

- Results exist for every target on both profiles, from one bundle name
- Lighthouse reports exist for the roster and the report page on both profiles

#### Manual Verification:

- The owner approved the first write to staging
- The owner signed in to the test account and confirmed the reads from the Firebase console

---

## Phase 4: Report, issues and clean-up

### Overview

Turn the results into the document, open the issues and leave staging clean.

### Changes Required:

#### 1. Clean-up

**Intent**: Remove the run's data once the numbers are accepted, so nothing has to be seeded twice.

**Contract**: Show the owner the results and the clean-up listing, and wait for an explicit yes. Then run `perf:cleanup` with `--confirm`, close the test Chrome and delete its profile folder.

#### 2. Issues

**Intent**: Every target not met has an issue the owner can prioritise.

**Contract**: One issue per missed target, or one for several with the same cause, with the measured value, device, build and likely cause marked as a guess where it is one.

#### 3. Documents

**File**: `docs/performance-check.md`, `src/CLAUDE.md`

**Intent**: Record the result and make the run repeatable.

**Contract**: The document holds a short summary first, then the verdict table, Lighthouse and bundle numbers, reads, setup (data size, device, throttling, commit, bundle name, date), limits of the method, links to the issues and the steps to repeat the run. `src/CLAUDE.md` gains the new commands and one line on `test/perf/`.

### Success Criteria:

#### Automated Verification:

- The clean-up check reports no `PERF-` document left and an unchanged count of the others
- Every target has a value and a verdict, and every "not met" links to an open issue
- No account address, token or uid in the diff
- Gates pass: `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npm test -- --watch=false --browsers=ChromeHeadless`, `npm run perf:test`

#### Manual Verification:

- The owner approved the deletion on staging
- The owner read the document and accepts the verdicts

---

## Testing Strategy

`perf-tools.test.mjs` covers the guard, the clean-up filter and the data shapes. The emulator rehearsal covers the scripts and the spec end to end. The app is unchanged, so its own suites only confirm that nothing broke.

`/task` step 6 (browser check) is skipped, because nothing on screen changes. The seeded data is checked in the local app in Phase 1.

## References

- Issue: https://github.com/michalskoczek/britannia-reports/issues/156
- Roadmap: `context/foundation/roadmap.md`, S-25
- Flows reused: `test/e2e/cambridge-group-download.spec.ts`, `test/e2e/semester-download.spec.ts`, `test/e2e/template-editing.spec.ts`
- REST seeding pattern: `test/e2e/fixtures/app.ts`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Seed and clean-up scripts

#### Automated

- [x] 1.1 Tool tests pass — a1b2c31
- [x] 1.2 Lint and types pass — a1b2c31
- [x] 1.3 Seed and clean-up on the emulators are exact and leave other documents untouched — a1b2c31

#### Manual

- [x] 1.4 Seeded lists look right and a template of each kind fills its report — a1b2c31

### Phase 2: Measurement spec

#### Automated

- [x] 2.1 Rehearsal on the emulators yields a value for every target on both profiles — 1d3bab9
- [x] 2.2 The e2e suite lists no spec from test/perf — 1d3bab9
- [x] 2.3 Lint and types pass — 1d3bab9

#### Manual

- [x] 2.4 Owner agrees the rehearsal table answers the issue — 1d3bab9

### Phase 3: Measurement on staging

#### Automated

- [x] 3.1 Results exist for every target on both profiles, from one bundle name — 531160c
- [x] 3.2 Lighthouse reports exist for the roster and the report page on both profiles — 531160c

#### Manual

- [x] 3.3 Owner approved the first write to staging — 531160c
- [x] 3.4 Owner signed in and confirmed the reads from the Firebase console — 531160c

### Phase 4: Report, issues and clean-up

#### Automated

- [x] 4.1 Clean-up leaves no PERF- document and an unchanged count of the others — 7340f0f
- [x] 4.2 Every target has a value and a verdict, and every missed one links to an issue — 7340f0f
- [x] 4.3 No account address, token or uid in the diff — 7340f0f
- [x] 4.4 All gates pass — 7340f0f

#### Manual

- [x] 4.5 Owner approved the deletion on staging — 7340f0f
- [x] 4.6 Owner accepts the document — 7340f0f
