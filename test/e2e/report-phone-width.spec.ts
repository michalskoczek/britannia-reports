import { expect, SeedTemplateKind, test as base } from './fixtures/app';

/**
 * FR-019 on the report page (#183): on a phone the page never scrolls sideways,
 * also when the chosen student and template have long names.
 *
 * This is a browser test because no cheaper layer can see the risk: the phone
 * styles apply below 640 px only, and the unit test window is wider than that.
 */

const PHONE_WIDTHS = [360, 390];

const REPORTS: { kind: SeedTemplateKind; tab: string }[] = [
  { kind: 'semester', tab: 'Raport semestralny' },
  { kind: 'year', tab: 'Raport całoroczny' },
  { kind: 'cambridge', tab: 'Raport Cambridge' },
  { kind: 'teddyEddie', tab: 'Raport Teddy Eddie' },
];

interface LongNames {
  studentName: string;
  templateName: string;
}

const test = base.extend<{ kind: SeedTemplateKind; longNames: LongNames }>({
  kind: ['semester', { option: true }],

  /**
   * A student and a template of `kind`, stored before the test and deleted when it
   * ends, whatever its result. Both names fit the app's own limits (80 and 60).
   */
  longNames: async ({ kind, roster, templateStore }, use, testInfo) => {
    const stamp = `${Date.now().toString(36)}-${testInfo.workerIndex}`;
    const names: LongNames = {
      studentName: `E2E Aleksandra Konstancja Brzęczyszczykiewicz-Wolska ${stamp}`,
      templateName: `E2E Klasa ósma, grupa popołudniowa zaawansowana ${stamp}`,
    };

    try {
      await roster.seed({ studentName: names.studentName, name: 'Ola' });
      await templateStore.seed({ name: names.templateName, realizedMaterial: `Unit 1-4 ${stamp}`, kind });

      await use(names);
    } finally {
      await roster.deleteByName(names.studentName);
      await templateStore.deleteByName(names.templateName);
    }

    expect(await roster.findByName(names.studentName), 'teardown left a test student behind').toEqual([]);
    expect(await templateStore.findByName(names.templateName), 'teardown left a test template behind').toEqual([]);
  },
});

for (const { kind, tab } of REPORTS) {
  for (const width of PHONE_WIDTHS) {
    test.describe(`${tab} at ${width} px`, () => {
      test.use({ kind, viewport: { width, height: 844 } });

      // `longNames` comes first: the data has to be stored before the app loads its lists.
      test('long student and template names do not make the page scroll sideways', async ({
        longNames,
        signedIn: page,
      }) => {
        const student = page.getByRole('combobox', { name: 'Uczeń z Twojej listy' });
        const template = page.getByRole('combobox', { name: 'Szablon', exact: true });

        // Below 1024 px the report types are in a dialog, not a row of tabs.
        await page.getByRole('button', { name: /zmień typ raportu/ }).click();
        await page.getByRole('dialog').getByRole('button', { name: tab }).click();
        await expect(page.getByRole('button', { name: `${tab} — zmień typ raportu` })).toBeVisible();

        await student.click();
        await page.getByRole('option', { name: longNames.studentName }).click();
        await template.click();
        await page.getByRole('option', { name: longNames.templateName }).click();

        // The names are shortened by CSS only, so the whole text stays there for a screen reader.
        await expect(student).toContainText(longNames.studentName);
        await expect(template).toContainText(longNames.templateName);

        await expect
          .poll(() => page.evaluate(() => document.documentElement.scrollWidth), {
            message: 'the page is wider than the phone',
          })
          .toBe(width);
      });
    });
  }
}
