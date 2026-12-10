<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Teddy Eddie report in the new layout

- **Plan**: context/changes/teddy-eddie-report-redesign/plan.md
- **Scope**: all 3 phases (full plan)
- **Date**: 2026-12-10
- **Verdict**: APPROVED
- **Findings**: 0 critical, 0 warnings, 4 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | PASS |
| Scope Discipline | PASS |
| Safety & Quality | PASS |
| Architecture | PASS |
| Pattern Consistency | PASS |
| Success Criteria | PASS |

Evidence for Success Criteria (2026-12-09/10, this branch): `npm run lint`, `npx tsc --noEmit`,
`npm run build` pass; unit suite 555/555; e2e 4/4; PDF fidelity: eight pairs differ only in
`CreationDate` and `/ID`, owner confirmed the two Teddy Eddie pairs visually. Every Manual row in
Progress is ticked with the owner's confirmation; the browser check of `/task` step 6 repeated the
phase 2 manual items on emulators (390/820/1280 px, PL/EN, console clean).

Files outside the plan's lists (`semestr-report.component.scss`, `year-report.component.scss`,
`patterns/_data-table.scss`, `pdf-fidelity-capture.spec.ts`) change comments only, which the
deletion of the three components made stale (lessons.md: "Updating a document includes the
sections the new content contradicts"). Not a finding.

## Findings

### F1 — Stale line references in the edge fixture

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/app/shared/testing/pdf-fidelity/fixtures/edge/teddy-eddie-report.edge.fixture.ts:71, :76
- **Detail**: Phase 2 §4 says to point every mention at the new template. Two comments still cite
  `teddy-eddie-report.component.ts:185,199` and `:96-111,128-135`, develop's line numbers; the reads
  they describe are now at about `:323-340` and `:97-135`.
- **Fix**: Replace the line numbers with the method and member names they point at.
- **Decision**: FIXED — line numbers replaced with method names

### F2 — `teddyEddie.cambridgePath` left unused

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: src/assets/i18n/pl.json, src/assets/i18n/en.json (`teddyEddie.cambridgePath`)
- **Detail**: The new `teddyEddieForm.cambridgePath` replaced the old table heading key, which no
  template reads any more. Four more keys (`withoutThisLine`, `selectStudentsClassToShowTable`,
  `schoolPurpose`, `studentAge`) are unused too, but they were already unused or belong to older
  surfaces; checking that is outside this slice.
- **Fix**: Remove `teddyEddie.cambridgePath` from both files in this change; leave the other four
  for a translation clean-up.
- **Decision**: FIXED — `teddyEddie.cambridgePath` removed from both files; the other keys recorded as a follow-up in change.md

### F3 — Required asterisks gone from name, age and date

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/app/teddy-eddie-report/teddy-eddie-report.component.html:34-55
- **Detail**: The old child form passed `[required]="true"` and `errorMessage` to `studentName`,
  `age` and `date`, so teachers saw asterisks, though no `Validators` stood behind them. The plan's
  "What We're NOT Doing" excludes required markers with the reason "the form has none today", which
  holds for validators but not for the markers. Dropping them matches the year-end form (S-10), which
  has neither, and does not affect the PDF or the download button. The owner's phase 2 manual check
  passed with the new form.
- **Fix**: Record in `change.md` that the cosmetic markers were dropped on purpose, matching S-10.
- **Decision**: ACCEPTED — owner, 2026-12-10: markers stay dropped, recorded in change.md

### F4 — Teddy Eddie reads `yearForm.*` translation keys

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/app/teddy-eddie-report/teddy-eddie-report.component.html:66, :89, :91, :130, :153, :155
- **Detail**: `yearForm.skipRow`, `yearForm.skipRowNamed` and `yearForm.summary.pathYears` are shared
  with the year-end form, as the plan asked ("existing keys reused where the text matches"). A later
  rewording for one form changes the other.
- **Fix**: Accept; move them to a shared namespace when a third form needs them (S-12).
- **Decision**: ACCEPTED — reuse was the plan; shared namespace when S-12 needs it
