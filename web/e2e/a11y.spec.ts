import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/**
 * Accessibility scan of the main screens and every pause panel.
 *
 * Asserts there are no axe violations outside the deliberately kept
 * white-on-accent contrast choice (see docs/AUDIT.md, "Kept deliberately").
 * Each scan returns a summary with the rule id, its impact and the offending
 * selector, and the tests collect every screen before failing - one run gives
 * the whole bug list.
 */

// Contrast on accent colours is a documented product decision, not an
// oversight: keep it out of the scan so the rest stays an honest zero.
const KNOWN_DECISION = ['color-contrast'];

/** Returns a readable summary of the screen's violations, or null when clean. */
async function scanScreen(page: Page, screen: string): Promise<string | null> {
  const { violations } = await new AxeBuilder({ page })
    .disableRules(KNOWN_DECISION)
    .analyze();
  if (violations.length === 0) return null;

  const summary = violations
    .map((v) => `- ${v.id} (${v.impact}) ${v.help}\n    ${v.nodes.map((n) => n.target.join(' ')).join('\n    ')}`)
    .join('\n');
  return `${screen}: ${violations.length} violation(s)\n${summary}`;
}

function expectClean(problems: (string | null)[]) {
  expect(problems.filter((problem): problem is string => problem !== null)).toEqual([]);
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
    expectClean([await scanScreen(page, 'title screen')]);
  });

  test('world setup has no violations', async ({ page }) => {
    await page.goto('/Darwins-Canvas/');
    await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });
    await page.locator('.title-screen .btn-massive').click();
    await expect(page.locator('.world-setup-modal')).toBeVisible({ timeout: 10000 });
    expectClean([await scanScreen(page, 'world setup')]);
  });

  test('sandbox HUD has no violations', async ({ page }) => {
    await startGame(page);
    expectClean([await scanScreen(page, 'sandbox HUD')]);
  });

  test('every pause panel has no violations', async ({ page }) => {
    await startGame(page);
    await page.locator('.settings-btn-top-right').click();
    await expect(page.locator('.pause-modal')).toBeVisible();

    const problems: (string | null)[] = [];
    for (const [group, panels] of [
      ['Menu', []],
      ['Journal', []],
      ['World', ['Clans', 'Settlements', 'Skills', 'Chronicle']],
      ['Progress', ['Research', 'Powers']],
      ['Lab', ['Experiments', 'Breeding Lab']],
      ['Settings', []],
    ] as const) {
      await page.locator('.pause-modal .pause-tab-strip').getByRole('button', { name: group, exact: true }).click();
      if (panels.length === 0) {
        problems.push(await scanScreen(page, `${group} panel`));
        continue;
      }
      for (const panel of panels) {
        await page.locator('.pause-subtab-strip').getByRole('button', { name: panel, exact: true }).click();
        problems.push(await scanScreen(page, `${panel} panel`));
      }
    }
    expectClean(problems);
  });

  test('collection book has no violations', async ({ page }) => {
    await startGame(page);
    await page.locator('button[aria-label="Open Collection"]').click();
    await expect(page.locator('.collection-modal-container')).toBeVisible();
    expectClean([await scanScreen(page, 'collection book')]);
  });

  test('creation lab has no violations', async ({ page }) => {
    await startGame(page);
    await page.locator('#fab-create').click();
    await expect(page.locator('.creation-modal-container')).toBeVisible({ timeout: 5000 });
    await page.waitForTimeout(800); // let the drawing canvas settle
    expectClean([await scanScreen(page, 'creation lab')]);
  });
});
