import { test, expect } from '@playwright/test';

test.describe('Runtime robustness', () => {
  test('factory reset removes only this app\'s data', async ({ page }) => {
    await page.goto('/Darwins-Canvas/');
    await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });

    // Seed one record in each app database plus app and foreign storage keys.
    await page.evaluate(async () => {
      localStorage.setItem('darwins-canvas-settings', '{"state":{"uiScale":1}}');
      localStorage.setItem('unrelated-app-key', 'keep-me');

      const seed = (dbName: string, storeName: string) => new Promise<void>((resolve, reject) => {
        const req = indexedDB.open(dbName);
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(storeName)) { db.close(); resolve(); return; }
          const tx = db.transaction(storeName, 'readwrite');
          tx.objectStore(storeName).put({ id: 'seed-record' });
          tx.oncomplete = () => { db.close(); resolve(); };
          tx.onerror = () => { db.close(); reject(tx.error); };
        };
      });

      // DarwinCollectionDB may already exist (the app opens it lazily), so
      // open it without pinning a version and create the store only if needed.
      await new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('DarwinCollectionDB');
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('collection_meta')) db.createObjectStore('collection_meta', { keyPath: 'id' });
        };
        req.onerror = () => reject(req.error);
        req.onsuccess = () => { req.result.close(); resolve(); };
      });
      await seed('DarwinCollectionDB', 'collection_meta');
      await seed('darwins-canvas-saves', 'slots');
    });

    // Open Settings and run the factory reset.
    await page.locator('.settings-btn').click();
    await page.getByText('Reset App').click();
    const navigation = page.waitForEvent('framenavigated');
    await page.getByText('Yes, Hard Reset').click();
    await navigation;
    await page.waitForLoadState('domcontentloaded');

    // The reset reloads the app.
    await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });

    const result = await page.evaluate(async () => {
      const dbs = (await indexedDB.databases()).map((d) => d.name);
      const localKeys = Object.keys(localStorage);

      const saveCount = await new Promise<number>((resolve) => {
        const req = indexedDB.open('darwins-canvas-saves');
        req.onerror = () => resolve(-1);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction('slots', 'readonly');
          const count = tx.objectStore('slots').count();
          count.onsuccess = () => { db.close(); resolve(count.result); };
          count.onerror = () => { db.close(); resolve(-1); };
        };
      });

      return { dbs, localKeys, saveCount };
    });

    // The collection DB is not reopened by the app, so it must be gone.
    expect(result.dbs).not.toContain('DarwinCollectionDB');
    // The save DB is reopened by the title screen, but must be empty.
    expect(result.saveCount).toBe(0);
    // App storage is cleared; unrelated storage survives.
    expect(result.localKeys).not.toContain('darwins-canvas-settings');
    expect(result.localKeys).toContain('unrelated-app-key');
  });

  test('a second tab can upgrade the save database', async ({ page, context }) => {
    await page.goto('/Darwins-Canvas/');
    await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });
    // Let the title screen's save-list query open its cached connection.
    await page.waitForTimeout(500);

    const second = await context.newPage();
    await second.goto('/Darwins-Canvas/');

    const outcome = await second.evaluate(() => new Promise<string>((resolve) => {
      // Probe the current version instead of hardcoding it, so this test keeps
      // exercising a real upgrade after every schema bump.
      const probe = indexedDB.open('darwins-canvas-saves');
      probe.onerror = () => resolve('probe-failed');
      probe.onsuccess = () => {
        const current = probe.result.version;
        probe.result.close();
        const req = indexedDB.open('darwins-canvas-saves', current + 1);
        req.onupgradeneeded = () => { /* version bump runs */ };
        req.onsuccess = () => { req.result.close(); resolve('upgraded'); };
        req.onblocked = () => resolve('blocked');
      };
      setTimeout(() => resolve('timeout'), 5000);
    }));

    // Both tabs must yield their connections via onversionchange, otherwise
    // the upgrade blocks forever.
    expect(outcome).toBe('upgraded');
  });

  test('exports and re-imports a save through the UI', async ({ page }) => {
    await page.goto('/Darwins-Canvas/');
    await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });

    // Boot a fresh ecosystem.
    await page.locator('.title-screen .btn-massive').click();
    await expect(page.locator('.world-setup-modal')).toBeVisible({ timeout: 10000 });
    await page.locator('.start-simulation-btn').click();
    await expect(page.locator('.onboarding-backdrop')).toBeVisible({ timeout: 15000 });
    await page.locator('.btn-skip').click();
    await expect(page.locator('canvas[aria-label="Living terrarium ecosystem"]')).toBeVisible();

    // Export the active slot from the pause menu.
    await page.locator('.settings-btn-top-right').click();
    await expect(page.locator('.pause-modal')).toBeVisible();

    // Ensure the slot has been written at least once (autosave runs every 40s).
    await page.getByRole('button', { name: /Manual Save/ }).click();
    await expect(page.getByRole('button', { name: /Saved!/ })).toBeVisible({ timeout: 10000 });

    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Export/ }).click();
    const download = await downloadPromise;
    const filePath = await download.path();
    expect(filePath).toBeTruthy();

    // Re-import the same file and confirm the destructive action.
    await page.locator('.pause-modal input[type="file"]').setInputFiles(filePath!);
    await page.getByRole('button', { name: 'Confirm' }).click();

    // Import closes the live ecosystem and returns to the title screen.
    await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 30000 });

    // The imported slot is playable again.
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.locator('canvas[aria-label="Living terrarium ecosystem"]')).toBeVisible({ timeout: 15000 });
  });

  test('terrain grid matches the world after a mid-setup resize', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/Darwins-Canvas/');
    await expect(page.locator('.title-screen-container')).toBeVisible({ timeout: 60000 });
    await page.locator('.title-screen .btn-massive').click();

    await expect(page.locator('.world-setup-modal')).toBeVisible({ timeout: 10000 });

    // Resize while the setup modal is open: the draft grid must follow.
    await page.setViewportSize({ width: 1024, height: 768 });

    await page.locator('.start-simulation-btn').click();
    await expect(page.locator('.onboarding-backdrop')).toBeVisible({ timeout: 15000 });
    await page.locator('.btn-skip').click();

    const dims = await page.evaluate(() => {
      const world = (window as any).worldRef.current;
      return {
        terrainWidth: world.scratchpad.terrainWidth,
        terrainHeight: world.scratchpad.terrainHeight,
        terrainLength: world.scratchpad.terrain?.length,
        worldWidth: world.worldWidth,
        worldHeight: world.worldHeight,
      };
    });

    const expectedW = Math.ceil(dims.worldWidth / 100);
    const expectedH = Math.ceil(dims.worldHeight / 100);
    expect(dims.terrainWidth).toBe(expectedW);
    expect(dims.terrainHeight).toBe(expectedH);
    expect(dims.terrainLength).toBe(expectedW * expectedH);
  });
});
