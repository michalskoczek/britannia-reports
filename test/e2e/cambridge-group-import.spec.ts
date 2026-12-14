import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { expect, test } from './fixtures/app';

/** The A2-B1 export of the school's spreadsheet: one student, test data (owner, 2026-12-02). */
const CSV_FILE = join(__dirname, 'fixtures', 'cambridge-a2-b1.csv');
const STUDENT_NAME = 'Zuza Adamska';

/**
 * Risk #1, delivery half (`context/foundation/test-plan.md` §2), for a report that came from a CSV
 * file (S-15): the teacher uploads the group and no student, or no PDF, appears.
 *
 * What no cheaper layer reaches: the browser's own file picker handing a real file to the import,
 * and the PDF of an imported student arriving as a file. The component specs call `read(file)`
 * directly and stop at the document definition. Reading the columns, matching the values, the
 * filters and the equality of an imported and a typed report are covered by the specs under
 * `src/app/helper/cambridge/csv/` and `src/app/cambridge-report/`, and are not repeated here (§7).
 *
 * The file is never stored, so there is nothing to clean up, and the fixed name cannot collide.
 */
test('Risk #1 delivery: a student from an uploaded Cambridge CSV can be skipped, restored and downloaded', async ({
  signedIn: page,
  uncaughtErrors,
}) => {
  await page.getByRole('button', { name: 'Raport Cambridge' }).click();

  await test.step('upload the file through the button a teacher clicks', async () => {
    const chooserPromise = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Cała grupa z pliku CSV' }).click();
    await (await chooserPromise).setFiles(CSV_FILE);
  });

  await expect(page.getByRole('heading', { name: 'Przegląd grupy' })).toBeVisible();
  await expect(page.getByRole('button', { name: STUDENT_NAME })).toBeVisible();
  await expect(page.getByText('Uczeń 1 z 1')).toBeVisible();

  const downloadButton = page.getByRole('button', { name: 'Generuj PDF' });
  await expect(downloadButton).toBeEnabled();

  await test.step('a skipped student has no PDF, a restored one has it back', async () => {
    await page.getByRole('button', { name: 'Pomiń ucznia' }).click();
    await expect(page.getByRole('button', { name: 'Przywróć ucznia' })).toBeVisible();
    await expect(downloadButton).toBeHidden();

    await page.getByRole('button', { name: 'Przywróć ucznia' }).click();
    await expect(page.getByRole('button', { name: 'Pomiń ucznia' })).toBeVisible();
    await expect(downloadButton).toBeEnabled();
  });

  const downloadPromise = page.waitForEvent('download');
  await downloadButton.click();
  const download = await downloadPromise;

  // The report is named after the student, so the name read from the file reached the PDF.
  expect(download.suggestedFilename()).toBe('Zuza-Adamska_cambridge_report.pdf');

  const bytes = await readFile(await download.path());
  expect(bytes.subarray(0, 4).toString('latin1')).toBe('%PDF');
  expect(bytes.byteLength).toBeGreaterThan(1024);

  expect(uncaughtErrors, 'the group import threw in the browser').toEqual([]);
});
