import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  createFingers,
  readTelemetry,
  startWithTelemetry,
  waitForTelemetry,
  watchProblems,
  type Fingers,
  type Telemetry,
} from './helpers';
import { directionTo, ROUND_WITH_MUC, WAY_REACH, WAY_TO_MUC, type Spot } from './pursuitPath';

// Each of these plays a whole game: up the lane, a chase or a round of the hamlet, and its result.
test.describe.configure({ timeout: 120_000 });
const PATIENCE = 30_000;

/** Vàng's yard opens onto the main lane here. */
const VANG_GATE = -13.8;
/** South of this line the player is out of the village and safe. */
const SAFE_LINE = 0.6;
const BOARD_TITLE = 'Bảng tin Xóm Nhỏ';
const THUMB = 1;
const ACTION = 3;

const button = (page: Page, name: string): Locator =>
  page.getByRole('button', { name, exact: true });
/** What interacting would do here; on a desktop it starts with the key for it. */
const prompt = (page: Page): Locator => page.locator('.prompt');
/** The score badge while it stands at these points: its sentence is for screen readers. */
const score = (page: Page, points: number): Locator =>
  page
    .locator('.score-badge')
    .filter({ has: page.getByText(`Điểm: ${String(points)}`, { exact: true }) });
/** A third finger, for dragging the notice. */
const SCROLL = 5;

interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/**
 * The open notice can be read to its last line, by scrolling if it has to, and neither a control
 * nor another panel lies over it.
 */
async function expectReadable(board: Locator): Promise<void> {
  const layout = await board.evaluate((card) => {
    const boxOf = (element: Element): Box => {
      const { left, top, right, bottom } = element.getBoundingClientRect();
      return { left, top, right, bottom };
    };
    const own = boxOf(card);
    const middle = document.elementFromPoint(
      (own.left + own.right) / 2,
      (own.top + own.bottom) / 2,
    );
    card.scrollTop = card.scrollHeight;
    const last = card.querySelector('li:last-child');
    const end = last ? boxOf(last) : null;
    card.scrollTop = 0;
    const others = '.joystick, .touch-button, .pause-button, .score-badge, .prompt';
    return {
      own,
      end,
      takesPointers: middle !== null && card.contains(middle),
      others: [...document.querySelectorAll(others)].map(boxOf),
      width: window.innerWidth,
      height: window.innerHeight,
    };
  });
  const { own, end } = layout;
  expect(layout.takesPointers).toBe(true);
  expect(Math.min(own.left, own.top)).toBeGreaterThanOrEqual(0);
  expect(own.right).toBeLessThanOrEqual(layout.width);
  expect(own.bottom).toBeLessThanOrEqual(layout.height);
  // Scrolled to its end, the last line is inside the sheet.
  expect(end).not.toBeNull();
  expect(end?.top ?? -1).toBeGreaterThanOrEqual(own.top);
  expect(end?.bottom ?? Infinity).toBeLessThanOrEqual(own.bottom);
  expect(layout.others.length).toBeGreaterThanOrEqual(3);
  for (const other of layout.others) {
    const apart =
      other.right <= own.left ||
      own.right <= other.left ||
      other.bottom <= own.top ||
      own.bottom <= other.top;
    expect(apart, `a control at ${JSON.stringify(other)} lies over the notice`).toBe(true);
  }
}

async function centerOf(locator: Locator): Promise<{ x: number; y: number }> {
  const box = await locator.boundingBox();
  if (!box) throw new Error('Element is not visible');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Something that moves the player in one of the directions of the map; north is negative z. */
interface Mover {
  /** Sets the direction to move in; `{ x: 0, z: 0 }` stands still. */
  head(direction: Spot): Promise<void>;
  /** Presses "interact". */
  interact(label: string): Promise<void>;
}

/** W, A, S and D with the camera looking north, as it does after the start. Always at a sprint. */
function keyboardMover(page: Page): Mover {
  const held = new Set<string>();
  const set = async (key: string, down: boolean): Promise<void> => {
    if (down === held.has(key)) return;
    if (down) {
      held.add(key);
      await page.keyboard.down(key);
    } else {
      held.delete(key);
      await page.keyboard.up(key);
    }
  };
  return {
    async head({ x, z }) {
      await set('ShiftLeft', x !== 0 || z !== 0);
      await set('KeyW', z < 0);
      await set('KeyS', z > 0);
      await set('KeyA', x < 0);
      await set('KeyD', x > 0);
    },
    async interact() {
      await page.keyboard.press('KeyE');
    },
  };
}

/** The joystick, with sprint switched on, and the interact button. */
async function touchMover(page: Page, fingers: Fingers): Promise<Mover> {
  const stick = await centerOf(page.getByRole('group', { name: 'Cần di chuyển' }));
  await fingers.down(ACTION, await centerOf(button(page, 'Chạy')));
  await fingers.up(ACTION);
  await expect(button(page, 'Chạy')).toHaveAttribute('aria-pressed', 'true');
  let down = false;
  let heading = { x: 0, z: 0 };
  return {
    async head({ x, z }) {
      // The thumb stays where it is while the direction does: every move costs a round trip.
      if (x === heading.x && z === heading.z) return;
      heading = { x, z };
      if (x === 0 && z === 0) {
        if (down) await fingers.up(THUMB);
        down = false;
        return;
      }
      if (!down) await fingers.down(THUMB, stick);
      down = true;
      const length = Math.hypot(x, z);
      await fingers.move(THUMB, { x: stick.x + (x / length) * 48, y: stick.y + (z / length) * 48 });
    },
    async interact(label) {
      await fingers.down(ACTION, await centerOf(button(page, label)));
      await fingers.up(ACTION);
    },
  };
}

/**
 * Walks from spot to spot, deciding the direction anew from the live position about ten times a
 * second, until the last spot is reached or `done` says so. Returns the live values at the end.
 */
async function walk(
  page: Page,
  mover: Mover,
  way: readonly Spot[] | ((telemetry: Telemetry) => Spot),
  done: (telemetry: Telemetry) => boolean,
  timeout = 60_000,
): Promise<Telemetry> {
  const spots = typeof way === 'function' ? null : [...way];
  const deadline = Date.now() + timeout;
  let telemetry = await readTelemetry(page);
  while (!done(telemetry)) {
    if (Date.now() > deadline) throw new Error(`Still on the way at ${JSON.stringify(telemetry)}`);
    while (
      spots?.[0] &&
      Math.hypot(spots[0].x - telemetry.x, spots[0].z - telemetry.z) <= WAY_REACH
    )
      spots.shift();
    const next = spots ? spots[0] : (way as (telemetry: Telemetry) => Spot)(telemetry);
    if (!next) break;
    await mover.head(directionTo(telemetry, next));
    await page.waitForTimeout(60);
    telemetry = await readTelemetry(page);
  }
  await mover.head({ x: 0, z: 0 });
  return telemetry;
}

/** Reads the board by the gate, puts it away, and walks off with it open. */
async function readTheBoard(page: Page, mover: Mover, labels: { read: string; close: string }) {
  await walk(page, mover, [{ x: -4.1, z: 1.4 }], (t) => t.prompt === 'read');
  await expect(prompt(page)).toHaveText(/Đọc bảng tin$/);
  await mover.interact(labels.read);
  const board = page.getByRole('region', { name: BOARD_TITLE });
  await expect(board).toBeVisible();
  await expect(board.getByRole('listitem')).toHaveCount(5);
  await expect(prompt(page)).toHaveText(/Đóng bảng tin$/);
  await expectReadable(board);
  // Reading is not waving.
  expect((await readTelemetry(page)).waving).toBe(false);

  await mover.interact(labels.close);
  await expect(board).toBeHidden();
  await mover.interact(labels.read);
  await expect(board).toBeVisible();
  await waitForTelemetry(page, 'the board is open', (t) => t.notice !== '');
  // Walking away closes it too.
  await walk(page, mover, [{ x: 0, z: 6.5 }], (t) => t.notice === '');
  await expect(board).toBeHidden();
  await expect(prompt(page)).toBeHidden();
}

/** Teases Vàng from the lane and runs back out through the gate. */
async function teaseAndEscape(page: Page, mover: Mover, label: string): Promise<void> {
  await expect(score(page, 0)).toBeVisible();
  // Up the lane to just short of the opening of Vàng's yard, where it sees whoever stands there.
  await walk(
    page,
    mover,
    [
      { x: 0, z: -3 },
      { x: 0, z: VANG_GATE + 0.8 },
    ],
    (t) => t.z < VANG_GATE + 1,
  );
  // The prompt is there while the dog sees the player; a press in a moment when it does not is
  // a wave, so the press is repeated until the dog has taken the bait.
  await expect(async () => {
    await waitForTelemetry(page, 'Vàng can be teased', (t) => t.prompt === 'tease', 10_000);
    await expect(prompt(page)).toHaveText(/Chọc Vàng$/, { timeout: 2000 });
    await mover.interact(label);
    // It barks first: that is the warning, and the head start.
    await expect(page.getByText('Vàng đang gầm gừ…')).toBeVisible({ timeout: 2000 });
    // Then it comes, although the player kept away.
    await waitForTelemetry(page, 'the chase', (t) => t.encounter === 'escape', 4000);
  }).toPass({ timeout: 60_000 });
  // The HUD says so, with the time the dog will keep it up.
  await expect(page.getByText('Vàng đuổi kìa! Chạy đi!')).toBeVisible();
  await expect(page.getByText(/^Còn \d+ giây$/)).toBeVisible();

  const safe = await walk(
    page,
    mover,
    [
      { x: 0, z: -3 },
      { x: 0, z: 3 },
    ],
    (t) => t['encounter.result'] !== '',
  );
  expect(safe['encounter.result']).toBe('escaped-safe');
  expect(safe.z).toBeGreaterThan(SAFE_LINE);
  expect(safe.score).toBe(100);
  await expect(page.getByText('An toàn rồi!')).toBeVisible();
  await expect(page.getByText('+100 điểm')).toBeVisible();
  await expect(page.getByText('Vàng đuổi kìa! Chạy đi!')).toBeHidden();
  await expect(score(page, 100)).toBeVisible();
  // The dog lets go at the gate.
  await waitForTelemetry(
    page,
    'Vàng goes home',
    (t) => ['RETURN_HOME', 'IDLE', 'WANDER'].includes(String(t['vang.state'])),
    PATIENCE,
  );
  // The result leaves the screen by itself; the score stays.
  await expect(page.getByText('An toàn rồi!')).toBeHidden({ timeout: 10_000 });
  await expect(score(page, 100)).toBeVisible();
}

/** Makes Mực bolt and follows it along its paw prints, all the way round. */
async function followMuc(page: Page, mover: Mover): Promise<void> {
  const bolted = (t: Telemetry): boolean => t.encounter === 'pursuit';
  await walk(page, mover, WAY_TO_MUC, bolted);
  await walk(
    page,
    mover,
    (t) => ({ x: Number(t['muc.x']), z: Number(t['muc.z']) }),
    bolted,
    PATIENCE,
  );
  await expect(page.getByText('Đuổi theo Mực!')).toBeVisible();
  await expect(page.getByText(/^Dấu chân \d\/8$/)).toBeVisible();

  const end = await walk(page, mover, ROUND_WITH_MUC, (t) => t['encounter.result'] !== '');
  expect(end['encounter.result']).toBe('pursuit-complete');
  expect(end.score).toBe(150);
  await expect(page.getByText('Theo kịp Mực rồi!')).toBeVisible();
  await expect(page.getByText('+150 điểm')).toBeVisible();
  await expect(score(page, 150)).toBeVisible();
  await expect(page.getByText('Đuổi theo Mực!')).toBeHidden();
  // Mực has stopped running.
  expect(['COOLDOWN', 'RETURN_HOME', 'IDLE', 'WANDER']).toContain(
    (await readTelemetry(page))['muc.state'],
  );
}

test.describe('with the keyboard', () => {
  test.skip(({ isMobile }) => isMobile, 'keyboard');

  test('reads the notice board by the gate', async ({ page }) => {
    const problems = watchProblems(page);
    await startWithTelemetry(page);
    await readTheBoard(page, keyboardMover(page), { read: 'E', close: 'E' });
    expect(problems).toEqual([]);
  });

  test('teases Vàng, is warned, runs out through the gate and scores', async ({ page }) => {
    const problems = watchProblems(page);
    await startWithTelemetry(page);
    await teaseAndEscape(page, keyboardMover(page), 'E');
    expect(problems).toEqual([]);
  });

  test('is caught by Vàng in its yard: a fright, a result and no points', async ({ page }) => {
    const problems = watchProblems(page);
    await startWithTelemetry(page);
    const mover = keyboardMover(page);
    await walk(
      page,
      mover,
      [
        { x: 0, z: -3 },
        { x: -0.4, z: VANG_GATE },
        { x: -4.2, z: VANG_GATE },
      ],
      // This close the chase is over almost as soon as it starts.
      (t) => t.encounter === 'escape' || t['encounter.result'] === 'caught',
    );
    const caught = await waitForTelemetry(
      page,
      'caught',
      (t) => t['encounter.result'] === 'caught',
      PATIENCE,
    );
    expect(caught.score).toBe(0);
    await expect(page.getByText('Bị Vàng tóm rồi!')).toBeVisible();
    await expect(page.getByText('Vàng đuổi kìa! Chạy đi!')).toBeHidden();
    await expect(score(page, 0)).toBeVisible();
    // Nothing touched: the dog stands off and pants.
    expect(Number(caught['vang.distance'])).toBeGreaterThan(0.6);

    // Going back to the spawn afterwards is no second result.
    await expect(page.getByText('Bị Vàng tóm rồi!')).toBeHidden({ timeout: 10_000 });
    await page.keyboard.press('KeyR');
    await waitForTelemetry(page, 'respawned', ({ z }) => z === 5.5);
    expect((await readTelemetry(page))['encounter.result']).toBe('');
    expect(problems).toEqual([]);
  });

  test('follows Mực round the hamlet along its paw prints and scores', async ({ page }) => {
    const problems = watchProblems(page);
    await startWithTelemetry(page);
    await followMuc(page, keyboardMover(page));
    expect(problems).toEqual([]);
  });
});

test.describe('with touch', () => {
  test.skip(({ isMobile }) => !isMobile, 'touch');

  test('reads the notice board with the button that says so', async ({ page, browserName }) => {
    const problems = watchProblems(page);
    await startWithTelemetry(page);
    const fingers = await createFingers(page, browserName);
    // Away from everything the button waves; in front of the board it reads.
    await expect(button(page, 'Chào')).toBeVisible();
    await readTheBoard(page, await touchMover(page, fingers), { read: 'Đọc', close: 'Đóng' });
    await expect(button(page, 'Chào')).toBeVisible();
    expect(problems).toEqual([]);
  });

  for (const viewport of [
    { width: 568, height: 320 },
    { width: 320, height: 560 },
  ]) {
    const size = `${String(viewport.width)}×${String(viewport.height)}`;
    test(`shows the whole notice on a small phone, ${size}`, async ({ page, browserName }) => {
      await page.setViewportSize(viewport);
      await startWithTelemetry(page);
      const fingers = await createFingers(page, browserName);
      const mover = await touchMover(page, fingers);
      await walk(page, mover, [{ x: -4.1, z: 1.4 }], (t) => t.prompt === 'read');
      await mover.interact('Đọc');
      const board = page.getByRole('region', { name: BOARD_TITLE });
      await expect(board).toBeVisible();
      await expectReadable(board);

      // Where the text is longer than the sheet, a finger scrolls it. Only Chromium is sent real
      // touches here; the synthetic ones of the other browsers do not scroll anything.
      const overflows = await board.evaluate((card) => card.scrollHeight > card.clientHeight + 1);
      if (overflows && browserName === 'chromium') {
        const middle = await centerOf(board);
        await fingers.down(SCROLL, middle);
        await fingers.move(SCROLL, { x: middle.x, y: middle.y - 90 });
        await fingers.up(SCROLL);
        await expect.poll(() => board.evaluate((card) => card.scrollTop)).toBeGreaterThan(20);
      }
      await mover.interact('Đóng');
      await expect(board).toBeHidden();
    });
  }

  test('teases Vàng with the button, runs out through the gate and scores', async ({
    page,
    browserName,
  }) => {
    const problems = watchProblems(page);
    await startWithTelemetry(page);
    const fingers = await createFingers(page, browserName);
    await teaseAndEscape(page, await touchMover(page, fingers), 'Chọc');
    expect(problems).toEqual([]);
  });

  test('follows Mực round the hamlet with the joystick and scores', async ({
    page,
    browserName,
  }) => {
    const problems = watchProblems(page);
    await startWithTelemetry(page);
    const fingers = await createFingers(page, browserName);
    await followMuc(page, await touchMover(page, fingers));
    expect(problems).toEqual([]);
  });
});
