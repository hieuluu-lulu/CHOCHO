import { expect, test, type Page } from '@playwright/test';
import { DAY_BEGINS } from '../../src/data/day';
import { LESSON_IDS } from '../../src/data/missions';
import {
  LOAD_TIMEOUT,
  expectPhase,
  readTelemetry,
  waitForTelemetry,
  type Telemetry,
  watchProblems,
} from './helpers';
import { button, keyboardMover, walkUpTo } from './movers';
import type { Spot } from './pursuitPath';

test.describe.configure({ timeout: 120_000 });

const SAVE_KEY = 'choc-cho.save';
const NAME = 'Bống Bang';

/**
 * A save from before there were plots in the fields, on the second morning, with one bed that was
 * watered the day before.
 */
const GARDENER = {
  version: 6,
  clock: { day: 2, time: 60 },
  home: { ownedIds: [], placed: {} },
  garden: {
    beds: [null, null, null, null, null, { cropId: 'spinach', grown: 0, wateredOn: 1 }],
    produce: {},
  },
};

/** Somebody who has met the friends comes back, at an hour and with so much money. */
async function comeBack(
  page: Page,
  time: number,
  money = 0,
  { version, ...more }: { readonly version: number } = { version: 5 },
): Promise<void> {
  await page.addInitScript(
    ([key, text]) => {
      if (window.localStorage.getItem(key) === null) window.localStorage.setItem(key, text);
    },
    [
      SAVE_KEY,
      JSON.stringify({
        version,
        updatedAt: 0,
        progress: {
          discoveredCollectibleIds: [],
          discoveredPlaceIds: [],
          learnedLessonIds: LESSON_IDS,
          completedMissionIds: [],
          bestScores: {},
          unlockedCosmeticIds: [],
          wornCosmeticId: '',
          storyFlagIds: ['met-friends'],
          purse: { money, fish: {}, giftId: '', jobs: {} },
          foundSecretIds: [],
          clock: { day: 1, time },
          ...more,
        },
      }),
    ] as const,
  );
}

test('whoever plays is asked for a name, goes home at night, and sleeps until the morning', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The game is made for the keyboard (D-132)');
  const problems = watchProblems(page);
  await comeBack(page, DAY_BEGINS.night + 40);
  await page.goto('/?debug');
  await expectPhase(page, 'title', LOAD_TIMEOUT);
  await page.locator('.title__primary').click();
  // Nobody plays without a name; the keyboard is enough to give one.
  await expect(button(page, 'Vào xóm chơi')).toBeDisabled();
  await page.getByRole('textbox', { name: 'Tên của bạn' }).fill(NAME);
  await page.keyboard.press('Enter');
  await expectPhase(page, 'running');
  await expect(page.locator('#debug-panel')).toContainText('cameraDistance');

  // It is night: the badge says so, and nobody is out any more.
  const badge = page.locator('.time-badge');
  await expect(badge).toContainText('Đêm');
  await expect(badge).toContainText('Ngày 1');
  const [time, hint] = [await badge.boundingBox(), await page.locator('.kit').boundingBox()];
  expect((time?.y ?? 0) + (time?.height ?? 0)).toBeLessThanOrEqual(hint?.y ?? 0);
  const night = await readTelemetry(page);
  expect(String(night['story.asleep']).split(',')).toEqual(
    expect.arrayContaining(['ti', 'na', 'bac-tu', 'mother', 'father']),
  );

  // Home, through the gate of the yard, in by the door and through the kitchen: the parents' bed
  // is in the room behind it.
  const mover = keyboardMover(page);
  const wayIn: readonly Spot[] = [
    { x: 0, z: -4.05 },
    { x: -4.6, z: -4.05 },
    { x: -6.4, z: -5.65 },
    { x: -9.6, z: -5.65 },
    { x: -10.8, z: -7 },
    { x: -13.2, z: -8 },
    { x: -15.8, z: -7.6 },
    { x: -15.8, z: -4.8 },
  ];
  const mother = await walkUpTo(
    page,
    mover,
    wayIn,
    (t) => t.x < -14.5 && t['prompt.target'] === 'mother',
  );
  expect(mother.y).toBeGreaterThan(0.1);
  await expect(page.getByText('Gọi Mẹ dậy')).toBeVisible();
  await mover.interact('Gọi dậy');
  const line = page.locator('.dialogue__line');
  await expect(line).toContainText(NAME);
  await page.keyboard.press('KeyQ');
  await waitForTelemetry(page, 'the end of the talk', (t) => t.dialogue === '');

  // Back to the front room, straight through the middle of the kitchen door, and into one's own.
  const toBed: readonly Spot[] = [
    { x: -15.8, z: -7.6 },
    { x: -13.2, z: -8 },
    { x: -10.6, z: -7.6 },
    { x: -10.8, z: -6.4 },
    { x: -10.9, z: -4.7 },
    { x: -12.6, z: -4.2 },
    { x: -14.2, z: -4.7 },
  ];
  await walkUpTo(page, mover, toBed, (t) => t.prompt === 'sleep');
  await mover.interact('Đi ngủ');
  await waitForTelemetry(page, 'in bed', (t) => t.pastime === 'sleep');
  // Such a save completes some twenty missions; that it is morning is told before all of them.
  await expect(page.getByText('Ò ó o o! Sáng rồi')).toBeVisible({ timeout: 40_000 });
  await waitForTelemetry(page, 'morning', (t) => t['day.count'] === 2);
  await waitForTelemetry(page, 'up again', (t) => t.pastime === '', 15_000);
  await expect(badge).toContainText('Sáng');
  await expect(badge).toContainText('Ngày 2');
  expect((await readTelemetry(page))['story.asleep']).toBe('');

  // The next visit knows the name, and what day it is.
  await page.reload();
  await expectPhase(page, 'title', LOAD_TIMEOUT);
  await page.locator('.title__primary').click();
  await expectPhase(page, 'running');
  await expect(badge).toContainText('Ngày 2');
  await button(page, 'Tạm dừng').click();
  await button(page, 'Cài đặt').click();
  await expect(page.getByRole('textbox', { name: 'Tên' })).toHaveValue(NAME);
  expect(problems).toEqual([]);
});

test('whoever has earned some money furnishes the house, and finds it so the next time', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The game is made for the keyboard (D-132)');
  const problems = watchProblems(page);
  // A save from before there was anything to buy for the house.
  await comeBack(page, 60, 100_000);
  await page.goto('/?debug');
  await expectPhase(page, 'title', LOAD_TIMEOUT);
  await page.locator('.title__primary').click();
  await page.getByRole('textbox', { name: 'Tên của bạn' }).fill(NAME);
  await page.keyboard.press('Enter');
  await expectPhase(page, 'running');
  await expect(page.locator('#debug-panel')).toContainText('cameraDistance');
  const outside = await waitForTelemetry(page, 'the board', (t) => t['home.name'] === NAME);
  expect(outside['home.code']).toBe(0);
  // The compass has the way home on it, until one is there.
  await expect(page.locator('.compass')).toHaveAttribute('aria-label', /Nhà mình ở phía trước/);

  // In at the door, and over to the low cupboard by the wall.
  const mover = keyboardMover(page);
  const wayIn: readonly Spot[] = [
    { x: 0, z: -4.05 },
    { x: -4.6, z: -4.05 },
    { x: -6.4, z: -5.65 },
    { x: -9.6, z: -5.65 },
    { x: -10.8, z: -7 },
    { x: -10.8, z: -8 },
  ];
  const isAtCupboard = (t: Telemetry): boolean =>
    t.prompt === 'furnish' && t['prompt.target'] === 'sideboard';
  await walkUpTo(page, mover, wayIn, isAtCupboard);
  await expect(page.getByText('Trang trí nóc tủ thấp')).toBeVisible();
  await expect(page.locator('.compass')).not.toHaveAttribute('aria-label', /Nhà mình/);
  await mover.interact('Trang trí');
  await waitForTelemetry(page, 'a fan held up', (t) => t['pastime.line'] === 'fan');
  await expect(page.getByText('Quạt con cóc, nhỏ mà mát cả góc nhà.')).toBeVisible();
  await expect(page.getByText('Mua món này')).toBeVisible();
  // It is not theirs yet: the money is, and the next visit would not find it.
  expect((await readTelemetry(page))['home.code']).toBe(0);
  await page.keyboard.press('KeyF');
  const bought = await waitForTelemetry(page, 'the fan bought', (t) => t['home.code'] !== 0);
  expect(bought['purse.money']).toBe(30_000);
  expect(bought.sandals).toBe(2);
  await expect(page.getByText('Mua rồi! Từ giờ món này là của nhà mình.')).toBeVisible();
  await expect(page.locator('.purse-badge')).toContainText('30.000');

  await page.reload();
  await expectPhase(page, 'title', LOAD_TIMEOUT);
  await page.locator('.title__primary').click();
  await expectPhase(page, 'running');
  await expect(page.locator('#debug-panel')).toContainText('cameraDistance');
  const next = await readTelemetry(page);
  expect([next['home.code'], next['home.shown'], next['purse.money']]).toEqual([
    bought['home.code'],
    bought['home.code'],
    30_000,
  ]);
  expect(problems).toEqual([]);
});

test('whoever watered a bed picks it the next morning, and sows and waters it again', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The game is made for the keyboard (D-132)');
  const problems = watchProblems(page);
  await comeBack(page, 60, 10_000, GARDENER);
  await page.goto('/?debug');
  await expectPhase(page, 'title', LOAD_TIMEOUT);
  await page.locator('.title__primary').click();
  await page.getByRole('textbox', { name: 'Tên của bạn' }).fill(NAME);
  await page.keyboard.press('Enter');
  await expectPhase(page, 'running');
  await expect(page.locator('#debug-panel')).toContainText('cameraDistance');

  // Through the gate, and to the bed nearest the way in.
  const mover = keyboardMover(page);
  const wayIn: readonly Spot[] = [
    { x: 0, z: -4.05 },
    { x: -4.6, z: -4.05 },
    { x: -5.9, z: -7.05 },
  ];
  await walkUpTo(page, mover, wayIn, (t) => t.prompt === 'harvest');
  await expect(page.getByText('Hái rau muống')).toBeVisible();
  await mover.interact('Hái');
  await waitForTelemetry(page, 'picked', (t) => t['garden.produce'] === 1);
  await expect(page.locator('.purse-badge')).toContainText('1');

  await waitForTelemetry(page, 'a bare bed', (t) => t.prompt === 'seeds');
  await mover.interact('Hạt giống');
  await waitForTelemetry(page, 'seed held up', (t) => t['pastime.line'] === 'spinach');
  await mover.interact('Hạt khác');
  await waitForTelemetry(page, 'another seed', (t) => t['pastime.line'] === 'tomato');
  await expect(page.getByText('Gieo hạt này')).toBeVisible();
  await page.keyboard.press('KeyF');
  const sown = await waitForTelemetry(page, 'sown', (t) => t.prompt === 'water');
  expect([sown['purse.money'], sown.sandals]).toEqual([6_000, 2]);
  await mover.interact('Tưới');
  await expect(page.getByText('Tưới rồi. Mai cây lớn thêm, nhớ tưới tiếp nhé.')).toBeVisible();
  const watered = await waitForTelemetry(
    page,
    'a bed dark with water',
    (t) => t['garden.code'] !== sown['garden.code'],
  );

  await page.reload();
  await expectPhase(page, 'title', LOAD_TIMEOUT);
  await page.locator('.title__primary').click();
  await expectPhase(page, 'running');
  await expect(page.locator('#debug-panel')).toContainText('cameraDistance');
  const next = await readTelemetry(page);
  expect([next['garden.code'], next['garden.shown'], next['garden.produce']]).toEqual([
    watered['garden.code'],
    watered['garden.code'],
    1,
  ]);
  expect(problems).toEqual([]);
});

test('whoever takes in a puppy gives it a name, feeds it, and has it with them from then on', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The game is made for the keyboard (D-132)');
  const problems = watchProblems(page);
  // A save from before there was a puppy to be had.
  await comeBack(page, 60);
  await page.goto('/?debug');
  await expectPhase(page, 'title', LOAD_TIMEOUT);
  await page.locator('.title__primary').click();
  await page.getByRole('textbox', { name: 'Tên của bạn' }).fill(NAME);
  await page.keyboard.press('Enter');
  await expectPhase(page, 'running');
  await expect(page.locator('#debug-panel')).toContainText('cameraDistance');

  // Through the gate, and to the basket before the house.
  const mover = keyboardMover(page);
  const wayIn: readonly Spot[] = [
    { x: 0, z: -4.05 },
    { x: -3.6, z: -4.05 },
    { x: -5.0, z: -2.9 },
  ];
  await walkUpTo(page, mover, wayIn, (t) => t.prompt === 'seePuppies');
  await expect(page.getByText('Bốn bé chó con nằm trong rổ.', { exact: false })).toBeVisible();
  await mover.interact('Xem chó con');
  await waitForTelemetry(page, 'the first one', (t) => t['pastime.line'] === 'golden');
  await mover.interact('Bé khác');
  await waitForTelemetry(page, 'the next one', (t) => t['pastime.line'] === 'inky');
  await page.keyboard.press('KeyF');
  await waitForTelemetry(page, 'a name', (t) => t.prompt === 'nextName');
  await expect(page.getByText('“Đậu!”', { exact: false })).toBeVisible();
  await page.keyboard.press('KeyF');
  const taken = await waitForTelemetry(page, 'taken in', (t) => t['puppy.name'] === 'Đậu');
  expect([taken['puppy.hungry'], taken.sandals]).toEqual([true, 2]);

  await walkUpTo(page, mover, [{ x: -5.3, z: -3.7 }], (t) => t.prompt === 'feed');
  await expect(page.getByText('Cho Đậu ăn')).toBeVisible();
  await mover.interact('Cho ăn');
  await waitForTelemetry(page, 'fed', (t) => t['puppy.hungry'] === false);
  await waitForTelemetry(page, 'at its bowl', (t) => t['puppy.doing'] === 'eats', 15_000);

  // The next time it sits beside them before they have done a thing.
  await page.reload();
  await expectPhase(page, 'title', LOAD_TIMEOUT);
  await page.locator('.title__primary').click();
  await expectPhase(page, 'running');
  await expect(page.locator('#debug-panel')).toContainText('cameraDistance');
  const next = await readTelemetry(page);
  expect([next['puppy.name'], next['puppy.hungry']]).toEqual(['Đậu', false]);
  const away = Math.hypot(Number(next['puppy.x']) - next.x, Number(next['puppy.z']) - next.z);
  expect(away).toBeLessThan(1.5);
  await expect(page.getByText('Chơi với Đậu')).toBeVisible();

  // It can be called something else at any time, and keeps that name as well.
  await button(page, 'Tạm dừng').click();
  await button(page, 'Sổ tay').click();
  await button(page, 'Đổi tên').click();
  await page.getByRole('textbox', { name: 'Tên mới của bé' }).fill('Bánh Bao');
  await button(page, 'Gọi vậy nha').click();
  await expect(page.locator('.puppy-card')).toContainText('Bánh Bao');
  await page.reload();
  await expectPhase(page, 'title', LOAD_TIMEOUT);
  await page.locator('.title__primary').click();
  await expectPhase(page, 'running');
  await expect(page.getByText('Chơi với Bánh Bao')).toBeVisible();
  expect(problems).toEqual([]);
});
