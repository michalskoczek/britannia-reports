# Live PDF Preview Without a Flash Implementation Plan

## Overview

While a teacher types, the preview keeps the old page on screen until the browser has drawn the new one.
`PdfPreviewComponent` gets a short list of stacked iframes instead of one iframe with a changing `src`.

## Current State Analysis

- `pdf-preview.component.ts` holds one `src` signal. Each render gives the same iframe a new blob URL, so the
  browser drops the page and starts its PDF viewer again. Measured in Chrome and Edge: an all-white, then an
  all-dark sheet on every update (`change.md`).
- `load` fires about 15 ms after the iframe is added, long before the viewer has drawn the page. The viewer is
  cross-origin, so the page has no "drawn" signal and cannot read or set the scroll position.
- Rendering is already debounced (500 ms) and latest-wins (`sequence`); blob URLs are revoked after the next `load`.
- Before the first page the sheet is an empty box with a small "Odświeżam…" in the corner.

## Desired End State

Typing in any report with the preview open replaces the page with no blank, dark or resizing frame between
versions, in Chrome and Edge. The first opening shows a spinner and a text. After typing stops, exactly one
iframe and one blob URL remain. The PDF, the download button and the new-tab preview below 1024 px are unchanged.

### Key Discoveries:

- The issue's 150 ms is too short on this computer: 8 blank frames in Chrome and 26 in Edge. 450 ms was clean
  with half of the CPU busy (`change.md`, Measurements).
- Edge draws the page first at another zoom and then animates it to the column's width. The swap has to wait
  for that as well.
- `shell.component.*` and `pdf-preview.service.ts` pass only the definition and the collapsed flag. They do not change.
- `MatProgressSpinner` is already used (`src/app/app.component.ts:3`), so there is no new dependency.

## What We're NOT Doing

- No pdf.js and no other dependency (owner decision).
- No keeping of the scroll position: an update goes back to the top, as today. The PR states it.
- No change to report builders, `pdf-preview-renderer.ts`, the shell or the preview below 1024 px.
- No change to the 500 ms typing debounce.
- No E2E test for the flash: it is visual, depends on timing and on the browser's own viewer. It is measured by
  hand with a screencast and by the owner's check; unit tests cover the logic.

## Implementation Approach

The component keeps an ordered list of frames, oldest first, each with its render number, blob URL and a `ready`
flag. A finished render appends a frame that loads under the visible one. 500 ms after its last `load` it becomes
ready and goes on top; 250 ms later every older frame is removed and its URL revoked. The visible frame is the
newest ready one.

## Critical Implementation Details

- **Timing & lifecycle** — A new iframe can fire `load` for `about:blank` before its `src` is bound, so every
  `load` restarts that frame's 500 ms timer. Moving an iframe in the DOM reloads it: new frames are only appended,
  `@for` tracks by the frame's number, and the order on screen comes from `z-index`.
- **State sequencing** — A newer render does not cancel the frame before it that is still loading; otherwise a
  teacher who types one character every 600 ms would never see an update. Before appending, drop older frames that
  are not ready, except the newest of them. This also caps the list if a browser never fires `load`.
  "Refreshing" ends only when the frame of the latest render becomes ready.

## Phase 1: Stacked frames and the loading state

### Overview

The whole change: component, styles, texts, specs and the convention documents.

### Changes Required:

#### 1. Preview component

**File**: `src/app/shared/components/pdf-preview/pdf-preview.component.ts`

**Intent**: Replace the single `src` with the list of frames described above, and tell the template when there is
no page yet.

**Contract**: Exported constants `PREVIEW_SWAP_MS = 500` and `PREVIEW_REMOVE_MS = 250` beside
`PREVIEW_DEBOUNCE_MS`. The public inputs do not change. Destroy clears all timers and revokes every URL.
Collapsing clears the frame timers and keeps only the newest frame, marked not ready, because reopening creates
its iframe again and it has to load behind the loading state.

#### 2. Template and styles

**File**: `src/app/shared/components/pdf-preview/pdf-preview.component.html`, `pdf-preview.component.scss`

**Intent**: Draw the frames on top of each other, cover the sheet while there is no page, keep the status line.

**Contract**: Frames are absolutely positioned and fill the sheet; the sheet isolates its stacking. Every frame
except the visible one is `inert` and `aria-hidden="true"`. While no frame is ready, a definition exists and
rendering has not failed, an opaque white cover shows a `mat-progress-spinner` and the loading text. One
`role="status"` region announces loading, refreshing or failure; the spinner itself is hidden from screen readers.

#### 3. Texts

**File**: `src/assets/i18n/pl.json`, `src/assets/i18n/en.json`

**Intent**: The loading text.

**Contract**: `pdfPreview.loading`: "Przygotowuję podgląd…" / "Preparing the preview…".

#### 4. Specs

**File**: `src/app/shared/components/pdf-preview/pdf-preview.component.spec.ts`

**Intent**: Cover the new rules with the existing fake renderer and `fakeAsync`.

**Contract**: The old page stays visible until `load` + 500 ms and is removed 250 ms later; a second `load`
restarts the wait; only the visible frame is reachable; an older render never ends on top; steady slow typing
still updates; many updates leave one iframe and one unrevoked URL; the loading state shows first, not on later
updates and not after a failure; collapse and reopen; destroy with a frame still loading.

#### 5. Documents

**File**: `src/CLAUDE.md`, `docs/architecture.md`, `context/foundation/roadmap.md`

**Intent**: The descriptions of the preview say how it swaps pages; the S-27 status and its risk text follow.

**Contract**: The "blob URL in an iframe" sentences only. In the roadmap, S-27 only: the scroll unknown is
answered and the wait is 500 ms.

### Success Criteria:

#### Automated Verification:

- Lint passes: `npm run lint`
- Type check passes: `npx tsc --noEmit`
- Unit tests pass: `npm test -- --watch=false --browsers=ChromeHeadless`
- Build passes: `npm run build`
- Existing E2E download specs pass (the "Generate PDF" button, FR-023)
- Screencast measurement on the real component at 500 / 250 ms: 0 blank and 0 fitting frames in Chrome and Edge, in all four reports

#### Manual Verification:

- Owner, Chrome: typing in each of the four reports shows no flash
- Owner, Edge: typing in each of the four reports shows no flash
- Owner: the first opening shows the spinner and the text, then the page

**Implementation Note**: After the automated verification passes, stop for the owner's manual check.

---

## Testing Strategy

### Unit Tests:

- See "Specs" above. The fake renderer gives text blobs, so no PDF viewer starts.

### Manual Testing Steps:

1. Open a report from 1024 px wide, open the preview: spinner and text, then the page.
2. Type a name quickly, then slowly: the page changes with no white or dark moment and ends on the last text.
3. Press Tab through the form and the preview during an update: focus never enters a hidden frame.
4. Collapse and reopen the preview.
5. Repeat for the other three reports, then in Edge.

## Performance Considerations

For about 0.8 s per update two PDF viewers run, at most three when renders overlap. S-25 checks the preview under load.

## References

- Issue: https://github.com/michalskoczek/britannia-reports/issues/164
- First version of the preview: `context/archive/2026-12-16-semester-pdf-preview/plan.md`
- Measurements and owner decisions: `context/changes/pdf-preview-without-flash/change.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Stacked frames and the loading state

#### Automated

- [x] 1.1 Lint passes: `npm run lint` — 2f27a2e
- [x] 1.2 Type check passes: `npx tsc --noEmit` — 2f27a2e
- [x] 1.3 Unit tests pass: `npm test -- --watch=false --browsers=ChromeHeadless` — 2f27a2e
- [x] 1.4 Build passes: `npm run build` — 2f27a2e
- [x] 1.5 Existing E2E download specs pass (the "Generate PDF" button, FR-023) — 2f27a2e
- [x] 1.6 Screencast measurement on the real component at 500 / 250 ms: 0 blank and 0 fitting frames in Chrome and Edge, in all four reports — 2f27a2e

#### Manual

- [x] 1.7 Owner, Chrome: typing in each of the four reports shows no flash — 2f27a2e
- [x] 1.8 Owner, Edge: typing in each of the four reports shows no flash — 2f27a2e
- [x] 1.9 Owner: the first opening shows the spinner and the text, then the page — 2f27a2e
