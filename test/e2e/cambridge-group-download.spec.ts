import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { unzipSync } from 'fflate';

import { expect, test } from './fixtures/app';

/** The YLE export of the school's spreadsheet: two students, test data (owner, 2026-12-02). */
const CSV_FILE = join(__dirname, 'fixtures', 'cambridge-group.csv');

/**
 * Risk #1, delivery half (`context/foundation/test-plan.md` §2), for a whole group (S-16): the
 * teacher asks for every PDF of the group and gets no file, or a ZIP with nothing usable in it.
 *
 * What no cheaper layer reaches: pdfmake's real rendering of several reports in a row, `fflate`
 * packing them, and the browser saving the ZIP from the click in the dialog. The unit specs stop
 * at the definitions (`cambridge-group.spec.ts`, `cambridge-report.component.spec.ts`) and fake
 * the renderer in the dialog spec. Equality with the single download, names, skipped and unnamed
 * students, cancel and the separate-files format are covered there and are not repeated here (§7).
 *
 * The file is never stored, so there is nothing to clean up, and the fixed names cannot collide.
 */
test('Risk #1 delivery: the PDFs of a whole Cambridge group download as one ZIP', async ({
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
  await expect(page.getByText('Uczeń 1 z 2')).toBeVisible();

  await page.getByRole('button', { name: 'Generuj 2 PDF' }).click();

  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Wygenerować 2 raporty PDF?' })).toBeVisible();
  // ZIP is the default format; checking it states the precondition instead of relying on it.
  await expect(dialog.getByRole('radio', { name: 'Jeden plik ZIP' })).toBeChecked();

  await dialog.getByRole('button', { name: 'Generuj 2 PDF' }).click();

  // The save button appears only in the done state, after both files were rendered.
  const saveButton = dialog.getByRole('button', { name: 'Pobierz ZIP' });
  await expect(saveButton).toBeVisible({ timeout: 30_000 });
  await expect(dialog.getByRole('heading', { name: 'Raporty gotowe' })).toBeVisible();

  const downloadPromise = page.waitForEvent('download');
  await saveButton.click();
  const download = await downloadPromise;

  // Named after the uploaded file, so the CSV's name reached the download.
  expect(download.suggestedFilename()).toBe('Raporty_Cambridge_cambridge-group.zip');

  const entries = unzipSync(new Uint8Array(await readFile(await download.path())));
  const names = Object.keys(entries).sort();

  // One PDF per student, each named after them: the names read from the file reached every PDF.
  expect(names).toEqual(['Anna-Alaniak_cambridge_report.pdf', 'Asia-Nowak_cambridge_report.pdf']);
  for (const name of names) {
    const bytes = Buffer.from(entries[name]);
    expect(bytes.subarray(0, 4).toString('latin1'), `${name} is not a PDF`).toBe('%PDF');
    expect(bytes.byteLength, `${name} is too small to be a report`).toBeGreaterThan(1024);
  }

  expect(uncaughtErrors, 'the group download threw in the browser').toEqual([]);
});
