import { test, expect, type Page } from '@playwright/test';

/**
 * Breadth smoke test: every feature surface must open without a runtime error.
 *
 * The complement of the focused specs - it does not assert behaviour, it walks
 * the whole UI (pause menu groups and panels, HUD modals, collection views,
 * photo mode, the rewind timeline, the creation lab, procedural world generation
 * and an expedition) and fails on an uncaught exception or console error along
 * the way. A panel that throws or a button that dies is caught here even when no
 * focused spec covers it.
 */

function makeTour(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });

  const results: string[] = [];

  return {
    async step(name: string, action: () => Promise<void>) {
      const before = errors.length;
      try {
        await action();
        const fresh = errors.length - before;
        results.push(`${fresh === 0 ? 'ok' : 'error'} ${name}${fresh ? ` (${fresh} console error(s))` : ''}`);
      } catch (error) {
        results.push(`failed ${name}: ${String(error).split('\n')[0].slice(0, 140)}`);
      }
    },
    finish() {
      // Prints like a checklist when something fails.
      console.log(results.join('\n'));
      expect(results.filter((result) => !result.startsWith('ok'))).toEqual([]);
    },
  };
}

test('every feature surface opens', async ({ page }) => {
  test.setTimeout(120000);
  const tour = makeTour(page);

  await page.goto('/Darwins-Canvas/');
  await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });

  await tour.step('title: expeditions picker', async () => {
    await page.getByRole('button', { name: 'Expeditions' }).click();
    await expect(page.locator('.scenario-picker')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.scenario-picker')).toBeHidden();
  });
  await tour.step('title: play -> world setup', async () => {
    await page.locator('.title-screen .btn-massive').click();
    await expect(page.locator('.world-setup-modal')).toBeVisible({ timeout: 10000 });
  });
  await tour.step('world setup: start simulation', async () => {
    await page.locator('.start-simulation-btn').click();
    await expect(page.locator('.onboarding-backdrop')).toBeVisible({ timeout: 15000 });
    await page.locator('.btn-skip').click();
    await expect(page.locator('canvas[aria-label="Living terrarium ecosystem"]')).toBeVisible();
  });

  await tour.step('pause menu: open', async () => {
    await page.locator('.settings-btn-top-right').click();
    await expect(page.locator('.pause-modal')).toBeVisible();
  });
  for (const [group, panels] of [
    ['Journal', []],
    ['World', ['Clans', 'Settlements', 'Skills', 'Chronicle']],
    ['Progress', ['Research', 'Powers']],
    ['Lab', ['Experiments', 'Breeding Lab']],
    ['Settings', []],
    ['Menu', []],
  ] as const) {
    await tour.step(`pause: ${group}`, async () => {
      await page.locator('.pause-modal .pause-tab-strip').getByRole('button', { name: group, exact: true }).click();
      for (const panel of panels) {
        await page.locator('.pause-subtab-strip').getByRole('button', { name: panel, exact: true }).click();
      }
    });
  }
  await tour.step('pause: resume', async () => {
    await page.getByRole('button', { name: /Resume Game/ }).click();
    await expect(page.locator('.pause-modal')).toBeHidden();
  });

  await tour.step('stats panel', async () => {
    await page.locator('button[aria-label="Toggle Stats"]').click();
    await expect(page.locator('.stats-panel, .stats-panel-overlay')).toBeVisible();
    await page.keyboard.press('Escape');
  });
  await tour.step('world map', async () => {
    await page.locator('button[aria-label="Open World Map"]').click();
    await expect(page.locator('.world-map-modal')).toBeVisible();
    await page.keyboard.press('Escape');
  });
  await tour.step('collection: creatures', async () => {
    await page.locator('button[aria-label="Open Collection"]').click();
    await expect(page.locator('.collection-modal-container')).toBeVisible();
  });
  await tour.step('collection: species', async () => {
    await page.locator('.collection-view-toggle').getByRole('tab', { name: 'Species' }).click();
  });
  await tour.step('collection: hall of fame', async () => {
    await page.locator('.collection-view-toggle').getByRole('tab', { name: 'Hall of Fame' }).click();
  });
  await tour.step('collection: close', async () => {
    await page.locator('.collection-close-btn').click();
    await expect(page.locator('.collection-modal-container')).toBeHidden();
  });
  await tour.step('photo mode', async () => {
    await page.locator('button[aria-label="Open Photo Mode"]').click();
    await expect(page.locator('.photo-mode-bar')).toBeVisible();
    await page.keyboard.press('Escape');
  });
  await tour.step('rewind timeline', async () => {
    await page.locator('button[aria-label="Rewind timeline"]').click();
    await expect(page.locator('.timeline-bar')).toBeVisible();
    await page.locator('.timeline-close').click();
  });
  await tour.step('creation lab', async () => {
    await page.locator('#fab-create').click();
    await expect(page.locator('.creation-modal-container')).toBeVisible({ timeout: 5000 });
    await page.locator('.creation-modal-container .btn-close').click();
  });

  tour.finish();
});

test('world generation and an expedition run end to end', async ({ page }) => {
  test.setTimeout(120000);
  const tour = makeTour(page);

  await page.goto('/Darwins-Canvas/');
  await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });

  await tour.step('world setup: generate pangaea', async () => {
    await page.locator('.title-screen .btn-massive').click();
    await expect(page.locator('.world-setup-modal')).toBeVisible({ timeout: 10000 });
    await page.getByRole('button', { name: /Pangaea/ }).click({ timeout: 10000 });
    await page.waitForTimeout(3000);
  });
  await tour.step('world setup: generate archipelago', async () => {
    await page.getByRole('button', { name: /Archipelago/ }).click({ timeout: 10000 });
    await page.waitForTimeout(4000);
  });
  await tour.step('world setup: start generated world', async () => {
    await page.locator('.start-simulation-btn').click();
    await expect(page.locator('.onboarding-backdrop')).toBeVisible({ timeout: 15000 });
    await page.locator('.btn-skip').click();
    await expect(page.locator('canvas[aria-label="Living terrarium ecosystem"]')).toBeVisible();
  });
  await tour.step('expedition: quit and start from the picker', async () => {
    await page.locator('.settings-btn-top-right').click();
    await page.getByRole('button', { name: 'Menu', exact: true }).click();
    await page.getByRole('button', { name: /Quit/ }).first().click();
    if (await page.locator('.confirm-backdrop').isVisible()) {
      await page.locator('.confirm-backdrop').getByRole('button', { name: 'Confirm' }).click();
    }
    await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 15000 });
    await page.getByRole('button', { name: 'Expeditions' }).click();
    await expect(page.locator('.scenario-picker')).toBeVisible();
    await page.locator('.scenario-card').first().click();
    await expect(page.locator('.scenario-hud')).toBeVisible({ timeout: 20000 });
  });

  tour.finish();
});
