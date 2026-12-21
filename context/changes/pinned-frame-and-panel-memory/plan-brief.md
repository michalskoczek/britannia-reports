# Pinned frame and remembered panels — Plan Brief

> Full plan: `context/changes/pinned-frame-and-panel-memory/plan.md`

## What & Why

S-21, the first of the owner's staging feedback slices (#150): the app's frame stays put and remembers how
the teacher left it, so a long report no longer scrolls the top bar away and the panels do not reset on
every visit.

## Starting Point

The top bar scrolls away with the page; sticky columns stick 16 px from the top. The preview is 30% of
the window (340–540 px) and opens on every visit; the nav panel starts from the 1500 px rule. Nothing is
stored.

## Desired End State

The bar stays where it is while everything scrolls under it, on every page and width. The preview column is
40% of the window (340–680 px) and starts closed. Both panels come back as the teacher left them after a
reload or a browser restart.

## Key Decisions Made

| Decision | Choice | Why (1 sentence) |
| --- | --- | --- |
| Preview width | `clamp(340px, 40vw, 680px)` | Owner's answer 2026-12-21, replaces the issue's "5% wider". |
| Pinned bar look | Bar stays 16 px from the top on a page-coloured strip | Unscrolled page looks the same as today. |
| Nav start state | 1500 px rule until the teacher toggles | Matches the mockups' 1024–1499 collapsed panel. |
| Storage scope | One value per browser | UI state only, no account id in storage. |
| When to write | Only on the teacher's toggle | Keeps the width-based default alive until a choice is made. |

## Scope

**In scope:** sticky header, sticky offsets in the shell and Cambridge group list, wider preview, preview
closed by default, `localStorage` for both panels, unit tests, `src/CLAUDE.md`.

**Out of scope:** the known header issues at 820/390 px, the PDF, per-teacher storage, the S-22 group layout.

## Architecture / Approach

A root `UiStateService` is the only code that touches `localStorage` (boolean flags with a fallback, never
throws). The shell and the nav read it at start and write it on toggle. The header host becomes
`position: sticky` with a strip of page colour; SCSS tokens for the bar height feed every sticky offset.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Remembered panels and a wider preview | store, preview closed + stored, nav stored, 40vw column | nav writing its start value and freezing the width rule |
| 2. Pinned top bar | sticky header, offsets below it | fixed bottom nav inside a sticky host; something left at `top: 16px` |
