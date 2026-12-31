---
change_id: roster-filter-speed
title: Student roster search and class filter react within 200 ms on a phone
status: archived
created: 2026-12-31
updated: 2026-12-31
archived_at: 2026-12-31T07:21:55Z
---

## Notes

On a phone, searching and filtering the roster of a teacher with about 100 students reacts within 200 ms (GitHub issue #182, roadmap S-31)

Issue: https://github.com/michalskoczek/britannia-reports/issues/182

Acceptance criteria:

- [ ] The cause is confirmed with a profile before anything is changed
- [ ] The slowest of 5 runs is at most 200 ms on the phone profile (`npm run perf:measure`, scenario T2)
- [ ] Search, class filter, row actions and keyboard focus work as before

## Decision (2026-12-31): no fix

The owner decided not to make this change: the roster works fast enough. The decision came before any
profile was taken, so the cause named in the issue is still a guess. No real phone was measured and no
app code was changed.
