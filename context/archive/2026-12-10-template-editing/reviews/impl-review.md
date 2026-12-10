<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Templates Page with Editing

- **Plan**: context/changes/template-editing/plan.md
- **Scope**: Phases 1–7 of 7 (full plan)
- **Date**: 2026-12-10
- **Verdict**: NEEDS ATTENTION
- **Findings**: 0 critical, 3 warnings, 4 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | PASS |
| Safety & Quality | WARNING |
| Architecture | PASS |
| Pattern Consistency | WARNING |
| Success Criteria | PASS |

Success criteria run for this review: `npm run lint`, `npx tsc --noEmit`, `npm run build`, unit tests
(674 pass), and `npm run test:rules` (43 pass, on a separate emulator port because 8080 was in use).
The E2E spec was not run locally (port 8080 belonged to another emulator); the CI `e2e` job covers it.
The manual items 4.3–4.6, 5.x were re-checked in the built-in browser at 390/820/1280 px in PL and EN.

## Findings

### F1 — Second copy of the 60-character name limit

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/app/templates/template-list/template-list.component.ts:40
- **Detail**: `NAME_MAX_LENGTH = 60` duplicates the exported `TEMPLATE_NAME_MAX_LENGTH` in `templates.service.ts:62`. If the limit changes in one place, the duplicate name prefill can exceed it.
- **Fix**: Import `TEMPLATE_NAME_MAX_LENGTH` and drop the local constant.
- **Decision**: FIXED — imports TEMPLATE_NAME_MAX_LENGTH

### F2 — Editor `save()` does not check `busy()`

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/app/templates/template-editor/template-editor.component.ts:214-218
- **Detail**: Only the disabled submit button blocks a save while a delete runs. Any other call path could start an update during a delete; it would end in a handled `not-found`, so no data is lost.
- **Fix**: Add `|| this.busy()` to the early return.
- **Decision**: FIXED — `|| this.busy()` added, with a spec

### F3 — Duplicate asks to drop edits before the name dialog

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/app/templates/template-list/template-list.component.ts:211-224
- **Detail**: `duplicate()` runs `confirmLeave()` first. If the teacher chooses "Discard changes" and then cancels the name dialog, the editor still holds the edits and stays dirty; the next navigation asks again. Nothing is lost.
- **Fix**: After a confirmed leave, reset the editor to the saved values before opening the dialog.
  - Strength: The editor matches what the teacher just agreed to.
  - Tradeoff: Needs a way for the page to tell the editor to discard (a method or input).
  - Confidence: MED — the editor already has `discard()`; wiring it from the page is small.
  - Blind spot: Not checked how the page holds the editor reference.
- **Decision**: SKIPPED — listed as Should fix in the PR body; nothing is lost

### F4 — Rename of a template deleted in another tab recreates it

- **Severity**: ℹ️ OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/app/templates/templates.service.ts (update, rename path)
- **Detail**: The plan says `not-found` covers a template deleted elsewhere; the code reports it only on the in-place path. A batch delete of a missing document is a no-op, so a rename recreates it under the new name. The doc comment states this on purpose.
- **Fix**: None; documented behaviour.
- **Decision**: ACCEPTED — documented in the service

### F5 — Rules do not check the document's shape

- **Severity**: ℹ️ OBSERVATION
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: firestore.rules:103-110
- **Detail**: `update`, like the existing `create`, checks owner, allowlist and `createdAt`, not the keys. "A template never holds student identity or assessment" is enforced by `TemplatesService.normalizeFields` only. Not a regression.
- **Fix**: Optional later: `keys().hasOnly([...])` on create and update, with rules tests.
  - Strength: The store itself guarantees the invariant.
  - Tradeoff: Every future field needs a rules change.
  - Confidence: MED.
  - Blind spot: Older documents' exact key sets not checked.
- **Decision**: SKIPPED — pre-existing, optional hardening later

### F6 — List date label hardcodes `pl-PL`

- **Severity**: ℹ️ OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/app/templates/template-list/template-list.component.ts:245
- **Detail**: Dates show as `20.01.2027` in English too. The report forms use the same `DD.M.RRRR` format in both languages, so this is consistent with the app.
- **Fix**: None now.
- **Decision**: ACCEPTED — matches the app-wide date format

### F7 — Shared text controls are named by their placeholder

- **Severity**: ℹ️ OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: app-input-text / app-textarea (shared)
- **Detail**: In the accessibility tree the template name and realized-material fields are called "Wpisz wartość..." instead of their labels. This comes from the shared controls used by every form, not from this change.
- **Fix**: Separate follow-up for the shared controls.
- **Decision**: SKIPPED — shared controls, separate follow-up
