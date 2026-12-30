import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { Browser, CDPSession, chromium, expect, Page, test as base } from '@playwright/test';

import { namePrefix, STUDENT_COUNT } from './perf-data.mjs';
import { applyProfile, ProfileName } from './profiles';
import { addRecorder, listPainted } from './recorder';
import { Measurement } from './results';
import { MEASUREMENTS, PAGE_INFO, PageInfo } from './results-reporter';

const CHROME_URL = process.env['PERF_CHROME_URL'] ?? 'http://127.0.0.1:9222';
const OUTPUT_DIR = join(__dirname, '..', '.output');
const DOWNLOADS = join(OUTPUT_DIR, 'downloads');
const DOWNLOAD_TIMEOUT_MS = 60_000;

/** The only two addresses the check may open; the names are those of `targets.mjs`. */
const APP_URLS = new Map([
  ['emulator', 'http://localhost:4200'],
  ['staging', 'https://britannia-reports-staging.web.app'],
]);

/** How often each scenario runs. Fewer is for trying the spec out, never for a result. */
export const RUNS = Number(process.env['PERF_RUNS'] ?? 5);

/** The seeded run the measurement works on. */
export interface SeededRun {
  target: string;
  url: string;
  runId: string;
  prefix: string;
}

/** The browser's own download event, which Playwright does not pass on for a browser it did not start. */
export interface Downloads {
  /** Milliseconds from the click `action` makes until the browser starts the download. */
  clickToDownload(page: Page, action: () => Promise<void>): Promise<{ ms: number; fileName: string }>;
}

export interface PerfOptions {
  profile: ProfileName;
}

interface PerfFixtures {
  /** A new tab in the signed-in Chrome, with the profile and the recorder on. */
  perfPage: Page;
  record: (...measurements: Measurement[]) => void;
}

interface PerfWorkerFixtures {
  seededRun: SeededRun;
  chrome: Browser;
  downloads: Downloads;
}

function readSeededRun(): SeededRun {
  const target = process.env['PERF_TARGET'] ?? '';
  const url = APP_URLS.get(target);

  if (!url) {
    throw new Error(`Set PERF_TARGET to ${[...APP_URLS.keys()].join(' or ')}; it is "${target}".`);
  }

  // Written by `run-state.mjs`, which Playwright cannot load: it turns modules into CommonJS.
  const file = join(OUTPUT_DIR, `run-${target}.json`);
  let runId: string;
  try {
    ({ runId } = JSON.parse(readFileSync(file, 'utf8')) as { runId: string });
  } catch (error) {
    throw new Error(`No seeded run on record in ${file}. Run perf:seed first.`, { cause: error });
  }

  return { target, url, runId, prefix: namePrefix(runId) };
}

async function connect(appUrl: string): Promise<Browser> {
  try {
    return await chromium.connectOverCDP(CHROME_URL);
  } catch (error) {
    throw new Error(
      `No Chrome answers at ${CHROME_URL}. Close the test Chrome and start it again with ` +
        `--remote-debugging-port=9222 and a --user-data-dir of its own, then sign in to ${appUrl}.`,
      { cause: error }
    );
  }
}

function watchDownloads(session: CDPSession): Downloads {
  return {
    async clickToDownload(page, action) {
      let onBegin: (event: { suggestedFilename: string }) => void = () => undefined;
      let timer: NodeJS.Timeout | undefined;
      const started = new Promise<{ at: number; fileName: string }>((resolve) => {
        onBegin = ({ suggestedFilename }) => resolve({ at: Date.now(), fileName: suggestedFilename });
        session.on('Browser.downloadWillBegin', onBegin);
      });

      try {
        await action();
        const timeout = new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error(`No download started within ${DOWNLOAD_TIMEOUT_MS / 1000} s of the click.`)),
            DOWNLOAD_TIMEOUT_MS
          );
        });
        const { at, fileName } = await Promise.race([started, timeout]);
        const clickedAt = await page.evaluate(() => performance.timeOrigin + window.perf.lastClick);

        return { ms: at - clickedAt, fileName };
      } finally {
        clearTimeout(timer);
        session.off('Browser.downloadWillBegin', onBegin);
      }
    },
  };
}

export const test = base.extend<PerfFixtures & PerfOptions, PerfWorkerFixtures>({
  profile: ['desktop', { option: true }],

  // Playwright reads the destructuring pattern to work out a fixture's dependencies.
  // eslint-disable-next-line no-empty-pattern
  seededRun: [async ({}, use) => use(readSeededRun()), { scope: 'worker' }],

  chrome: [
    // `seededRun` first: a wrong target must stop the run before anything touches a browser.
    async ({ seededRun }, use) => {
      const chrome = await connect(seededRun.url);
      await use(chrome);
      // For a browser it only attached to, this disconnects and leaves Chrome running.
      await chrome.close();
    },
    { scope: 'worker' },
  ],

  downloads: [
    async ({ chrome }, use) => {
      const session = await chrome.newBrowserCDPSession();

      mkdirSync(DOWNLOADS, { recursive: true });
      await session.send('Browser.setDownloadBehavior', {
        behavior: 'allow',
        downloadPath: DOWNLOADS,
        eventsEnabled: true,
      });
      await use(watchDownloads(session));
      await session.send('Browser.setDownloadBehavior', { behavior: 'default' });
    },
    { scope: 'worker' },
  ],

  perfPage: async ({ chrome, profile, seededRun }, use, testInfo) => {
    const page = await chrome.contexts()[0].newPage();

    try {
      await addRecorder(page);
      await applyProfile(page, profile);
      await page.bringToFront();
      await use(page);

      const info: PageInfo = {
        target: seededRun.target,
        url: seededRun.url,
        bundle: await page.evaluate(
          () =>
            [...document.scripts].map(({ src }) => src.split('/').at(-1) ?? '').find((name) => /^main/.test(name)) ?? ''
        ),
        browser: chrome.version(),
      };
      await testInfo.attach(PAGE_INFO, { body: JSON.stringify(info), contentType: 'application/json' });
    } finally {
      await page.close();
    }
  },

  // eslint-disable-next-line no-empty-pattern
  record: async ({}, use, testInfo) => {
    const recorded: Measurement[] = [];

    await use((...measurements) => recorded.push(...measurements));
    // A test that failed half-way leaves runs missing; its numbers would read like a full result.
    if (testInfo.status === 'passed') {
      await testInfo.attach(MEASUREMENTS, { body: JSON.stringify(recorded), contentType: 'application/json' });
    }
  },
});

/**
 * Opens a page of the app that lists seeded records and returns the milliseconds until all of them are
 * painted, or says what is missing: the sign-in, or the data.
 */
export async function openList(page: Page, run: SeededRun, path: '/students' | '/templates'): Promise<number> {
  await page.goto(run.url + path, { waitUntil: 'commit' });

  let ms: number | null;
  try {
    ms = await listPainted(page, run.prefix, STUDENT_COUNT);
  } catch {
    const count = await page.getByRole('listitem').filter({ hasText: run.prefix }).count();
    throw new Error(
      `${path} still shows ${count} of ${STUDENT_COUNT} records of run ${run.runId} after a minute. ` +
        'Is Chrome signed in with the seeded account?'
    );
  }

  if (ms === null) {
    throw new Error(`This Chrome is not signed in to ${run.url}. Sign in with the seeded account and run again.`);
  }

  return ms;
}

export { expect };
