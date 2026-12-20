import { test, expect, type Page } from '@playwright/test';

async function startGame(page: Page) {
  await page.goto('/Darwins-Canvas/');
  await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });
  await page.locator('.title-screen .btn-massive').tap();
  await expect(page.locator('.world-setup-modal')).toBeVisible({ timeout: 10000 });
  await page.locator('.start-simulation-btn').tap();
  await expect(page.locator('.onboarding-backdrop')).toBeVisible({ timeout: 15000 });
  await page.locator('.btn-skip').tap();
  await expect(page.locator('canvas[aria-label="Living terrarium ecosystem"]')).toBeVisible();
}

test.describe('Touch devices', () => {
  test('boots, starts a world and feeds by tap', async ({ page }) => {
    await startGame(page);

    const canvas = page.locator('canvas[aria-label="Living terrarium ecosystem"]');
    const feed = page.getByRole('button', { name: /Feed/ });
    await feed.tap();
    await expect(feed).toHaveClass(/active/);

    // A touch tap on the world is routed to the active god tool.
    await canvas.tap({ position: { x: 260, y: 160 } });

    const plants = await page.evaluate(() => (window as any).worldRef.current.plants.length);
    expect(plants).toBeGreaterThan(0);
  });

  test('HUD touch targets meet the 44px floor', async ({ page }) => {
    await startGame(page);

    const undersized = await page.evaluate(() => {
      const els = [...document.querySelectorAll('.terrarium-overlay button, .terrarium-overlay [role=button]')];
      return els
        .filter((el) => {
          if ((el as HTMLElement).tabIndex === -1) return false;
          const r = el.getBoundingClientRect();
          const s = getComputedStyle(el);
          return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
        })
        .map((el) => {
          const r = el.getBoundingClientRect();
          return {
            label: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 40),
            w: Math.round(r.width),
            h: Math.round(r.height),
          };
        })
        .filter((t) => t.w < 44 || t.h < 44);
    });

    expect(undersized).toEqual([]);
  });

  test('the creation canvas keeps its size while toggling decal categories', async ({ page }) => {
    await startGame(page);

    await page.locator('#fab-create').tap();
    await expect(page.locator('.creation-modal-container')).toBeVisible({ timeout: 5000 });
    await page.waitForTimeout(800);

    const canvas = page.locator('canvas[aria-label="Drawing space"]');
    const before = await canvas.boundingBox();
    expect(before).not.toBeNull();

    await page.locator('.col-tools .tool-btn', { hasText: 'Eyes' }).tap();
    await page.waitForTimeout(300);
    const after = await canvas.boundingBox();

    expect(Math.abs(after!.width - before!.width), 'width').toBeLessThanOrEqual(2);
    expect(Math.abs(after!.height - before!.height), 'height').toBeLessThanOrEqual(2);
  });

  test('offers only the UI scales the device can hold', async ({ page }) => {
    await startGame(page);

    await page.locator('.settings-btn-top-right').tap();
    await expect(page.locator('.pause-modal')).toBeVisible();
    await page.locator('.pause-modal').getByRole('button', { name: 'Settings' }).tap();

    // 0.8x would shrink every 44px target below the touch floor.
    await expect(page.locator('.scale-btn[data-scale="0.8"]')).toBeHidden();
    await expect(page.locator('.scale-btn[data-scale="1"]')).toBeVisible();

    // On short landscape screens the larger scales collide with the HUD.
    if ((page.viewportSize()?.height ?? 0) <= 500) {
      await expect(page.locator('.scale-btn[data-scale="1.25"]')).toBeHidden();
      await expect(page.locator('.scale-btn[data-scale="1.5"]')).toBeHidden();
    } else {
      await expect(page.locator('.scale-btn[data-scale="1.25"]')).toBeVisible();
    }
  });

  test('layout survives the device matrix', async ({ page }) => {
    const sizes = [
      [568, 320], // tiny phone, landscape
      [844, 390], // large phone, landscape
      [1024, 768], // tablet, landscape
      [1366, 1024], // large tablet / small laptop
    ];

    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await page.goto('/Darwins-Canvas/');
      await expect(page.locator('.title-screen-container'), `${width}x${height} title`).toBeVisible({ timeout: 30000 });
      await page.locator('.title-screen .btn-massive').tap();
      await expect(page.locator('.world-setup-modal'), `${width}x${height} setup`).toBeVisible({ timeout: 10000 });
      await expect(page.locator('.start-simulation-btn'), `${width}x${height} start`).toBeVisible();
      await page.evaluate(() => document.querySelector('.close-modal-btn')?.click());
      await expect(page.locator('.world-setup-modal'), `${width}x${height} closed`).toBeHidden();
    }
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

  test('landscape phone HUD has no overlapping controls and keeps 44px targets', async ({ page }) => {
    for (const [width, height] of [
      [844, 390],
      [568, 320],
      [1024, 768],
    ]) {
      await page.setViewportSize({ width, height });
      await startGame(page);

      const result = await page.evaluate(() => {
        const overlay = document.querySelector('.terrarium-overlay');
        const overlayRect = overlay ? overlay.getBoundingClientRect() : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
        const selectors = [
          '.header-bar',
          '.settings-btn-top-right',
          '.god-toolbar',
          '.time-controls-media',
          '.camera-controls-container',
          '#fab-create',
          '.clan-badge',
        ];
        const boxes = selectors
          .map((sel) => {
            const el = document.querySelector(sel);
            if (!el) return null;
            const r = el.getBoundingClientRect();
            return {
              sel,
              el,
              left: r.left - overlayRect.left,
              top: r.top - overlayRect.top,
              right: r.right - overlayRect.left,
              bottom: r.bottom - overlayRect.top,
              width: r.width,
              height: r.height,
            };
          })
          .filter((b): b is NonNullable<typeof b> => b !== null && b.width > 0 && b.height > 0);

        const overlaps: string[] = [];
        for (let i = 0; i < boxes.length; i++) {
          for (let j = i + 1; j < boxes.length; j++) {
            const a = boxes[i];
            const b = boxes[j];
            // A parent always "overlaps" its child: only unrelated boxes can collide.
            if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
            const xOverlap = Math.min(a.right, b.right) - Math.max(a.left, b.left);
            const yOverlap = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
            if (xOverlap > 1 && yOverlap > 1) {
              overlaps.push(`${a.sel} overlaps ${b.sel}`);
            }
          }
        }

        const outOfBounds = boxes
          .filter((b) => b.left < -1 || b.top < -1 || b.right > overlayRect.width + 1 || b.bottom > overlayRect.height + 1)
          .map((b) => `${b.sel} (${Math.round(b.left)},${Math.round(b.top)}..${Math.round(b.right)},${Math.round(b.bottom)} vs ${Math.round(overlayRect.width)}x${Math.round(overlayRect.height)})`);

        const undersized = [...document.querySelectorAll('.terrarium-overlay button, .terrarium-overlay [role=button]')]
          .filter((el) => {
            if ((el as HTMLElement).tabIndex === -1) return false;
            const r = el.getBoundingClientRect();
            const s = getComputedStyle(el);
            return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
          })
          .map((el) => {
            const r = el.getBoundingClientRect();
            return {
              label: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 40),
              w: Math.round(r.width),
              h: Math.round(r.height),
            };
          })
          .filter((t) => t.w < 44 || t.h < 44);

        return { overlaps, outOfBounds, undersized };
      });

      expect(result.overlaps, `${width}x${height} overlaps`).toEqual([]);
      expect(result.outOfBounds, `${width}x${height} outOfBounds`).toEqual([]);
      expect(result.undersized, `${width}x${height} undersized`).toEqual([]);
    }
  });

  test('modals, creation canvas, and world setup bar fit landscape phone screens', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto('/Darwins-Canvas/');
    await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });

    // Title screen: EXPEDITIONS / PLAY must not collide with bottom-corner-controls.
    const stackBox = await page.locator('.button-stack').boundingBox();
    const cornerBox = await page.locator('.bottom-corner-controls').boundingBox();
    expect(stackBox).not.toBeNull();
    expect(cornerBox).not.toBeNull();
    expect(stackBox!.y + stackBox!.height).toBeLessThanOrEqual(cornerBox!.y + 1);

    // World Setup: preview bar (.world-setup-tools) and Start button must stay visible.
    await page.locator('.title-screen .btn-massive').tap();
    await expect(page.locator('.world-setup-modal')).toBeVisible({ timeout: 10000 });
    const toolsBox = await page.locator('.world-setup-tools').boundingBox();
    const startBox = await page.locator('.start-simulation-btn').boundingBox();
    expect(toolsBox).not.toBeNull();
    expect(startBox).not.toBeNull();
    expect(toolsBox!.y + toolsBox!.height).toBeLessThanOrEqual(392);
    expect(startBox!.y + startBox!.height).toBeLessThanOrEqual(392);

    await page.locator('.start-simulation-btn').tap();
    await expect(page.locator('.onboarding-backdrop')).toBeVisible({ timeout: 15000 });
    await page.locator('.btn-skip').tap();

    // Creation Lab: drawing canvas must not collapse to zero.
    await page.locator('#fab-create').tap();
    await expect(page.locator('.creation-modal-container')).toBeVisible({ timeout: 5000 });
    const canvasBox = await page.locator('.drawing-canvas').boundingBox();
    expect(canvasBox).not.toBeNull();
    expect(canvasBox!.width).toBeGreaterThanOrEqual(150);
    expect(canvasBox!.height).toBeGreaterThanOrEqual(150);
    await page.locator('.creation-modal-container .btn-close').tap();

    // Tutorial (Quick Start + Guide sidebar).
    await page.getByRole('button', { name: /Guide|Tutorial/i }).tap();
    await expect(page.locator('.tutorial-modal')).toBeVisible();
    const quickBox = await page.locator('.quickstart-view').boundingBox();
    expect(quickBox!.height).toBeGreaterThanOrEqual(150);
    await page.locator('.tutorial-tab', { hasText: /Guide/i }).tap();
    const navBox = await page.locator('.guide-nav').boundingBox();
    expect(navBox!.width).toBeGreaterThanOrEqual(120);
    await page.locator('.tutorial-close').tap();

    // Ecosystem Stats.
    await page.getByRole('button', { name: /Stats/i }).tap();
    await expect(page.locator('.stats-panel-content')).toBeVisible();
    const statsClose = await page.locator('.stats-close-btn').boundingBox();
    expect(statsClose!.y).toBeGreaterThanOrEqual(0);
    expect(statsClose!.x + statsClose!.width).toBeLessThanOrEqual(846);
    await page.locator('.stats-close-btn').tap();

    // Darwinpedia.
    await page.getByRole('button', { name: /Collection/i }).tap();
    await expect(page.locator('.collection-modal-container')).toBeVisible();
    const collContent = await page.locator('.collection-modal-content').boundingBox();
    expect(collContent!.height).toBeGreaterThanOrEqual(150);
    const collClose = await page.locator('.collection-close-btn').boundingBox();
    expect(collClose!.y).toBeGreaterThanOrEqual(0);
    expect(collClose!.x + collClose!.width).toBeLessThanOrEqual(846);
    await page.locator('.collection-close-btn').tap();
  });
});
