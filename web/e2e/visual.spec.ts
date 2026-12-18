import { test, expect, type Page } from '@playwright/test';

/**
 * Visual-regression baselines for the static entry screens (title and world
 * setup), once per device profile (desktop, phone, tablet).
 *
 * Only screens with no running simulation are captured on purpose: a shot of
 * the live HUD is a race against the tick at pause time (toast text, counters
 * and day/night all depend on how many ticks ran), and masking all of it would
 * leave nothing worth asserting. The live screens stay covered by the
 * behavioural e2e suite instead.
 *
 * Baselines are platform-specific: font rasterisation differs between the
 * Windows dev machine and the Linux CI runner, so the committed baselines were
 * recorded on Windows and this spec skips on CI until Linux baselines are
 * generated on the runner itself:
 *
 *   npx playwright test e2e/visual.spec.ts --update-snapshots
 *
 * Update a baseline only for an intended visual change, and say so in the
 * CHANGELOG.
 */

test.skip(!!process.env.CI, 'baselines are platform-specific; record Linux baselines on the CI runner first');

/** Waits until four consecutive frames are pixel-identical. */
async function waitForStableFrame(page: Page) {
  const options = { animations: 'disabled' as const };
  let previous = await page.screenshot(options);
  let stable = 0;
  for (let attempt = 0; attempt < 25; attempt++) {
    await page.waitForTimeout(200);
    const next = await page.screenshot(options);
    stable = next.equals(previous) ? stable + 1 : 0;
    if (stable >= 3) return;
    previous = next;
  }
  throw new Error('the page never settled to a stable frame');
}

async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  await waitForStableFrame(page);
}

test.describe('Visual baselines', () => {
  test('title screen', async ({ page }) => {
    await page.goto('/Darwins-Canvas/');
    await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });
    await settle(page);
    await expect(page).toHaveScreenshot('title-screen.png');
  });

  test('world setup', async ({ page }) => {
    await page.goto('/Darwins-Canvas/');
    await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });
    await page.locator('.title-screen .btn-massive').click();
    await expect(page.locator('.world-setup-modal')).toBeVisible({ timeout: 10000 });
    await settle(page);
    // The procedural continent previews are canvases drawn from noise.
    await expect(page).toHaveScreenshot('world-setup.png', {
      mask: [page.locator('canvas')],
    });
  });
});
