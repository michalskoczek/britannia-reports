# Templates for all reports Implementation Plan

## Overview

Extend report templates (FR-009…FR-012, FR-020) from the semester report to the year-end, Teddy Eddie and Cambridge reports (FR-021, roadmap S-14, issue #89). A teacher can save a template from each report, apply it there with the FR-011 overwrite confirmation, and list, filter, edit, duplicate, delete and "use in a new report" every template on the `/templates` page.

## Current State Analysis

- A stored template has no report kind. `users/{uid}/reportTemplates/{id}` holds `{schemaVersion: 1, name, nameKey, createdAt, fields}`, the id is the normalized name, and `fields` is the semester form's ten controls (`src/app/model/report-template.interface.ts:20-48`). `fields.reportType` already exists and means the **period** (`ReportType.SEMESTER | TRIMESTER`), not the kind of report.
- `src/app/templates/template-domain.ts` holds one domain (`TEMPLATE_DOMAIN`, 10 fields), its defaults, and the semester partition (identity 4, per-student 12, unreachable 22), asserted in `semestr-report.component.spec.ts:311-357`.
- `TemplatesService` (`templates.service.ts`) checks duplicates against the whole cached list (:199-203, :285-287), and `isEmpty`/`diff`/`normalizeFields` iterate the single semester domain (:332-423). `normalizeFields` drops unknown keys, so another kind's fields would be lost on read today.
- `TemplatesGateway` is kind-agnostic (one collection, unfiltered `getDocs`).
- `firestore.rules` checks only ownership, the allowlist and an unchanged `createdAt` on update; it never reads the id's shape or the document's fields. **No rules change is needed** for a new id scheme or a new top-level field.
- `TemplatePanelComponent` is mounted only in the semester form (`semestr-report.component.html:26-31`): input `currentFields`, outputs `apply` and `appliedName`. The year-end, Teddy Eddie and Cambridge forms each have a one-column context strip (the picker) with a comment "no template panel (S-14)".
- `/templates` (`template-list/`) shows name, period label, course and date per card; no type label, no type filter (deferred to S-14 by S-13, `context/archive/2026-12-10-template-editing/plan.md:78`). Search matches name and `fields.course`.
- `TemplateEditorComponent` renders the semester form's ten fields only (`EditorControls`, `toStored`, `onBookChoice`, the period segment).
- "Use in a new report": `ReportTemplateHandoffService` holds an id; `ShellComponent.initialTab()` opens the semester tab when an id waits (`shell.component.ts:21, :66-73`).
- Form facts per report (research, 2026-12-14):
  - **Year-end** (31 controls, no validators): the picker writes `studentName` and `class`. Book cards bind a local `bookChoice`, material cards a local `materialChoice` that syncs from `allMaterialCompleted`/`halfMaterialCompleted` on any write. `isCheckedBook`/`isCheckedOwnTitle` are not synced by a programmatic write, so an apply must sync them, or a stored title stays in `form.value` and the PDF behind a hidden field.
  - **Teddy Eddie** (14 controls): the picker writes `studentName` only. `age` has a `valueChanges` subscription that rebuilds both path tables on **every** write, including programmatic ones and a write of the same value.
  - **Cambridge** (47 controls): the picker writes `studentName` and `class`. A raw write of `typeOfExam` shows the skill cards but adds or removes no rows (pinned by a spec); only `onExamTypeChoice` → `startExamTypeOver` clears and seeds one test per skill dated today, after a confirmation when a test is filled.

## Desired End State

- Each of the four report forms has a "Szablon" column in its context strip with the template dropdown (only templates of that report's kind) and "Zapisz jako szablon"; the collapsed context line shows the applied template's name.
- Applying writes only that kind's template fields, asks first when it would overwrite or clear something the teacher filled, and never touches student identity or assessment.
- `/templates` lists all templates with a type label, filter chips (Wszystkie / Semestralny / Całoroczny / Cambridge / Teddy Eddie) combined with the search, and an editor showing that kind's fields. Duplicate keeps the kind. "Use in a new report" opens the matching report.
- Two templates of **different** kinds may share a name; within one kind names stay unique.
- Existing semester templates load, apply, edit, rename, duplicate and delete exactly as before, with no data migration.
- Verify: unit specs (partition per form, service per kind, panel, list, editor, shell), one Playwright spec, the browser check at 390/820/1280 px in PL and EN.

### Key Discoveries:

- `fields.reportType` is the semester period; the new discriminator must be named differently (`kind`, top-level) — `src/app/shared/enum/report-type.enum.ts`.
- Rules do not inspect ids or shape — `firestore.rules:102-111`; S-13 review F5 left `hasOnly` hardening for later.
- Teddy Eddie's `age` subscription rebuilds the paths on any write — `teddy-eddie-report.component.ts:199-208`.
- Cambridge's raw `typeOfExam` write keeps rows by design; the reseed path is `startExamTypeOver` — `cambridge-report.component.ts:186-192, :398-449`.
- Year-end apply needs the book-title visibility sync — `year-report.component.ts:396-402, :465-481`, PDF :695-698.
- The e2e seed duplicates `nameKey` and writes a semester shape — `test/e2e/fixtures/app.ts:156-185`.

## What We're NOT Doing

- No "New template" button on `/templates`: templates are still created from a report (as in S-13).
- No change to `firestore.rules`, no `hasOnly` shape validation, no data migration, no `schemaVersion` bump.
- No change to any `pdfmake` document definition or its builders. Apply writes the same values a teacher's own choices write.
- No path rows (year-end development path, Teddy Eddie paths, Cambridge tests) inside a template: they are per-student.
- No moving a template between kinds; the kind is fixed at save.
- The known header issues at 820 px and 390 px (memory note) are not fixed here.
- Removing unreachable controls from any form.

## Implementation Approach

One registry describes each kind: its field list, defaults, and the label key per field. The service, panel, list and editor read the registry instead of the semester constants, so the semester path becomes the first entry rather than a special case. Each report component owns the translation between its template payload and its form (as the semester one does today), including that form's seams (book visibility, age, exam type).

Document shape: add a top-level `kind: 'semester' | 'year' | 'teddyEddie' | 'cambridge'`; a document without `kind` is a semester template, which is what keeps every existing document valid. Document id: semester keeps `nameKey` (unchanged); the other kinds use `<kind>|<nameKey>`, and `|` becomes an invalid character in a template name (`name-invalid`), so a new semester name can never collide with a prefixed id. Duplicate checks compare within one kind.

## Critical Implementation Details

- **Teddy Eddie `age`**: write `age` only when the template's value differs from the form's, because any write rebuilds both paths and wipes their rows. The confirmation lists `age` with a label that says the paths start over.
- **Cambridge `typeOfExam`**: when the template's type differs from the form's, the apply runs the same start-over as a chip click (clear all exam arrays, seed one test per skill for the new type, or none for an empty type) but **without** the component's own dialog: the template confirmation already asked, because a filled `typeOfExam` that changes is listed as overwritten/cleared. When the type is equal, no row is touched. `examTypeChoice` must end up showing the new type.
- **Order inside each apply**: patch the plain fields first, then the field with a side effect (`age`, `typeOfExam`), then the visibility sync, so a subscription never sees a half-written payload.

## Phase 1: Kind-aware model, domains and service

### Overview

Templates know their report kind; each kind has its own field domain and partition; the service saves, reads, compares and diffs per kind. No UI change; the semester panel keeps working.

### Changes Required:

#### 1. Model

**File**: `src/app/model/report-template.interface.ts`

**Intent**: Add the kind and per-kind field types, keeping the semester type's shape and meaning.

**Contract**: `type TemplateKind = 'semester' | 'year' | 'teddyEddie' | 'cambridge'`; `SemesterTemplateFields` (today's `ReportTemplateFields`, which may stay as an alias), `YearTemplateFields` (date, course, teachers, ownEducationMaterial, studentBookTitle, ownTitleStudentBook, realizedMaterial, allMaterialCompleted, halfMaterialCompleted, signature), `TeddyEddieTemplateFields` (date, age), `CambridgeTemplateFields` (date, course, teachers, signature, typeOfExam); a `TemplateFieldsByKind` map. `ReportTemplate`, `ReportTemplateDraft` and `ReportTemplateDocument` gain `kind`. `date` is `YYYY-MM-DD | null` in every kind.

#### 2. Domain registry and partitions

**File**: `src/app/templates/template-domain.ts`

**Intent**: One entry per kind with its field list and defaults (matching that form's `createForm()`), plus the identity / per-student / unreachable sets for the three new forms, data only.

**Contract**: `TEMPLATE_DOMAINS: Record<TemplateKind, { fields: readonly string[]; defaults: … }>`; the existing semester exports stay (semester spec keeps passing). Year: identity `studentName, class`; per-student `eofEvaluation, frequency, certificationPurposeOnThisYear, readinessToContinueOnNextLevel, examRecommendationInTable, parentDecision, recommendationInNextYear`, the seven `*Delete` toggles, `developmentLanguageSkillsArray`, `additionalComment`; unreachable `name, sex, comments`. Teddy Eddie: identity `studentName`; per-student `teddyEddieArray, developmentLanguageSkillsArray`; unreachable `name, class, course, avgMark, frequency, learningRecommendations, additionalComment, signature, recommendations`. Cambridge: identity `studentName, class`; per-student the 12 exam arrays, `comments`, `examRecommendationOptions`, `examRecommendationResult`; unreachable the rest.

#### 3. Service

**File**: `src/app/templates/templates.service.ts`

**Intent**: Every decision becomes per kind.

**Contract**: `templateId(kind, name)` (semester → `nameKey`, others → `<kind>|<nameKey>`); `validateName` rejects `|`; `templatesOf(kind): Signal<readonly ReportTemplate[]>`; `save(draft)` / `update(id, draft)` check duplicates within `draft.kind` and write `kind`; `isEmpty(kind, fields)`, `diff(kind, fields, current)` iterate that kind's domain; `toTemplate` reads `kind` (absent or unknown → `semester`) and normalizes fields with that kind's domain. Sorting stays by name.

#### 4. Specs

**Files**: `templates.service.spec.ts`, `year-report.component.spec.ts`, `teddy-eddie-report.component.spec.ts`, `cambridge-report.component.spec.ts`

**Intent**: Prove the split for each form and the per-kind service behaviour.

**Contract**: Each new form spec asserts its four sets are pairwise disjoint, cover `Object.keys(form.controls)` exactly once, and that the domain defaults equal the fresh form's values. Service specs: a document without `kind` reads as semester; same name allowed in two kinds and refused twice in one; rename within a kind; `|` refused; `diff`/`isEmpty` for each kind.

### Success Criteria:

#### Automated Verification:

- Lint passes: `npm run lint`
- Types pass: `npx tsc --noEmit`
- Unit tests pass: `npm test -- --watch=false --browsers=ChromeHeadless`
- Build passes: `npm run build`

#### Manual Verification:

- An existing semester template still applies in the semester report (local emulator)

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 2: Template panel in the year-end, Teddy Eddie and Cambridge reports

### Overview

The panel becomes kind-aware and appears in the three forms; each form applies its own payload safely.

### Changes Required:

#### 1. Panel

**File**: `src/app/templates/template-panel/template-panel.component.ts`

**Intent**: Lists, saves, diffs and confirms for one kind; label keys come from the registry.

**Contract**: new required input `kind: TemplateKind`; `currentFields` typed per kind; `apply` emits that kind's fields; the dropdown shows `templatesOf(kind)`; the handoff is taken only when its kind matches.

#### 2. Report forms

**Files**: `year-report.component.{ts,html}`, `teddy-eddie-report.component.{ts,html}`, `cambridge-report.component.{ts,html}` (and `semestr-report.component.html` for `[kind]="'semester'"`)

**Intent**: Add the "Szablon" column, the `templateFields()` signal fed from `form.valueChanges`, `applyTemplateFields`, and the applied name in the collapsed context line, as the semester form does.

**Contract**: Year: patch the ten fields (`date` via `toControlDate`, `ownEducationMaterial` verbatim), then sync book-title visibility. Teddy Eddie: patch `date`; write `age` only when it differs. Cambridge: patch `date, course, teachers, signature`; on a different `typeOfExam` run the start-over without the second dialog and set `examTypeChoice`. No PDF builder change.

#### 3. i18n

**Files**: `src/assets/i18n/pl.json`, `en.json`

**Intent**: Labels for the new confirmation items and kind-specific save-dialog lead texts, in both languages.

**Contract**: `templates.fields.{allMaterialCompleted, halfMaterialCompleted, age, typeOfExam}` (age and typeOfExam say what happens to paths/tests), `templates.saveDialog.lead` per kind; the semester-only wording of existing keys made neutral where they are now shared.

#### 4. Specs

**Intent**: For each form: apply writes only the template domain and leaves identity, per-student and unreachable controls at their prior values; year book visibility follows an apply; Teddy Eddie keeps path rows when `age` is equal and rebuilds when it differs; Cambridge seeds rows on a new type, keeps them on an equal type, clears the other family on a confirmed change; save sends the right kind. Panel spec: filters by kind, handoff kind match.

### Success Criteria:

#### Automated Verification:

- Lint passes: `npm run lint`
- Types pass: `npx tsc --noEmit`
- Unit tests pass: `npm test -- --watch=false --browsers=ChromeHeadless`
- Build passes: `npm run build`
- i18n parity spec passes (part of the unit suite)

#### Manual Verification:

- In each of the three reports a template saves, appears only in its own report's dropdown, applies, and asks before overwriting filled fields
- Semester templates still work in the semester report

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 3: Templates page for all kinds

### Overview

`/templates` shows, filters and edits templates of every kind and hands one to the matching report.

### Changes Required:

#### 1. List

**Files**: `template-list.component.{ts,html,scss}`, `src/app/helper/templates/filter-templates.ts`

**Intent**: Type filter chips (Wszystkie + four kinds) combined with the search; a type label on each card; card details per kind (semester: period, course, date; year/Cambridge: course, date; Teddy Eddie: age, date). Empty states for "no templates of this type".

**Contract**: `filterTemplates(templates, search, kind | 'all')`; the chips use `app-chips` (single) and scroll sideways below 640 px as in the mockup. Duplicate keeps the kind.

#### 2. Editor

**Files**: `template-editor.component.{ts,html,scss}`

**Intent**: Render and save the selected template's kind: build the form from that kind's domain, show that kind's controls with the option lists the matching report uses, keep "dirty = differs from saved" for every kind.

**Contract**: the editor takes the template's `kind` from the template; the period segment, book cards and exam-recommendation checkbox stay semester-only; year adds the material cards; Teddy Eddie shows date and age; Cambridge shows date, course, teachers, exam type and signature.

#### 3. Handoff and shell

**Files**: `report-template-handoff.service.ts`, `src/app/shell/shell.component.ts`, `template-list.component.ts`

**Intent**: "Use in a new report" opens the report of the template's kind.

**Contract**: `request(id, kind)`; `initialTab()` maps the waiting kind to its tab id (`semester-report`, `end-of-year-report`, `teddy-eddie-report`, `cambridge`); the student handoff keeps opening the semester tab.

#### 4. i18n and specs

**Intent**: Labels for chips, type labels and empty states in PL and EN; list, editor, shell and handoff specs per kind.

### Success Criteria:

#### Automated Verification:

- Lint passes: `npm run lint`
- Types pass: `npx tsc --noEmit`
- Unit tests pass: `npm test -- --watch=false --browsers=ChromeHeadless`
- Build passes: `npm run build`

#### Manual Verification:

- Filter chips and search work together; each card shows its type
- Editing, renaming, duplicating and deleting work for a template of each kind
- "Use in a new report" opens the right report with the fields filled
- Layout works below 640 px, 640–1023 px and from 1024 px, in PL and EN

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 4: E2E and documentation

### Overview

One browser test for the new cross-page flow, and the docs that describe templates.

### Changes Required:

#### 1. E2E

**Files**: `test/e2e/fixtures/app.ts`, new `test/e2e/year-end-template.spec.ts`

**Intent**: The seed fixture takes a kind (default semester) and builds the id the same way as the service. The spec: save a template from the year-end report → it appears on `/templates` with the "Całoroczny" label and under its chip → "Use in a new report" opens the year-end report with the fields filled. Follows `/10x-e2e` rules (role/label locators, no `waitForTimeout`, unique names, cleanup).

#### 2. Docs

**Files**: `docs/architecture.md`, `src/CLAUDE.md`

**Intent**: The handoff opens the report of the template's kind; templates exist for all four kinds; `template-domain.ts` holds four domains and partitions; the kind and id scheme.

### Success Criteria:

#### Automated Verification:

- E2E passes: `npx playwright test test/e2e/year-end-template.spec.ts`
- Existing template e2e still passes: `npx playwright test test/e2e/template-editing.spec.ts`
- Lint passes: `npm run lint`

#### Manual Verification:

- Docs read correctly and agree with the code

---

## Testing Strategy

### Unit Tests:

- Partition per form (year-end, Teddy Eddie, Cambridge), as for the semester form
- Service: kind defaulting, per-kind uniqueness, `|` rejection, diff and isEmpty per kind
- Apply per form: only template fields change; side-effect fields handled as above
- Panel, list (chips + search), editor per kind, shell tab choice

### Integration Tests:

- One Playwright spec (year-end save → templates page → use in new report)

### Manual Testing Steps:

1. Save a template in each of the three reports; check it lists only in that report
2. Apply over a filled form; check the confirmation and that the student's name and marks stay
3. Teddy Eddie: apply with the same age keeps path rows; a different age asks first
4. Cambridge: apply a template with an exam type to an empty form seeds one test per skill
5. Templates page: chips, labels, edit/duplicate/delete per kind, use in new report
6. An existing semester template still works everywhere

## Migration Notes

No migration. A stored document without `kind` is a semester template, and semester ids are unchanged. Rules are unchanged, so there is no rules-first deploy.

## References

- Issue: https://github.com/michalskoczek/britannia-reports/issues/89
- S-13 plan: `context/archive/2026-12-10-template-editing/plan.md`
- Semester apply: `src/app/semestr-report/semestr-report.component.ts:527-535, :593-624`
- Mockups: `C:\dev\britannia-redesign-review\Szablony.dc.html` (not committed)

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Kind-aware model, domains and service

#### Automated

- [x] 1.1 Lint passes — 56d1202
- [x] 1.2 Types pass — 56d1202
- [x] 1.3 Unit tests pass — 56d1202
- [x] 1.4 Build passes — 56d1202

#### Manual

- [x] 1.5 An existing semester template still applies in the semester report — 56d1202

### Phase 2: Template panel in the year-end, Teddy Eddie and Cambridge reports

#### Automated

- [x] 2.1 Lint passes — 8a2292c
- [x] 2.2 Types pass — 8a2292c
- [x] 2.3 Unit tests pass — 8a2292c
- [x] 2.4 Build passes — 8a2292c
- [x] 2.5 i18n parity spec passes — 8a2292c

#### Manual

- [x] 2.6 Templates save, list per report, apply and confirm in the three reports — 8a2292c
- [x] 2.7 Semester templates still work in the semester report — 8a2292c

### Phase 3: Templates page for all kinds

#### Automated

- [x] 3.1 Lint passes — 64143e9
- [x] 3.2 Types pass — 64143e9
- [x] 3.3 Unit tests pass — 64143e9
- [x] 3.4 Build passes — 64143e9

#### Manual

- [x] 3.5 Filter chips and search work together; each card shows its type — 64143e9
- [x] 3.6 Edit, rename, duplicate and delete work for each kind — 64143e9
- [x] 3.7 Use in a new report opens the right report — 64143e9
- [x] 3.8 Layout works at three widths in PL and EN — 64143e9

### Phase 4: E2E and documentation

#### Automated

- [x] 4.1 New year-end template e2e passes — 76c4e66
- [x] 4.2 Existing template-editing e2e passes — 76c4e66
- [x] 4.3 Lint passes — 76c4e66

#### Manual

- [x] 4.4 Docs agree with the code — 76c4e66

### Review fixes

Fixes from the browser check and the implementation review (`reviews/impl-review.md`), after the epilogue:

- [x] F1 Duplicate dialog shows the template kind's lead — 5eed534
- [x] F2 Legacy semester names with `|` stay editable in place
- [x] F4 Rules comments name the kind and the `<kind>|` id; rules scenarios for a kind-prefixed id (create beside a semester name, update in place, duplicate denied, other teacher denied)

### PDF fidelity check

- Date: 2026-12-14
- Report types compared: semester, year-end, Cambridge, Teddy Eddie (both fixtures each, `npm run test:capture`, headed Chrome, pl-PL)
- Before: worktree at 1f0929e (merge base with `origin/develop`), same machine and dependencies
- Result: all eight pairs have the same size and differ only in the creation date and the trailer `/ID` (`cmp -l`, §7), so every content stream is byte-identical; no visible difference
- Template apply: `src/app/shared/testing/pdf-fidelity/template-apply-fidelity.spec.ts` compares the document definition from the teacher's own choices (book and material cards, exam-type chip, age select) with the one after `applyTemplateFields` from another starting state, for the year-end (two cases), Cambridge and Teddy Eddie reports — equal. A mutation check (year apply skipping `studentBookTitle`, Cambridge apply without the reseed) turned three of the four red.
- Verdict: no visible differences
