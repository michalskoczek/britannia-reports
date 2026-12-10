# Templates Page with Editing — Plan Brief

> Full plan: `context/changes/template-editing/plan.md`

## What & Why

S-13 (issue #88): a teacher corrects a saved semester template on the Templates page instead of
deleting it and saving a new one (US-03, FR-020). The page also lists, searches and deletes
templates (FR-010, FR-012), works at three widths (FR-019), duplicates a template and sends one to a
new report.

## Starting Point

`/templates` lists and deletes. Templates are write-once: the document id is the normalized name,
and `firestore.rules` denies `update` to everyone, which also blocks duplicate names.

## Desired End State

From 1024 px the list sits beside an editor; below 1024 px the editor is a full screen with a
back arrow. The editor has all ten template fields, and save, discard, and an "Unsaved changes" tag
on the editor and the list item. Leaving with unsaved changes asks first. Saving updates the same
template. Renaming moves it atomically. Only the owner can update.

## Key Decisions Made

| Decision | Choice | Why (1 sentence) |
| --- | --- | --- |
| Renaming | Same name key → `updateDoc`; new key → one `writeBatch` (create new id with kept `createdAt` + delete old) | The database still makes duplicate names impossible, and the teacher sees one template, never a copy. |
| Rules | Owner may update, but `createdAt` must not change | A `setDoc` over an existing id is an update in Firestore; this keeps the create path from overwriting a same-named template. |
| Editor fields | All 10 domain fields + name | The teacher can correct everything a template holds. |
| Extras beyond PRD | Search, Duplicate, "Use in a new report" | Owner's choice; "New template" and type chips stay out. |
| Unsaved changes | Same confirm dialog as reports (own wording), on template switch, section change, Back, sign-out | Consistent with reports; nothing is lost silently. |
| "Dirty" | Form is dirty only while it differs from the saved template | Typing back the original value clears the tag; the existing prompt service works unchanged. |
| Layout | Mockup: master-detail from 1024 px, full-screen editor below, tablet centred at 760 px | Matches the mockup and the RWD decision. |
| Duplicate | Name dialog prefilled "<name> (kopia)", copies the saved values | The teacher names the copy right away; the existing dialog and validation are reused. |
| Use in a new report | In-memory handoff like the roster's "Write a report"; the panel applies it through its normal path | Proven pattern; nothing in the URL. |
| Tests | Unit + rules + one Playwright E2E (edit → save → reload → one item; discard) | "No copy" is checked against a real Firestore emulator in CI. |

## Scope

**In scope:** rules + tests, `update`/rename in gateway and service, date helper moved out of
the semester component (unchanged), unsaved prompt on `/templates`, page and editor, search,
duplicate, use in a new report, PL/EN labels, E2E, docs.

**Out of scope:** "New template" on the page, type filter chips, templates for other report types
(S-14), live two-tab conflict detection, any PDF definition change.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Rules | Owner update, `createdAt` guard, rules tests | Opening update too wide (duplicate backstop lost) |
| 2. Data layer | `update` / atomic rename, shared date helper | Stored shape drifting from what the form writes |
| 3. Unsaved prompt | Template wording, guard on `/templates` | Breaking the report prompt |
| 4. Page + editor | List, search, editor, layouts, i18n | `ownEducationMaterial` / date round-trip |
| 5. Duplicate + use in report | Two actions, handoff | Applying into a form that is not blank |
| 6. E2E | One Playwright spec | Flaky seed/cleanup |
| 7. Docs | CLAUDE.md, architecture, roadmap baseline | Contradicting sections left behind |

**Prerequisites:** S-09 done (it is). JDK for rules tests and E2E.
**Estimated effort:** ~3–4 sessions across 7 phases.

## Open Risks & Assumptions

- Rules-first is handled by the staging workflow (rules before hosting), and the new rules keep the
  old app working. Checked after the merge with the live staging rules.
- The 820 px / 390 px header issues are known and parked; they are not this slice.

## Success Criteria (Summary)

- A teacher edits a template, sees it marked as unsaved, saves or discards. After a reload there is
  still one template with the new content.
- Another teacher cannot update it (rules tests), and a template never holds student data.
- Works on a phone, a tablet and a desktop, in Polish and English.
