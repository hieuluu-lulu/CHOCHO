import { expect, test, type Page } from '@playwright/test';
import {
  createFingers,
  readTelemetry,
  startWithTelemetry,
  waitForTelemetry,
  watchProblems,
} from './helpers';
import { button, keyboardMover, touchMover, walk, type Mover } from './movers';

// Each of these plays for a while: a ride up the lane, or a chase and its end.
test.describe.configure({ timeout: 120_000 });

/** Where the bicycle stands, on the road in front of the gate. */
const BICYCLE = { x: -1.4, z: 4.3 };
/** Vàng's yard opens onto the main lane here. */
const VANG_GATE = -13.8;
/** Nobody runs this fast. */
const SPRINT_SPEED = 6;

interface Labels {
  readonly mount: string;
  readonly ring: string;
  readonly dismount: string;
}
const KEYS: Labels = { mount: 'E', ring: 'E', dismount: 'Space' };
const BUTTONS: Labels = { mount: 'Lên xe', ring: 'Chuông', dismount: 'Xuống xe' };

/** Gets on the bicycle, rides it up the lane, rings its bell, gets off, and goes back for it. */
async function rideUpTheLane(page: Page, mover: Mover, labels: Labels): Promise<void> {
  await walk(page, mover, [BICYCLE], (t) => t.prompt === 'mount');
  await expect(page.locator('.prompt')).toHaveText(/Lên xe đạp$/);
  await mover.interact(labels.mount);
  const mounted = await waitForTelemetry(page, 'riding', (t) => t.riding);
  expect(mounted).toMatchObject({ x: BICYCLE.x, z: BICYCLE.z, prompt: '' });

  let fastest = 0;
  const ridden = await walk(
    page,
    mover,
    [
      { x: 0, z: -2 },
      { x: 0, z: -6 },
    ],
    (t) => {
      fastest = Math.max(fastest, t.speed);
      // Well short of Vàng's yard: this is a ride, not a chase.
      return t.z < -4;
    },
  );
  expect(ridden.riding).toBe(true);
  expect(fastest).toBeGreaterThan(SPRINT_SPEED + 1);
  // The bell rings whether or not a dog is there to hear it; nothing else comes of it here.
  await mover.interact(labels.ring);
  expect((await readTelemetry(page)).waving).toBe(false);

  // Getting off stops it where it is, however fast it was rolling.
  await mover.jump(labels.dismount);
  const off = await waitForTelemetry(page, 'on foot', (t) => !t.riding);
  const parked = { x: Number(off['bicycle.x']), z: Number(off['bicycle.z']) };
  expect(Math.hypot(off.x - parked.x, off.z - parked.z)).toBeLessThan(1);
  expect(parked.z).toBeLessThan(-4);
  expect(off['bicycle.speed']).toBe(0);

  // It stays where it was left, and can be got onto again there.
  await walk(page, mover, [{ x: off.x, z: off.z + 4 }], (t) => t.z > off.z + 3);
  const away = await readTelemetry(page);
  expect([away['bicycle.x'], away['bicycle.z'], away.prompt]).toEqual([parked.x, parked.z, '']);
  await walk(page, mover, [parked], (t) => t.prompt === 'mount');
  await mover.interact(labels.mount);
  await waitForTelemetry(page, 'riding again', (t) => t.riding);
}

/** Sets Vàng off with one sandal from the lane, and gets away from it with the other. */
async function sandalsAndVang(page: Page, mover: Mover): Promise<void> {
  await walk(
    page,
    mover,
    [
      { x: 0, z: -3 },
      { x: 0, z: VANG_GATE + 0.8 },
    ],
    (t) => t.z < VANG_GATE + 1,
  );
  // A throw in a moment when the dog does not see the thrower goes nowhere near it: the sandal
  // comes back, and the next one does it.
  await expect(async () => {
    await waitForTelemetry(
      page,
      'Vàng in sight and a sandal to throw',
      (t) => t['vang.sees'] === true && t.sandals === 2 && t.encounter === 'none',
      25_000,
    );
    await mover.throwSandal();
    await expect(page.getByText('Vàng đang gầm gừ…')).toBeVisible({ timeout: 3000 });
    await waitForTelemetry(page, 'the chase', (t) => t.encounter === 'escape', 4000);
  }).toPass({ timeout: 80_000 });
  expect((await readTelemetry(page)).sandals).toBe(1);

  // Off down the lane, and the other sandal over the shoulder.
  await mover.head({ x: 0, z: 1 });
  await mover.throwSandal();
  const lured = await waitForTelemetry(
    page,
    'Vàng goes for the sandal',
    (t) => t['encounter.result'] !== '',
    8000,
  );
  await mover.head({ x: 0, z: 0 });
  expect(lured).toMatchObject({
    'encounter.result': 'escaped-distracted',
    encounter: 'none',
    sandals: 0,
  });
  await expect(page.getByText('Dép bay cứu nguy!')).toBeVisible();
  await expect(page.getByText(/Vàng mải ngửi chiếc dép/)).toBeVisible();
  expect(lured.score).toBeGreaterThanOrEqual(100);
  // Both come back in the end, picked up or not.
  await waitForTelemetry(page, 'sandals back', (t) => t.sandals === 2, 30_000);
}

test.describe('with the keyboard', () => {
  test.skip(({ isMobile }) => isMobile, 'keyboard');

  test('rides the bicycle up the lane and leaves it there', async ({ page }) => {
    const problems = watchProblems(page);
    await startWithTelemetry(page);
    // The keys for it are on the screen: for the sandals at once, for the saddle once in it.
    const kit = page.locator('.kit');
    await expect(kit).toHaveText(/^FNém dép×2/);
    const mover = keyboardMover(page);
    await rideUpTheLane(page, mover, KEYS);
    await expect(kit).toHaveText(/^SpaceXuống xeEChuôngFNém dép×2/);
    // Back at the spawn, the bicycle is back at its place.
    await page.keyboard.press('KeyR');
    const home = await waitForTelemetry(page, 'back at the spawn', (t) => !t.riding && t.z > 5);
    expect([home['bicycle.x'], home['bicycle.z']]).toEqual([BICYCLE.x, BICYCLE.z]);
    expect(problems).toEqual([]);
  });

  test('sets Vàng off with a sandal and gets away with the other', async ({ page }) => {
    const problems = watchProblems(page);
    await startWithTelemetry(page);
    await sandalsAndVang(page, keyboardMover(page));
    await expect(page.locator('.kit')).toHaveText(/×2/);
    expect(problems).toEqual([]);
  });
});

test.describe('with touch', () => {
  test.skip(({ isMobile }) => !isMobile, 'touch');

  test('rides the bicycle with the joystick, and the buttons say what they do', async ({
    page,
    browserName,
  }) => {
    const problems = watchProblems(page);
    await startWithTelemetry(page);
    const fingers = await createFingers(page, browserName);
    await expect(button(page, 'Nhảy')).toBeVisible();
    await rideUpTheLane(page, await touchMover(page, fingers), BUTTONS);
    await expect(button(page, 'Xuống xe')).toBeVisible();
    await expect(button(page, 'Chuông')).toBeVisible();
    await expect(button(page, 'Nhảy')).toBeHidden();
    expect(problems).toEqual([]);
  });

  test('sets Vàng off with a sandal and gets away with the other', async ({
    page,
    browserName,
  }) => {
    const problems = watchProblems(page);
    await startWithTelemetry(page);
    const fingers = await createFingers(page, browserName);
    await expect(button(page, 'Ném dép, còn 2 chiếc')).toBeVisible();
    await sandalsAndVang(page, await touchMover(page, fingers));
    await expect(button(page, 'Ném dép, còn 2 chiếc')).toBeVisible();
    expect(problems).toEqual([]);
  });

  test('keeps the buttons of the saddle usable on a small phone held sideways', async ({
    page,
    browserName,
  }) => {
    await page.setViewportSize({ width: 568, height: 320 });
    await startWithTelemetry(page);
    const fingers = await createFingers(page, browserName);
    const mover = await touchMover(page, fingers);
    await walk(page, mover, [BICYCLE], (t) => t.prompt === 'mount');
    await mover.interact('Lên xe');
    await waitForTelemetry(page, 'riding', (t) => t.riding);
    const names = ['Chuông', 'Chạy', 'Xuống xe', 'Ném dép, còn 2 chiếc', 'Tạm dừng'];
    const boxes = await Promise.all(names.map((name) => button(page, name).boundingBox()));
    const stick = await page.getByRole('group', { name: 'Cần di chuyển' }).boundingBox();
    [...boxes, stick].forEach((box, index, all) => {
      if (!box) throw new Error(`Control ${String(index)} is not visible`);
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
      expect(Math.min(box.x, box.y)).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(568);
      expect(box.y + box.height).toBeLessThanOrEqual(320);
      for (const other of all.slice(index + 1)) {
        if (!other) continue;
        const apart =
          box.x + box.width <= other.x ||
          other.x + other.width <= box.x ||
          box.y + box.height <= other.y ||
          other.y + other.height <= box.y;
        expect(apart, `${String(index)} lies over another control`).toBe(true);
      }
    });
  });
});
