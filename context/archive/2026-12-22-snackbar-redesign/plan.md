# Snackbar Redesign Implementation Plan

## Overview

Every outcome message uses one shared snackbar with four types (success, information, warning, error), each with an icon, a title, an optional description and a close button. Issue #176, roadmap S-29.

## Current State Analysis

- **Six** components call `MatSnackBar.open`, not five as the issue says. The sixth is `ReportNavComponent` (since S-28): on a phone, a tap on the round "Generuj PDF" with fields missing shows "Uzupełnij: …" for 6 s.
- Each caller has its own `notify()` and duration, and passes a translate key that is resolved once with `instant`.
- `FAILURE_KEYS` (students, templates) gives one sentence pair per failure. The same keys are shown inline: failed list load, name dialog, form errors.
- Quick-add shows "Dane ucznia wstawione do raportu." and replaces it at once with "Uczeń dodany do Twojej listy.".
- Applying a template says nothing.
- `src/styles.scss` lifts the snackbar above the bottom navigation with a margin on Material's container.

## Desired End State

Every criterion of #176 holds at 390, 820 and 1280 px in Polish and English, and nothing overflows at 360 px. No code outside the shared service calls `MatSnackBar`.

### Key Discoveries

- `MatSnackBar.openFromComponent` keeps Material's live region: `politeness` decides `aria-live`, and `duration: 0` means "never closes".
- Material's surface has `min-width: 344px`, and the container is `100vw` plus margins on a phone. Both must be overridden, or 360 px overflows.
- The container adds label padding when the content has no `matSnackBarLabel`; it has to be reset to get the design's padding.
- Material Symbols are loaded as the whole font, so all five icons are available.
- `test/e2e/template-editing.spec.ts:69` and `year-end-template.spec.ts:51` read messages with the full stop that this change removes.
- `src/app/i18n-parity.spec.ts` already fails when a key is missing in one language.

## What We're NOT Doing

- No action button, undo or retry in the snackbar (owner decision).
- No change to inline messages: field errors, failed loads, the name dialog and the group download dialog keep their texts and places.
- No queue: a new message replaces the one on screen, as today, an error included.
- No change to PDF output, `*-report.component.ts`, `firestore.rules` or dependencies.
- No repositioning of the tablet's floating "Generuj PDF". From 640 to about 880 px a message overlaps part of it, as today's bar can.

## Implementation Approach

A `SnackbarService` is the only code that touches `MatSnackBar`. It takes a message (type plus translate keys) and derives duration and politeness from the type. The component translates through the pipe, so an error that stays on screen follows a language switch.

Failure messages become a second total record beside `FAILURE_KEYS`. The inline texts stay untouched, so they read well where they are, and the snackbar gets its own title and description.

## Critical Implementation Details

- **State sequencing**: quick-add shows its message once, after the pick is settled (the overwrite prompt included), because only then is it known whether the details were filled in. `applyIdentity` therefore stops notifying; its callers do.
- **Announced content**: Material moves the content into the live region about 150 ms after opening. The icon is `aria-hidden`, or its ligature name would be read out.

## Phase 1: Shared snackbar

### Overview

The component, the service and the styles, tested on their own.

### Changes Required:

#### 1. Message model and service

**File**: `src/app/shared/components/snackbar/snackbar-message.ts`, `src/app/shared/services/snackbar.service.ts` and spec

**Intent**: One entry point that knows how long each type stays and how it is announced.

**Contract**: `SnackbarMessage = { type: 'success' | 'info' | 'warning' | 'error'; title: string; description?: string }`, with translate keys as texts; a text that is not a key is shown as it is (as `app-select` labels are). `SnackbarService.show(message)`, declared with `@Service`. Durations: success and info 5000, warning 8000, error 0. Politeness: error `assertive`, the others `polite`.

#### 2. Component

**File**: `src/app/shared/components/snackbar/snackbar.component.{ts,html,scss,spec.ts}`

**Intent**: Draw the four types from the issue's table.

**Contract**: reads the message from `MAT_SNACK_BAR_DATA`; the only button dismisses through `MatSnackBarRef`. Icons `check`, `info`, `warning`, `priority_high`, `close` with `material-symbols-outlined`. No input for an action.

#### 3. Tokens and container

**File**: `src/assets/styles/utils/_colors.scss`, `src/styles.scss`

**Intent**: Add the missing colours, and size and place Material's container by the design.

**Contract**: new success, warning and error tokens; the existing ones are reused where the values match. Width `min(520px, 100vw - 24px)`. Bottom margin 24 px, and below 1024 px `$bottom-nav-height` + 16 px, replacing today's rule.

#### 4. Close label

**File**: `src/assets/i18n/{pl,en}.json`

**Contract**: `snackbar.close`: "Zamknij komunikat" / "Close message".

### Success Criteria:

#### Automated Verification:

- Unit tests pass: duration and politeness per type, texts, optional description, icon hidden from screen readers, close button
- Lint and type check pass

---

## Phase 2: Messages, callers and documents

### Overview

All six callers use the shared snackbar with the types and texts of the issue.

### Changes Required:

#### 1. Failure messages

**File**: `src/app/students/student-failure-keys.ts`, `src/app/templates/template-failure-keys.ts`

**Intent**: Give every failure a type, a title and a description.

**Contract**: `FAILURE_MESSAGES: Readonly<Record<StudentsFailure, SnackbarMessage>>` and the same for `TemplatesFailure`; a new member without an entry does not compile. `not-found` is a warning, the rest are errors. Field failures, which are shown under their field, reuse the inline text as the title.

#### 2. Texts

**File**: `src/assets/i18n/{pl,en}.json`

**Intent**: Titles and descriptions without a full stop, in both languages.

**Contract**: keys used only by snackbars are changed in place, the failure texts are new keys under `snackbar`:

| Message | Polish title | Polish description |
|---|---|---|
| Offline | Brak połączenia z serwerem | Sprawdź połączenie z internetem i spróbuj ponownie |
| Session expired | Twoja sesja wygasła | Zaloguj się ponownie |
| No access | Nie masz dostępu do tej listy uczniów / do tych szablonów | Zaloguj się ponownie |
| Failed | Operacja nie udała się | Spróbuj ponownie |
| Template gone | Ten szablon już nie istnieje | Mógł zostać usunięty w innym oknie |
| Empty template | Ten szablon nie zawiera żadnych wartości | Nic się nie zmieniło |
| Quick-add | Uczeń dodany do Twojej listy | Dane ucznia wstawione do raportu (only when filled in) |
| Template applied | Szablon wstawiony do raportu | none |

#### 3. Callers

**File**: `student-picker`, `student-roster`, `template-editor`, `template-list`, `template-panel`, `report-nav` components and specs

**Intent**: Replace each `notify()` and duration constant with `SnackbarService.show`.

**Contract**: types as in the issue's table. The template panel confirms every applied template, one from "Użyj w nowym raporcie" included. Quick-add follows Critical Implementation Details. `ReportNavComponent` shows the missing fields as a **warning** (8 s), a type the issue does not list.

#### 4. E2E and documents

**File**: `test/e2e/template-editing.spec.ts`, `test/e2e/year-end-template.spec.ts`, `src/CLAUDE.md`, `docs/design-language.md`

**Intent**: Follow the new texts, and record the rule that messages go through the service.

**Contract**: only the message texts change in the e2e specs.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: type and texts at every caller, one quick-add message in both variants, template applied, i18n parity
- No use of `MatSnackBar` in `src/app` outside the shared snackbar
- Lint, type check, full test run and build pass
- E2E suite passes

#### Manual Verification:

- All four types match the design at 390, 820 and 1280 px, in Polish and English
- Below 1024 px the message sits above the bottom navigation; long texts wrap and nothing overflows at 360 px
- Success closes by itself, an error stays until closed, and the close button works by mouse and keyboard with a visible outline
- Quick-add shows one message, and applying a template confirms it

---

## Testing Strategy

Unit tests cover types, durations, texts and the quick-add variants. Sizes, colours, positions and the live region are measured in the built-in browser by `docs/local-browser-check.md`. No new e2e test: the two existing ones already read a message from the screen.

## Addendum (2026-12-23)

The browser check showed that saving a template deleted in another window said "no access" instead of "no longer exists". The update rule reads the missing document, so Firestore answers `permission-denied`, never `not-found`. After a denied in-place update, `TemplatesService` now reads the document once (`TemplatesGateway.exists`) to tell the two apart. `firestore.rules` is unchanged.

## References

- Issue: https://github.com/michalskoczek/britannia-reports/issues/176

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Shared snackbar

#### Automated

- [x] 1.1 Unit tests pass: duration and politeness per type, texts, optional description, icon hidden from screen readers, close button — 3e3d669
- [x] 1.2 Lint and type check pass — 3e3d669

### Phase 2: Messages, callers and documents

#### Automated

- [x] 2.1 Unit tests pass: type and texts at every caller, one quick-add message in both variants, template applied, i18n parity — d12a2d2
- [x] 2.2 No use of `MatSnackBar` in `src/app` outside the shared snackbar — d12a2d2
- [x] 2.3 Lint, type check, full test run and build pass — d12a2d2
- [x] 2.4 E2E suite passes — d12a2d2

#### Manual

- [x] 2.5 All four types match the design at 390, 820 and 1280 px, in Polish and English — d12a2d2
- [x] 2.6 Below 1024 px the message sits above the bottom navigation; long texts wrap and nothing overflows at 360 px — d12a2d2
- [x] 2.7 Success closes by itself, an error stays until closed, and the close button works by mouse and keyboard with a visible outline — d12a2d2
- [x] 2.8 Quick-add shows one message, and applying a template confirms it — d12a2d2
