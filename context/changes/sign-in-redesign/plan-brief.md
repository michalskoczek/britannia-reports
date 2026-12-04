# Sign-in Redesign — Plan Brief

> Full plan: `context/changes/sign-in-redesign/plan.md`

## What & Why

Every teacher passes through the sign-in screen, and the first client demo follows this slice. The screen moves to the v2 layout from the `Logowanie` mockup and works on phone, tablet and desktop in Polish and English. "This account has no access" and "access could not be checked" must look different, not only read differently, so a teacher knows whether to switch accounts or retry.

## Starting Point

S-06 already made the signed-out bar show only the logo, the name and PL/EN. The session gate already separates the two refusals, but the screen renders all errors as the same red line, forgets which address was refused, and lets Google silently reuse the refused account.

## Desired End State

A column without a card: lock icon, title, lead, at most one state box, and a full-width button that shows a spinner and "Connecting to Google…" while working. A refused account gets a red box naming its address, and the next press opens Google's account chooser. A failed check or a blocked popup gets a blue box and a "Try again" button.

## Key Decisions Made

| Decision | Choice | Why (1 sentence) |
| --- | --- | --- |
| Telling the two refusals apart | Two boxes: red for no access, blue for a failed check | Wording alone is easy to misread; the roadmap names this as the slice's risk. |
| Refused address | Shown in the no-access box | The usual cause is a private account used instead of the school one. |
| Account chooser | Forced only on the attempt after a "not on the list" refusal | Ordinary sign-ins keep one click; the owner's choice. |
| Button label after a refusal | Unchanged, "Sign in with Google" | Owner's choice; the chooser itself offers other accounts. |
| "Signed out" message | Not built | Owner's choice. |
| Card | None, as in the mockup | Matches the approved mockup; tokens unchanged. |
| Progress on the button | `loading` input on the shared `app-button` | Reusable by later slices; no hand-rolled button. |

## Scope

**In scope:** session carries the refused address and the chooser flag; new sign-in layout and states; button loading state; new PL/EN labels; unit tests.

**Out of scope:** header changes, "signed out" message, help link or footer, new colour tokens, E2E tests, rules, PDFs.

## Architecture / Approach

`SessionService` stays the only source of session truth: its `denied` state gains an optional `email`, and `signIn()` decides whether to ask the `AuthGateway` for the account chooser. `SignInComponent` turns the state plus the last attempt's failure into one `notice` view model and one button label, and the template renders from those.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Session | Refused address in state; chooser after a refusal | Reading the flag after the denial is cleared would always pass false |
| 2. Screen | Mockup layout, two distinct boxes, loading button, PL/EN | Layout at 390 / 820 / 1280 px; the boxes must never show together |

**Prerequisites:** S-06 merged (it is).
**Estimated effort:** ~1 session across 2 phases.

## Open Risks & Assumptions

- The mockup's red tint is not a token; the plan derives it from `$britannia-red` rather than adding a colour.
- The real Google chooser can only be checked by hand (emulator or staging).

## Success Criteria (Summary)

- A teacher signs in on a phone, a tablet and a desktop, in PL and EN.
- A refused account and a failed check are visibly different states, and the refused address is named.
