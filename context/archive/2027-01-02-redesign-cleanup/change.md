---
change_id: redesign-cleanup
title: Remove unused translations, styles and code left by the redesign
status: archived
created: 2027-01-02
updated: 2027-01-02
archived_at: 2027-01-02T15:03:46Z
---

## Notes

Issue: https://github.com/michalskoczek/britannia-reports/issues/130

One clean-up pass after the last v2 slice: remove translations, styles, code and docs that the
redesign left unused or unneeded.

Acceptance criteria:

- Every item in the issue is removed, merged into shared code, or marked as kept with a reason
- `npm run lint`, `npx tsc --noEmit`, `npm run build`, unit tests (incl. i18n parity) and E2E pass
- Every report's PDF is unchanged (`docs/pdf-fidelity-check.md`)

Plan approved 2027-01-02.
After the last phase continue with `/task 130` from step 5.
