import { test, expect } from '@playwright/test';

test('boots offline once the service worker has precached the app', async ({ page, context }) => {
  await page.goto('/Darwins-Canvas/');
  await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });

  // Wait until the generated service worker is installed and active. Its
  // install phase is what fills the Workbox precache.
  await page.evaluate(async () => {
    await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((_, reject) => setTimeout(() => reject(new Error('Service worker never became ready')), 15000)),
    ]);
  });

  await context.setOffline(true);
  await page.reload();

  // The document, JS, CSS and fonts all come from the precache.
  await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 30000 });

  const fontLoaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return document.fonts.check('800 16px Nunito');
  });
  expect(fontLoaded).toBe(true);
});
