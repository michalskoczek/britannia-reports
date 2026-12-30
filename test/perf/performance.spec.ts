import { Locator, Page } from '@playwright/test';

import { clearHttpCache } from './lib/profiles';
import { expect, openList, RUNS, SeededRun, test } from './lib/fixtures';
import { buildGroupCsv } from './lib/perf-data.mjs';
import { clickToText, longestTask, reset, slowestInteraction } from './lib/recorder';

/**
 * Times the targets of `context/archive/2026-12-28-performance-check/plan.md` (T1 to T7) on one seeded account,
 * once per profile. It asserts that each flow worked, never how fast it was: the verdicts are in the
 * results, so a slow run still measures everything.
 *
 * Every scenario runs `RUNS` times. Between runs a report is dropped by leaving the page inside the
 * app, which keeps the loaded lists and costs no Firestore reads. Saved records carry the run's
 * prefix, so `npm run perf:cleanup` removes them with the seed.
 */

const SEMESTER = { button: 'Raport semestralny', template: 'Raport semestralny' };
/** The semester report goes last: typed marks make the app ask before the report is dropped. */
const REPORTS = [
  { button: 'Raport całoroczny', template: 'Raport roczny' },
  { button: 'Raport Teddy Eddie', template: 'Teddy Eddie' },
  { button: 'Raport Cambridge', template: 'Egzamin Cambridge' },
  SEMESTER,
];
const MARKS = ['Wymowa', 'Słownictwo', 'Przygotowanie do zajęć', 'Prace domowe', 'Zaangażowanie', 'Zachowanie'];

/** Typing speed inside a word, in milliseconds between two keys. */
const KEY_DELAY = 90;
/** The preview renders 500 ms after the last key; pauses around that put the next key into the render. */
const PAUSES_AFTER_WORDS = [520, 560, 600, 650, 700, 800];

async function times<T>(scenario: (run: number) => Promise<T>): Promise<T[]> {
  const results: T[] = [];

  for (let run = 1; run <= RUNS; run++) {
    results.push(await scenario(run));
  }

  return results;
}

/** By key: on the phone a message covers the bar, and long names make the report wider than the screen, so a click misses. */
const goTo = (page: Page, section: 'Raporty' | 'Uczniowie' | 'Szablony'): Promise<void> =>
  page.getByRole('navigation', { name: 'Główna nawigacja' }).getByRole('link', { name: section }).press('Enter');

const textField = (page: Page, name: string): Locator => page.getByRole('textbox', { name });

/** The dropdown of the report's context strip that inserts a template. */
const templateChoice = (page: Page): Locator => page.getByRole('combobox', { name: 'Szablon', exact: true });

const templateName = (run: SeededRun, label: string, number: number): string =>
  `${run.prefix}${label} ${`${number}`.padStart(2, '0')}`;

/** Loads the app once, then opens reports without another load. */
async function openReports(page: Page, run: SeededRun): Promise<void> {
  await openList(page, run, '/students');
  await goTo(page, 'Raporty');
  await expect(templateChoice(page)).toBeVisible();
}

/** Opens a blank report of one type, dropping the one on screen. */
async function openBlankReport(page: Page, name: string, profile: string): Promise<void> {
  await goTo(page, 'Uczniowie');
  await expect(page.getByRole('heading', { name: 'Moi uczniowie' })).toBeVisible();
  await goTo(page, 'Raporty');

  if (name !== SEMESTER.button) {
    if (profile === 'phone') {
      await page.getByRole('button', { name: /zmień typ raportu/ }).click();
    }
    await page.getByRole('button', { name, exact: true }).click();
  }
  await expect(templateChoice(page)).toBeVisible();
}

async function chooseTemplate(page: Page, name: string): Promise<void> {
  await templateChoice(page).click();
  await page.getByRole('option', { name, exact: true }).click();
}

/** Closes the message of a finished action, so that the next one like it can be told apart. */
async function dismissMessage(page: Page): Promise<void> {
  const close = page.getByRole('button', { name: 'Zamknij komunikat' });

  await close.click();
  await expect(close).toBeHidden();
}

test('T1: both lists and the report page after opening', async ({ perfPage: page, seededRun, profile, record }) => {
  const paint = (): Promise<number> => page.evaluate(() => window.perf.largestPaint);

  for (const [path, what] of [
    ['/students', 'Student roster'],
    ['/templates', 'Template list'],
  ] as const) {
    const firstVisit = await times(async () => {
      await clearHttpCache(page);
      return openList(page, seededRun, path);
    });
    const paints: number[] = [];
    const cached = await times(async () => {
      const ms = await openList(page, seededRun, path);
      paints.push(await paint());
      return ms;
    });

    record(
      { target: 'T1', what: `${what}, app in the browser cache`, runs: cached, limit: { ms: 2000, judge: 'median' } },
      { target: null, what: `${what}, first visit with an empty HTTP cache`, runs: firstVisit },
      { target: null, what: `${what}, LCP`, runs: paints }
    );
  }

  const reportPaints = await times(async () => {
    await page.goto(seededRun.url);
    await expect(templateChoice(page)).toBeVisible();
    return paint();
  });
  record({ target: null, what: `Report page (${profile}), LCP; a CSV group opens in it`, runs: reportPaints });
});

/**
 * Checks, outside the measured time, that a filter narrows the list to the rows with `text` and that
 * undoing it brings them all back. Call it after the timed runs: before them it would warm the list up and
 * hide the slow first interaction.
 */
async function expectFilters(
  rows: Locator,
  text: string,
  apply: () => Promise<void>,
  undo: () => Promise<void>
): Promise<void> {
  const all = await rows.count();
  const matching = await rows.filter({ hasText: text }).count();

  expect(matching, `the seeded rows with "${text}"`).toBeGreaterThan(0);
  expect(matching, `the seeded rows with "${text}"`).toBeLessThan(all);
  await apply();
  await expect(rows).toHaveCount(matching);
  await undo();
  await expect(rows).toHaveCount(all);
}

test('T2: search and filters on both lists', async ({ perfPage: page, seededRun, record }) => {
  const search = async (box: Locator, text: string): Promise<void> => {
    await box.click();
    await box.pressSequentially(text, { delay: KEY_DELAY });
    // Clearing brings all the rows back at once, which is the most work a search can ask for.
    await box.press('ControlOrMeta+a');
    await box.press('Delete');
    await expect(box).toHaveValue('');
  };

  await openList(page, seededRun, '/students');
  const rows = page.getByRole('listitem').filter({ hasText: seededRun.prefix });
  const classes = page.getByRole('group', { name: 'Klasa' });
  const studentSearch = page.getByRole('searchbox', { name: 'Szukaj po imieniu lub nazwisku' });

  const students = await times(() =>
    slowestInteraction(page, async () => {
      await search(studentSearch, 'Testowska');
      for (const name of [/^Klasa 4 szkoły podstawowej/, /^Osoba dorosła/, /^Wszystkie/]) {
        const chip = classes.getByRole('button', { name });
        await chip.click();
        await expect(chip).toHaveAttribute('aria-pressed', 'true');
      }
    })
  );

  await expectFilters(
    rows,
    'Testowska',
    () => studentSearch.fill('Testowska'),
    () => studentSearch.fill('')
  );
  await expectFilters(
    rows,
    'Klasa 4 szkoły podstawowej',
    () => classes.getByRole('button', { name: /^Klasa 4 szkoły podstawowej/ }).click(),
    () => classes.getByRole('button', { name: /^Wszystkie/ }).click()
  );

  await openList(page, seededRun, '/templates');
  const kinds = page.getByRole('radiogroup', { name: 'Typ raportu' });
  const templateSearch = page.getByRole('searchbox', { name: 'Szukaj szablonu' });

  const templates = await times(() =>
    slowestInteraction(page, async () => {
      await search(templateSearch, 'roczny');
      for (const name of ['Całoroczny', 'Cambridge', 'Wszystkie']) {
        await kinds.getByRole('radio', { name }).check();
      }
    })
  );

  await expectFilters(
    rows,
    'roczny',
    () => templateSearch.fill('roczny'),
    () => templateSearch.fill('')
  );
  await expectFilters(
    rows,
    'Cambridge',
    () => kinds.getByRole('radio', { name: 'Cambridge' }).check(),
    () => kinds.getByRole('radio', { name: 'Wszystkie' }).check()
  );

  const limit = { ms: 200, judge: 'slowest' } as const;
  record(
    { target: 'T2', what: 'Student roster: search and class filter', runs: students, limit },
    { target: 'T2', what: 'Template list: search and type filter', runs: templates, limit }
  );
});

test('T3: saving a student and a template', async ({ perfPage: page, seededRun, profile, record }) => {
  // Unique in the account, so the spec can run again on the same seed.
  const stamp = Date.now().toString(36);
  const limit = { ms: 1000, judge: 'median' } as const;

  await openList(page, seededRun, '/students');
  const students = await times(async (run) => {
    await page.getByRole('button', { name: 'Dodaj ucznia' }).click();
    const panel = page.getByRole(profile === 'phone' ? 'dialog' : 'region', { name: 'Dodaj ucznia' });
    await panel.getByRole('textbox', { name: 'Imię i nazwisko' }).fill(`${seededRun.prefix}Pomiar ${stamp} ${run}`);
    await panel.getByRole('radio', { name: 'Uczennica', exact: true }).check();

    const ms = await clickToText(
      page,
      () => panel.getByRole('button', { name: 'Dodaj ucznia' }).click(),
      'Uczeń dodany'
    );
    await dismissMessage(page);
    return ms;
  });

  await goTo(page, 'Raporty');
  await chooseTemplate(page, templateName(seededRun, SEMESTER.template, 1));
  await dismissMessage(page);
  const templates = await times(async (run) => {
    await page.getByRole('button', { name: 'Zapisz jako szablon' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: 'Nazwa szablonu' }).fill(`${seededRun.prefix}Pomiar ${stamp} ${run}`);

    const ms = await clickToText(
      page,
      () => dialog.getByRole('button', { name: 'Zapisz', exact: true }).click(),
      'Szablon zapisany'
    );
    await expect(dialog).toBeHidden();
    await dismissMessage(page);
    return ms;
  });

  record(
    { target: 'T3', what: 'Saving a student', runs: students, limit },
    { target: 'T3', what: 'Saving a template', runs: templates, limit }
  );
});

test('T4: applying a template to a report form', async ({ perfPage: page, seededRun, profile, record }) => {
  await openReports(page, seededRun);

  const runs = await times(async (run) => {
    await openBlankReport(page, SEMESTER.button, profile);
    const material = textField(page, 'Zrealizowany materiał');
    await expect(material).toHaveValue('');
    await templateChoice(page).click();
    const option = page.getByRole('option', { name: templateName(seededRun, SEMESTER.template, run), exact: true });

    const filled = material.evaluate((field) =>
      window.perf.painted(() => (field as HTMLTextAreaElement).value.startsWith('Unit 1-'), 60_000)
    );
    const [end] = await Promise.all([filled, option.click()]);
    return end - (await page.evaluate(() => window.perf.lastClick));
  });

  record({ target: 'T4', what: 'Applying a semester template', runs, limit: { ms: 1000, judge: 'median' } });
});

test('T5: the PDF of one student, all four reports', async ({
  perfPage: page,
  seededRun,
  profile,
  downloads,
  record,
}) => {
  await openReports(page, seededRun);

  for (const { button, template } of REPORTS) {
    await openBlankReport(page, button, profile);
    await page.getByRole('combobox', { name: 'Uczeń z Twojej listy' }).click();
    await page.getByRole('option').filter({ hasText: seededRun.prefix }).first().click();
    await chooseTemplate(page, templateName(seededRun, template, 1));
    if (button === SEMESTER.button) {
      for (const mark of MARKS) {
        const score = page.getByRole('radiogroup', { name: mark }).getByRole('radio', { name: '5', exact: true });
        // By key: on the phone the fixed bars cover the row a click would scroll to.
        await score.press('Space');
        await expect(score).toBeChecked();
      }
    }

    const download = page.getByRole('button', { name: 'Generuj PDF' });
    await expect(download).toBeEnabled();
    const runs = await times(async () => {
      const { ms, fileName } = await downloads.clickToDownload(page, () => download.click());
      expect(fileName).toMatch(/^PERF-.*\.pdf$/);
      return ms;
    });

    record({ target: 'T5', what: `PDF: ${button}`, runs, limit: { ms: 2000, judge: 'median' } });
  }
});

for (const size of [30, 100]) {
  test(`T6: the PDFs of a group of ${size}`, async ({ perfPage: page, seededRun, profile, record }) => {
    const phone = profile === 'phone';
    const file = {
      name: `perf-group-${size}.csv`,
      mimeType: 'text/csv',
      buffer: Buffer.from(buildGroupCsv(seededRun.runId, size), 'utf8'),
    };
    const opening: number[] = [];
    const interactions: number[] = [];
    const collecting: number[] = [];
    const total: number[] = [];
    const blocks: number[] = [];

    await openReports(page, seededRun);
    await openBlankReport(page, 'Raport Cambridge', profile);

    await times(async (run) => {
      const chooserPromise = page.waitForEvent('filechooser');
      await page.getByRole('button', { name: 'Cała grupa z pliku CSV' }).click();
      const chooser = await chooserPromise;
      const shown = page.evaluate(() =>
        window.perf.painted(() => document.body.textContent?.includes('Przegląd grupy') ?? false, 60_000)
      );
      // No click ends the choice of a file, so the clock starts when the file is handed over.
      const chosenAt = await page.evaluate(() => performance.now());
      await chooser.setFiles(file);
      opening.push((await shown) - chosenAt);

      const search = page.getByRole('searchbox', { name: 'Szukaj ucznia' });
      // Only before the last run: earlier it would warm the list up for the runs that are timed.
      if (run === RUNS) {
        await expectFilters(
          page.getByRole('listitem').filter({ hasText: seededRun.prefix }),
          'Testowska',
          () => search.fill('Testowska'),
          () => search.fill('')
        );
      }

      interactions.push(
        await slowestInteraction(page, async () => {
          await search.pressSequentially('Testowska', { delay: KEY_DELAY });
          await search.press('ControlOrMeta+a');
          await search.press('Delete');
          await page.getByRole('listitem').filter({ hasText: seededRun.prefix }).nth(1).getByRole('button').click();
          await expect(page.getByText(`Uczeń 2 z ${size}`)).toBeVisible();
          await page.getByRole('button', { name: 'Następny uczeń' }).click();
          await expect(page.getByText(`Uczeń 3 z ${size}`)).toBeVisible();
          await page.getByRole('button', { name: 'Zatwierdź i dalej' }).click();
          await expect(page.getByText(`Uczeń 4 z ${size}`)).toBeVisible();
        })
      );

      await reset(page);
      await page.getByRole('button', { name: phone ? 'Pobierz PDF-y całej grupy' : `Generuj ${size} PDF` }).click();
      const dialog = page.getByRole('dialog');
      const start = dialog.getByRole('button', { name: `Generuj ${size} PDF` });
      await expect(start).toBeEnabled();
      collecting.push(await longestTask(page));

      await reset(page);
      total.push(await clickToText(page, () => start.click(), 'Pobierz ZIP', 10 * 60_000));
      blocks.push(await longestTask(page));

      await dialog.getByRole('button', { name: 'Wróć do przeglądu' }).click();
      await page.getByRole('button', { name: 'Zamknij grupę' }).click();
      await dialog.getByRole('button', { name: 'Zamknij grupę' }).click();
      await expect(page.getByRole('heading', { name: 'Przegląd grupy' })).toBeHidden();
    });

    record(
      { target: 'T6', what: `Group of ${size}: all PDFs, total time`, runs: total },
      {
        target: 'T6',
        what: `Group of ${size}: longest block while the PDFs are made`,
        runs: blocks,
        ...(phone && { limit: { ms: 1000, judge: 'slowest' as const } }),
      },
      { target: null, what: `Group of ${size}: longest block while the download dialog opens`, runs: collecting },
      { target: null, what: `Group of ${size}: from the chosen file to the group on screen`, runs: opening },
      { target: null, what: `Group of ${size}: review, slowest interaction (INP)`, runs: interactions }
    );
  });
}

test('T7: typing in a report', async ({ perfPage: page, seededRun, profile, record }) => {
  const phone = profile === 'phone';
  const material = textField(page, 'Zrealizowany materiał');

  await openReports(page, seededRun);
  await openBlankReport(page, SEMESTER.button, profile);
  await chooseTemplate(page, templateName(seededRun, SEMESTER.template, 1));

  const preview = page.getByRole('region', { name: 'Podgląd PDF' });
  const expand = page.getByRole('button', { name: 'Pokaż podgląd PDF' });
  if (!phone) {
    // The app remembers the column between visits, so it may be open already.
    await expect(preview.or(expand)).toBeVisible();
    if (await expand.isVisible()) {
      await expand.click();
    }
    await expect(preview).toBeVisible();
  }

  const typing = await times(async () => {
    const slowest = await slowestInteraction(page, async () => {
      await material.click();
      await material.press('ControlOrMeta+End');
      for (const pause of PAUSES_AFTER_WORDS) {
        await material.pressSequentially(' Unit', { delay: KEY_DELAY });
        // `delay` waits after the key, so the next word starts this long after the word's last letter.
        await material.pressSequentially('s', { delay: pause });
      }
    });

    if (!phone) {
      const renders = await page.evaluate(() => window.perf.iframes);
      expect(renders, 'the preview never rendered while typing, so the keys met no render').toBeGreaterThan(0);
    }
    return slowest;
  });

  if (!phone) {
    const limit = { ms: 200, judge: 'slowest' } as const;
    record({ target: 'T7', what: 'Typing with the live PDF preview open (INP)', runs: typing, limit });
    // Leave the column as a first visit finds it.
    await page.getByRole('button', { name: 'Zwiń podgląd' }).click();
    return;
  }

  const opening = await times(async () => {
    const popupPromise = page.waitForEvent('popup');
    await page.getByRole('button', { name: 'Podgląd PDF' }).click();
    const popup = await popupPromise;
    await popup.waitForURL(/^blob:/, { waitUntil: 'commit' });
    const shownAt = Date.now();
    const clickedAt = await page.evaluate(() => performance.timeOrigin + window.perf.lastClick);
    await popup.close();
    return shownAt - clickedAt;
  });

  record(
    { target: 'T7', what: 'Typing; there is no live preview below 1024 px (INP)', runs: typing },
    { target: 'T7', what: '"Podgląd PDF" button: click to the PDF in a new tab', runs: opening }
  );
});
