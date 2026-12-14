import { Page } from '@playwright/test';

import { expect, test } from './fixtures/app';

/**
 * S-14 (issue #89), plan `context/changes/templates-for-all-reports/plan.md` Phase 4.
 *
 * Risk: *a template saved in the year-end report is lost on its way across the
 * app* — it is stored without its kind, so `/templates` labels or filters it as a
 * semester template, or "Use in a new report" opens the semester report, or the
 * year-end report it opens never receives the fields.
 *
 * Unit specs prove each piece against fakes: the panel saves `kind: 'year'`, the
 * list labels and filters by kind, the shell maps a waiting kind to its tab, and
 * the year-end form applies a payload. Only a browser sees them joined: a real
 * save through the rules, the list reading it back from Firestore, and the
 * handoff crossing two routes into the report it names. That is what this
 * asserts. It does not restate the overwrite confirmation, field mapping or the
 * editor, which the unit specs and `template-editing.spec.ts` own.
 *
 * Shape follows `test/e2e/seed.spec.ts`. The `newTemplateName` fixture gives a
 * per-run name and deletes every template carrying it when the test ends.
 */

/**
 * The year-end report's own-text material field, the one this spec carries across.
 * No other report has a field with this label, so finding it filled also proves
 * the handoff opened the year-end report rather than the semester one.
 */
function materialField(page: Page) {
  return page.getByRole('textbox', { name: 'Zrealizowany materiał - własny tekst' });
}

test('a template saved in the year-end report is listed as year-end and opens the year-end report filled', async ({
  signedIn: page,
  newTemplateName,
  templateStore,
  uncaughtErrors,
}) => {
  const material = `Units 1-6 ${newTemplateName}`;

  await test.step('save a template from the year-end report', async () => {
    await page.getByRole('button', { name: 'Raport całoroczny' }).click();
    await materialField(page).fill(material);

    await page.getByRole('button', { name: 'Zapisz jako szablon' }).click();
    const dialog = page.getByRole('dialog', { name: 'Zapisz jako szablon' });
    await dialog.getByRole('textbox', { name: 'Nazwa szablonu' }).fill(newTemplateName);
    await dialog.getByRole('button', { name: 'Zapisz', exact: true }).click();

    await expect(page.getByText('Szablon zapisany.')).toBeVisible();
    await expect(dialog).toBeHidden();
  });

  // The store is the evidence the kind travelled with the save. Polled: it is another process.
  await expect
    .poll(() => templateStore.findByName(newTemplateName))
    .toEqual([expect.objectContaining({ kind: 'year', realizedMaterial: material })]);

  await test.step('the templates page labels it year-end and lists it under its chip', async () => {
    await page.getByRole('navigation', { name: 'Główna nawigacja' }).getByRole('link', { name: 'Szablony' }).click();
    // The report holds typed text, so leaving it asks first; the template is already stored.
    await page
      .getByRole('dialog', { name: 'Wyjść z tego raportu?' })
      .getByRole('button', { name: 'Wyjdź bez zapisywania' })
      .click();
    await expect(page.getByRole('heading', { name: 'Moje szablony' })).toBeVisible();

    await page.getByRole('searchbox', { name: 'Szukaj szablonu' }).fill(newTemplateName);
    const item = page.getByRole('list').getByRole('button', { name: newTemplateName });
    await expect(item).toContainText('Całoroczny');

    const kindFilter = page.getByRole('radiogroup', { name: 'Typ raportu' });

    await kindFilter.getByRole('radio', { name: 'Semestralny' }).check();
    await expect(item).toHaveCount(0);

    await kindFilter.getByRole('radio', { name: 'Całoroczny' }).check();
    await expect(item).toHaveCount(1);

    await item.click();
    await expect(page.getByRole('heading', { level: 2, name: newTemplateName })).toBeVisible();
  });

  await test.step('"Use in a new report" opens the year-end report with the fields filled', async () => {
    await page.getByRole('button', { name: 'Użyj w nowym raporcie' }).click();

    await expect(materialField(page)).toBeVisible();
    await expect(materialField(page)).toHaveValue(material);
  });

  expect(uncaughtErrors, 'the year-end template flow threw in the browser').toEqual([]);
});
