import { expect, test, type Page } from '@playwright/test';

/**
 * End-to-end smoke tests.
 *
 * They prove the built game boots, reaches a level, survives input, activates
 * checkpoints even when passed overhead, keeps phase switches latched while
 * standing on them, completes a level, unlocks all 6 stages with U, and
 * enters the boss stage — all with zero errors.
 */

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  return errors;
}

async function activeScenes(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    return (game?.scene.getScenes(true) ?? []).map((scene: any) => scene.scene.key as string);
  });
}

async function bootToTitle(page: Page): Promise<void> {
  await page.goto('/');
  await page.waitForFunction(() => {
    const game = (window as { __DECODIFY__?: { isBooted?: boolean } }).__DECODIFY__;
    return Boolean(game?.isBooted);
  });
  await page.waitForTimeout(700);
  await expect.poll(() => activeScenes(page)).toContain('Title');
}

async function bootToLevel(page: Page): Promise<void> {
  await bootToTitle(page);

  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  expect(await activeScenes(page)).toContain('LevelSelect');

  await page.keyboard.press('Enter');
  await page.waitForTimeout(700);

  const scenes = await activeScenes(page);
  expect(scenes).toContain('Game');
  expect(scenes).toContain('Hud');
}

test('boots, starts 1-1, and survives movement, jump, and dash input', async ({ page }) => {
  const errors = collectErrors(page);
  await bootToLevel(page);

  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(250);
  await page.keyboard.press('Space');
  await page.waitForTimeout(180);
  await page.keyboard.press('ShiftLeft');
  await page.waitForTimeout(250);
  await page.keyboard.up('ArrowRight');

  expect(errors, errors.join('\n')).toEqual([]);
});

test('checkpoint activates when passing high overhead without touching it', async ({ page }) => {
  const errors = collectErrors(page);
  await bootToLevel(page);

  const cpState = await page.evaluate(async () => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Game');
    const cp = scene.groups.checkpoints.getChildren()[0];
    // Place player far above and just past the checkpoint X coordinate
    scene.player.body.reset(cp.x + 24, 60);
    await new Promise((r) => setTimeout(r, 120));
    return {
      activated: cp.isActivated,
      frame: Number(cp.frame.name),
    };
  });

  expect(cpState.activated).toBe(true);
  expect(cpState.frame).toBe(1);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('completing 1-1 unlocks 1-2 and Enter starts the next level', async ({ page }) => {
  const errors = collectErrors(page);
  await bootToLevel(page);

  await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Game');
    scene.player.body.reset(scene.level.goal.x, scene.level.goal.y - 30);
  });

  await page.waitForFunction(
    () => (window as { __DECODIFY__?: any }).__DECODIFY__.scene.isActive('Result'),
    null,
    { timeout: 8000 },
  );

  const result = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Result');
    const save = JSON.parse(localStorage.getItem('decodify.save.v1') ?? 'null');
    return {
      outcome: scene?.result?.outcome ?? null,
      unlocked: save?.unlocked ?? [],
      best: save?.best ?? {},
    };
  });

  expect(result.outcome).toBe('complete');
  expect(result.unlocked).toContain('1-2');
  expect(result.best['1-1']).toBeTruthy();

  await page.keyboard.press('Enter');
  await page.waitForFunction(
    () => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      const scene = game.scene.getScene('Game');
      return game.scene.isActive('Game') && scene?.levelDef?.id === '1-2';
    },
    null,
    { timeout: 8000 },
  );

  expect(await activeScenes(page)).toContain('Hud');
  expect(errors, errors.join('\n')).toEqual([]);
});

test('U unlocks all 6 stages and Digit6 enters boss level 2-3', async ({ page }) => {
  const errors = collectErrors(page);
  await bootToTitle(page);

  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  await page.keyboard.press('KeyU');
  await page.waitForTimeout(400);

  const unlocked = await page.evaluate(() => {
    const save = JSON.parse(localStorage.getItem('decodify.save.v1') ?? 'null');
    return save?.unlocked ?? [];
  });
  expect(unlocked).toEqual(expect.arrayContaining(['1-1', '1-2', '1-3', '2-1', '2-2', '2-3']));

  await page.keyboard.press('Digit6');
  await page.waitForFunction(
    () => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      const scene = game.scene.getScene('Game');
      return game.scene.isActive('Game') && scene?.levelDef?.id === '2-3';
    },
    null,
    { timeout: 8000 },
  );

  expect(errors, errors.join('\n')).toEqual([]);
});

test('phase switch stays open without toggling while standing on it', async ({ page }) => {
  const errors = collectErrors(page);
  await bootToTitle(page);

  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  await page.keyboard.press('KeyU');
  await page.waitForTimeout(300);
  await page.keyboard.press('Digit3');

  await page.waitForFunction(
    () => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      const scene = game.scene.getScene('Game');
      return game.scene.isActive('Game') && scene?.levelDef?.id === '1-3';
    },
    null,
    { timeout: 8000 },
  );

  const state = await page.evaluate(async () => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Game');
    const sw = scene.groups.switches.getChildren()[0];
    const gate = scene.groups.gates.getChildren()[0];
    scene.player.body.reset(sw.x, sw.y - 4);
    await new Promise((r) => setTimeout(r, 900));
    return {
      switchActive: sw.isActive,
      gateEnabled: gate.body.enable,
    };
  });

  expect(state.switchActive).toBe(true);
  expect(state.gateEnabled).toBe(false);
  expect(errors, errors.join('\n')).toEqual([]);
});
