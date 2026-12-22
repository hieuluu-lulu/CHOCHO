import { expect, test } from '@playwright/test';
import {
  expectPhase,
  readTelemetry,
  startWithTelemetry,
  waitForTelemetry,
  watchProblems,
} from './helpers';

test.skip(({ isMobile }) => isMobile, 'keyboard and mouse');

test('walks, sprints and jumps with the keyboard', async ({ page }) => {
  const problems = watchProblems(page);
  await startWithTelemetry(page);
  const start = await readTelemetry(page);

  await page.keyboard.down('KeyW');
  const walking = await waitForTelemetry(page, 'walking', ({ speed }) => speed > 3);
  await page.keyboard.down('ShiftLeft');
  const sprinting = await waitForTelemetry(page, 'sprinting', ({ speed }) => speed > 5.5);
  expect(walking.speed).toBeLessThan(3.5);
  expect(sprinting.z).toBeLessThan(start.z - 0.5);
  await page.keyboard.up('ShiftLeft');
  await page.keyboard.up('KeyW');
  await waitForTelemetry(page, 'standing', ({ speed }) => speed === 0);

  await page.keyboard.down('KeyD');
  await waitForTelemetry(page, 'moved right', ({ x }) => x > start.x + 0.5);
  await page.keyboard.up('KeyD');

  await page.keyboard.press('Space');
  await waitForTelemetry(page, 'in the air', ({ y, grounded }) => y > 0.3 && !grounded);
  await waitForTelemetry(page, 'landed', ({ y, grounded }) => y === 0 && grounded);
  await page.keyboard.press('KeyE');
  await waitForTelemetry(page, 'waving', ({ waving }) => waving);
  expect(problems).toEqual([]);
});

test('walks through the village gate and is stopped by what stands in the way', async ({
  page,
}) => {
  await startWithTelemetry(page);
  const start = await readTelemetry(page);
  // Backwards into the hedge that closes the forecourt.
  await page.keyboard.down('ShiftLeft');
  await page.keyboard.down('KeyS');
  await waitForTelemetry(page, 'at the hedge', ({ z, speed }) => z > start.z + 3 && speed < 0.1);
  expect((await readTelemetry(page)).z).toBeLessThan(11.5);
  await page.keyboard.up('KeyS');

  // Forwards through the gate, up the main alley, until the planter of the courtyard's tree.
  await page.keyboard.down('KeyW');
  await waitForTelemetry(page, 'inside the neighborhood', ({ z }) => z < -6);
  await waitForTelemetry(page, 'at the tree', ({ z, speed }) => z < -34 && speed < 0.1);
  const stopped = await readTelemetry(page);
  expect(stopped.z).toBeGreaterThan(-37.2);
  expect(Math.abs(stopped.x)).toBeLessThan(0.05);
});

test('captures the mouse, turns the camera and pauses when capture ends', async ({ page }) => {
  const problems = watchProblems(page);
  await startWithTelemetry(page);
  await page.mouse.click(640, 300);
  await page.waitForFunction(() => document.pointerLockElement?.id === 'game-canvas');

  await page.mouse.move(940, 340, { steps: 10 });
  const turned = await waitForTelemetry(page, 'turned right', (t) => t.cameraYaw < -0.4);
  expect(turned.cameraPitch).toBeGreaterThan(0.28);

  // Forward now follows the new camera heading.
  await page.keyboard.down('KeyW');
  await waitForTelemetry(page, 'walked along the camera', ({ x }) => x > turned.x + 0.5);

  // What the browser does when the player presses Escape during capture.
  await page.evaluate(() => {
    document.exitPointerLock();
  });
  await expectPhase(page, 'paused');
  await page.getByRole('button', { name: 'Tiếp tục' }).click();
  await expectPhase(page, 'running');
  await page.keyboard.up('KeyW');
  await waitForTelemetry(page, 'standing', ({ speed }) => speed === 0);
  expect(problems).toEqual([]);
});

test('turns the camera by dragging when the mouse cannot be captured', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.requestPointerLock = () => Promise.reject(new Error('refused'));
  });
  const problems = watchProblems(page);
  await startWithTelemetry(page);
  await page.mouse.move(640, 300);
  await page.mouse.down();
  await page.mouse.move(340, 300, { steps: 10 });
  // 300 px at 0.0024 rad/px, once the last move event has been simulated.
  const { cameraYaw } = await waitForTelemetry(page, 'turned left', (t) => t.cameraYaw > 0.715);

  await page.mouse.up();
  await page.mouse.move(640, 300, { steps: 5 });
  await page.waitForTimeout(200);
  expect((await readTelemetry(page)).cameraYaw).toBe(cameraYaw);
  expect(problems).toEqual([]);
});

test('leaves no key stuck after losing focus or pausing', async ({ page }) => {
  await startWithTelemetry(page);
  await page.keyboard.down('KeyW');
  await waitForTelemetry(page, 'walking', ({ speed }) => speed > 3);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await waitForTelemetry(page, 'standing after blur', ({ speed }) => speed === 0);
  await page.keyboard.up('KeyW');

  await page.keyboard.down('KeyS');
  await waitForTelemetry(page, 'walking again', ({ speed }) => speed > 3);
  await page.keyboard.press('Escape');
  await expectPhase(page, 'paused');
  await page.keyboard.up('KeyS');
  await page.getByRole('button', { name: 'Tiếp tục' }).click();
  await expectPhase(page, 'running');
  await waitForTelemetry(page, 'standing after pause', ({ speed }) => speed === 0);
});

test('releases keys when another tab really takes the focus', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'needs the DevTools protocol');
  await startWithTelemetry(page);
  // Playwright keeps every page focused by default; switch that off to get genuine blur events.
  const session = await context.newCDPSession(page);
  await session.send('Emulation.setFocusEmulationEnabled', { enabled: false });
  await page.keyboard.down('KeyW');
  await waitForTelemetry(page, 'walking', ({ speed }) => speed > 3);

  const other = await context.newPage();
  await other.bringToFront();
  await expect.poll(() => page.evaluate(() => document.hasFocus())).toBe(false);
  await waitForTelemetry(page, 'standing', ({ speed }) => speed === 0);
});

test('returns to the safe spawn with R and from the pause menu', async ({ page }) => {
  await startWithTelemetry(page);
  const start = await readTelemetry(page);
  const walkAway = async (): Promise<void> => {
    await page.keyboard.down('KeyA');
    await waitForTelemetry(page, 'walked away', ({ x }) => x < start.x - 1);
    await page.keyboard.up('KeyA');
  };

  await walkAway();
  await page.keyboard.press('KeyR');
  await waitForTelemetry(page, 'reset', ({ x, z }) => x === start.x && z === start.z);

  await walkAway();
  await page.getByRole('button', { name: 'Tạm dừng' }).click();
  await page.getByRole('button', { name: 'Về điểm an toàn' }).click();
  await expectPhase(page, 'running');
  await waitForTelemetry(page, 'respawned', ({ x, z }) => x === start.x && z === start.z);
});
