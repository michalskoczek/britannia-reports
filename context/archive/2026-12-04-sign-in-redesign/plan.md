# Sign-in Redesign Implementation Plan

## Overview

Rebuild the sign-in screen in the v2 layout from the `Logowanie` mockup, so a teacher signs in on a phone, a tablet or a desktop, in Polish or English (issue #82, roadmap S-07, PRD FR-001, FR-004, FR-018, FR-019). The two refusal outcomes — "this account has no access" and "access could not be checked" — get visibly different states, the first one names the refused address, and pressing the button again after a refusal opens Google's account chooser.

## Current State Analysis

- The signed-out bar is already done. `S-06` made `HeaderComponent` render only the logo, the name and the PL/EN switch when there is no signed-in email (`src/app/shared/components/UI/header/header.component.html:13-66`, `@else` branch). This slice only verifies it.
- `SessionService` already separates `not-allowlisted` from `lookup-failed` (`src/app/model/auth.interface.ts:30`, `src/app/auth/session.service.ts:224-265`), and `SignInComponent` maps them to `auth.noAccess` / `auth.verificationFailed`, plus `auth.popupBlocked` for a failed attempt (`src/app/auth/sign-in/sign-in.component.ts:55-100`). All three render as the same red line of text (`.sign-in-error`), so they differ only in wording.
- The refused address is lost: `resolveAccount()` calls `refuse('not-allowlisted')` without the email, and `refuse()` signs the user out, so nothing downstream knows which account was tried.
- `AuthGateway.signInWithGoogle()` uses a bare `GoogleAuthProvider` (`src/app/auth/auth.gateway.ts`). Google may then silently reuse the account it just refused, which is the trap the comment at `session.service.ts:226-231` describes.
- The screen today is a white card (`card-surface`, max 480 px) with a title, a lead, an `app-button` and the error lines. The button is only disabled while pending; it shows no progress.
- `ButtonComponent` (`src/app/shared/components/button/`) has `icon`, `disabled`, `variant`, but no loading state.
- Breakpoint tokens are 640 / 1024 px (`src/assets/styles/utils/_breakpoints.scss`) with `breakpoint-max-tablet` / `breakpoint-tablet` mixins.
- Colour tokens have no light-red surface; the mockup's `#fdecea` / `#7a1c14` are not tokens. `$britannia-red`, `$britannia-blue`, `$britannia-light-blue` exist.

## Desired End State

- `/sign-in` shows, centred in a column of at most 440 px on the page background (no card): a lock icon in a light-blue circle, the title, the lead, an optional state box, and a full-width primary button with the Google login icon.
- While an attempt is in flight the button is disabled and shows a spinner and "Connecting to Google…".
- Refused as not on the list: a red box with a block icon, the title "This account has no access" and a body naming the refused address. The button still reads "Sign in with Google" and opens Google's account chooser.
- Access could not be checked, or the popup was blocked: a light-blue box with a warning icon and its own title and body. The button reads "Try again".
- Every new label exists in `pl.json` and `en.json`; the screen works below 640 px, 640–1023 px and from 1024 px; the signed-out bar shows no navigation and no account menu.

Verify with the unit suites (session, guard, sign-in, button) and the browser check of `/task` step 6 at three widths in both languages.

### Key Discoveries:

- `HeaderComponent` already satisfies the signed-out-bar criterion; do not touch it (`header.component.html:63-65`).
- The `denied` state is read by `auth.guard.ts`, `students.service.spec.ts:304`, `templates.service.spec.ts:270`; adding an optional field keeps them compiling.
- `refuse()` runs `signOut()`; the email must be captured before that call, from the `User` in hand.
- `SessionService.signIn()` clears `denial` first — the "force the chooser" decision must read the state before that line.
- `AuthGateway` must stay free of decisions (its own doc comment); it takes a flag, `SessionService` decides it.

## What We're NOT Doing

- No "Signed out" confirmation message after sign-out (owner's decision, 2026-12-04).
- No "Use another Google account" label: the button keeps its normal label after a refusal (owner's decision).
- No help link, footer or "contact the administrator" mailto from the mockup's unused strings.
- No change to the header, the guards' decisions, routes, `firestore.rules` or any PDF output.
- No new colour, font or radius tokens; no E2E test (Google's popup cannot be driven meaningfully).
- No change to the boot indicator ("Checking access…") in `AppComponent`.

## Implementation Approach

Two phases. Phase 1 extends the session contract (the address on a `not-allowlisted` denial, and a select-account flag for the next attempt) with tests against the existing fakes. Phase 2 rebuilds the screen on top of it, adds the button's loading state and the new translations.

## Critical Implementation Details

- **State sequencing.** In `SessionService.signIn()`, read whether the current state is `denied` / `not-allowlisted` *before* `this.denial.set(null)`, then pass that as the select-account flag to the gateway. Clearing first would always pass `false`.
- **Colours.** The red box uses `$britannia-red` for the icon and title and a tint of the same token (`color.mix` with `$white`) for the background; the blue box uses `$britannia-light-blue` with `$britannia-blue` text. No hex literals.

## Phase 1: Session carries the refused address and forces the chooser after a refusal

### Overview

The `denied` state tells the screen which address was refused, and the next sign-in after that refusal opens Google's account chooser.

### Changes Required:

#### 1. Session types

**File**: `src/app/model/auth.interface.ts`

**Intent**: Let a `not-allowlisted` denial carry the address that was refused, so the screen can name it.

**Contract**: `{ status: 'denied'; reason: DenialReason; email?: string }`. `email` is set only for `not-allowlisted` when Firebase supplied one; never for `lookup-failed`. Update the doc comment.

#### 2. Auth gateway

**File**: `src/app/auth/auth.gateway.ts`

**Intent**: Allow the caller to ask Google for the account chooser, without the gateway deciding when.

**Contract**: `signInWithGoogle(options?: { selectAccount?: boolean }): Promise<void>`; when `selectAccount` is true, the provider gets `setCustomParameters({ prompt: 'select_account' })`. Default behaviour unchanged.

#### 3. Session service

**File**: `src/app/auth/session.service.ts`

**Intent**: Keep the refused address alongside the denial reason, and request the chooser on the attempt that follows a `not-allowlisted` refusal.

**Contract**: the private `denial` signal holds `{ reason, email? } | null`; `refuse(reason, email?)`; `resolveAccount()` passes `user.email` on the not-on-file path. `state` emits `{ status: 'denied', reason, email }` (omit `email` when absent). `signIn()` computes `selectAccount = state is denied with reason not-allowlisted` before clearing the denial and passes it to the gateway. `lookup-failed` and timeout paths unchanged.

#### 4. Tests

**Files**: `src/app/auth/session.service.spec.ts`, `src/app/auth/auth.guard.spec.ts` (only if a fixture needs the new shape)

**Intent**: Pin the new contract.

**Contract**: cases — a refused, not-on-file account yields `denied` with its email; a lookup failure yields `denied` without email; the sign-in after a `not-allowlisted` refusal calls the gateway with `selectAccount: true`; a first sign-in and a sign-in after `lookup-failed` call it with `selectAccount` false/absent.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm test -- --watch=false --browsers=ChromeHeadless`
- Type checking passes: `npx tsc --noEmit`
- Linting passes: `npm run lint`

#### Manual Verification:

- Code review of the diff: the gateway holds no decision, the flag is read before the denial is cleared

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human before proceeding to the next phase.

---

## Phase 2: Sign-in screen in the new layout

### Overview

The screen follows the mockup on every width, with three distinguishable states and a visible in-progress button, in Polish and English.

### Changes Required:

#### 1. Button loading state

**Files**: `src/app/shared/components/button/button.component.ts`, `.html`, `.scss`

**Intent**: A shared way to show that an action is running, reused by later slices.

**Contract**: new input `loading = input<boolean>(false)`; when true, render a small `mat-progress-spinner` (indeterminate, diameter 18) in place of the icon and set `aria-busy="true"`. The caller still controls `disabled` and the label. Existing callers unaffected.

#### 2. Sign-in component logic

**File**: `src/app/auth/sign-in/sign-in.component.ts`

**Intent**: Expose one view model for the state box instead of two raw keys, so the template renders exactly one box and the two refusal kinds cannot collide.

**Contract**: a `computed` `notice` of type `{ kind: 'denied'; email: string | null } | { kind: 'failed'; bodyKey: string } | null`. Priority: a failed attempt from this click (`auth.popupBlocked` / `auth.verificationFailed`) wins over the session denial; `lookup-failed` → `failed` with `auth.verificationFailed`; `not-allowlisted` → `denied` with the state's email. A computed `buttonKey`: `auth.connecting` while pending, `auth.tryAgain` when `notice.kind === 'failed'`, otherwise `auth.signInWithGoogle`. Cancellation handling unchanged.

#### 3. Sign-in template and styles

**Files**: `src/app/auth/sign-in/sign-in.component.html`, `sign-in.component.scss`

**Intent**: The mockup's layout on the page background, responsive at 640 px.

**Contract**: `<section>` column, max-width 440 px, centred; lock icon (`lock_person`, Material Symbols) in a 56 px `$britannia-light-blue` circle; `h2` title, as today, because the header already holds the page's `h1` (24 px below 640, 26 px from 640); lead in Roboto 15 px; the box with `role="alert"`, an icon (`block` for denied, `warning` for failed), a bold title and a body; full-width `app-button` with `icon="login"`, `loading`, `disabled`. Spacing from `ds.$distance-*`, radius `ds.$radius-20`, breakpoints via `breakpoint-tablet`. No `card-surface`.

#### 4. Translations

**Files**: `src/assets/i18n/pl.json`, `src/assets/i18n/en.json`

**Intent**: Every new label in both languages, in the `auth` block.

**Contract**: update `signInLead` to the mockup's copy; add `connecting` (PL "Łączenie z Google…", EN "Connecting to Google…"), `tryAgain` (PL "Spróbuj ponownie", EN "Try again"), `noAccessTitle` (PL "To konto nie ma dostępu", EN "This account has no access"), `noAccessWithEmail` (PL "{{email}} nie jest na liście nauczycieli. Zaloguj się kontem dodanym przez administratora lub poproś o dostęp.", EN "{{email}} is not on the teacher list. Sign in with the account added by the administrator or request access."), `verificationFailedTitle` (PL "Nie udało się sprawdzić dostępu", EN "Access could not be checked"), `popupBlockedTitle` (PL "Okno logowania się nie otworzyło", EN "The sign-in window did not open"). `noAccess` stays as the body when no email is known. Keys identical in both files.

#### 5. Tests

**Files**: `src/app/auth/sign-in/sign-in.component.spec.ts`, `src/app/shared/components/button/button.component.spec.ts` (create if missing)

**Intent**: Pin the states that the roadmap calls risky.

**Contract**: anonymous → no box, label `auth.signInWithGoogle`; `not-allowlisted` with email → denied box (distinct class/icon) whose body is `auth.noAccessWithEmail`, label unchanged; `not-allowlisted` without email → body `auth.noAccess`; `lookup-failed` → failed box, label `auth.tryAgain`; popup blocked → failed box with `auth.popupBlocked`; pending → label `auth.connecting`, button disabled, spinner present; the denied and failed boxes never render together. Button spec: `loading` renders a spinner instead of the icon. A parity check that every `auth.*` key exists in both JSON files if the project has no such check already.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm test -- --watch=false --browsers=ChromeHeadless`
- Type checking passes: `npx tsc --noEmit`
- Linting passes: `npm run lint`
- Production build passes: `npm run build`

#### Manual Verification:

- At 390, 820 and 1280 px, PL and EN: layout matches the mockup, no sideways scroll, the bar shows only logo, name and PL/EN
- Denied (an account not on the allowlist) shows the red box with the address; pressing the button opens Google's account chooser
- Failed check (allowlist read blocked, e.g. emulator stopped) shows the blue box and "Try again"
- Signing in with an allowlisted account lands on the reports shell

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human.

---

## Amendments

- 2026-12-04, review: `signIn()` restores the previous denial when the popup is closed or blocked and the session is still anonymous, so the refused address stays on screen and the next attempt still asks for the account chooser (Phase 1 contract). The button spinner is inline so it sits beside the label (Phase 2). See `reviews/impl-review.md`.

## Testing Strategy

### Unit Tests:

- `SessionService`: refused email carried; chooser flag only after `not-allowlisted`.
- `SignInComponent`: the state matrix above, one box at a time.
- `ButtonComponent`: loading renders a spinner.

### Integration Tests:

- None new. Google's popup cannot be automated meaningfully; the existing e2e suite signs in through `test/e2e/auth-session.mjs` and is unaffected.

### Manual Testing Steps:

1. `npm run emulators` + `npm start`; open `/sign-in` at 390, 820, 1280 px in PL and EN.
2. Sign in with an emulator account not in `allowedUsers` → red box with that address; press the button → chooser appears.
3. Seed the account, sign in → reports shell.
4. Stop the Firestore emulator, sign in → blue box, "Try again".

## Performance Considerations

None.

## Migration Notes

None. No data or rules change.

## References

- Mockup: `C:\dev\britannia-redesign-review\Logowanie.dc.html` (read-only)
- Session gate: `src/app/auth/session.service.ts`, `src/app/auth/auth.gateway.ts`
- Signed-out header: `src/app/shared/components/UI/header/header.component.html`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Session carries the refused address and forces the chooser after a refusal

#### Automated

- [x] 1.1 Unit tests pass — 43e3896
- [x] 1.2 Type checking passes — 43e3896
- [x] 1.3 Linting passes — 43e3896

#### Manual

- [x] 1.4 Code review of the diff: the gateway holds no decision, the flag is read before the denial is cleared — 43e3896

### Phase 2: Sign-in screen in the new layout

#### Automated

- [x] 2.1 Unit tests pass — daa6843
- [x] 2.2 Type checking passes — daa6843
- [x] 2.3 Linting passes — daa6843
- [x] 2.4 Production build passes — daa6843

#### Manual

- [x] 2.5 Layout at 390, 820 and 1280 px in PL and EN matches the mockup; bar shows only logo, name and PL/EN — daa6843
- [x] 2.6 Denied state shows the red box with the address; the button opens the account chooser — daa6843
- [x] 2.7 Failed check shows the blue box and "Try again" — daa6843
- [x] 2.8 An allowlisted account lands on the reports shell — daa6843
