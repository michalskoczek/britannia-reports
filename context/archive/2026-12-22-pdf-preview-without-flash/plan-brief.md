# Live PDF Preview Without a Flash — Plan Brief

> Full plan: `context/changes/pdf-preview-without-flash/plan.md`

## What & Why

The live PDF preview goes white and then dark on every change, which is tiring while typing. The old page should
stay on screen until the new one is drawn (owner request, issue #164).

## Starting Point

One iframe gets a new blob URL after every render, so the browser restarts its PDF viewer each time.

## Desired End State

The page changes with no flash in Chrome and Edge, in all four reports. The first opening shows a spinner and
"Przygotowuję podgląd…". The PDF and the "Generate PDF" button stay as they are.

## Key Decisions Made

| Decision | Choice | Why |
| --- | --- | --- |
| Technique | Stacked iframes | No new dependency; the preview is exactly the downloaded PDF |
| Wait before the swap | 500 ms after `load` (issue: 150 ms) | 150 ms still flashed in both browsers; 450 ms was clean under load |
| Old frame removed | 250 ms after the swap | As in the issue; clean in every measurement from 300 ms |
| Scroll position | Goes back to the top, as today | The browser's viewer does not expose it; pdf.js would be needed |
| First render | Spinner and text | Clear that something is happening |
| Overlapping renders | The earlier frame may still show, never on top of a newer one | Steady slow typing keeps updating |

## Scope

**In scope:** the preview component, its styles, two texts, specs, three convention documents.

**Out of scope:** pdf.js, the scroll position, report builders, the shell, the preview below 1024 px, an E2E test for the flash.

## Architecture / Approach

The component keeps an ordered list of frames. A finished render adds one under the visible page; 500 ms after
`load` it goes on top, and 250 ms later the older ones are removed and their blob URLs released.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Stacked frames and the loading state | The whole change with specs | A much slower computer may need more than 500 ms |

**Prerequisites:** S-20 and S-26 merged (done).
**Estimated effort:** one phase.

## Open Risks & Assumptions

- The wait is a fixed time, because the viewer gives no "drawn" signal. S-25 checks the preview under load.
- A new version shows a little over a second after the last key.

## Success Criteria (Summary)

- No blank, dark or resizing frame between versions, in Chrome and Edge, in all four reports
- Typing always ends on the latest version, with one iframe and one blob URL left
- Hidden frames are out of reach of the keyboard and screen readers
