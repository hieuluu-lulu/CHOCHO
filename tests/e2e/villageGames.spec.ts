import { expect, test, type Page } from '@playwright/test';
import {
  createFingers,
  readTelemetry,
  startWithTelemetry,
  waitForTelemetry,
  watchProblems,
} from './helpers';
import { button, keyboardMover, touchMover, walkUpTo, type Mover } from './movers';

test.describe.configure({ timeout: 120_000 });

/** From the gate of the hamlet along the road, to the corner of the garden. */
const WAY_TO_THE_GARDEN = [
  { x: -20, z: 4.4 },
  { x: -34, z: 4 },
];
/** The same road, and in through the gate of the communal house. */
const WAY_TO_THE_YARD = [
  { x: -24, z: 4.6 },
  { x: -24, z: 15.6 },
  { x: -19, z: 15.8 },
];

const roster = (page: Page, role: string) =>
  page.locator('.game-panel__one').filter({ has: page.locator(`.game-panel__role--${role}`) });

/** Starts the game; how one gets about in it, and how one presses a key or its button. */
async function begin(
  page: Page,
  browserName: string,
  isMobile: boolean,
): Promise<{ mover: Mover; press: (key: string, name: string) => Promise<void> }> {
  await startWithTelemetry(page);
  const mover = isMobile
    ? await touchMover(page, await createFingers(page, browserName))
    : keyboardMover(page);
  const press = async (key: string, name: string): Promise<void> => {
    if (isMobile) await button(page, name).tap();
    else await page.keyboard.press(key);
  };
  return { mover, press };
}

test('something ripe is carried out of the garden while bà Tám nods off', async ({
  page,
  browserName,
  isMobile,
}) => {
  const problems = watchProblems(page);
  const { mover, press } = await begin(page, browserName, isMobile);
  await walkUpTo(page, mover, WAY_TO_THE_GARDEN, (t) => t.prompt === 'callRaid');
  await press('KeyE', 'Rủ hái trộm');
  await expect(roster(page, 'picks')).toHaveCount(4);
  await expect(roster(page, 'guards')).toHaveCount(1);
  await waitForTelemetry(page, 'she nods off', (t) => t['raid.phase'] === 'raid', 20_000);

  // In by the gap in the fence, on tiptoe to the first bed, and out again with both arms full.
  const way = [
    { x: -32.6, z: 0.3 },
    { x: -29.2, z: 0.2 },
  ];
  await walkUpTo(page, mover, way, (t) => t.prompt === 'snatch');
  await press('KeyE', 'Nhổ');
  await waitForTelemetry(page, 'it is in their arms', (t) => t['raid.load'] === 1);
  const before = Number((await readTelemetry(page))['raid.basket']);
  await walkUpTo(
    page,
    mover,
    [
      { x: -32.6, z: 0.3 },
      { x: -33.4, z: 4.4 },
    ],
    (t) => t['raid.load'] === 0,
  );
  expect(Number((await readTelemetry(page))['raid.basket'])).toBeGreaterThan(before);
  expect(problems).toEqual([]);
});

test('kéo co is played before the communal house, and is lost without pulling', async ({
  page,
  browserName,
  isMobile,
}) => {
  const problems = watchProblems(page);
  const { mover, press } = await begin(page, browserName, isMobile);
  await walkUpTo(page, mover, WAY_TO_THE_YARD, (t) => t.prompt === 'callTug');
  await press('KeyE', 'Rủ kéo co');
  await expect(roster(page, 'pulls')).toHaveCount(6);
  const gauge = page.locator('.rope-gauge');
  await expect(gauge).toBeVisible({ timeout: 10_000 });
  await press('KeyE', 'Kéo!');
  await waitForTelemetry(page, 'the pull counts', (t) => Number(t['tug.effort']) > 0);
  // The others pull on.
  await waitForTelemetry(page, 'the round is over', (t) => t['tug.phase'] === 'gather', 50_000);
  await expect(gauge).toHaveCount(0);
  await press('KeyF', 'Nghỉ kéo');
  await expect(page.locator('.game-panel')).toHaveCount(0);
  expect(problems).toEqual([]);
});
