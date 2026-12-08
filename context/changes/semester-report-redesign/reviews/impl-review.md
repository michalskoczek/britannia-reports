<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Semester report in the new layout

- **Plan**: context/changes/semester-report-redesign/plan.md
- **Scope**: All phases (1–6 of 6)
- **Date**: 2026-12-08
- **Verdict**: APPROVED
- **Findings**: 0 critical, 1 warning, 4 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | PASS |
| Safety & Quality | WARNING |
| Architecture | PASS |
| Pattern Consistency | PASS |
| Success Criteria | PASS |

Success criteria: lint, `tsc --noEmit`, build and 481/481 unit tests green on 2026-12-08 (after the Phase 6 commit). Row 6.2 (e2e in CI) is open by design until CI runs on the PR; e2e passed locally (4/4 and the seed). Every planned item matches the plan together with its recorded adaptations (book cards write `'1'` / `'2'` / `null`; `generatePDF()` and `createForm()` untouched; collapsed content kept in the DOM; `tab-group/` removed; preview grid area reserved; deleting templates only on `/templates`).

## Findings

### F1 — The save dialog can be closed while a save is running

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/app/templates/template-name-dialog/template-name-dialog.component.ts:68
- **Detail**: `submit()` awaits `data.save(name)` but the dialog stays closable (Escape, backdrop) while `saving()` is true. If the teacher closes it and the save then fails (duplicate name found server-side, network error), `failureKey` is set on a destroyed dialog and the teacher sees nothing; the old inline panel showed every failure.
- **Fix**: Set `dialogRef.disableClose = true` for the duration of the save and restore it in `finally`, with a spec.
- **Decision**: FIXED (dialogRef.disableClose while saving, with a spec)

### F2 — `ReportTypeSheetComponent` has no spec of its own

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/app/shared/components/UI/report-nav/report-type-sheet/report-type-sheet.component.ts
- **Detail**: `report-nav.component.spec.ts` mocks `MatBottomSheet`, so the sheet's template and `dismiss(tab)` are not exercised by any spec. The flow is covered by the manual check at 390 px.
- **Fix**: Add a small spec (renders the four types, dismisses with the chosen tab).
- **Decision**: SKIPPED (owner chose the three pr-reviewer/impl-review fixes; the sheet stays covered by the manual check at 390 px)

### F3 — `seed.spec.ts` gained an expand step beyond a locator change

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: test/e2e/seed.spec.ts:107
- **Detail**: The plan allowed only locator changes. The seed now clicks "Edytuj dane ucznia" and waits on `aria-expanded`, because a pick folds the identity fields away. Original assertions are unchanged; the added lines are state waits.
- **Fix**: Mention it in the PR body; no code change.
- **Decision**: ACCEPTED (noted in the PR body)

### F4 — Phase 4 adaptation text is superseded by Phase 5

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: context/changes/semester-report-redesign/change.md ("Adaptation (Phase 4)", first bullet)
- **Detail**: It says the collapsed line has no template name because the panel does not emit one; Phase 5 added `appliedName` and the collapsed line shows it.
- **Fix**: Append "(superseded in Phase 5: `appliedName`)" to that bullet.
- **Decision**: FIXED (note appended in change.md)

### F5 — The collapsed line keeps the template name after manual edits

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/app/semestr-report/semestr-report.component.ts (`appliedTemplateName`)
- **Detail**: After applying a template, editing the fields it filled does not clear the name in the collapsed context line or the dropdown. It reads as "template applied", not "fields equal the template". Display only; nothing reaches the PDF.
- **Fix**: Keep as is (it names the last applied template, like the mockup); revisit with S-13 template editing if needed.
- **Decision**: ACCEPTED (names the last applied template; revisit with S-13)
