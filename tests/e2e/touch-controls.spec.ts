import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  createFingers,
  expectPhase,
  readTelemetry,
  startWithTelemetry,
  waitForTelemetry,
  watchProblems,
} from './helpers';
import { directionTo } from './pursuitPath';

test.skip(({ isMobile }) => !isMobile, 'touch');

const THUMB = 1;
const CAMERA = 2;
const ACTION = 3;

const joystick = (page: Page): Locator => page.getByRole('group', { name: 'Cần di chuyển' });
const button = (page: Page, name: string): Locator =>
  page.getByRole('button', { name, exact: true });

async function centerOf(locator: Locator): Promise<{ x: number; y: number }> {
  const box = await locator.boundingBox();
  if (!box) throw new Error('Element is not visible');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test('moves, looks, sprints and jumps with several fingers at once', async ({
  page,
  browserName,
}) => {
  const problems = watchProblems(page);
  await startWithTelemetry(page);
  const fingers = await createFingers(page, browserName);
  const start = await readTelemetry(page);
  const stick = await centerOf(joystick(page));
  const { width = 0, height = 0 } = page.viewportSize() ?? {};
  const open = { x: width * 0.55, y: height * 0.35 };

  await fingers.down(THUMB, stick);
  await fingers.move(THUMB, { x: stick.x, y: stick.y - 48 });
  await waitForTelemetry(page, 'walking', ({ speed }) => speed > 3);

  await fingers.down(CAMERA, open);
  await fingers.move(CAMERA, { x: open.x + 100, y: open.y });
  const turned = await waitForTelemetry(page, 'turned while walking', (t) => t.cameraYaw < -0.4);
  expect(turned.speed).toBeGreaterThan(3);
  expect(turned.z).toBeLessThan(start.z);

  await fingers.down(ACTION, await centerOf(button(page, 'Nhảy')));
  await waitForTelemetry(page, 'jumping while walking', ({ y, speed }) => y > 0.3 && speed > 2);
  await fingers.up(ACTION);
  await waitForTelemetry(page, 'landed', ({ grounded }) => grounded);

  await fingers.up(THUMB);
  await waitForTelemetry(page, 'standing', ({ speed }) => speed === 0);
  // The camera finger is still down and unaffected by the others.
  await fingers.move(CAMERA, { x: open.x, y: open.y });
  const at = await waitForTelemetry(page, 'turned back', (t) => Math.abs(t.cameraYaw) < 0.1);
  await fingers.up(CAMERA);

  // Sprint back onto the road, or on up the lane for whoever got through the gate: on a slow
  // machine more is walked while the camera turns.
  const free = at.z > 0.6 ? { x: at.x, z: at.z + 6 } : { x: 0, z: at.z - 2 };
  const way = directionTo(at, free);
  await fingers.down(ACTION, await centerOf(button(page, 'Chạy')));
  await fingers.up(ACTION);
  await expect(button(page, 'Chạy')).toHaveAttribute('aria-pressed', 'true');
  await fingers.down(THUMB, stick);
  const tilt = 48 / Math.hypot(way.x, way.z);
  await fingers.move(THUMB, { x: stick.x + way.x * tilt, y: stick.y + way.z * tilt });
  await waitForTelemetry(page, 'sprinting', ({ speed }) => speed > 5);
  await fingers.up(THUMB);
  await waitForTelemetry(page, 'standing again', ({ speed }) => speed === 0);

  await fingers.down(ACTION, await centerOf(button(page, 'Chào')));
  await fingers.up(ACTION);
  await waitForTelemetry(page, 'waving', ({ waving }) => waving);
  expect(problems).toEqual([]);
});

test('keeps the joystick finger captured until it is lifted anywhere', async ({
  page,
  browserName,
}) => {
  await startWithTelemetry(page);
  const fingers = await createFingers(page, browserName);
  const stick = await centerOf(joystick(page));
  const jump = await centerOf(button(page, 'Nhảy'));

  await fingers.down(THUMB, stick);
  await fingers.move(THUMB, { x: jump.x, y: jump.y });
  const moving = await waitForTelemetry(page, 'moving right', ({ speed }) => speed > 3);
  expect(moving.grounded).toBe(true);
  expect(moving.cameraYaw).toBe(0);
  await fingers.up(THUMB);
  await waitForTelemetry(page, 'standing', ({ speed }) => speed === 0);

  await fingers.down(THUMB, stick);
  await fingers.move(THUMB, { x: stick.x, y: stick.y - 48 });
  await waitForTelemetry(page, 'moving again', ({ speed }) => speed > 3);
  await fingers.cancelAll();
  await waitForTelemetry(page, 'standing after cancel', ({ speed }) => speed === 0);
});

test('does not keep running when paused with the joystick held', async ({ page, browserName }) => {
  await startWithTelemetry(page);
  const fingers = await createFingers(page, browserName);
  const stick = await centerOf(joystick(page));
  await fingers.down(THUMB, stick);
  await fingers.move(THUMB, { x: stick.x - 48, y: stick.y });
  await waitForTelemetry(page, 'walking', ({ speed }) => speed > 3);

  await button(page, 'Tạm dừng').dispatchEvent('click');
  await expectPhase(page, 'paused');
  await fingers.up(THUMB);
  await button(page, 'Tiếp tục').tap();
  await expectPhase(page, 'running');
  await waitForTelemetry(page, 'standing', ({ speed }) => speed === 0);

  await fingers.down(THUMB, stick);
  await fingers.move(THUMB, { x: stick.x + 48, y: stick.y });
  await waitForTelemetry(page, 'joystick works again', ({ speed }) => speed > 3);
  await fingers.up(THUMB);
});

const LAYOUTS = [
  { name: 'landscape', width: 740, height: 340 },
  { name: 'portrait', width: 390, height: 760 },
  { name: 'a very small portrait screen', width: 320, height: 560 },
];

for (const { name: layout, ...viewport } of LAYOUTS) {
  test(`lays out usable controls in ${layout}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await startWithTelemetry(page);

    const locators = [
      joystick(page),
      page.locator('.compass'),
      ...['Chào', 'Chạy', 'Nhảy', 'Ném dép, còn 2 chiếc', 'Tạm dừng'].map((name) =>
        button(page, name),
      ),
    ];
    const boxes = await Promise.all(locators.map((locator) => locator.boundingBox()));
    boxes.forEach((box, index) => {
      if (!box) throw new Error(`Control ${String(index)} is not visible`);
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
      expect(Math.min(box.x, box.y)).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
      expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
      for (const other of boxes.slice(index + 1)) {
        if (!other) continue;
        const apart =
          box.x + box.width <= other.x ||
          other.x + other.width <= box.x ||
          box.y + box.height <= other.y ||
          other.y + other.height <= box.y;
        expect(apart).toBe(true);
      }
    });

    await button(page, 'Tạm dừng').tap();
    await expectPhase(page, 'paused');
    await expect(page.getByRole('heading', { name: 'Tạm dừng' })).toBeInViewport({ ratio: 1 });
    await expect(button(page, 'Tiếp tục')).toBeInViewport({ ratio: 1 });
  });
}
