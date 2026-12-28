import { Page } from '@playwright/test';

export type ProfileName = 'desktop' | 'phone';

/**
 * The two devices of the check, applied over the DevTools protocol, because the browser is the
 * owner's and Playwright's own device options work only on a browser it starts.
 *
 * Phone is Chrome's emulation, not a real phone: Slow 4G and a 4x slower processor, the network and
 * processor of Lighthouse's mobile profile (owner decision 2026-12-28). The delay is added per request.
 * Clicks still arrive as mouse clicks.
 */
export async function applyProfile(page: Page, profile: ProfileName): Promise<void> {
  const session = await page.context().newCDPSession(page);
  const phone = profile === 'phone';

  await session.send(
    'Emulation.setDeviceMetricsOverride',
    phone
      ? { width: 390, height: 844, deviceScaleFactor: 3, mobile: true }
      : { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false }
  );

  if (phone) {
    const bytesPerSecond = (megabits: number): number => (megabits * 1_000_000) / 8;

    await session.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await session.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await session.send('Network.enable');
    await session.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 150,
      downloadThroughput: bytesPerSecond(1.6),
      uploadThroughput: bytesPerSecond(0.75),
    });
  }
}

/** Empties the HTTP cache only: the sign-in lives in site storage and stays. */
export async function clearHttpCache(page: Page): Promise<void> {
  const session = await page.context().newCDPSession(page);

  await session.send('Network.clearBrowserCache');
  await session.detach();
}
