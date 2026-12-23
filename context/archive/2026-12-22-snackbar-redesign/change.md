---
change_id: snackbar-redesign
title: Redesigned snackbars for success, information, warning and error
status: archived
created: 2026-12-22
updated: 2026-12-23
archived_at: 2026-12-23T11:19:40Z
---

## Notes

Issue: https://github.com/michalskoczek/britannia-reports/issues/176 (roadmap slice S-29, FR-018, FR-019)

### Goal

Outcome messages (snackbars) follow the redesign and say at a glance what happened: success, information, warning or error. Today all of them are Material's plain dark bar, and a failure looks the same as a success.

Owner request with a Claude Design export, 2026-12-22.

### Acceptance criteria

**1. Look**

- [ ] One shared snackbar with four types. Each has a round icon, a title, an optional description and a close button, in the colours and sizes listed under "Design" below
- [ ] **The close button is the only button.** No "Cofnij" or any other action, although the design export allows one (owner decision 2026-12-22). The component has no input for an action
- [ ] No plain Material snackbar is left: the five components that call `MatSnackBar.open` use the shared one
- [ ] On a phone and a tablet it stays above the bottom navigation and does not cover it. Long texts wrap, and nothing overflows at 360 px

**2. Which message is which type**

| Type | Closes | Messages |
|---|---|---|
| Success | after 5 s | student added, saved, deleted, details filled in; template saved, changed, deleted, copied; template applied (new) |
| Information | after 5 s | the template holds no values, so nothing changed |
| Warning | after 8 s | the template no longer exists |
| Error | only by the teacher | no connection, session expired, no access, operation failed |

- [ ] Every member of `StudentsFailure` and `TemplatesFailure` that can reach a snackbar has a type, and a new member without one does not compile (as `FAILURE_KEYS` works today)
- [ ] Messages about a field stay under that field, and the group PDF download keeps its messages in its own dialog

**3. Texts**

- [ ] Messages of two sentences are split into a title and a description, for example "Brak połączenia z serwerem" and "Sprawdź połączenie z internetem i spróbuj ponownie". A text that is also shown inline still reads well there
- [ ] Quick-add in a report shows one message instead of two that replace each other: "Uczeń dodany do Twojej listy", with the description "Dane ucznia wstawione do raportu" only when they were filled in
- [ ] New: applying a template to a report confirms it: "Szablon wstawiony do raportu"
- [ ] **Every text exists in Polish and English**, the close button's label included. Any missing English text is added, and the messages are checked in both languages

**4. Accessibility**

- [ ] A screen reader announces every message: errors at once (`assertive`), the others politely
- [ ] The close button has a translated accessible name, a visible focus outline, and is at least 44 px on a phone and a tablet

**General**

- [ ] Unit tests cover the type, duration and texts of the messages
- [ ] Checked in the browser at 390, 820 and 1280 px, in Polish and English, all four types

### Area

Shared components / students / templates

### Guardrails

- [ ] Changes a report's PDF output (needs the PDF-fidelity check, docs/pdf-fidelity-check.md)
- [ ] Changes firestore.rules (needs npm run test:rules and a rules-first deploy)

### Design

Values from the export (it is not in the repo):

| Type | Background | Icon circle | Title and close button | Icon |
|---|---|---|---|---|
| Success | `#dcf1e1` | `#1e7b3c` | `#14532d` | `check` |
| Information | `#d6dcf5` | `#1c4794` | `#1c4794` | `info` |
| Warning | `#fdf0d5` | `#a65300` | `#6b3d00` | `warning` |
| Error | `#fdecea` | `#d4162f` | `#7a1c14` | `priority_high` |

- Bottom centre, 520 px wide, at most the window minus 24 px; radius 20 px; at least 64 px high; padding 12 px 10 px 12 px 14 px; 12 px between the parts.
- Icon: a 36 px circle with a white 20 px icon. Title: 14 px, weight 600. Description: 13 px, weight 400, black 87%, 2 px under the title.
- Close button: round, 36 px (44 px below 1024 px), transparent, black 6% on hover; focus outline 2 px `#0022b7`, offset 2 px.
- Bottom margin 24 px; below 1024 px it sits 16 px above the bottom navigation.

### Notes

- Change ID: `snackbar-redesign`, roadmap S-29. The roadmap entry is added after #167 is merged, because #167 changes the neighbouring rows.
- **Order: after #167, before #156.** #167 changes the same student and template screens.
- Differences between the export and this code:
  - The export assumes a 76 px bottom navigation; here it is `ds.$bottom-nav-height` (80 px). `src/styles.scss` already has a snackbar margin for it, to be replaced, not added to.
  - "Zamknij" is hardcoded in Polish in the export.
  - Icons need the class `material-symbols-outlined`.
  - Colours and sizes go to the tokens in `src/assets/styles/utils/`, reusing those that exist (`$britannia-blue`, `$britannia-background`, `$britannia-red`, `$main-color`, `$black-87`, `$black-06`, `$radius-20`).
- Callers today, each with its own `notify()` and `SNACKBAR_DURATION_MS`: `students/student-picker`, `students/student-roster`, `templates/template-editor`, `templates/template-list`, `templates/template-panel`. Failure texts: `students/student-failure-keys.ts`, `templates/template-failure-keys.ts`.
- Undo is out of scope: deleting already asks for confirmation.


### State

- Plan approved 2026-12-22, including: the phone's "Uzupełnij: …" message is a warning (8 s).
- After the last phase continue with `/task 176` from step 5.
