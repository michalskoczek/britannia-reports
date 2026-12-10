import { Locator, Page } from '@playwright/test';

import { expect, test } from './fixtures/app';

/**
 * S-13 (issue #88), plan `context/changes/template-editing/plan.md` Phase 6.
 *
 * Risk: *a teacher edits a saved template and saves, and the change is lost or
 * lands in a second copy* — the editor writes somewhere else than the template it
 * opened, the save is only held in memory, or the unsaved-changes state lies.
 *
 * Unit specs prove the editor's stored-shape mapping and the service's update
 * and rename paths against a fake gateway; the rules suite proves the owner may
 * update. None of them sees the whole round trip: a real click on "Zapisz
 * zmiany", a real Firestore write through the rules, and the page reading it
 * back after a reload. That is what this asserts, plus discard restoring the
 * saved value. It does not restate field mapping, rename or the prompt dialog.
 *
 * Shape follows `test/e2e/seed.spec.ts`. The `template` fixture seeds one
 * template with a per-run name over the emulator REST API and deletes it after.
 */

/** Opens Templates through the main navigation, as a teacher would. */
async function openTemplates(page: Page): Promise<void> {
  await page.getByRole('navigation', { name: 'Główna nawigacja' }).getByRole('link', { name: 'Szablony' }).click();
  await expect(page.getByRole('heading', { name: 'Moje szablony' })).toBeVisible();
}

/**
 * Narrows the list to this run's template and returns its item.
 *
 * Scoped to the list: the editor's Duplicate and Delete buttons carry the
 * template's name in their accessible names too.
 */
async function findTemplateItem(page: Page, name: string): Promise<Locator> {
  await page.getByRole('searchbox', { name: 'Szukaj szablonu' }).fill(name);

  return page.getByRole('list').getByRole('button', { name });
}

test('a saved template edit persists in the same template after a reload, and discard restores the saved value', async ({
  signedIn: page,
  template,
  templateStore,
  uncaughtErrors,
}) => {
  const editedMaterial = `${template.realizedMaterial} + revision`;
  const material = page.getByRole('textbox', { name: 'Zrealizowany materiał' });
  const save = page.getByRole('button', { name: 'Zapisz zmiany' });

  await openTemplates(page);

  await test.step('open the seeded template in the editor', async () => {
    const item = await findTemplateItem(page, template.name);
    await item.click();
    await expect(page.getByRole('heading', { level: 2, name: template.name })).toBeVisible();
    await expect(material).toHaveValue(template.realizedMaterial);
  });

  await test.step('change the realized material and save it', async () => {
    const item = page.getByRole('list').getByRole('button', { name: template.name });

    await expect(save).toBeDisabled();
    await material.fill(editedMaterial);
    // The tag on the list item is the one a teacher sees while choosing another template.
    await expect(item).toContainText('Niezapisane zmiany');

    await save.click();
    await expect(page.getByText('Zmiany w szablonie zapisane.')).toBeVisible();
    await expect(item).not.toContainText('Niezapisane zmiany');
    await expect(save).toBeDisabled();
  });

  // The store is the evidence the write went to the template that was opened,
  // not into a second document of the same name. Polled: it is another process.
  await expect
    .poll(() => templateStore.findByName(template.name))
    .toEqual([expect.objectContaining({ realizedMaterial: editedMaterial })]);

  await test.step('after a reload the list holds one template with the saved content', async () => {
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Moje szablony' })).toBeVisible();

    const item = await findTemplateItem(page, template.name);
    await expect(item).toHaveCount(1);
    await item.click();
    await expect(page.getByRole('heading', { level: 2, name: template.name })).toBeVisible();
    await expect(material).toHaveValue(editedMaterial);
  });

  await test.step('discard puts the saved value back', async () => {
    const item = page.getByRole('list').getByRole('button', { name: template.name });

    await material.fill('Discarded text');
    await expect(item).toContainText('Niezapisane zmiany');

    await page.getByRole('button', { name: 'Odrzuć', exact: true }).click();
    await expect(material).toHaveValue(editedMaterial);
    await expect(item).not.toContainText('Niezapisane zmiany');
    await expect(save).toBeDisabled();
  });

  expect(uncaughtErrors, 'the template editing flow threw in the browser').toEqual([]);
});
