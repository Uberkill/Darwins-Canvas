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
    await page.getByRole('button', { name: 'Menu' }).click();

    // Postcard downloads a PNG (desktop Chromium has no share sheet for files).
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Postcard/i }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('darwins-canvas-postcard.png');
  });

  test('keeps the god toolbar inside the viewport', async ({ page }) => {
    await page.goto('/Darwins-Canvas/');
    await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });
    await page.locator('.title-screen .btn-massive').click();
    await expect(page.locator('.world-setup-modal')).toBeVisible({ timeout: 10000 });
    await page.locator('.start-simulation-btn').click();
    await expect(page.locator('.onboarding-backdrop')).toBeVisible({ timeout: 15000 });
    await page.locator('.btn-skip').click();

    // Eleven tools plus dividers once grew taller than a 720px window: the
    // toolbar must clip or scroll, never leave the screen. The HUD also
    // animates in (and under full-suite load the layout can take seconds to
    // settle), so the deterministic contract is asserted directly and the
    // geometry is polled patiently instead of sampled once.
    const toolbar = page.locator('.god-toolbar');
    const contract = await toolbar.evaluate((el) => {
      const style = getComputedStyle(el);
      return { maxHeight: style.maxHeight, overflowY: style.overflowY };
    });
    expect(contract.maxHeight).not.toBe('none');
    expect(contract.overflowY).toBe('auto');

    await expect.poll(async () => page.evaluate(() => {
      const toolbar = document.querySelector('.god-toolbar') as HTMLElement | null;
      if (!toolbar) return 'missing';
      const box = toolbar.getBoundingClientRect();
      const inside = box.y >= -1 && box.y + box.height <= window.innerHeight + 1;
      if (inside) return 'fits';
      const overlay = document.querySelector('.terrarium-overlay') as HTMLElement | null;
      const app = document.querySelector('.app-container') as HTMLElement | null;
      return JSON.stringify({
        y: Math.round(box.y), bottom: Math.round(box.y + box.height), h: Math.round(box.height),
        overlay: overlay ? [Math.round(overlay.getBoundingClientRect().width), Math.round(overlay.getBoundingClientRect().height)] : null,
        overlayScroll: overlay ? [overlay.scrollLeft, overlay.scrollTop] : null,
        appScroll: app ? [app.scrollLeft, app.scrollTop] : null,
        top: getComputedStyle(toolbar).top,
        transform: getComputedStyle(toolbar).transform,
        uiScale: app ? getComputedStyle(app).getPropertyValue('--ui-scale') : null,
        viewport: [window.innerWidth, window.innerHeight],
      });
    }), { timeout: 20000 }).toBe('fits');
  });

  test('keeps the creation canvas usable after a resize across the tablet breakpoint', async ({ page }) => {
    await page.goto('/Darwins-Canvas/');
    await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });
    await page.locator('.title-screen .btn-massive').click();
    await expect(page.locator('.world-setup-modal')).toBeVisible({ timeout: 10000 });
    await page.locator('.start-simulation-btn').click();
    await expect(page.locator('.onboarding-backdrop')).toBeVisible({ timeout: 15000 });
    await page.locator('.btn-skip').click();

    await page.locator('#fab-create').click();
    await expect(page.locator('.creation-modal-container')).toBeVisible({ timeout: 5000 });
    await page.waitForTimeout(800);
    const square = page.locator('.canvas-square');
    expect((await square.boundingBox())!.width).toBeGreaterThan(100);

    // Crossing into the <=1024 grid layout used to collapse the square to 0
    // (an auto grid row plus a size-contained canvas), killing pointer mapping.
    await page.setViewportSize({ width: 900, height: 640 });
    await page.waitForTimeout(400);
    const after = (await square.boundingBox())!;
    expect(after.width, 'canvas keeps a real size after the resize').toBeGreaterThan(100);
    expect(Math.abs(after.width - after.height), 'canvas stays square').toBeLessThanOrEqual(1);
  });

  test('runs a guided lesson end to end', async ({ page }) => {
    test.setTimeout(120000);
    await page.goto('/Darwins-Canvas/');
    await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });
    await page.locator('.title-screen .btn-massive').click();
    await expect(page.locator('.world-setup-modal')).toBeVisible({ timeout: 10000 });
    await page.locator('.start-simulation-btn').click();
    await expect(page.locator('.onboarding-backdrop')).toBeVisible({ timeout: 15000 });
    await page.locator('.btn-skip').click();
    await expect(page.locator('canvas[aria-label="Living terrarium ecosystem"]')).toBeVisible();

    // 10x so a 60s experiment window takes ~6 real seconds.
    await page.locator('.terrarium-overlay').getByRole('button', { name: 'Speed 10x' }).first().click();

    const openExperiments = async () => {
      await page.locator('.settings-btn-top-right').click();
      await expect(page.locator('.pause-modal')).toBeVisible();
      await page.locator('.pause-tab-strip').getByRole('button', { name: 'Lab', exact: true }).click();
      await page.locator('.pause-subtab-strip').getByRole('button', { name: 'Experiments', exact: true }).click();
    };
    const resume = async () => {
      await page.locator('.pause-tab-strip').getByRole('button', { name: 'Menu', exact: true }).click();
      await page.getByRole('button', { name: /Resume Game/ }).click();
      await expect(page.locator('.pause-modal')).toBeHidden();
    };

    await openExperiments();
    await page.getByRole('button', { name: /Start guided lesson/ }).click();

    for (let step = 1; step <= 3; step++) {
      await expect(page.locator('.lesson-step-title')).toContainText(`step ${step}/3`);
      await page.getByRole('button', { name: 'It will rise' }).click();
      await expect(page.locator('.lesson-wait')).toBeVisible();

      // The world is paused while the menu is open: let the experiment run.
      // The lesson banks the finished step on the next 1 Hz tick, so wait for
      // the result, not just for the experiment to clear.
      await resume();
      await expect.poll(
        async () => page.evaluate((expected) => {
          const lesson = (window as { worldRef?: { current: { scratchpad: { lesson?: { results: unknown[] } } } } })
            .worldRef?.current.scratchpad.lesson
          return lesson ? lesson.results.length >= expected : false
        }, step),
        { timeout: 30000 },
      ).toBe(true);

      await openExperiments();
      // The final step flips straight to the summary, so only earlier steps
      // keep the step view with its verdict line.
      if (step < 3) {
        await expect(page.locator('.lesson-verdict')).toBeVisible({ timeout: 5000 });
      }
    }

    await expect(page.locator('.lesson-summary-title')).toHaveText('Lesson complete');
    await expect(page.locator('.lesson-summary-text')).toContainText('Predators & Prey');
    await page.getByRole('button', { name: 'Close lesson' }).click();
    await expect(page.getByRole('button', { name: /Start guided lesson/ })).toBeVisible();
  });

  test('breeds a new creature in the lab', async ({ page }) => {
    test.setTimeout(120000);
    await page.goto('/Darwins-Canvas/');
    await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });
    await page.locator('.title-screen .btn-massive').click();
    await expect(page.locator('.world-setup-modal')).toBeVisible({ timeout: 10000 });
    await page.locator('.start-simulation-btn').click();
    await expect(page.locator('.onboarding-backdrop')).toBeVisible({ timeout: 15000 });
    await page.locator('.btn-skip').click();
    await expect(page.locator('canvas[aria-label="Living terrarium ecosystem"]')).toBeVisible();

    // The lab needs adults (30s of age): run at 10x and wait for two adult
    // founders - births keep adding newborns, so don't look at the population
    // minimum.
    await page.locator('.terrarium-overlay').getByRole('button', { name: 'Speed 10x' }).first().click();
    await expect.poll(
      async () => page.evaluate(() => {
        const world = (window as { worldRef?: { current: { creatures: { age: number; parentId?: string | null }[] } } }).worldRef!.current
        return world.creatures.filter((c) => c.parentId == null && c.age >= 31).length
      }),
      { timeout: 30000 },
    ).toBeGreaterThanOrEqual(2);

    await page.locator('.settings-btn-top-right').click();
    await expect(page.locator('.pause-modal')).toBeVisible();
    await page.locator('.pause-tab-strip').getByRole('button', { name: 'Lab', exact: true }).click();
    await page.locator('.pause-subtab-strip').getByRole('button', { name: 'Breeding Lab', exact: true }).click();

    // Search for a pair the lab accepts instead of predicting one: the list
    // re-sorts by name and the good mates depend on who is adult and unrelated.
    const rows = page.locator('.breeding-row');
    const rowCount = await rows.count();
    let bred = false;
    outer: for (let first = 0; first < rowCount; first++) {
      await rows.nth(first).locator('.breeding-pick').first().click();
      for (let second = 0; second < rowCount; second++) {
        if (second === first) continue;
        await rows.nth(second).locator('.breeding-pick').last().click();
        if (await page.locator('.breeding-go').isEnabled()) {
          bred = true;
          break outer;
        }
      }
    }
    expect(bred, 'the lab accepts some pair of living creatures').toBe(true);

    await expect(page.locator('.breeding-preview')).toBeVisible();
    await expect(page.locator('.breeding-preview-title')).toContainText('Gen');

    const before = await page.evaluate(() => (window as { worldRef?: { current: { creatures: unknown[] } } }).worldRef!.current.creatures.length);
    await page.locator('.breeding-go').click();
    const after = await page.evaluate(() => (window as { worldRef?: { current: { creatures: unknown[] } } }).worldRef!.current.creatures.length);
    expect(after, 'a birth happened').toBe(before + 1);
  });

  test('clicking a building opens its inspector and a creature takes it back', async ({ page }) => {
    await page.goto('/Darwins-Canvas/');
    await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });
    await page.locator('.title-screen .btn-massive').click();
    await expect(page.locator('.world-setup-modal')).toBeVisible({ timeout: 10000 });
    await page.locator('.start-simulation-btn').click();
    await expect(page.locator('.onboarding-backdrop')).toBeVisible({ timeout: 15000 });
    await page.locator('.btn-skip').click();
    await expect(page.locator('canvas[aria-label="Living terrarium ecosystem"]')).toBeVisible();
    // Freeze the world: the placed nest and creature must hold still between
    // injecting them and clicking them.
    await page.keyboard.press('Space');
    await expect(page.locator('button[aria-label="Resume simulation (Space)"]')).toBeVisible();

    // Place a nest and a named creature at empty spots around the camera, and
    // return their client coordinates - the world is random, so nothing may be
    // assumed about where anything already stands.
    const points = await page.evaluate(() => {
      const world = (window as { worldRef?: { current: any } }).worldRef!.current
      const tilt = 0.4
      const canvas = document.querySelector('canvas[aria-label="Living terrarium ecosystem"]') as HTMLCanvasElement
      const rect = canvas.getBoundingClientRect()
      const toClient = (wx: number, wy: number) => ({
        x: rect.left + (wx - world.camera.x) * world.camera.zoom + rect.width / 2,
        y: rect.top + (wy * tilt - world.camera.y) * world.camera.zoom + rect.height / 2,
      })
      const clearAt = (wx: number, wy: number) =>
        world.creatures.every((c: { x: number; y: number }) => (c.x - wx) ** 2 + (c.y - wy) ** 2 > 150 ** 2) &&
        (world.structures ?? []).every((s: { x: number; y: number }) => (s.x - wx) ** 2 + (s.y - wy) ** 2 > 150 ** 2)

      const centerX = world.camera.x
      const centerY = world.camera.y / tilt
      // Scan outward from the camera for two clear, separated spots.
      const spots: { x: number; y: number }[] = []
      for (let ring = 1; ring <= 8 && spots.length < 2; ring++) {
        for (const [dx, dy] of [[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]]) {
          const wx = centerX + dx * ring * 120
          const wy = centerY + dy * ring * 90
          if (wx < 60 || wy < 60 || wx > world.worldWidth - 60 || wy > world.worldHeight - 60) continue
          // Stay near the middle of the screen: the inspector panel and the HUD
          // edges would intercept the clicks.
          if (Math.abs(wx - centerX) > 400 || Math.abs(wy - centerY) > 260) continue
          if (!clearAt(wx, wy)) continue
          if (spots.some((s) => (s.x - wx) ** 2 + (s.y - wy) ** 2 < 200 ** 2)) continue
          spots.push({ x: wx, y: wy })
          if (spots.length === 2) break
        }
      }
      if (spots.length < 2) return null
      const [nest, critter] = spots

      world.structures.push({
        id: 'e2e-nest', type: 'NEST', x: nest.x, y: nest.y,
        clanId: world.clans[0]?.id ?? 'clan-a', health: 100, maxHealth: 100, progress: 1, wood: 0,
      })
      const creature = world.creatures[0]
      creature.x = critter.x
      creature.y = critter.y
      creature.name = 'E2E-Critter'
      return { nest: toClient(nest.x, nest.y), critter: toClient(critter.x, critter.y) }
    })
    expect(points, 'found empty spots near the camera').not.toBeNull();

    const canvas = page.locator('canvas[aria-label="Living terrarium ecosystem"]');
    await canvas.click({ position: { x: points!.nest.x, y: points!.nest.y } });
    await expect(page.locator('.structure-inspector')).toBeVisible();
    await expect(page.locator('.structure-inspector')).toContainText('Nest');

    // A creature under the pointer wins, and its inspector replaces the
    // building's. The click point is re-derived from the live creature each
    // attempt: a single point-in-time click can miss a moving or airborne one.
    await expect.poll(async () => {
      const critterPoint = await page.evaluate(() => {
        const world = (window as { worldRef?: { current: any } }).worldRef!.current
        const creature = world.creatures.find((c: { name: string }) => c.name === 'E2E-Critter')
        if (!creature) return null
        const canvas = document.querySelector('canvas[aria-label="Living terrarium ecosystem"]') as HTMLCanvasElement
        const rect = canvas.getBoundingClientRect()
        // Aim at the body's base, not the ground point: a hopper's elevation
        // lifts its hit box off the feet.
        return {
          x: rect.left + (creature.x - world.camera.x) * world.camera.zoom + rect.width / 2,
          y: rect.top + (creature.y * 0.4 - creature.z - world.camera.y) * world.camera.zoom + rect.height / 2,
        }
      })
      if (!critterPoint) return 'no creature'
      await canvas.click({ position: { x: critterPoint.x, y: critterPoint.y } })
      return page.locator('.structure-inspector').count()
    }, { timeout: 15000 }).toBe(0);
    await expect(page.getByText('E2E-Critter').first()).toBeVisible();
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

  test('the drawing canvas keeps its size while toggling decal categories', async ({ page }) => {
    await page.goto('/Darwins-Canvas/');
    await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });
    await page.locator('.title-screen .btn-massive').click();
    await expect(page.locator('.world-setup-modal')).toBeVisible({ timeout: 10000 });
    await page.locator('.start-simulation-btn').click();
    await expect(page.locator('.onboarding-backdrop')).toBeVisible({ timeout: 15000 });
    await page.locator('.btn-skip').click();

    await page.locator('#fab-create').click();
    await expect(page.locator('.creation-modal-container')).toBeVisible({ timeout: 5000 });
    // Let the open transition settle before measuring.
    await page.waitForTimeout(800);

    const canvas = page.locator('canvas[aria-label="Drawing space"]');
    const before = await canvas.boundingBox();
    expect(before).not.toBeNull();

    const eyes = page.locator('.col-tools .tool-btn', { hasText: 'Eyes' });
    const mouth = page.locator('.col-tools .tool-btn', { hasText: 'Mouth' });

    await eyes.click();
    await expect(page.locator('.feature-flyout').first()).toBeVisible();
    await page.waitForTimeout(300);
    const afterEyes = await canvas.boundingBox();

    await mouth.click();
    await page.waitForTimeout(300);
    const afterMouth = await canvas.boundingBox();

    await mouth.click(); // collapse
    await page.waitForTimeout(300);
    const afterClose = await canvas.boundingBox();

    for (const [label, box] of [['eyes', afterEyes], ['mouth', afterMouth], ['closed', afterClose]] as const) {
      expect(Math.abs(box!.width - before!.width), `${label} width`).toBeLessThanOrEqual(2);
      expect(Math.abs(box!.height - before!.height), `${label} height`).toBeLessThanOrEqual(2);
    }
  });

  test('stamped parts can be dragged, deleted, erased and mirrored', async ({ page }) => {
    await page.goto('/Darwins-Canvas/');
    await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });
    await page.locator('.title-screen .btn-massive').click();
    await expect(page.locator('.world-setup-modal')).toBeVisible({ timeout: 10000 });
    await page.locator('.start-simulation-btn').click();
    await expect(page.locator('.onboarding-backdrop')).toBeVisible({ timeout: 15000 });
    await page.locator('.btn-skip').click();

    await page.locator('#fab-create').click();
    await expect(page.locator('.creation-modal-container')).toBeVisible({ timeout: 5000 });
    await page.waitForTimeout(800);

    const canvas = page.locator('canvas[aria-label="Drawing space"]');
    const box = (await canvas.boundingBox())!;
    const decals = page.locator('[data-decal-index]');

    // Arm an eye and stamp it mid-canvas.
    await page.locator('.col-tools .tool-btn', { hasText: 'Eyes' }).click();
    await page.locator('.flyout-item').first().click();
    const stampX = box.x + box.width * 0.3;
    const stampY = box.y + box.height * 0.5;
    await page.mouse.click(stampX, stampY);

    await expect(decals).toHaveCount(1);
    // The new part is selected, so it can be deleted immediately.
    await expect(page.locator('.decal-selection')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Remove selected part' })).toBeVisible();

    // Drag it: the decal's canvas position must change.
    const leftBefore = await decals.first().evaluate((el) => (el as HTMLElement).style.left);
    await page.mouse.move(stampX, stampY);
    await page.mouse.down();
    await page.mouse.move(stampX + 80, stampY + 40, { steps: 8 });
    await page.mouse.up();
    const leftAfter = await decals.first().evaluate((el) => (el as HTMLElement).style.left);
    expect(leftAfter).not.toBe(leftBefore);

    // Delete it.
    await page.getByRole('button', { name: 'Remove selected part' }).click();
    await expect(decals).toHaveCount(0);

    // Stamp again, then erase over it: the eraser must remove decals too.
    await page.mouse.click(stampX, stampY);
    await expect(decals).toHaveCount(1);
    await page.locator('.col-tools .tool-btn', { hasText: 'Erase' }).click();
    await page.mouse.click(stampX, stampY);
    await expect(decals).toHaveCount(0);

    // Mirror: one stamp near the left edge produces two decals.
    await page.locator('.col-tools .tool-btn', { hasText: 'Mirror' }).click();
    await page.locator('.col-tools .tool-btn', { hasText: 'Eyes' }).click();
    await page.locator('.flyout-item').first().click();
    await page.mouse.click(box.x + box.width * 0.25, box.y + box.height * 0.5);
    await expect(decals).toHaveCount(2);
  });

  test('parts can be reordered in the layer stack', async ({ page }) => {
    await page.goto('/Darwins-Canvas/');
    await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });
    await page.locator('.title-screen .btn-massive').click();
    await expect(page.locator('.world-setup-modal')).toBeVisible({ timeout: 10000 });
    await page.locator('.start-simulation-btn').click();
    await expect(page.locator('.onboarding-backdrop')).toBeVisible({ timeout: 15000 });
    await page.locator('.btn-skip').click();

    await page.locator('#fab-create').click();
    await expect(page.locator('.creation-modal-container')).toBeVisible({ timeout: 5000 });
    await page.waitForTimeout(800);

    const canvas = page.locator('canvas[aria-label="Drawing space"]');
    const box = (await canvas.boundingBox())!;
    const a = { x: box.x + box.width * 0.3, y: box.y + box.height * 0.4 };
    const b = { x: box.x + box.width * 0.6, y: box.y + box.height * 0.7 };

    // One eye and one mouth, at different spots.
    await page.locator('.col-tools .tool-btn', { hasText: 'Eyes' }).click();
    await page.locator('.flyout-item').first().click();
    await page.mouse.click(a.x, a.y);
    await page.locator('.col-tools .tool-btn', { hasText: 'Mouths' }).click();
    await page.locator('.flyout-item').first().click();
    await page.mouse.click(b.x, b.y);

    const decals = page.locator('[data-decal-index]');
    await expect(decals).toHaveCount(2);
    const srcsBefore = await decals.evaluateAll((els) => els.map((el) => el.getAttribute('src')));

    // Select the eye (first in the stack), bring it forward: the order flips.
    await page.mouse.click(a.x, a.y);
    await page.getByRole('button', { name: 'Bring part forward' }).click();
    const srcsAfter = await decals.evaluateAll((els) => els.map((el) => el.getAttribute('src')));
    expect(srcsAfter).toEqual([srcsBefore[1], srcsBefore[0]]);

    // ...and sending it back restores the original stack.
    await page.getByRole('button', { name: 'Send part backward' }).click();
    const srcsRestored = await decals.evaluateAll((els) => els.map((el) => el.getAttribute('src')));
    expect(srcsRestored).toEqual(srcsBefore);
  });

  test('settings show a live value for each slider', async ({ page }) => {
    await page.goto('/Darwins-Canvas/');
    await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });
    await page.locator('.title-screen .btn-massive').click();
    await expect(page.locator('.world-setup-modal')).toBeVisible({ timeout: 10000 });
    await page.locator('.start-simulation-btn').click();
    await expect(page.locator('.onboarding-backdrop')).toBeVisible({ timeout: 15000 });
    await page.locator('.btn-skip').click();

    await page.locator('.settings-btn-top-right').click();
    await expect(page.locator('.pause-modal')).toBeVisible();
    await page.locator('.pause-modal').getByRole('button', { name: 'Settings' }).click();

    const master = page.locator('.settings-slider-row input[type="range"]').first();
    const readout = page.locator('.settings-value').first();
    await expect(readout).toHaveText('50%');
    await master.focus();
    await master.press('ArrowRight');
    await expect(readout).toHaveText('55%');
  });

  test('the title-screen settings panel stays usable on a short viewport', async ({ page }) => {
    await page.setViewportSize({ width: 740, height: 360 });
    await page.goto('/Darwins-Canvas/');
    await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });

    await page.getByRole('button', { name: 'Open Settings' }).click();
    await expect(page.locator('.slots-modal-panel')).toBeVisible();

    // The panel used to be clipped with no scroll, hiding the primary action.
    const done = page.getByRole('button', { name: 'Done' });
    await done.scrollIntoViewIfNeeded();
    await expect(done).toBeInViewport();
  });

  test('draws, releases and summons a creature into the world', async ({ page }) => {
    await page.goto('/Darwins-Canvas/');
    await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });
    await page.locator('.title-screen .btn-massive').click();
    await expect(page.locator('.world-setup-modal')).toBeVisible({ timeout: 10000 });
    await page.locator('.start-simulation-btn').click();
    await expect(page.locator('.onboarding-backdrop')).toBeVisible({ timeout: 15000 });
    await page.locator('.btn-skip').click();

    const badge = page.locator('.creature-badge');
    const before = parseInt(await badge.innerText(), 10);

    await page.locator('#fab-create').click();
    await expect(page.locator('.creation-modal-container')).toBeVisible({ timeout: 5000 });
    await page.waitForTimeout(800);

    // Draw a stroke - Release stays disabled until the canvas has ink.
    const drawCanvas = page.locator('canvas[aria-label="Drawing space"]');
    const box = (await drawCanvas.boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.35, box.y + box.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.55, { steps: 8 });
    await page.mouse.up();

    await page.getByRole('button', { name: 'Release Creature' }).click();
    await expect(page.locator('.creation-modal-overlay')).not.toHaveClass(/open/);

    // The released creature is pending: one tap on the world summons it.
    await page.locator('canvas[aria-label="Living terrarium ecosystem"]').click({ position: { x: 500, y: 350 } });

    await expect.poll(
      async () => parseInt(await badge.innerText(), 10),
      { timeout: 5000 },
    ).toBe(before + 1);
  });

  test('a world saved to a slot survives a reload and Continue', async ({ page }) => {
    await page.goto('/Darwins-Canvas/');
    await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });
    await page.locator('.title-screen .btn-massive').click();
    await expect(page.locator('.world-setup-modal')).toBeVisible({ timeout: 10000 });
    await page.locator('.start-simulation-btn').click();
    await expect(page.locator('.onboarding-backdrop')).toBeVisible({ timeout: 15000 });
    await page.locator('.btn-skip').click();

    // Pause first: the simulation stops, so the population is stable while we save.
    await page.locator('.settings-btn-top-right').click();
    await expect(page.locator('.pause-modal')).toBeVisible();
    const savedCount = parseInt(await page.locator('.creature-badge').innerText(), 10);

    await page.getByRole('button', { name: /Save & Quit/i }).click();
    await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 20000 });

    // A real reload: the world must come back from IndexedDB, not memory.
    await page.reload();
    await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });
    await page.getByRole('button', { name: 'Continue' }).click();

    await expect(page.locator('canvas[aria-label="Living terrarium ecosystem"]')).toBeVisible({ timeout: 20000 });
    await expect.poll(
      async () => parseInt(await page.locator('.creature-badge').innerText(), 10),
      { timeout: 10000 },
    ).toBe(savedCount);
  });

  test('opens the Field Guide from the title screen and the pause menu', async ({ page }) => {
    await page.goto('/Darwins-Canvas/');
    await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });

    // Help is reachable before entering a world, not only from the HUD.
    await page.getByRole('button', { name: 'Open Field Guide' }).click();
    await expect(page.locator('.tutorial-modal')).toBeVisible();
    await page.getByRole('tab', { name: 'Field Guide' }).click();

    // Every chapter added by the 2026 expansion is navigable.
    await page.locator('.guide-nav-item', { hasText: 'Social Life' }).click();
    await expect(page.locator('.guide-chapter-title')).toHaveText('Social Life');
    await page.locator('.guide-nav-item', { hasText: 'Expeditions' }).click();
    await expect(page.locator('.guide-chapter-title')).toHaveText('Expeditions');
    await page.getByRole('button', { name: 'Close Tutorial' }).click();
    await expect(page.locator('.tutorial-modal')).toBeHidden();

    // And the pause menu links to the same guide while playing.
    await page.locator('.title-screen .btn-massive').click();
    await expect(page.locator('.world-setup-modal')).toBeVisible({ timeout: 10000 });
    await page.locator('.start-simulation-btn').click();
    await expect(page.locator('.onboarding-backdrop')).toBeVisible({ timeout: 15000 });
    await page.locator('.btn-skip').click();

    await page.locator('.settings-btn-top-right').click();
    await expect(page.locator('.pause-modal')).toBeVisible();
    await page.getByRole('button', { name: /Field Guide & Controls/i }).click();
    await expect(page.locator('.tutorial-modal')).toBeVisible();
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

