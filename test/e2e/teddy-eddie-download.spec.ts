import { readFile } from 'node:fs/promises';

import { expect, test } from './fixtures/app';

/**
 * Risk #1, delivery half — `context/foundation/test-plan.md` §2 and §3 Phase 5.
 *
 * Teddy Eddie is the one report whose download is not a form submit: its
 * `<form>` has no `(ngSubmit)`, and the `type="button"` control calls
 * `downloadPDF()` directly (`teddy-eddie-report.component.html:206`). Every
 * other spec in this folder rides `(ngSubmit)`, so none of them can vouch for
 * this path.
 *
 * What no cheaper layer reaches is the same as everywhere else in this folder:
 * `src/app/shared/testing/pdf-fidelity/render-pdf.ts:29-36` replaces
 * `pdfMake.createPdf`, so its `download()` is an inert stub and the unit specs
 * stop at `.getBlob()`. The click, the real `.download()` call and the browser's
 * file delivery run nowhere else.
 *
 * §7's ceiling applies: delivery only. Writes nothing to the roster, so it needs
 * neither the `student` fixture nor its cleanup.
 */
test('Risk #1 delivery: the Teddy Eddie report download click ends in a PDF file', async ({
  signedIn: page,
  uncaughtErrors,
}) => {
  // Stamped per run, so the asserted filename is also the evidence that this
  // file came from this run's data rather than from a leftover.
  const studentName = `E2E Delivery ${Date.now().toString(36)}`;

  // Clicked explicitly, whichever tab `tab-data.ts` makes `defaultActive` (Teddy
  // Eddie until 2026-12-14, the semester report since). Relying on the default
  // would make this spec depend on configuration it has no opinion about, and
  // would let it break silently the day the default moves — as it did.
  await page.getByRole('button', { name: 'Raport Teddy Eddie' }).click();

  // In "Podstawowe informacje" (`teddy-eddie-report.component.html:34-38`) since
  // S-11; a role-based locator does not care which component binds it.
  const studentNameField = page.getByRole('textbox', { name: 'Imię i nazwisko ucznia' });
  await studentNameField.fill(studentName);

  // The readiness signal. Like the year-end report and unlike the gated pair,
  // this control has no `[disabled]` binding, so `toBeEnabled()` would pass on
  // an untouched form and prove nothing. The filled field's value is the state
  // that says the report is ready to name a file.
  await expect(studentNameField).toHaveValue(studentName);

  // The same accessible name as the other reports' download button (`downloadPDF`), since S-19.
  // The `mat-icon` ligature is `aria-hidden`, so it adds nothing to the name.
  const downloadButton = page.getByRole('button', { name: 'Generuj PDF' });

  const downloadPromise = page.waitForEvent('download');
  await downloadButton.click();
  const download = await downloadPromise;

  // Same shape as the year-end name; the first path year follows the real date here
  // (no `TODAY` override in e2e), so only its form is pinned.
  expect(download.suggestedFilename()).toMatch(
    new RegExp(`^${studentName.split(' ').join('-')}_teddy_eddie_report_[0-9]{4}-[0-9]{2}[.]pdf$`),
  );

  // A real document was produced — not that bytes match a copy of the output.
  const bytes = await readFile(await download.path());
  expect(bytes.subarray(0, 4).toString('latin1')).toBe('%PDF');
  expect(bytes.byteLength).toBeGreaterThan(1024);

  // The silent failure mode the risk is named after.
  expect(uncaughtErrors, 'the Teddy Eddie report flow threw in the browser').toEqual([]);
});
