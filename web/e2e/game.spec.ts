import { test, expect } from '@playwright/test';

test.describe("Darwin's Canvas E2E Flow", () => {
  test('boots a new ecosystem and reaches the sandbox HUD', async ({ page }) => {
    await page.goto('/Darwins-Canvas/');

    // Title screen
    await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });

    // Fresh browser context has no saves, so the title screen shows "Play".
    await page.locator('.title-screen .btn-massive').click();

    // World setup
    await expect(page.locator('.world-setup-modal')).toBeVisible({ timeout: 10000 });
    await page.locator('.start-simulation-btn').click();

    // Onboarding overlay
    await expect(page.locator('.onboarding-backdrop')).toBeVisible({ timeout: 15000 });
    await page.locator('.btn-skip').click();
    await expect(page.locator('.onboarding-backdrop')).toBeHidden();

    // Sandbox renders
    const gameCanvas = page.locator('canvas[aria-label="Living terrarium ecosystem"]');
    await expect(gameCanvas).toBeVisible({ timeout: 10000 });
    await expect(page.locator('.header-bar')).toBeVisible();

    // God tools respond to input
    const feedTool = page.getByRole('button', { name: /Feed/i });
    await feedTool.click();
    await expect(feedTool).toHaveClass(/active/);

    // A god-tool action on the world is written into the Field Journal.
    await gameCanvas.click({ position: { x: 400, y: 300 } });
    await page.locator('.settings-btn-top-right').click();
    await expect(page.locator('.pause-modal')).toBeVisible();
    await page.getByRole('button', { name: /Journal/i }).click();
    await expect(page.locator('.journal-entry', { hasText: 'planted food' }).first()).toBeVisible();
    await page.getByRole('button', { name: /Back/i }).click();

    // Postcard downloads a PNG (desktop Chromium has no share sheet for files).
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Postcard/i }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('darwins-canvas-postcard.png');
  });

  test('starts an expedition from the title screen', async ({ page }) => {
    await page.goto('/Darwins-Canvas/');
    await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });

    await page.getByRole('button', { name: 'Expeditions' }).click();
    await expect(page.locator('.scenario-picker')).toBeVisible();
    await expect(page.locator('.scenario-card').first()).toBeVisible();

    await page.locator('.scenario-card').first().click();

    // The expedition boots straight into the sandbox with its HUD active.
    await expect(page.locator('.scenario-hud')).toBeVisible({ timeout: 20000 });
    await expect(page.locator('canvas[aria-label="Living terrarium ecosystem"]')).toBeVisible();
    await expect(page.locator('.title-screen')).toBeHidden();
  });

  test('adopts an expedition world into a save slot', async ({ page }) => {
    await page.goto('/Darwins-Canvas/');
    await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });

    await page.getByRole('button', { name: 'Expeditions' }).click();
    await expect(page.locator('.scenario-picker')).toBeVisible();
    await page.locator('.scenario-card:not(.daily)').first().click();
    await expect(page.locator('.scenario-hud')).toBeVisible({ timeout: 20000 });

    // Expedition worlds have no save slot; adopt one from the pause menu.
    await page.locator('.settings-btn-top-right').click();
    await expect(page.locator('.pause-modal')).toBeVisible();
    await page.getByRole('button', { name: /Save World to a Slot/i }).click();
    await expect(page.locator('.adopt-slot-btn').first()).toBeVisible();
    await page.locator('.adopt-slot-btn').first().click();

    // The world now has a slot, so the adopt controls disappear.
    await expect(page.getByRole('button', { name: /Save World to a Slot/i })).toHaveCount(0);

    await page.getByRole('button', { name: /Save & Quit/i }).click();
    await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 20000 });
    await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible();
  });

  test('jumps from the pause menu to Expeditions', async ({ page }) => {
    await page.goto('/Darwins-Canvas/');
    await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });

    await page.locator('.title-screen .btn-massive').click();
    await expect(page.locator('.world-setup-modal')).toBeVisible({ timeout: 10000 });
    await page.locator('.start-simulation-btn').click();
    await expect(page.locator('.onboarding-backdrop')).toBeVisible({ timeout: 15000 });
    await page.locator('.btn-skip').click();

    await page.locator('.settings-btn-top-right').click();
    await expect(page.locator('.pause-modal')).toBeVisible();
    await page.getByRole('button', { name: 'Expeditions', exact: true }).click();
    await page.getByRole('button', { name: 'Confirm' }).click();

    await expect(page.locator('.scenario-picker')).toBeVisible({ timeout: 20000 });
  });
});
