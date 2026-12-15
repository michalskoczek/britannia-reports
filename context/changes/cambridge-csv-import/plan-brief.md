# Cambridge group from a CSV file — Plan Brief

> Full plan: `context/changes/cambridge-csv-import/plan.md`
> Research: `context/changes/cambridge-csv-import/research.md`

## What & Why

A teacher uploads the CSV export of the school's Cambridge results and reviews every student of the
group instead of retyping scores (S-15, issue #90, US-02, FR-025, FR-027, FR-019).

## Starting Point

The Cambridge form (S-12, S-14) fills one student by hand or from a template; the FR-027 decision
rule exists and accepts text scores. Nothing reads a CSV.

## Desired End State

"Cała grupa z pliku CSV" in the Cambridge form opens a group overview: list with search and filters,
shared settings set once, the selected student in the existing form with previous / next, skip /
restore, "Zatwierdź i dalej" and the warnings. A student who is not skipped downloads a PDF identical
to one typed in. Works below 640, 640–1023 and from 1024 px, PL and EN.

## Key Decisions Made

| Decision | Choice | Why | Source |
| --- | --- | --- | --- |
| File decision vs threshold (PRD #6) | File wins; empty file decision + score → threshold | keeps the teacher's sheet correction | Plan (owner) |
| Recommendation (PRD #7) | From the file only, nothing calculated | no rule the client has not approved | Plan (owner) |
| Shared settings | Date, course, teachers, signature; exam type per student | a YLE file mixes STARTERS and MOVERS; no shared click can wipe scores | Plan (owner) |
| Student editing | The existing Cambridge form, without picker and template columns | same PDF code, every field correctable | Plan (owner) |
| Single PDF in S-15 | Yes, not for a skipped student | proves fidelity now; group PDF is S-16 | Plan (owner) |
| Leaving an open group | Always asks | the file is not stored | Plan (owner) |
| E2E | One Playwright test of the upload | the real file input runs nowhere else | Plan (owner) |
| Parser | Own, separator detected from the header | no new dependency | Research / Plan |
| Unmarked part | Row with its date, empty score and decision | PDF prints `date - -`, never 0% | Plan |
| Class `3b` | Empty + warning | no unambiguous match | Research |

## Scope

**In scope:** parser and mapping, warnings, group state, overview UI at three widths, single PDF,
leave prompt, i18n, unit specs, PDF equivalence spec, one E2E, PRD / CLAUDE.md / roadmap updates.

**Out of scope:** group PDF and ZIP (S-16), roster matching, calculated recommendation, keyboard
shortcuts, `.xlsx`, any PDF definition change, storage of anything.

## Architecture / Approach

Pure helpers (`helper/cambridge/csv/`) turn text into records with the complete form value and
warnings. A `CambridgeGroup` object with signals, owned by `CambridgeReportComponent`, holds records,
status, skips, selection and shared settings. The one existing form shows the selected student; a
switch saves its raw value and writes the next one through `writeReport`. The overview component
(`cambridge-report/group/`) projects the form, so the shell's unsaved prompt keeps working.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Reading the CSV | parser, mapping, matching, warnings | wrong match on a lookalike value |
| 2. Form seam | write/read a whole report, group mode, PDF equality spec | patch order losing a decision |
| 3. Group overview | upload, list, shared settings, review/skip, three layouts | layout and state size |
| 4. E2E and docs | browser test, PRD #6/#7 closed, CLAUDE.md | e2e flakiness on upload |

**Prerequisites:** S-12 and S-14 merged (done).
**Estimated effort:** ~4 sessions, one per phase.

## Open Risks & Assumptions

- Fixture class values never match: every imported student starts with a class warning.
- Projecting the form into the overview must not break the form's own specs.

## Success Criteria (Summary)

- All three fixtures load with no column mapping; unmatched values are listed, never rejected.
- The teacher sets shared settings once and reviews, corrects, skips and restores each student.
- The single PDF of an imported student equals the typed one.
