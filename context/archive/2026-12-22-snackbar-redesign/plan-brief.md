# Snackbar Redesign: Plan Brief

> Full plan: `context/changes/snackbar-redesign/plan.md`

## What & Why

Outcome messages should say at a glance whether something worked. Today a failure looks the same as a success. Issue #176, an owner request.

## Starting Point

Six components open Material's plain dark bar, each with its own duration. The issue lists five; the sixth is the phone's round "Generuj PDF", which names missing fields.

## Desired End State

One shared message with four types, each with its own colour and icon, a title, an optional description and a close button. Errors stay until the teacher closes them.

## Key Decisions Made

| Decision | Choice | Why |
|---|---|---|
| Buttons | Close only | Owner decision in #176 |
| Missing fields on a phone | Warning, 8 s | Nothing failed, but the teacher has to act, and the list of fields takes time to read |
| Inline texts | Unchanged; the snackbar has its own title and description | A sentence pair reads well inline, and the design needs it split |
| New message while one is shown | Replaces it, an error too | Material's behaviour today; no queue to maintain |
| Language switch | A visible message follows it | Errors can stay on screen for a long time |

## Scope

**In scope:** shared component and service, types and texts, the six callers, one quick-add message, "Szablon wstawiony do raportu", two e2e texts, documents.

**Out of scope:** undo and other actions, inline messages, the group download dialog, PDF output, Firestore rules, dependencies.

## Architecture / Approach

`SnackbarService.show({ type, title, description })` is the only code that touches Material's snackbar. The type decides the duration and how a screen reader announces it. Each failure maps to a message in a total record, so a new failure without a type does not compile.

## Phases at a Glance

| Phase | What it delivers | Key risk |
|---|---|---|
| 1. Shared snackbar | Component, service, styles, tests | Overriding Material's minimum width and margins at 360 px |
| 2. Messages, callers and documents | Everything visible to the teacher | Quick-add order: one message, after the overwrite prompt |

**Prerequisites:** S-28 merged (done).

## Open Risks & Assumptions

- From 640 to about 880 px a message overlaps part of the floating "Generuj PDF", as today's bar can. The teacher can close it.

## Success Criteria (Summary)

- The four types are easy to tell apart at 390, 820 and 1280 px, in Polish and English.
- Nothing covers the bottom navigation or overflows at 360 px.
- Screen readers announce every message, errors at once.
