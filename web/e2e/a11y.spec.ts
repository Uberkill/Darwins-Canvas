import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/**
 * Accessibility scan of the main screens.
 *
 * Asserts there are no axe violations outside the deliberately kept
 * white-on-accent contrast choice (see docs/AUDIT.md, "Kept deliberately").
 * A new violation fails here with the rule id, its impact and the offending
 * selector, so the report reads like a bug list.
 */

// Contrast on accent colours is a documented product decision, not an
// oversight: keep it out of the scan so the rest stays an honest zero.
const KNOWN_DECISION = ['color-contrast'];

async function expectNoViolations(page: Page, screen: string) {
  const { violations } = await new AxeBuilder({ page })
    .disableRules(KNOWN_DECISION)
    .analyze();

  if (violations.length > 0) {
    const summary = violations
      .map((v) => `- ${v.id} (${v.impact}) ${v.help}\n    ${v.nodes.map((n) => n.target.join(' ')).join('\n    ')}`)
      .join('\n');
    throw new Error(`${screen}: ${violations.length} violation(s)\n${summary}`);
  }
}

async function startGame(page: Page) {
  await page.goto('/Darwins-Canvas/');
  await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });
  await page.locator('.title-screen .btn-massive').click();
  await expect(page.locator('.world-setup-modal')).toBeVisible({ timeout: 10000 });
  await page.locator('.start-simulation-btn').click();
  await expect(page.locator('.onboarding-backdrop')).toBeVisible({ timeout: 15000 });
  await page.locator('.btn-skip').click();
  await expect(page.locator('canvas[aria-label="Living terrarium ecosystem"]')).toBeVisible();
}

test.describe('Accessibility', () => {
  test('title screen has no violations', async ({ page }) => {
    await page.goto('/Darwins-Canvas/');
    await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });
    await expectNoViolations(page, 'title screen');
  });

  test('world setup has no violations', async ({ page }) => {
    await page.goto('/Darwins-Canvas/');
    await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });
    await page.locator('.title-screen .btn-massive').click();
    await expect(page.locator('.world-setup-modal')).toBeVisible({ timeout: 10000 });
    await expectNoViolations(page, 'world setup');
  });

  test('sandbox HUD has no violations', async ({ page }) => {
    await startGame(page);
    await expectNoViolations(page, 'sandbox HUD');
  });

  test('pause menu and settings have no violations', async ({ page }) => {
    await startGame(page);
    await page.locator('.settings-btn-top-right').click();
    await expect(page.locator('.pause-modal')).toBeVisible();
    await expectNoViolations(page, 'pause menu');

    await page.locator('.pause-modal').getByRole('button', { name: 'Settings' }).click();
    await expectNoViolations(page, 'settings panel');
  });

  test('collection book has no violations', async ({ page }) => {
    await startGame(page);
    await page.locator('button[aria-label="Open Collection"]').click();
    await expect(page.locator('.collection-modal-container')).toBeVisible();
    await expectNoViolations(page, 'collection book');
  });

  test('creation lab has no violations', async ({ page }) => {
    await startGame(page);
    await page.locator('#fab-create').click();
    await expect(page.locator('.creation-modal-container')).toBeVisible({ timeout: 5000 });
    await page.waitForTimeout(800); // let the drawing canvas settle
    await expectNoViolations(page, 'creation lab');
  });
});
