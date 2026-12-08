# Shared report controls — Plan Brief

> Full plan: `context/changes/report-form-components/plan.md`

## What & Why

Roadmap S-08 (issue #83): rating, chips and choice cards become shared controls and replace the first
long selects, so a teacher chooses faster. It is an enabling slice for S-09 to S-12.

## Starting Point

The semester form picks six descriptive marks from selects whose options are whole sentences,
teachers from a multi-select, and the exam recommendation from radios. `app-segment` already shows
the pattern: a form control over native radios.

## Desired End State

The semester form shows the marks as 5/4/3/2 buttons with the chosen sentence, teachers as chips and
the recommendation as cards — all keyboard-usable at three widths in PL and EN — and produces the same
form values and the same PDF as before.

## Key Decisions Made

| Decision | Choice | Why |
| --- | --- | --- |
| Fields replaced | 6 marks, teachers, recommendation | Each control gets a real consumer; values are plain strings |
| Rating error frame | After touch (like select) | Owner's choice; a blank form is not all red |
| Re-click a rating | Does not clear | Native radio keyboard, consistent with segment |
| Chips modes | Multi and single | S-12 needs single-choice exam type |
| Sentence under the rating | Translated label without "5 – " | The score is already on the button |
| Frequency, signature | Stay selects | As in the mockup; slice must not grow |
| Recommendation off | Cards visible, disabled | Unchanged form behaviour |

## Scope

**In scope:** three controls with specs and translations; semester form adoption; e2e locator update;
PDF-fidelity check; docs.

**Out of scope:** new layouts, live preview, other report forms, book cards, any value or PDF change.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Shared controls | `app-rating`, `app-chips`, `app-choice-cards` + specs | Keyboard and a11y semantics |
| 2. Semester adoption | Controls in the form, same `form.value` | Sex remap, template apply, chip order |
| 3. PDF and docs | Fidelity proof, folder map, design notes | Capture needs headed Chrome and pl-PL |

**Estimated effort:** ~2 sessions.

## Open Risks & Assumptions

- Score labels come from list position; a spec guards the 5-4-3-2 order.
- Stripping the "5 – " prefix depends on translation format; covered by a spec.

## Success Criteria (Summary)

- A teacher fills the marks, teachers and recommendation by mouse or keyboard on phone, tablet, desktop.
- `form.value` and the PDF are unchanged for the same choices.
