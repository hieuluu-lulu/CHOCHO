import { expect, test, type Page } from '@playwright/test';
import { DAY_BEGINS } from '../../src/data/day';
import { LESSON_IDS } from '../../src/data/missions';
import {
  LOAD_TIMEOUT,
  expectPhase,
  readTelemetry,
  waitForTelemetry,
  watchProblems,
} from './helpers';
import { button, keyboardMover, walkUpTo } from './movers';
import type { Spot } from './pursuitPath';

test.describe.configure({ timeout: 120_000 });

const SAVE_KEY = 'choc-cho.save';
const NAME = 'Bống Bang';

/** Somebody who has met the friends, and comes back after nightfall. */
async function comeBackAtNight(page: Page): Promise<void> {
  await page.addInitScript(
    ([key, text]) => {
      if (window.localStorage.getItem(key) === null) window.localStorage.setItem(key, text);
    },
    [
      SAVE_KEY,
      JSON.stringify({
        version: 5,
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
          purse: { money: 0, fish: {}, giftId: '', jobs: {} },
          foundSecretIds: [],
          clock: { day: 1, time: DAY_BEGINS.night + 40 },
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
  await comeBackAtNight(page);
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
    expect.arrayContaining(['ti', 'na', 'bac-tu', 'mother']),
  );

  // Home, through the gate of the yard and in by the door. Mother lies in the hammock beside it.
  const mover = keyboardMover(page);
  const wayIn: readonly Spot[] = [
    { x: 0, z: -4.05 },
    { x: -4.6, z: -4.05 },
    { x: -6.4, z: -5.65 },
    { x: -9.3, z: -5.65 },
    { x: -8.7, z: -4.9 },
  ];
  const mother = await walkUpTo(
    page,
    mover,
    wayIn,
    (t) => t.x < -8 && t['prompt.target'] === 'mother',
  );
  expect(mother.y).toBeGreaterThan(0.1);
  await expect(page.getByText('Gọi Mẹ dậy')).toBeVisible();
  await mover.interact('Gọi dậy');
  const line = page.locator('.dialogue__line');
  await expect(line).toContainText(NAME);
  await page.keyboard.press('KeyQ');
  await waitForTelemetry(page, 'the end of the talk', (t) => t.dialogue === '');

  await walkUpTo(page, mover, [{ x: -11.1, z: -4.9 }], (t) => t.prompt === 'sleep');
  await mover.interact('Đi ngủ');
  await waitForTelemetry(page, 'in bed', (t) => t.pastime === 'sleep');
  await waitForTelemetry(page, 'morning', (t) => t['day.count'] === 2, 40_000);
  await waitForTelemetry(page, 'up again', (t) => t.pastime === '', 15_000);
  // The missions that such a save completes are announced first.
  await expect(page.getByText('Ò ó o o! Sáng rồi')).toBeVisible({ timeout: 40_000 });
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
