import { Page } from '@playwright/test';

/** Event Timing reports nothing shorter than this, so a faster interaction is recorded as this value. */
export const SHORTEST_EVENT_MS = 16;

/** The Long Tasks API reports nothing shorter than this; same rule. */
export const SHORTEST_TASK_MS = 50;

const TIMEOUT_MS = 60_000;

interface PerfRecorder {
  /** When the browser received the last click, on the page's clock. */
  lastClick: number;
  /** Clicks and key presses since the last `reset`. */
  inputs: number;
  /** Frames added since the last `reset`: one per render of the live PDF preview. */
  iframes: number;
  largestPaint: number;
  slowestInteraction(): number;
  longestTask(): number;
  reset(): void;
  /**
   * Keeps one small dot changing in every frame, or stops it. Event Timing ends an interaction at the
   * next frame that changes the screen, so a key whose effect is out of sight would otherwise count
   * until something else moves: seconds, on a page that took 6 ms to handle it.
   */
  keepPainting(on: boolean): void;
  /** The page's clock at the first frame painted after `ready` turns true; rejects after `timeout` ms. */
  painted(ready: () => boolean, timeout: number): Promise<number>;
}

declare global {
  interface Window {
    perf: PerfRecorder;
  }
}

/** Runs in the page before the app's own code, on every load. */
function installRecorder(): void {
  if (window.top !== window) {
    return;
  }

  let interactions: number[] = [];
  let tasks: number[] = [];
  let dot: HTMLElement | null = null;

  const keepInteractions = (entries: PerformanceEntryList): void => {
    // Only entries with an id belong to an interaction, which is what INP counts.
    const own = entries.filter((entry) => (entry as PerformanceEventTiming & { interactionId?: number }).interactionId);
    interactions.push(...own.map(({ duration }) => duration));
  };
  const keepTasks = (entries: PerformanceEntryList): void => {
    tasks.push(...entries.map(({ duration }) => duration));
  };
  const eventObserver = new PerformanceObserver((list) => keepInteractions(list.getEntries()));
  const taskObserver = new PerformanceObserver((list) => keepTasks(list.getEntries()));

  eventObserver.observe({ type: 'event', durationThreshold: 16 } as PerformanceObserverInit);
  taskObserver.observe({ type: 'longtask' });
  new PerformanceObserver((list) => {
    recorder.largestPaint = list.getEntries().at(-1)?.startTime ?? recorder.largestPaint;
  }).observe({ type: 'largest-contentful-paint', buffered: true });

  const recorder: PerfRecorder = {
    lastClick: 0,
    inputs: 0,
    iframes: 0,
    largestPaint: 0,
    slowestInteraction() {
      keepInteractions(eventObserver.takeRecords());
      return Math.max(0, ...interactions);
    },
    longestTask() {
      keepTasks(taskObserver.takeRecords());
      return Math.max(0, ...tasks);
    },
    reset() {
      eventObserver.takeRecords();
      taskObserver.takeRecords();
      interactions = [];
      tasks = [];
      recorder.inputs = 0;
      recorder.iframes = 0;
    },
    keepPainting(on) {
      dot?.remove();
      dot = null;
      if (!on) {
        return;
      }

      const own = document.createElement('div');
      own.style.cssText = 'position:fixed;top:0;left:0;width:2px;height:2px;z-index:99999;pointer-events:none';
      document.body.append(own);
      dot = own;

      let frame = 0;
      const blink = (): void => {
        own.style.background = frame++ % 2 === 0 ? '#000' : '#fff';
        if (dot === own) {
          requestAnimationFrame(blink);
        }
      };
      blink();
    },
    painted(ready, timeout) {
      const giveUpAt = performance.now() + timeout;

      return new Promise((resolve, reject) => {
        const check = (): void => {
          if (ready()) {
            // The frame that shows the change is painted after this callback; the task runs after it.
            requestAnimationFrame(() => setTimeout(() => resolve(performance.now())));
          } else if (performance.now() > giveUpAt) {
            reject(new Error(`Nothing to time appeared within ${timeout} ms.`));
          } else {
            requestAnimationFrame(check);
          }
        };
        check();
      });
    },
  };
  window.perf = recorder;

  const onInput = (event: Event): void => {
    if (event.isTrusted) {
      recorder.inputs++;
      if (event.type === 'click') {
        recorder.lastClick = event.timeStamp;
      }
    }
  };
  addEventListener('click', onInput, { capture: true });
  addEventListener('keydown', onInput, { capture: true });

  new MutationObserver((changes) => {
    const added = changes.flatMap(({ addedNodes }) => [...addedNodes]);
    recorder.iframes += added.filter(({ nodeName }) => nodeName === 'IFRAME').length;
  }).observe(document, { childList: true, subtree: true });
}

export async function addRecorder(page: Page): Promise<void> {
  await page.addInitScript(installRecorder);
}

/**
 * Milliseconds from the start of the last navigation until `count` list items holding `text` are
 * painted, or `null` when the app shows its sign-in page instead. Call it as soon as the navigation
 * commits: it can only see a list from that moment on.
 */
export const listPainted = (page: Page, text: string, count: number): Promise<number | null> =>
  page.evaluate(
    async ([wanted, least, timeout]) => {
      const signedOut = (): boolean => location.pathname === '/sign-in';
      const listed = (): boolean =>
        [...document.querySelectorAll('li')].filter((item) => item.textContent?.includes(wanted)).length >= least;
      const at = await window.perf.painted(() => signedOut() || listed(), timeout);

      return signedOut() ? null : at;
    },
    [text, count, TIMEOUT_MS] as const
  );

/**
 * Milliseconds from the click `action` makes until `text` is painted. The text must not be on the
 * page before: a leftover would end the measurement at once, so that is an error.
 */
export async function clickToText(
  page: Page,
  action: () => Promise<void>,
  text: string,
  timeout = TIMEOUT_MS
): Promise<number> {
  if (await page.evaluate((wanted) => document.body.textContent?.includes(wanted), text)) {
    throw new Error(`"${text}" is already on the page, so its appearance cannot be timed.`);
  }

  const painted = page.evaluate(
    ([wanted, limit]) => window.perf.painted(() => document.body.textContent?.includes(wanted) ?? false, limit),
    [text, timeout] as const
  );
  const [end] = await Promise.all([painted, action()]);

  return end - (await page.evaluate(() => window.perf.lastClick));
}

/** Lets the browser hand over the entries of the last interaction, which arrive after its paint. */
const settle = (page: Page): Promise<void> =>
  page.evaluate(async () => {
    for (let frame = 0; frame < 10; frame++) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
  });

/** Forgets what was recorded, the entries still on their way included. */
export async function reset(page: Page): Promise<void> {
  await settle(page);
  await page.evaluate(() => window.perf.reset());
}

/** The slowest click or key press of `actions`, to the next paint. */
export async function slowestInteraction(page: Page, actions: () => Promise<void>): Promise<number> {
  await page.evaluate(() => window.perf.keepPainting(true));
  await reset(page);
  await actions();
  await settle(page);
  await page.evaluate(() => window.perf.keepPainting(false));

  const { inputs, duration } = await page.evaluate(() => ({
    inputs: window.perf.inputs,
    duration: window.perf.slowestInteraction(),
  }));

  if (inputs === 0) {
    throw new Error('The page received no click and no key press, so there is no interaction to time.');
  }

  return Math.max(duration, SHORTEST_EVENT_MS);
}

/** The longest main-thread block since the last `reset`. */
export async function longestTask(page: Page): Promise<number> {
  await settle(page);

  return Math.max(await page.evaluate(() => window.perf.longestTask()), SHORTEST_TASK_MS);
}
