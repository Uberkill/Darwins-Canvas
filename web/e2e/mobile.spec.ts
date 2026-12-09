import { test, expect } from '@playwright/test';

test.describe('Touch devices', () => {
  test('boots, starts a world and feeds by tap', async ({ page }) => {
    await page.goto('/Darwins-Canvas/');
    await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });

    await page.locator('.title-screen .btn-massive').tap();
    await expect(page.locator('.world-setup-modal')).toBeVisible({ timeout: 10000 });
    await page.locator('.start-simulation-btn').tap();

    await expect(page.locator('.onboarding-backdrop')).toBeVisible({ timeout: 15000 });
    await page.locator('.btn-skip').tap();

    const canvas = page.locator('canvas[aria-label="Living terrarium ecosystem"]');
    await expect(canvas).toBeVisible();

    const feed = page.getByRole('button', { name: /Feed/ });
    await feed.tap();
    await expect(feed).toHaveClass(/active/);

    // A touch tap on the world is routed to the active god tool.
    await canvas.tap({ position: { x: 260, y: 160 } });

    const plants = await page.evaluate(() => (window as any).worldRef.current.plants.length);
    expect(plants).toBeGreaterThan(0);
  });

  test('portrait policy matches the device class', async ({ page }) => {
    // Tablet portrait: dismissible warning.
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto('/Darwins-Canvas/');
    await expect(page.locator('.portrait-lock-overlay')).toBeVisible();
    await page.getByRole('button', { name: 'Play Anyway' }).tap();
    await expect(page.locator('.portrait-lock-overlay')).toBeHidden();

    // Phone portrait: hard lock with no dismiss.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/Darwins-Canvas/');
    await expect(page.locator('.portrait-lock-overlay')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Play Anyway' })).toHaveCount(0);
  });
});
