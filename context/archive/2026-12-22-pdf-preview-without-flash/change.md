---
change_id: pdf-preview-without-flash
title: Live PDF preview updates without a flash
status: archived
created: 2026-12-22
updated: 2026-12-22
archived_at: 2026-12-22T16:18:02Z
---

## Notes

Issue: https://github.com/michalskoczek/britannia-reports/issues/164 (roadmap S-27, owner request 2026-12-22).

Goal: the live PDF preview updates without a flash: the old page stays on screen until the new one is drawn.

Acceptance criteria (from the issue):

- [ ] Typing in any of the four reports with the preview open shows no blank or dark flash between versions
- [ ] The first render, when there is no old page yet, shows a short loading state instead of an empty box
- [ ] Fast typing still ends on the latest version; a slower, earlier render never replaces it
- [ ] Replaced iframes and their blob URLs are released, so a long session does not collect them
- [ ] The hidden iframe is out of reach of the keyboard and screen readers
- [ ] Checked by hand in Chrome and Edge

Guardrails: neither PDF output nor firestore.rules is ticked in the issue.

## Owner decisions, 2026-12-22 (planning)

- **The scroll position is not kept.** An update moves a scrolled preview back to the top, as it does today. No pdf.js.
- **The swap waits 500 ms after `load`,** not the 150 ms in the issue. The new version shows a little over a second after the last key.
- **The first render shows a spinner and "Przygotowuję podgląd…"** in the middle of the sheet.

## Measurements, 2026-12-22 (planning)

Headless Chrome 159 and Edge 159, Cambridge report, 1440x900, both browsers running side by side. "Blank" is
a screencast frame with an all-white or all-dark sheet; "fitting" is Edge resizing the page to the column.

| Variant (swap after `load` / old one removed after) | Chrome: blank | Edge: blank | Edge: fitting |
|---|---|---|---|
| Two iframes, 0 / 0 ms | 33 of 57 | 41 of 106 | 40 |
| Two iframes, 150 / 250 ms | 8 of 69 | 26 of 121 | 42 |
| Two iframes, 300 / 250 ms | 0 of 76 | 0 of 117 | 0 |
| Two iframes, 600 / 250 ms | 0 of 80 | 0 of 124 | 0 |
| 300 / 250 ms, half of the CPU cores busy | 0 of 74 | 0 of 124 | 3 |
| 450 / 250 ms, half of the CPU cores busy | 0 of 69 | 0 of 109 | 0 |
| 600 / 250 ms, half of the CPU cores busy | 0 of 81 | 0 of 124 | 0 |

Five updates per variant. 500 ms itself was not measured before the plan; phase 1 measures it.

Scroll check: with today's single iframe, a preview scrolled with the mouse wheel was back at the top after
typing, in both browsers.

## Measurements, 2026-12-22 (phase 1, the real component at 500 / 250 ms)

Five updates per report, all four reports. A frame counts as wrong when it matches neither the old nor the new page.

| Browser | Wrong frames (blank or resizing) |
|---|---|
| Chrome, headless | 0 of 414 |
| Edge, headless | 0 of 609 |
| Edge, with a window | 0 of 565 |
| Control at 0 / 0 ms, Cambridge | Chrome 30 of 93, Edge 156 of 204 |

- Do not call Playwright's `page.screenshot()` during the measurement: it makes Edge's viewer zoom the page.
- Known limit in Chrome: Tab can enter the replaced iframe in the 250 ms before it is removed, although it is
  `inert`. `tabindex="-1"` does not change that. The iframe that is still loading never got the focus. Edge is clean.

Repeated on the final code (`a32ee1b`, after the review fix), same script, all four reports:

| Browser | Wrong frames |
|---|---|
| Chrome, headless | 0 of 410 |
| Edge, headless | 0 of 592 |
| Edge, with a window | 0 of 599 |

Browser check: the `emulators` entry in `.claude/launch.json` dies on this machine. Start them from Bash in the
background with `JAVA_TOOL_OPTIONS=-Djdk.net.unixdomain.tmpdir=C:/temp/jdk-uds npx firebase emulators:start --only auth,firestore --project britannia-reports`.

Plan approved 2026-12-22.
After the last phase continue with `/task 164` from step 5.
