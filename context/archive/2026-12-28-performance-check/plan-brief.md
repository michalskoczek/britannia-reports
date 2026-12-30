# Performance Check: Plan Brief

> Full plan: `context/changes/performance-check/plan.md`

## What & Why

Measure on staging how the app behaves with about 100 students, 100 templates and Cambridge groups of 30 and 100, before the owner decides about production. Issue #156, an owner request.

## Starting Point

Nothing in the repo measures performance. Staging serves the final v2 build (PR #180). The app is 1.11 MB compressed.

## Desired End State

`docs/performance-check.md` gives a value and a verdict for every target on desktop and phone. Every missed target has an issue. Staging holds no test data.

## Key Decisions Made

| Decision | Choice | Why |
|---|---|---|
| Targets | As in the issue; "no lag" and "no stutter" mean up to 200 ms, "must not freeze" means no block over 1 s | Owner, 2026-12-28; a verdict needs a number |
| 2 s for the lists | Applies with the app already in the browser cache; a first visit is recorded without a verdict | Owner; the download alone takes longer than 2 s on Slow 4G |
| Seed script | Firestore REST API, no new package | Owner; same approach as the e2e fixtures |
| Test account | A separate one, address given at run time | Owner; keeps the counts exact and the address out of the repo |
| Phone | Slow 4G and a 4x slower processor, emulated | Owner; Lighthouse's own mobile profile |
| Browser | The spec attaches to a normal Chrome the owner signed in to | Google blocks sign-in in an automated browser |

## Scope

**In scope:** seed and clean-up scripts, a manual measurement spec, the staging run, the document, issues.

**Out of scope:** any app change or optimisation, new dependencies, a CI gate, production, clean-up issue #130.

## Phases at a Glance

| Phase | What it delivers | Key risk |
|---|---|---|
| 1. Seed and clean-up scripts | Exact data in and out, on the emulators | Deleting something else; hence the run prefix and a listing before every deletion |
| 2. Measurement spec | One command for all targets, rehearsed locally | A scenario that measures nothing, such as typing that never meets a preview render |
| 3. Measurement on staging | The real numbers | App Check or Google refusing the test browser |
| 4. Report, issues and clean-up | The document, the issues, a clean staging | Cleaning before the numbers are accepted |

**Needed from the owner before Phase 3:** Google Cloud CLI installed and signed in, the test account on the staging allowlist, a sign-in in the test Chrome, and a yes before the first write. Phase 4 needs a yes before the deletion.

## Open Risks & Assumptions

- The phone is emulated. A real phone may be faster or slower.
- Lighthouse gives no INP and cannot open a CSV group. INP comes from the spec, and for the group the LCP is that of the page it opens in.

## Success Criteria (Summary)

- Every target has a measured value and a verdict on staging.
- The run can be repeated from the document alone.
- No `PERF-` document is left on staging.
