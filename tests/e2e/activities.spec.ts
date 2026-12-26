import { expect, test, type Page } from '@playwright/test';
import {
  createFingers,
  readTelemetry,
  reloadGame,
  startWithTelemetry,
  waitForTelemetry,
  watchProblems,
  type Telemetry,
} from './helpers';
import { button, centerOf, keyboardMover, touchMover, walk, walkUpTo, type Mover } from './movers';
import { SHORTCUT_RUN, type Spot } from './pursuitPath';

test.describe.configure({ timeout: 120_000 });

const SAVE_KEY = 'choc-cho.save';
/** The finger that taps what no mover knows; the movers use others. */
const FINGER = 4;

/** What a player has done who has finished every chapter but not pinned up the list. */
const BEFORE_THE_ENDING = [
  ...['met-friends', 'met-bac-tu', 'page-found', 'page-returned'],
  ...['shortcuts-told', 'shortcut-yard', 'shortcut-house', 'den-found'],
  ...['race-agreed', 'race-told'],
  ...['parcel-taken', 'parcel-delivered', 'ball-found', 'hat-steps', 'hat-urn', 'hat-tree'],
  ...['yard-calm', 'last-page-missing', 'clue-shop', 'clue-repair', 'clue-yard'],
  ...['page-fell', 'last-page-found', 'list-complete'],
];

/** The missions that such a player has been paid for. */
const STORY_MISSIONS = [
  ...['meet-friends', 'find-page', 'return-page', 'meet-bac-tu'],
  ...['plan', 'shortcuts', 'den', 'keepsakes', 'run'],
  ...['dare', 'follow-bong', 'race-told'],
  ...['parcel', 'deliver', 'hats', 'ball', 'yard-calm'],
  ...['missing', 'clues', 'last-page', 'reunion'],
].map((name) => `story-${name}`);

async function moverFor(page: Page, browserName: string, isMobile: boolean): Promise<Mover> {
  if (!isMobile) return keyboardMover(page);
  return touchMover(page, await createFingers(page, browserName));
}

const nextMarker = (t: Telemetry): Spot => ({
  x: Number(t['markers.nextX']),
  z: Number(t['markers.nextZ']),
});

test('the shortcuts are run on foot against the clock, and the record is kept', async ({
  page,
  browserName,
  isMobile,
}) => {
  const problems = watchProblems(page);
  await startWithTelemetry(page);
  const mover = await moverFor(page, browserName, isMobile);
  await walkUpTo(
    page,
    mover,
    [
      { x: 0, z: -4 },
      { x: -1.1, z: -20.9 },
    ],
    (t) => t.prompt === 'run',
  );
  await expect(page.locator('.prompt')).toHaveText(/Xuất phát: Chạy đường tắt$/i);
  await mover.interact('Xuất phát');
  const off = await waitForTelemetry(page, 'the run is on', (t) => t.encounter === 'run');
  expect(off).toMatchObject({ 'encounter.run': 'shortcut-run', 'markers.collected': 0 });
  await expect(page.getByText('Chạy đường tắt!')).toBeVisible();

  const done = await walk(page, mover, SHORTCUT_RUN, (t) => t.encounter !== 'run');
  expect(done['encounter.result']).toBe('run-complete');
  expect(Number(done['encounter.points'])).toBeGreaterThan(100);
  await expect(page.getByText('Về đích rồi!')).toBeVisible();
  await reloadGame(page);
  expect((await readTelemetry(page)).score).toBeGreaterThanOrEqual(
    Number(done['encounter.points']),
  );
  expect(problems).toEqual([]);
});

test('the bell is tried out along the dike road, on a bicycle that stands ready', async ({
  page,
  browserName,
  isMobile,
}) => {
  const problems = watchProblems(page);
  await startWithTelemetry(page);
  const mover = await moverFor(page, browserName, isMobile);
  await walkUpTo(page, mover, [{ x: 61.6, z: 4.6 }], (t) => t.prompt === 'run');
  await mover.interact('Xuất phát');
  const off = await waitForTelemetry(page, 'riding', (t) => t.riding && t.encounter === 'run');
  expect(off).toMatchObject({ 'encounter.run': 'bell-ride', 'markers.collected': 0 });

  // Nothing is collected by riding past: the bell has to be rung.
  for (const collected of [1, 2, 3]) {
    await walk(page, mover, nextMarker, (t) => t.prompt === 'bell');
    expect((await readTelemetry(page))['markers.collected']).toBe(collected - 1);
    await mover.interact('Chuông');
    await waitForTelemetry(
      page,
      `bell ${String(collected)}`,
      (t) => t['markers.collected'] === collected,
    );
  }
  await expect(page.getByText('Chuông 3/10')).toBeVisible();
  expect(problems).toEqual([]);
});

test('the list is pinned up in the evening, and a postcard ends the story but not the game', async ({
  page,
  browserName,
  isMobile,
}) => {
  const problems = watchProblems(page);
  await page.addInitScript(
    ([key, text]) => {
      if (window.localStorage.getItem(key) === null) window.localStorage.setItem(key, text);
    },
    [
      SAVE_KEY,
      JSON.stringify({
        version: 2,
        updatedAt: 0,
        progress: {
          discoveredCollectibleIds: ['kite', 'marbles', 'clay-pig'],
          discoveredPlaceIds: [],
          learnedLessonIds: ['walk', 'look', 'sprint', 'jump', 'greet', 'ride', 'throw'],
          completedMissionIds: ['first-steps', 'bike-and-sandals', ...STORY_MISSIONS],
          bestScores: { bong: 200, 'shortcut-run': 200 },
          unlockedCosmeticIds: [],
          wornCosmeticId: '',
          storyFlagIds: BEFORE_THE_ENDING,
        },
      }),
    ] as const,
  );
  await startWithTelemetry(page);
  expect(await readTelemetry(page)).toMatchObject({ 'story.hold': 1 });
  // The mission's line waits until the news that such a save brings along has been told.
  await expect(page.getByRole('region', { name: 'Nhiệm vụ' })).toContainText('Trước giờ loa xóm', {
    timeout: 30_000,
  });
  const mover = await moverFor(page, browserName, isMobile);
  await walkUpTo(
    page,
    mover,
    [
      { x: 0, z: -4 },
      { x: 1.6, z: -15 },
    ],
    (t) => t.prompt === 'talk' && t['prompt.target'] === 'bac-tu',
  );
  await mover.interact('Nói');
  const box = page.locator('.dialogue');
  for (const name of ['Bác Tư', 'Bác Tư', 'Tí', 'Na']) {
    await expect(box.locator('.dialogue__name')).toContainText(name);
    const line = (await readTelemetry(page)).dialogue;
    const next = box.getByRole('button', { name: /^(Tiếp|Xong)$/ });
    if (isMobile) {
      const fingers = await createFingers(page, browserName);
      await fingers.down(FINGER, await centerOf(next));
      await fingers.up(FINGER);
    } else await page.keyboard.press('KeyE');
    await waitForTelemetry(page, 'the next line', (t) => t.dialogue !== line);
  }

  const postcard = page.getByRole('region', { name: 'Xóm Quẹo, một chiều hè' });
  await expect(postcard).toBeVisible();
  await expect(postcard).toContainText('Bác Tư, Tí và Na');
  const [frame, view] = [await postcard.boundingBox(), page.viewportSize()];
  expect(frame?.x).toBeGreaterThanOrEqual(0);
  expect(frame?.y).toBeGreaterThanOrEqual(0);
  expect((frame?.x ?? 0) + (frame?.width ?? 0)).toBeLessThanOrEqual(view?.width ?? 0);
  expect((frame?.y ?? 0) + (frame?.height ?? 0)).toBeLessThanOrEqual(view?.height ?? 0);
  await expect(async () => {
    // A press that comes too soon after the last word does nothing; then it is pressed again.
    if (await postcard.isVisible()) await mover.interact('Đóng');
    await expect(postcard).toBeHidden({ timeout: 500 });
  }).toPass({ timeout: 8000 });

  // The village stays open: the player walks on, and the story is told as finished.
  const before = await readTelemetry(page);
  expect(String(before['progress.story'])).toContain('list-pinned');
  await walk(page, mover, [{ x: 0, z: -8 }], (t) => t.z > before.z + 3);
  await button(page, 'Tạm dừng').click();
  await button(page, 'Sổ tay').click();
  const story = page.getByRole('region', { name: 'Câu chuyện' });
  await expect(story.locator('.mission--completed')).toHaveCount(7);
  // The postcard is kept there.
  await expect(story.getByRole('heading', { name: 'Xóm Quẹo, một chiều hè' })).toBeVisible();
  expect(problems).toEqual([]);
});

test('the ferry takes one over the river, and has to be bailed out on the way', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The game is made for the keyboard (D-132)');
  // Waiting for the boat and crossing take a minute of the game, and more where a processor draws.
  test.setTimeout(240_000);
  const problems = watchProblems(page);
  await startWithTelemetry(page);
  const mover = keyboardMover(page);
  // The boat goes back and forth by itself: it is there, or one calls and waits for it.
  const landing = await walkUpTo(
    page,
    mover,
    [{ x: -80.4, z: 6.2 }],
    (t) => t.prompt === 'ferry' || t.prompt === 'call',
  );
  if (landing.prompt === 'call') await mover.interact('Gọi đò');
  await waitForTelemetry(page, 'the boat', (t) => t.prompt === 'ferry', 75_000);
  await expect(page.getByText('Đi đò sang cồn')).toBeVisible();
  await mover.interact('Đi đò');
  await waitForTelemetry(page, 'aboard', (t) => t.pastime === 'ferry');
  await expect(page.getByText('Đò ông Lái')).toBeVisible();

  await waitForTelemetry(page, 'a leak', (t) => t.prompt === 'bail', 20_000);
  await expect(page.getByRole('meter', { name: 'Nước trong đò' })).toBeVisible();
  const before = Number((await readTelemetry(page))['pastime.gauge']);
  for (let ladle = 0; ladle < 4; ladle += 1) {
    await mover.interact('Tát nước');
    await page.waitForTimeout(260);
  }
  expect(Number((await readTelemetry(page))['pastime.gauge'])).toBeLessThanOrEqual(before + 0.05);

  const ashore = await waitForTelemetry(page, 'ashore', (t) => t.pastime === '', 120_000);
  expect(ashore.x).toBeLessThan(-170);
  await expect(page.getByText('Xong nhiệm vụ: Sang sông')).toBeVisible();
  expect(problems).toEqual([]);
});

test('ô ăn quan is played under the banyan with whoever keeps the board', async ({
  page,
  browserName,
  isMobile,
}) => {
  const problems = watchProblems(page);
  await startWithTelemetry(page);
  const mover = await moverFor(page, browserName, isMobile);
  // Along the market road, through the market, and in at the gate of the communal house.
  const way: readonly Spot[] = [
    ...[
      { x: 0, z: 4 },
      { x: 39.2, z: 4 },
      { x: 43.2, z: 3.2 },
      { x: 45.6, z: -0.8 },
    ],
    ...[
      { x: 49.6, z: -1.6 },
      { x: 52.8, z: -5.6 },
      { x: 54.4, z: -8.8 },
      { x: 58.4, z: -8.8 },
    ],
    ...[
      { x: 62.4, z: -11.2 },
      { x: 62.4, z: -15.2 },
      { x: 64.4, z: -19.2 },
    ],
    ...[
      { x: 66.4, z: -22.6 },
      { x: 70.6, z: -21.7 },
    ],
  ];
  await walkUpTo(page, mover, way, (t) => t.prompt === 'sitDown');
  await mover.interact('Chơi ô ăn quan');
  await waitForTelemetry(page, 'one’s turn', (t) => t.prompt === 'sowLeft');
  await expect(page.locator('.banner')).toContainText('Mình 0 – 0 Bin');
  await mover.interact('Rải sang trái');
  await waitForTelemetry(page, 'stones fall', (t) => t['board.busy'] === true);
  // Whoever keeps the board thinks, and answers.
  const isMine = (t: Telemetry): boolean => t.prompt === 'sowLeft';
  const answered = await waitForTelemetry(page, 'an answer', isMine, 40_000);
  expect(String(answered['board.moves'])).toMatch(/^4\d$/);
  // The other key sows the other way.
  if (!isMobile) {
    await page.keyboard.press('KeyF');
    const sown = await waitForTelemetry(page, 'to the right', (t) => t['board.busy'] === true);
    expect(Number(String(sown['board.moves']).charAt(2)) % 2).toBe(1);
  }
  expect(problems).toEqual([]);
});

test('fish are sold at the landing, and a basket for the feast is bought next door', async ({
  page,
  browserName,
  isMobile,
}) => {
  const problems = watchProblems(page);
  // Somebody who has fished: a snakehead and a carp are in the creel.
  await page.addInitScript(
    ([key, text]) => {
      if (window.localStorage.getItem(key) === null) window.localStorage.setItem(key, text);
    },
    [
      SAVE_KEY,
      JSON.stringify({
        version: 3,
        updatedAt: 0,
        progress: {
          discoveredCollectibleIds: [],
          discoveredPlaceIds: [],
          learnedLessonIds: ['walk', 'look', 'sprint', 'jump', 'greet'],
          completedMissionIds: [],
          bestScores: {},
          unlockedCosmeticIds: [],
          wornCosmeticId: '',
          storyFlagIds: [],
          purse: { money: 0, fish: { loc: 1, chep: 1 }, giftId: '' },
        },
      }),
    ] as const,
  );
  await startWithTelemetry(page);
  const purse = page.locator('.purse-badge');
  await expect(purse).toHaveText(/^0\sđ.*2/);
  const mover = await moverFor(page, browserName, isMobile);
  await walkUpTo(
    page,
    mover,
    [
      { x: -40, z: 5.5 },
      { x: -65.2, z: 3.6 },
    ],
    (t) => t.prompt === 'sell',
  );
  await expect(page.locator('.prompt')).toHaveText(/Bán hết cá trong giỏ \(35\.000\sđ\)$/);
  await mover.interact('Bán cá');
  // It is weighed first, and paid for by hand.
  expect((await readTelemetry(page))['purse.money']).toBe(0);
  await waitForTelemetry(page, 'paid', (t) => t['purse.money'] === 35_000);
  await expect(purse).toHaveText(/^35\.000\sđ/);

  await walkUpTo(page, mover, [{ x: -69.4, z: 3 }], (t) => t.prompt === 'shop');
  await mover.interact('Xem quà');
  await waitForTelemetry(page, 'a basket is held up', (t) => t['pastime.line'] === 'sweets');
  // One after the other is shown, until there is one that they have the money for.
  await expect(async () => {
    if ((await readTelemetry(page)).prompt !== 'gift') {
      if (isMobile) await button(page, 'Giỏ khác').tap();
      else await mover.throwSandal();
    }
    await waitForTelemetry(page, 'one to be had', (t) => t.prompt === 'gift', 1500);
  }).toPass({ timeout: 12_000 });
  await expect(page.locator('.prompt')).toHaveText(/\(30\.000\sđ\)$/);
  await mover.interact('Mua quà');
  await waitForTelemetry(page, 'bought', (t) => t['purse.gift'] === 'flowers');
  await expect(purse).toHaveText(/^5\.000\sđ/);

  await reloadGame(page);
  expect(await readTelemetry(page)).toMatchObject({
    'purse.money': 5000,
    'purse.fish': 0,
    'purse.gift': 'flowers',
  });
  expect(problems).toEqual([]);
});
