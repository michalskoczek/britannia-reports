---
change_id: performance-check
title: Performance check with about 100 students and 100 templates
status: archived
created: 2026-12-28
updated: 2026-12-30
archived_at: 2026-12-30T09:41:09Z
---

## Notes

Issue: https://github.com/michalskoczek/britannia-reports/issues/156 (roadmap slice S-25, owner request 2026-12-21)

#### Goal

Find out how the app behaves with a realistic large account before the production decision: about 100 students and 100 templates for one teacher, and a Cambridge CSV group of 30 and 100 students. The result is a report with numbers, not new features; every problem found gets its own issue.

Owner request, 2026-12-21.

#### Targets (proposed; the owner may change them before the run)

| What | Target |
|---|---|
| Student roster (100) and template list (100) after opening the page | under 2 s |
| Search and filters on those lists | no noticeable lag |
| Saving a student or a template | under 1 s |
| Applying a template to a report form | under 1 s |
| One student's PDF | under 2 s |
| Group PDFs from a CSV (30 and 100 students) | time measured; the page must not freeze on a phone |
| Live PDF preview while typing | typing does not stutter |

#### Acceptance criteria

- [ ] A seed script writes about 100 fictional students and 100 templates (all four report types) to one staging test account, every name prefixed `PERF-`; a clean-up script removes exactly those documents. Tried on the emulators first
- [ ] Measured on **staging** (real network and App Check), never on production, on desktop and with phone throttling in Chrome
- [ ] Every target above has a measured value and a verdict (met / not met)
- [ ] Lighthouse on staging: LCP, INP and the JS bundle size are recorded for the roster, a report with the preview, and the group review
- [ ] Firestore reads per page load are recorded (Firebase console)
- [ ] `docs/performance-check.md` holds the numbers, the setup (data size, device, throttling, commit) and how to repeat the run
- [ ] An issue exists for every target not met
- [ ] The `PERF-` test data is removed from staging at the end

#### Area

Performance / staging

#### Guardrails

- [ ] Changes a report's PDF output (needs the PDF-fidelity check, docs/pdf-fidelity-check.md)
- [ ] Changes firestore.rules (needs npm run test:rules and a rules-first deploy)

#### Notes

- Roadmap: S-25 in `context/foundation/roadmap.md`. Change ID: `performance-check`.
- After S-24, so the numbers describe the version the client will see; before the production decision.
- Today both lists load with one `getDocs` of the whole collection, no paging and no live listener (`students.gateway.ts`, `templates.gateway.ts`). 100 documents is about 100 reads per page load, small for Firestore; the browser side (rendering, search, the template dropdown) and group PDF generation are the likelier bottlenecks.
- Seeding uses the Firebase Admin SDK with `gcloud auth application-default login`: no key file, nothing secret in the repo. `firebase-admin` would be a new devDependency: ask the owner before adding it.
- Timings are measured with a manual Playwright spec and Chrome DevTools. Not a CI gate: timing in CI is noisy.
- Only fictional data. No student data from a real export.


#### Owner decisions, 2026-12-28

- Targets confirmed. The 2 s for the lists applies with the app in the browser cache; a first visit is recorded without a verdict. Search and typing: up to 200 ms. Group PDFs on a phone: no block over 1 s.
- Seed through the Firestore REST API. `firebase-admin` is not added.
- A separate staging test account. The address is given before the first staging write and never enters the repo.
- Phone profile: Slow 4G and a 4x slower processor.

Plan approved 2026-12-28.

After the last phase continue with `/task 156` from step 5.
