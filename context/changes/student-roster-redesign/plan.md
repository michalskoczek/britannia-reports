# Student Roster Redesign Implementation Plan

## Overview

Roadmap slice S-06 (issue 81). New top bar with Reports, Students and Templates, an account menu and a PL/EN switch; the roster in the new layout on phone, tablet and desktop; a prompt before an unsaved report is lost. The slice also brings the segment control and the new breakpoints, which later slices reuse.

## Current State Analysis

- The header (`src/app/shared/components/UI/header/`) holds two links, the e-mail, a sign-out button and a slide toggle. It overlaps at 820 px and scrolls sideways at 390 px.
- Routes: `/sign-in`, `''` (shell), `/students`. There is no templates screen; templates live in `TemplatePanelComponent` inside the semester report.
- `ShellComponent` mounts the active report with `NgComponentOutlet`. Leaving the shell, or switching the report tab, destroys the form silently.
- `TabGroupComponent` marks the new tab active before it emits, so the shell cannot refuse a switch. `TabData.tabs` is static and carries a mutable `isActive`.
- Breakpoints are 768/1200/1600. The 1200 and 1600 mixins have no consumer. `tab-group.component.scss` also hardcodes 768 px twice.
- The four `.generate-btn` blocks are `position: fixed` in the bottom right corner, where the mobile navigation goes.
- `app-student-form` is shared by the roster and the semester report's quick-add, so a change to its sex field reaches both.

## Desired End State

A signed-in teacher moves between three sections from a segment in the top bar (from 1024 px) or a bottom navigation (below 1024 px). Students can be searched, filtered by class, added, edited, deleted, and sent straight to a semester report. Templates can be listed and deleted. A report with typed data is never dropped by a click in the app without a question. Nothing scrolls sideways at 390, 820 or 1280 px in either language.

### Key Discoveries:

- All four report components expose a public `form` (`cambridge-report.component.ts:64`, `semestr-report.component.ts:209`, `teddy-eddie-report.component.ts:52`, `year-report.component.ts:103`), and `NgComponentOutlet` has a `componentInstance` getter. The shell can read the form without editing any `*-report.component.ts`.
- Component styles have a hard 6 kB budget (`angular.json`), with a warning at 2 kB.
- `StudentsService` and `TemplatesService` are root services with uid-gated caches; `hasFreshRoster()` avoids repeated Firestore reads.
- `test/e2e/seed.spec.ts` picks the quick-add sex through a `combobox` named "Uczeń / Uczennica"; it becomes a radio.
- `src/CLAUDE.md` records that preserved shell state and `RouteReuseStrategy` were declined. This plan keeps that decision.

## Decisions

| Decision | Choice | Source |
| --- | --- | --- |
| Templates section before S-13 | List with delete, no create or edit | User, 2026-12-03 |
| Unsaved report | Ask before leaving, do not preserve state | User, 2026-12-03 |
| What the prompt covers | Section change, report type change, sign-out. Not tab close or reload | User, 2026-12-03 |
| Old forms at 640 to 1023 px | Two columns from 640 px, one column below | User, 2026-12-03 |
| Search and class filter | Both, client-side | User, 2026-12-03 |
| "Write a report" on a student | Opens the semester report with that student | User, 2026-12-03 (goes beyond the PRD: amend FR-013) |
| Mobile navigation | Bottom bar; PDF button raised above it below 1024 px | User, 2026-12-03 |
| "Unsaved" means | `form.dirty`: the teacher typed or chose something. A student or template inserted by one click alone does not count | Plan |
| Student count | Next to the roster heading only. Not in the navigation, because it would cost a full collection read on every start | Plan |
| Account menu | Shows the e-mail and its initials; the session has no display name | Plan |
| Remembering the language | Not here. The mockup notes it under the sign-in screen (S-07) and the PRD does not ask for it | Plan |

## What We're NOT Doing

- Student archive, report history and the active/archived switch, report counts and "student reports" links from the mockup.
- Template editing, creating or applying on the Templates screen (S-13).
- The sign-in screen redesign (S-07). The signed-out bar only loses the old layout: logo, name and PL/EN.
- Any change to a `*-report.component.ts`, a PDF definition, report control names or values, or `firestore.rules`.
- Preserved report state or a `RouteReuseStrategy`; a browser warning on tab close.
- New dependencies. Menu, bottom sheet and breakpoint observer come from the installed Material and CDK.

## Implementation Approach

One DOM for navigation and for the student form panel, restyled by CSS at 1024 px, so labels and accessible names exist once. Only the account menu and the row actions differ in kind (menu or inline buttons on desktop, bottom sheet on touch), and they read one `isDesktop` signal.

## Critical Implementation Details

- **State sequencing (sign-out):** the header must ask before `session.signOut()`, not after. After a confirmed leave the report form is marked pristine, so the route guard does not ask a second time. The guard also lets the navigation through when the session is no longer `authorized`.
- **Timing (student hand-off):** the picker applies the handed-over student after the roster is available and outside the current change-detection pass, because the parent report writes a signal input in response.
- **Enter in the quick-add:** it sits inside the report's `<form>`, whose submit downloads a PDF. Native radios submit on Enter, so the picker's Enter handler has to be checked for them and covered by a spec.

## Phase 1: Breakpoints and shared controls

### Overview

The foundation the other phases use, with old screens still looking right.

### Changes Required:

#### 1. Breakpoints

**File**: `src/assets/styles/utils/_breakpoints.scss`, `tab-group.component.scss`

**Intent**: Move to the three sizes from FR-019 and remove the hardcoded 768 px values.

**Contract**: `$tablet: 640px`, `$desktop: 1024px`. `breakpoint-max-tablet` is `< 640`, `breakpoint-tablet` is `>= 640`, `breakpoint-desktop` becomes `>= 1024`, new `breakpoint-max-desktop` is `< 1024`. `$xxl-desktop` and its mixin go, as they have no consumer. The consumers to check are `styles.scss`, `app`, `button`, `header`, `tab-group`, `teddy-eddie-form`, `semestr-report` and `patterns/_form-row.scss`. What does not fit at 640 to 767 px is fixed in the SCSS that owns it.

#### 2. Segment control

**File**: `src/app/shared/components/form/segment/` (component and spec)

**Intent**: The 2b segment from the mockups: one choice out of two to four short options.

**Contract**: `app-segment`, a `ControlValueAccessor` built on native radio inputs inside a `radiogroup`. Inputs: `options` (`{ label, value }[]`), `label`, `ariaLabel`, `required`, `size` (`form` 36 px, `compact` 32 px, `touch` 40 px). The selected option is filled, with no check icon. A required segment without a value has a red frame. Clicking the selected option does not clear it. Keyboard focus is visible.

#### 3. Layout and language services

**File**: `src/app/shared/services/layout.service.ts`, `language.service.ts` (with specs)

**Intent**: One source for "is this desktop" and for the current language, as the bar and the account sheet both use them.

**Contract**: `isDesktop: Signal<boolean>` from `BreakpointObserver` at `min-width: 1024px`, with a comment tying it to `$desktop`. `LanguageService.current: Signal<'pl' | 'en'>` and `use(language)`. The fallback language stays `pl`.

### Success Criteria:

#### Automated Verification:

- Lint, `npx tsc --noEmit`, build and unit tests pass
- Segment specs cover selection, form value, disabled, required frame and re-click

#### Manual Verification:

- The four reports and the sign-in screen look right at 390, 700, 820 and 1280 px

---

## Phase 2: Top bar, navigation and Templates screen

### Overview

Replaces the header and adds the third section.

### Changes Required:

#### 1. Header

**File**: `src/app/shared/components/UI/header/` (component, new spec), `src/app/app.component.scss`

**Intent**: Variants 3a (desktop), 3b (touch) and 3c (signed out) from the mockups.

**Contract**: One `<nav>` with three `routerLink`s and `ariaCurrentWhenActive="page"`: a segment in the bar from 1024 px, a fixed bottom bar below. PL/EN uses `app-segment`, in the bar on desktop and when signed out, in the account sheet otherwise. The avatar button has an accessible name. It opens a `MatMenu` (e-mail, sign out) on desktop and a `MatBottomSheet` (e-mail, language, sign out) on touch. Signed out: no navigation and no account menu. The header stays in `AppComponent`. The page gets bottom padding below 1024 px while the navigation is on screen.

#### 2. Fixed PDF buttons

**File**: the four `*-report.component.scss`, `src/assets/styles/utils/_spacing.scss`

**Intent**: Keep the PDF button clear of the bottom navigation.

**Contract**: One token for the navigation height. Below 1024 px each `.generate-btn` sits that much higher; from 1024 px its position does not change.

#### 3. Templates screen

**File**: `src/app/templates/template-list/` (component, spec), `src/app/templates/template-failure-keys.ts`, `templates.service.ts`, `app.routes.ts`

**Intent**: List saved templates and delete one, with loading, error with retry and empty states.

**Contract**: Route `/templates` behind `authGuard`, before the wildcard. The failure-key map moves out of `TemplatePanelComponent` into the shared file, mirroring `student-failure-keys.ts`. `TemplatesService.hasFreshTemplates()` mirrors `hasFreshRoster()`. Delete uses `ConfirmDialogComponent`. The empty text points to the semester report, where templates are created.

#### 4. Labels

**File**: `src/assets/i18n/pl.json`, `en.json`

**Contract**: Every new key lands in both files. Unused keys are removed.

### Success Criteria:

#### Automated Verification:

- Lint, `npx tsc --noEmit`, build and unit tests pass
- `pl.json` and `en.json` have the same keys
- Header specs cover signed-in, signed-out, language switch and sign-out
- Template list specs cover list, empty, failure with retry, delete confirmed and cancelled

#### Manual Verification:

- The bar does not overlap or scroll sideways at 390, 820, 1024 and 1280 px, in Polish and English
- The PDF button is fully visible above the bottom navigation in all four reports

---

## Phase 3: Unsaved report prompt

### Overview

No click in the app drops a typed report without a question.

### Changes Required:

#### 1. Unsaved report service and guard

**File**: `src/app/shell/unsaved-report.service.ts`, `unsaved-report.guard.ts` (with specs), `app.routes.ts`

**Intent**: One place that knows whether a report has typed data and asks about it.

**Contract**: The shell registers the active report's form and clears it on destroy. `confirmLeave(): Promise<boolean>` returns `true` at once for a pristine or absent form, otherwise opens `ConfirmDialogComponent` with "stay" and "leave without saving". Only an explicit confirm is `true`, and it marks the form pristine. The guard is a `canDeactivate` on the `''` route and passes when the session is not `authorized`.

#### 2. Report type switch

**File**: `src/app/shell/shell.component.*`, `src/app/shared/components/UI/tab-group/`, `src/app/model/tab.interface.ts`, `tab-data.ts`

**Intent**: Let the shell refuse a switch.

**Contract**: `TabGroupComponent` becomes controlled: input `activeTabId`, and the existing output announces the request. `isActive` leaves the `Tab` interface. The bar changes only after `confirmLeave()` resolves to `true`.

#### 3. Sign-out

**File**: `header.component.ts`

**Contract**: Sign-out calls `confirmLeave()` first and stops when the teacher stays.

### Success Criteria:

#### Automated Verification:

- Lint, `npx tsc --noEmit`, build and unit tests pass
- Specs: pristine leaves without a prompt, dirty asks, cancel and Escape stay, confirm leaves and does not ask twice, a lost session passes
- A spec per report type shows that a value typed through its own controls makes the form dirty

#### Manual Verification:

- Staying keeps every typed value and the active tab and section in the bar
- The browser Back button asks too, and the address stays correct after choosing to stay

---

## Phase 4: Roster in the new layout

### Overview

The `Uczniowie` mockup without archive and report history.

### Changes Required:

#### 1. Roster

**File**: `src/app/students/student-roster/` (component, spec), `src/app/helper/students/` for pure filtering and initials, with specs

**Intent**: Heading with the count and an Add button, search, class chips, the list, and the form in a panel.

**Contract**: The search matches `studentName` and `name`, ignoring case and Polish diacritics. Chips show "all" and only classes present on the roster, with counts. A filter that no longer matches any class falls back to "all". "No matches" is a different state from "no students". From 1024 px, rows are aligned columns with icon buttons and the form is a side panel. Below 1024 px, rows are compact, the actions are in a bottom sheet, and the form fills the screen with focus kept inside. Content is centred at max 760 px on a tablet. Escape and Cancel close the form. Existing rules stay: one form for add and edit, the `busy` guard, inline versus snackbar errors, reload after a save that follows a failed load, and no extra Firestore reads.

#### 2. Student form

**File**: `src/app/students/student-form/`, `student-picker/` (specs), `test/e2e/seed.spec.ts`

**Intent**: The sex field becomes `app-segment`, in the roster and in the quick-add.

**Contract**: Control names and values (`male`, `female`) do not change. The e2e spec locates the radio by role and name in the same commit. The report form's own sex select is not touched (S-08).

### Success Criteria:

#### Automated Verification:

- Lint, `npx tsc --noEmit`, build and unit tests pass
- Roster specs cover the earlier behaviour plus search, chips, both empty states and opening and closing the form
- End-to-end tests pass

#### Manual Verification:

- Add, edit and delete work at 390, 820 and 1280 px, in Polish and English
- The form and the sheets work with the keyboard

---

## Phase 5: Write a report from the roster, and documents

### Overview

The shortcut the user added, and documents brought in line with what ships.

### Changes Required:

#### 1. Student hand-off

**File**: `src/app/students/report-student-handoff.service.ts` (with spec), `student-roster/`, `student-picker/`, `src/app/shell/shell.component.ts`

**Intent**: "Write a report" opens the semester report with that student already picked.

**Contract**: An in-memory root service holds one student id, so a reload does not repeat it and no id reaches the URL. The shell starts on the semester tab when an id is waiting. The picker takes the id once and runs its existing `pick()` path, so only the four identity fields are written. An id that is not on this teacher's roster is dropped. If the roster fails to load, the id waits for the retry. Leaving the shell clears it.

#### 2. Documents

**File**: `context/foundation/prd.md`, `src/CLAUDE.md`, `docs/design-language.md`

**Intent**: Record what changed and fix every statement the change makes untrue.

**Contract**: PRD: dated amendments to FR-006 (search and class filter) and FR-013 (start from the roster). `src/CLAUDE.md`: four routes, the unsaved report prompt, the controlled tab group, folder map. `docs/design-language.md`: breakpoints, `app-segment`, the navigation token.

### Success Criteria:

#### Automated Verification:

- Lint, `npx tsc --noEmit`, build and unit tests pass
- Hand-off specs cover one-time use, an unknown id, a failed load with retry, and the semester tab being active
- End-to-end tests pass

#### Manual Verification:

- "Write a report" fills the four student fields at 390 and 1280 px, and the other fields stay empty
- The documents agree with the code

---

## Testing Strategy

Karma specs next to each component. Existing e2e specs are updated only where a label or role changes; no new e2e spec, as the guard and the hand-off are covered by unit and router specs. The full browser check follows `docs/local-browser-check.md` at 390, 820 and 1280 px in both languages, plus 700 px for the band where old screens change.

PDF fidelity: no `*-report.component.ts`, builder input or asset changes, so the capture procedure is not triggered. The PR check is that `git diff origin/develop -- 'src/app/**/*-report.component.ts'` is empty.

## Migration Notes

No stored data changes. Rollback is a revert of the PR.

## References

- Issue: https://github.com/michalskoczek/britannia-reports/issues/81
- Roadmap: `context/foundation/roadmap.md`, S-06
- Mockups (owner's machine, never committed): `Uczniowie.dc.html`, `Britannia Redesign.dc.html` (2b, 3a, 3b, 3c)

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Breakpoints and shared controls

#### Automated

- [x] 1.1 Lint, `npx tsc --noEmit`, build and unit tests pass — b00e359
- [x] 1.2 Segment specs cover selection, form value, disabled, required frame and re-click — b00e359

#### Manual

- [x] 1.3 The four reports and the sign-in screen look right at 390, 700, 820 and 1280 px — b00e359

### Phase 2: Top bar, navigation and Templates screen

#### Automated

- [x] 2.1 Lint, `npx tsc --noEmit`, build and unit tests pass — 31027b9
- [x] 2.2 `pl.json` and `en.json` have the same keys — 31027b9
- [x] 2.3 Header specs cover signed-in, signed-out, language switch and sign-out — 31027b9
- [x] 2.4 Template list specs cover list, empty, failure with retry, delete confirmed and cancelled — 31027b9

#### Manual

- [x] 2.5 The bar does not overlap or scroll sideways at 390, 820, 1024 and 1280 px, in Polish and English — 31027b9
- [x] 2.6 The PDF button is fully visible above the bottom navigation in all four reports — 31027b9

### Phase 3: Unsaved report prompt

#### Automated

- [x] 3.1 Lint, `npx tsc --noEmit`, build and unit tests pass — df1e01b
- [x] 3.2 Specs: pristine leaves without a prompt, dirty asks, cancel and Escape stay, confirm leaves and does not ask twice, a lost session passes — df1e01b
- [x] 3.3 A spec per report type shows that a value typed through its own controls makes the form dirty — df1e01b

#### Manual

- [x] 3.4 Staying keeps every typed value and the active tab and section in the bar — df1e01b
- [x] 3.5 The browser Back button asks too, and the address stays correct after choosing to stay — df1e01b

### Phase 4: Roster in the new layout

#### Automated

- [x] 4.1 Lint, `npx tsc --noEmit`, build and unit tests pass — 54e5df4
- [x] 4.2 Roster specs cover the earlier behaviour plus search, chips, both empty states and opening and closing the form — 54e5df4
- [x] 4.3 End-to-end tests pass — 54e5df4

#### Manual

- [x] 4.4 Add, edit and delete work at 390, 820 and 1280 px, in Polish and English — 54e5df4
- [x] 4.5 The form and the sheets work with the keyboard — 54e5df4

### Phase 5: Write a report from the roster, and documents

#### Automated

- [x] 5.1 Lint, `npx tsc --noEmit`, build and unit tests pass — 97a641a
- [x] 5.2 Hand-off specs cover one-time use, an unknown id, a failed load with retry, and the semester tab being active — 97a641a
- [x] 5.3 End-to-end tests pass — 97a641a

#### Manual

- [x] 5.4 "Write a report" fills the four student fields at 390 and 1280 px, and the other fields stay empty — 97a641a
- [x] 5.5 The documents agree with the code — 97a641a
