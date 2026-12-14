# Templates Page with Editing Implementation Plan

## Overview

S-13 (issue #88). `/templates` becomes the place where a teacher finds, edits and deletes their own
semester-report templates. Editing has save and discard, and unsaved changes are marked. A
template can be renamed in the editor, duplicated under a new name, and handed to a new semester
report ("Use in a new report"). `firestore.rules` lets the owner, and only the owner, update.

PRD: US-03, FR-010, FR-012, FR-019, FR-020. The PRD wins over the mockup `Szablony.dc.html` where they
disagree.

## Current State Analysis

- `/templates` is `TemplateListComponent` (`src/app/templates/template-list/`), which only lists and
  deletes. Templates are created and applied in the semester report's `TemplatePanelComponent`.
- `TemplatesService` (`templates.service.ts`) has `load`, `save`, `remove`, `validateName`,
  `nameKey`, `isEmpty` and `diff`. `TemplatesGateway` has `list`, `create` (`setDoc` at the name
  key) and `remove`. Nothing can update.
- The document id is the normalized name (`nameKey`). `firestore.rules:94-99` denies `update` to
  everyone. That denial is also the backstop against duplicate names, because a `setDoc` over an
  existing id is evaluated as an **update**.
- Stored values are exactly what the semester form held, after `toStored` (`semestr-report.component.ts:648-680`).
  `date` is `YYYY-MM-DD`. `ownEducationMaterial` can hold `'1'`, `'2'`, `null` (own materials, the
  cards), `true` (older documents) or `false` (untouched). `teachers` is an array in option order.
  `toCalendarDate` and `toControlDate` are module-level functions in `semestr-report.component.ts:190-215`.
- `UnsavedReportService` (`src/app/shell/`) asks before a dirty form is dropped. The shell registers
  the active report's form. `unsavedReportGuard` sits on `''`, and the header's sign-out calls
  `confirmLeave()` / `release()`. The dialog text is report-specific.
- `ReportStudentHandoffService` hands a student id from the roster to the shell in memory, and the
  shell opens the semester tab while an id waits. This is the pattern for "Use in a new report".
- Rules tests: `test/rules/report-templates.test.mjs` (projectId `britannia-reports`) has a test
  saying "update is denied, including for the owner".
- E2E: Playwright against emulators in CI (`test/e2e/`, `seed.spec.ts` is the reference shape,
  `fixtures/app.ts` has REST-cleaned fixtures).
- Staging deploy (`.github/workflows/deploy-staging.yml:80-85`) runs rules tests, deploys rules,
  then hosting, in that order.

## Desired End State

- On `/templates`, a teacher sees their templates with a search field. From 1024 px the editor sits
  beside the list. Below 1024 px the editor is a full screen with a back arrow, and the tablet uses
  the phone layout centred at max 760 px.
- The editor shows the name and all ten template fields with the same controls as the semester
  form. Any change shows "Unsaved changes" in the editor and on the list item. Save writes to the
  same template, and the list still has one entry. Discard restores the saved values.
- Leaving with unsaved changes (another template, another section, browser Back, sign-out) asks
  first.
- Renaming moves the template to the new name key atomically, keeps `createdAt` and leaves no copy.
  A name taken by another template is refused with the existing message.
- "Duplicate" asks for a name (prefilled "<name> (copy)"), creates a new template from the saved
  values and opens it.
- "Use in a new report" opens the semester report with the template applied.
- Rules: the owner may update their template. Another teacher, an outsider, an unverified email
  and an anonymous caller may not. An update may not change `createdAt`, so a `setDoc` over an
  existing name, which is the create path, is still denied.
- Every new label exists in `pl.json` and `en.json`.

### Key Discoveries:

- A `setDoc` over an existing document is a rules **update**. Opening `update` naively would let
  `TemplatesService.save` overwrite another template of the same name in a two-tab race. The create
  path always writes `createdAt: serverTimestamp()` (`templates.gateway.ts:76-80`), so "update keeps
  `createdAt`" separates a real edit from an overwrite.
- The editor must write stored values verbatim. Applying an edited template has to give the same
  form state, and therefore the same PDF, as a template saved from the form. `ownEducationMaterial`
  changes only when the teacher picks a book card; otherwise the stored value, `true` and `false`
  included, is kept unchanged.
- `UnsavedReportService` decides on `form.dirty`. The editor keeps `dirty` equal to "differs from the
  saved template": it marks the form pristine whenever the values equal the saved ones again. That
  way the service, the guard and the header work unchanged apart from the dialog text.
- The delete confirmation text says templates cannot be edited (`pl.json` `templates.confirmDelete.message`),
  and `templates.listLead` says templates are only saved in the report. Both become false.

## What We're NOT Doing

- "New template" on the templates page (creation stays in the semester report, FR-009).
- Report-type filter chips from the mockup. Only one type has templates until S-14.
- Templates for the year-end, Teddy Eddie and Cambridge reports (S-14).
- Live conflict detection between two tabs. A later save wins, as with students.
- Any change to a `pdfmake` document definition. The only edit in `semestr-report.component.ts` moves
  the two date-conversion functions to a helper without changing them.
- Changes to the header's known issues at 820 px / 390 px (parked until after the redesign).

## Implementation Approach

The work goes bottom-up so that every phase builds and is testable: rules, then data layer, then the
unsaved-changes seam, then UI, then the hand-offs, then E2E, then docs. The rules land in the same
PR. The staging workflow deploys rules before hosting, and the new rules keep the old app working
(it never updates, and its create path still gets denied over an existing id), so rules-first holds
without a manual step.

## Critical Implementation Details

- **Rename is one `writeBatch`:** `set` at the new key (with the stored `createdAt` kept, or
  `serverTimestamp()` when the cache holds `null`) plus `delete` at the old key. If the new key
  already exists, the `set` is an update whose `createdAt` differs, the rules deny it, and the whole
  batch fails. No half-renamed state can exist.
- **Book cards in the editor** follow the semester form: list → `'1'` and clear
  `ownTitleStudentBook`; title → `'2'` and clear `studentBookTitle`; own → `null` and clear both.
  The title fields are visible under the same condition as `syncBookVisibility`
  (`semestr-report.component.ts:705-708`).
- **Date:** the editor's `app-date` control holds what the adapter gives. Convert with the moved
  `toControlDate` when loading and `toCalendarDate` when saving, never by hand.

## Phase 1: Firestore rules

### Overview

The owner may update. An update may not change `createdAt`. Rules tests prove both.

### Changes Required:

#### 1. Templates rule

**File**: `firestore.rules`

**Intent**: Allow `update` for the owner on the allowlist, on the condition that `createdAt` is
unchanged. Rewrite the write-once comments (rule, header list, coverage list at the bottom, the
students rule's comparison) to say FR-020 replaced it, and why `createdAt` is the guard.

**Contract**: `allow update: if request.auth != null && request.auth.uid == uid && isAllowlisted()
&& request.resource.data.get('createdAt', null) == resource.data.get('createdAt', null);`
`read, create, delete` are unchanged.

#### 2. Rules tests

**File**: `test/rules/report-templates.test.mjs`

**Intent**: Replace "update is denied, including for the owner" with update coverage.

**Contract**: These cases are added:
- the owner updates `fields` / `name` (allowed);
- the owner `setDoc`s over an existing id with a new server timestamp (denied, the duplicate-name
  backstop);
- the owner updates `createdAt` (denied);
- teacher B updates A's template (denied);
- an outsider under their own uid, an unverified email and an anonymous caller update (denied);
- the owner renames in a batch, creating the new id and deleting the old one (allowed);
- a rename batch onto an existing id (denied, and the old document still exists).
`projectId` stays as it is.

### Success Criteria:

#### Automated Verification:

- Rules tests pass: `npm run test:rules`

#### Manual Verification:

- None for this phase (covered by the rules tests).

---

## Phase 2: Data layer: update, rename, date helper

### Overview

`TemplatesService.update(id, draft)` saves changes in place or renames atomically. The date
conversion becomes a shared helper.

### Changes Required:

#### 1. Date helper

**File**: `src/app/helper/templates/calendar-date.ts` (new) + spec; `src/app/semestr-report/semestr-report.component.ts`

**Intent**: Move `toNativeDate`, `toCalendarDate` and `toControlDate` unchanged, and import them in
the semester component. The PDF definition is not touched, and the semester spec's template
round-trip tests must stay green.

**Contract**: `toCalendarDate(value: unknown): string | null`, `toControlDate(value: unknown): Date | null`.

#### 2. Gateway

**File**: `src/app/templates/templates.gateway.ts`

**Intent**: Two SDK calls without decisions.

**Contract**: `update(uid, templateId, changes: Omit<ReportTemplateDocument, 'createdAt'>)` via
`updateDoc`, which never writes `createdAt`. `rename(uid, fromId, toId, document: ReportTemplateDocument)`
via `writeBatch`: `set` toId plus `delete` fromId, then `commit`.

#### 3. Service

**File**: `src/app/templates/templates.service.ts`, `template-failure-keys.ts`, `src/app/model/report-template.interface.ts`

**Intent**: `update` validates the name. If the key is unchanged, it calls `gateway.update`. If the
key changed, it refuses `name-taken` when another cached template has the key, and otherwise calls
`gateway.rename`, keeping `createdAt` (`serverTimestamp()` when `null`). On success it replaces the
cached entry (new id on a rename) and returns the saved `ReportTemplate`. A new failure `not-found`
covers a template that another tab deleted, i.e. Firestore `not-found` on `updateDoc`. It gets a
key in `FAILURE_KEYS` and a PL/EN message.

**Contract**: `update(templateId: string, draft: ReportTemplateDraft): Promise<TemplatesResult<ReportTemplate>>`.
`TemplatesFailure` gains `'not-found'`.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm test -- --watch=false --browsers=ChromeHeadless` (new service cases: update
  in place, rename, rename onto a taken name, rename onto own name with different case = in place,
  not-found, permission-denied, cache replaced, no second entry; helper spec)
- Lint and types pass: `npm run lint`, `npx tsc --noEmit`

#### Manual Verification:

- None for this phase.

---

## Phase 3: Unsaved-changes prompt for templates

### Overview

The existing prompt also covers the templates page, with its own wording.

### Changes Required:

#### 1. Service and route

**File**: `src/app/shell/unsaved-report.service.ts`, `src/app/app.routes.ts`, i18n

**Intent**: `register` takes an optional dialog copy (title, message, stay, leave keys), and the
report's copy stays the default. `/templates` gets `canDeactivate: [unsavedReportGuard]`. The
header's sign-out needs no change.

**Contract**: `register(formSource: ReportFormSource, copy?: UnsavedCopy)`. New keys
`unsavedTemplate.{title,message,stay,leave}` in both files.

### Success Criteria:

#### Automated Verification:

- Unit tests pass (service: custom copy shown, default copy unchanged; shell and header specs
  still green)

#### Manual Verification:

- None for this phase (exercised in Phase 4).

---

## Phase 4: Templates page: list, search and editor

### Overview

A list with search and the editor, laid out as in the mockup.

### Changes Required:

#### 1. Page

**File**: `src/app/templates/template-list/*`

**Intent**: The route component becomes the page. It holds the list column (title with count, lead,
search, items with name, type, course, date and an "Unsaved changes" tag on the edited one), the
selected id, and the editor. From 1024 px both sit side by side and the first template is selected.
Below 1024 px the page shows either the list or the full-screen editor, with a back arrow. Choosing
another template or going back goes through `UnsavedReportService.confirmLeave()`. The page
registers the editor's form with the template copy on init and clears it on destroy. Loading,
failure and retry stay as they are. Delete moves into the editor's header, with the updated
confirmation text.

**Contract**: Uses `LayoutService.isDesktop` and the `$tablet` / `$desktop` tokens. Search folds
case and Polish diacritics like `filterStudents` (export its normalizer, or add
`helper/templates/filter-templates.ts` with a spec).

#### 2. Editor

**File**: `src/app/templates/template-editor/*` (new)

**Intent**: A reactive form with the name plus the ten domain fields, using the same shared
controls and option lists as the semester form: `app-segment` report type, `app-date`, `app-select`
course, `app-chips` teachers, `app-choice-cards` books plus title select or input,
`app-textarea` realized material, `app-select` signature, `mat-checkbox` exam-recommendation
section. It shows the "a template never contains a student's name or marks" note. It has Save
(disabled when unchanged or saving), Discard (restores the saved values) and a header with
Duplicate, Delete and "Use in a new report" (the last two are wired in Phase 5). Errors from
`update` appear inline (name errors under the name) or in a snackbar.

**Contract**: `template = input.required<ReportTemplate>()`, a public `form` (read by the page for
the prompt), and outputs `saved(ReportTemplate)`, `deleteRequested`, `duplicateRequested`,
`useRequested`. `form.dirty` always equals "differs from the saved template". The fields it emits
are in stored shape, and `ownEducationMaterial` is written only after a card choice.

#### 3. Translations

**File**: `src/assets/i18n/pl.json`, `en.json`

**Intent**: New editor, search, unsaved-tag and success keys. `listLead`, `listEmpty` and
`confirmDelete.message` are rewritten so they no longer claim templates cannot be edited.

### Success Criteria:

#### Automated Verification:

- Unit tests pass (editor: loads stored values, book-card mapping both ways, `true`/`false` kept
  verbatim, date round-trip, dirty tracks the difference, discard, save calls `update` with
  stored-shape fields, never writes identity or per-student keys; page: search, selection,
  prompt before switching, layout switch)
- Lint, types and build pass: `npm run lint`, `npx tsc --noEmit`, `npm run build`

#### Manual Verification:

- Edit, save, reload: one template with the new content; discard restores; tag appears and goes
- Rename works; renaming onto another template's name is refused
- Prompt appears on switching template, section change and sign-out with unsaved changes
- Phone (< 640), tablet (640–1023) and desktop (≥ 1024), PL and EN, no console errors

**Implementation Note**: pause for manual confirmation after this phase.

---

## Phase 5: Duplicate and "Use in a new report"

### Overview

The two editor actions from the mockup.

### Changes Required:

#### 1. Duplicate

**File**: `src/app/templates/template-name-dialog/*`, the page

**Intent**: The name dialog gets an optional initial name and title key. Duplicate first passes
`confirmLeave()`, opens the dialog prefilled with `templates.copyName` ("{{name}} (kopia)", cut to
60 characters), calls `TemplatesService.save` with the **saved** fields of the source, and selects
the new template.

**Contract**: `TemplateNameDialogData` gains `initialName?: string`, `titleKey?: string`. Existing
callers are unchanged.

#### 2. Use in a new report

**File**: `src/app/templates/report-template-handoff.service.ts` (new), `src/app/shell/shell.component.ts`,
`src/app/templates/template-panel/template-panel.component.ts`

**Intent**: The same shape as `ReportStudentHandoffService`. The page requests the id and navigates
to `/`, and the guard asks if the editor has unsaved changes. The shell opens the semester tab while
an id waits and clears it on destroy. The panel takes the id once after its load and runs its
ordinary apply path, so the form is blank, no prompt appears and an empty template is still a
no-op. An unknown id is dropped.

**Contract**: `request(id)`, `take(): string | null`, `clear()`, `templateId` signal.

### Success Criteria:

#### Automated Verification:

- Unit tests pass (handoff service, shell picks semester tab for a waiting template, panel applies
  it once and drops an unknown id, duplicate flow)
- Lint, types and build pass

#### Manual Verification:

- Duplicate creates a second template with the chosen name and opens it
- "Use in a new report" opens the semester report with the template applied

**Implementation Note**: pause for manual confirmation after this phase.

---

## Phase 6: E2E

### Overview

One Playwright spec, driven by `/10x-e2e`: edit, then save, with no copy, and discard.

### Changes Required:

#### 1. Spec and fixture

**File**: `test/e2e/template-editing.spec.ts` (new), `test/e2e/fixtures/app.ts`

**Intent**: A `template` fixture seeds one template with a per-run name over the emulator REST API
and deletes it afterwards. The spec opens Templates, changes the realized material, sees the unsaved
tag, saves, reloads and finds exactly one item with that name and the new content. It then changes a
value, discards, and sees the saved value back. It uses role-based locators and no `waitForTimeout`.

### Success Criteria:

#### Automated Verification:

- `npm run e2e -- template-editing` passes locally against emulators, and the CI `e2e` job is green

---

## Phase 7: Documentation

### Changes Required:

**File**: `src/CLAUDE.md`, `docs/architecture.md`, `context/foundation/roadmap.md` (baseline line
"template updates are denied")

**Intent**: Templates are mutable for the owner (FR-020): the folder map gets `template-editor/`
and the handoff service, the router paragraph and the students paragraph's "write-once" comparison
are updated, and architecture shows the new handoff, the guard on `/templates` and the removed
write-once note. Per `lessons.md`, the sections the change contradicts are fixed too.

### Success Criteria:

#### Automated Verification:

- `npm run lint` passes (no code change expected)

---

## Testing Strategy

### Unit Tests:

- Service: update in place, rename, name-taken on rename, case-only rename stays in place,
  not-found, permission-denied, cache has one entry.
- Editor: stored-shape round trip (including `ownEducationMaterial` `true` / `false` / `null` /
  `'1'` / `'2'`, date), dirty equals difference, discard, no identity or per-student keys.
- Page: search with diacritics, selection, prompt on switch, desktop/mobile layout.
- Handoff, shell and panel for "Use in a new report"; duplicate.

### Integration Tests:

- Rules tests (Phase 1) and the E2E spec (Phase 6).

### Manual Testing Steps:

1. Open Templates on desktop, edit a template, check the tag, save, reload: one item, new content.
2. Change something, discard: back to saved values.
3. Rename; rename onto another template's name → refusal message.
4. With unsaved changes: switch template, go to Students, sign out → prompt each time.
5. Duplicate → name dialog → new template opens.
6. "Use in a new report" → semester report with the template applied.
7. Repeat at 390, 820 and 1280 px, in PL and EN; console clean.

## Migration Notes

No data migration: stored documents keep their shape and `schemaVersion: 1`. Rules reach staging
before hosting through the deploy workflow. After the merge, check the live staging rules (Firebase
MCP `firebase_get_security_rules`) contain the new `update` line.

## References

- Roadmap S-13: `context/foundation/roadmap.md:210-220`
- Mockup: `C:\dev\britannia-redesign-review\Szablony.dc.html` (not committed)
- Handoff pattern: `src/app/students/report-student-handoff.service.ts`
- Stored-shape conversion: `src/app/semestr-report/semestr-report.component.ts:592-708`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Firestore rules

#### Automated

- [x] 1.1 Rules tests pass: `npm run test:rules` — 54ebdc4

### Phase 2: Data layer: update, rename, date helper

#### Automated

- [x] 2.1 Unit tests pass (service update/rename cases, helper spec) — 2fd657c
- [x] 2.2 Lint and types pass — 2fd657c

### Phase 3: Unsaved-changes prompt for templates

#### Automated

- [x] 3.1 Unit tests pass (custom copy, default unchanged, shell and header green) — 42d9166

### Phase 4: Templates page: list, search and editor

#### Automated

- [x] 4.1 Unit tests pass (editor and page) — 76e98f0
- [x] 4.2 Lint, types and build pass — 76e98f0

#### Manual

- [x] 4.3 Edit, save, reload: one template with new content; discard restores; tag appears and goes — 76e98f0
- [x] 4.4 Rename works; renaming onto another template's name is refused — 76e98f0
- [x] 4.5 Prompt on switching template, section change and sign-out with unsaved changes — 76e98f0
- [x] 4.6 Phone, tablet and desktop, PL and EN, no console errors — 76e98f0

### Phase 5: Duplicate and "Use in a new report"

#### Automated

- [x] 5.1 Unit tests pass (handoff, shell, panel, duplicate) — ea461d5
- [x] 5.2 Lint, types and build pass — ea461d5

#### Manual

- [x] 5.3 Duplicate creates a second template with the chosen name and opens it — ea461d5
- [x] 5.4 "Use in a new report" opens the semester report with the template applied — ea461d5

### Phase 6: E2E

#### Automated

- [x] 6.1 `npm run e2e -- template-editing` passes locally, CI e2e job green — cedd20b

### Phase 7: Documentation

#### Automated

- [x] 7.1 `npm run lint` passes — 64d5e78
