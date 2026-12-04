<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Sign-in Redesign Implementation Plan

- **Plan**: context/changes/sign-in-redesign/plan.md
- **Scope**: Phases 1–2 of 2 (full plan)
- **Date**: 2026-12-04
- **Verdict**: NEEDS ATTENTION (resolved before the PR, see decisions)
- **Findings**: 0 critical, 3 warnings, 2 observations

Sources: plan-drift and safety/pattern sub-agents, the `pr-reviewer` agent, and the `/task` step 6 browser check.

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | PASS |
| Safety & Quality | WARNING |
| Architecture | PASS |
| Pattern Consistency | WARNING |
| Success Criteria | WARNING |

## Findings

### F1 — Closing the chooser after a refusal drops the refusal

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/app/auth/session.service.ts (`signIn()`)
- **Detail**: `signIn()` cleared the denial before opening the popup and never restored it. After a `not-allowlisted` refusal, closing or blocking the popup returned the screen to its bare state (the address disappeared), and the next click sent `selectAccount: false`, so Google could silently reuse the refused account: the trap phase 1 was written to close.
- **Fix**: When the gateway rejects and the session is still anonymous, restore the previous denial and rethrow. Spec: "keeps a not-allowlisted refusal when the chooser is closed, so the next attempt asks again".
- **Decision**: FIXED

### F2 — Loading spinner stacked above the button label

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: src/app/shared/components/button/button.component.scss (`.button-spinner`)
- **Detail**: `MatButton` projects only icons into its icon slot; the spinner landed inside the label span with Material's `display: block`, so it rendered one line above "Connecting to Google…" (observed in the browser: spinner centre 16 px above the text). The specs check only that the spinner exists, and no manual check covered the pending state.
- **Fix**: `display: inline-block; vertical-align: middle` on `.button-spinner`. Re-checked at 390 and 1280 px, PL and EN: same line, 8 px gap.
- **Decision**: FIXED

### F3 — Hard-coded font family and 4 px gap in the sign-in SCSS

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Pattern Consistency
- **Location**: src/app/auth/sign-in/sign-in.component.scss (lead and notice text, notice gap)
- **Detail**: `src/CLAUDE.md` asks component SCSS to use tokens for the font family and spacing. The plan asked for the mockup's Roboto lead and for no new tokens, so the two collide. `segment.component.scss` already uses the same literal font.
- **Fix**: Add a body-font token (and decide whether 4 px belongs in the spacing scale) in a design-tokens change, or record the exception in `docs/design-language.md`.
  - Strength: keeps this slice inside its "no new tokens" boundary.
  - Tradeoff: the literal stays until the token change lands.
  - Confidence: MED — precedent exists, but the rule is explicit.
  - Blind spot: whether later redesign slices need the same font.
- **Decision**: ACCEPTED — left open, listed in the PR body as Should fix.

### F4 — `FAILURE_TITLES` accepted any key

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/app/auth/sign-in/sign-in.component.ts
- **Detail**: `Record<string, string>` let a future failure key without a title render an empty headline silently.
- **Fix**: Narrow to a `FailureKey` union.
- **Decision**: FIXED

### F5 — Failed-check title repeats the body's first sentence

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: src/assets/i18n/{pl,en}.json (`verificationFailedTitle`, `verificationFailed`)
- **Detail**: The blue box reads "Access could not be checked" / "Access could not be checked. Check your internet connection and try again." Both strings are exactly as the plan specified (mockup title, existing body).
- **Fix**: Shorten the body to its second sentence; needs the owner's call on the copy.
- **Decision**: ACCEPTED — listed in the PR body for the owner.
