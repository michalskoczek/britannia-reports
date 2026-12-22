# Date Fields That Open on a Click Implementation Plan

## Overview

Every date field becomes calendar-only: a click anywhere in its box opens the calendar, a small "×" clears it, typing is gone, and so is the "DD.M.RRRR" line under it. The change lives in the shared `app-date` control; the seven templates only lose bindings.

## Current State Analysis

- `date.component.ts:109` opens the picker on a click only when `readonly` is set: the Cambridge report and the group settings. The other five places accept typing.
- The `<input>` is 24 px high inside a 36 px box (measured at 1280 px), so a click near the border or left padding misses it.
- `app.config.ts:42` parses typed text as `MM/DD/YYYY` but displays `DD.MM.YYYY`. Typed `05.03.2026` became `03.05.2026`; `30.01.2026` was invalid.
- The date is optional in every form and in templates. Deleting the text was the only way to empty it, and the two readonly fields had no way at all.
- `[hint]` is used only for `'DD.M.RRRR'`, which is not a translation key.

## Desired End State

In all seven places a click on the box or the icon opens the calendar, no key press changes the text, "×" shows only for a set and enabled field and empties it, and no format hint is shown. PDFs for the same form values are unchanged.

### Key Discoveries:

- Material's toggle stops propagation of its click (`datepicker.mjs`, `_open`), so a handler on the form field does not run twice.
- `MatDatepicker.open()` does nothing when it is already open or disabled.
- Alt+Down does not open the picker on a readonly input; the calendar icon stays in the tab order and is the keyboard way in.
- Emptying the date in the Cambridge group settings already means "leave each student's own value" (`cambridge-group-settings.component.ts`, `pending`).
- `cambridge-group-settings.component.scss:49-53` pulls the "differs" note up under selects only, because the date kept its line for the hint.
- An exam row's date column can be as narrow as 140 px (`exam-term-rows.component.scss`), which is tight for a date, "×" and the icon.

## What We're NOT Doing

- No change to any `*-report.component.ts`, PDF builder or form value shape.
- No clean-up from #130, including Material's subscript offset (F6).
- No change to the Material calendar itself, its labels or its touch mode.
- No production release.

## Implementation Approach

One phase, two commits: the control with its bindings, then the parse format. The PDF fidelity procedure is not run: its mandatory list (`docs/pdf-fidelity-check.md` §1) covers none of the touched files. The existing PDF smoke specs run with the unit tests.

## Critical Implementation Details

**User experience spec** — The click handler sits on the form field and must ignore the subscript line under the box, or a click on the error text or blank line would open the calendar. The "×" click must not reach that handler. After clearing, focus goes to the field, because the focused button disappears.

## Phase 1: Calendar-only date field

### Overview

The shared control changes behaviour; all seven call sites follow.

### Changes Required:

#### 1. Shared control

**File**: `src/app/shared/components/form/date/date.component.{html,ts,scss}`

**Intent**: Make the input always readonly, open the calendar from a click anywhere in the box, add the clear button, and drop the hint.

**Contract**: The `hint` and `readonly` inputs are removed. The clear button is `type="button"`, is named by a translated `aria-label`, appears only when the control has a value and is enabled, and sets the inner control to `null` through the normal value change, so the parent becomes dirty and touched. The visible state must refresh on `writeValue` too (OnPush: use a signal). The box shows a pointer cursor when enabled.

#### 2. Call sites

**File**: the seven templates: `cambridge-report`, `exam-term-rows`, `cambridge-group-settings`, `semestr-report`, `teddy-eddie-report`, `template-editor`, `year-report` (`*.component.html`)

**Intent**: Remove the `[hint]` bindings and the two `[readonly]="true"` bindings.

**Contract**: No other attribute changes.

#### 3. Layout without the hint

**File**: `cambridge-group-settings.component.scss`, and `exam-term-rows.component.scss` only if the browser shows a cut-off date

**Intent**: The "differs" note under the date takes the empty line, as it does under selects; update the comment. Widen the date column if the date does not fit beside both icons.

**Contract**: The `margin-top` rule also covers `app-date + .differs`.

#### 4. Translation

**File**: `src/assets/i18n/pl.json`, `en.json`

**Intent**: Name the clear button "Wyczyść datę" / "Clear date".

**Contract**: One new key, `clearDate`, in both files.

#### 5. Typed-date format (own commit)

**File**: `src/app/app.config.ts`

**Intent**: Parse in the same order as the display, so the app cannot read a date with day and month swapped.

**Contract**: `MY_FORMATS.parse.dateInput` becomes `'DD.MM.YYYY'`; a spec parses `05.03.2026` and `30.01.2026` through the moment adapter.

#### 6. Documents

**File**: `docs/design-language.md`, `context/foundation/roadmap.md`

**Intent**: Describe the control as it now is, and record in S-23 that typing was removed by the owner's decision.

**Contract**: The `app-date` table row and the "A date →" bullet; the S-23 outcome. Its status moves with the 10x flow.

### Success Criteria:

#### Automated Verification:

- New `DateComponent` specs pass: click on the box opens, click under the box does not, the icon opens, a disabled field does not open, the input is readonly, "×" shows only with a value and empties the parent control without opening the calendar
- The date-format spec passes
- Unit tests pass, including i18n parity and PDF smoke: `npm test -- --watch=false --browsers=ChromeHeadless`
- Lint, types and build pass: `npm run lint`, `npx tsc --noEmit`, `npm run build`
- No `DD.M.RRRR` and no `[hint]` binding is left in `src/`

#### Manual Verification:

- Each date field (semester, year-end, Teddy Eddie, Cambridge, exam row, group settings, template editor) opens from the box and the icon, takes a date, and clears
- A date and both icons fit at 390, 820 and 1280 px, in Polish and English, and the group settings' "differs" note sits right
- Clearing a saved template's date and saving it keeps the date empty after a reload

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human before closing the plan.

---

## Testing Strategy

### Unit Tests:

- `date.component.spec.ts`: the behaviours listed above, through a host form
- A small spec for `MY_FORMATS` parsing

### Manual Testing Steps:

1. Follow `docs/local-browser-check.md`; open every date field from its text, its edge and its icon.
2. Try to type; nothing changes.
3. Clear the date and check the field, the unsaved prompt and the PDF preview.

## References

- Issue: https://github.com/michalskoczek/britannia-reports/issues/152
- Owner decisions: `change.md` in this folder

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Calendar-only date field

#### Automated

- [x] 1.1 New `DateComponent` specs pass — d4c72d0
- [x] 1.2 The date-format spec passes — cfcbc4e
- [x] 1.3 Unit tests pass, including i18n parity and PDF smoke — d4c72d0
- [x] 1.4 Lint, types and build pass — d4c72d0
- [x] 1.5 No `DD.M.RRRR` and no `[hint]` binding is left in `src/` — d4c72d0

#### Manual

- [x] 1.6 Each date field opens from the box and the icon, takes a date, and clears — d4c72d0
- [x] 1.7 A date and both icons fit at three widths in both languages, and the "differs" note sits right — d4c72d0
- [x] 1.8 Clearing a saved template's date survives a save and a reload — d4c72d0
