import { expect, test, type Page } from '@playwright/test';
import { STORY_FLAGS } from '../../src/data/storyFlags';
import {
  createFingers,
  readTelemetry,
  reloadGame,
  startWithTelemetry,
  waitForTelemetry,
  watchProblems,
} from './helpers';
import { button, centerOf, keyboardMover, touchMover, walk, type Mover } from './movers';
import type { Spot } from './pursuitPath';

test.describe.configure({ timeout: 90_000 });

const SAVE_KEY = 'choc-cho.save';
/** The finger that taps; the thumb on the joystick is another. */
const FINGER = 3;
/** In through the gate and up the east side of the main lane, to the friends by the shop. */
const WAY_TO_THE_FRIENDS: readonly Spot[] = [
  { x: 0, z: -4 },
  { x: 1.9, z: -12 },
  { x: 1.9, z: -19.6 },
];

type TalkButton = 'Tiếp' | 'Xong' | 'Bỏ qua';

interface Player {
  readonly mover: Mover;
  /** "Next" and "skip": by key where there is a keyboard, on a phone by the box's own buttons. */
  readonly press: (name: TalkButton) => Promise<void>;
}

async function playerFor(page: Page, browserName: string, isMobile: boolean): Promise<Player> {
  if (!isMobile) {
    return {
      mover: keyboardMover(page),
      press: async (name) => {
        await expect(button(page, name)).toBeVisible();
        await page.keyboard.press(name === 'Bỏ qua' ? 'KeyQ' : 'KeyE');
      },
    };
  }
  const fingers = await createFingers(page, browserName);
  return {
    mover: await touchMover(page, fingers),
    press: async (name) => {
      await expect(button(page, name)).toBeVisible();
      await fingers.down(FINGER, await centerOf(button(page, name)));
      await fingers.up(FINGER);
    },
  };
}

/** Walks up to Tí and Na and waits until one of them can be spoken to. */
async function meetTheFriends(page: Page, mover: Mover): Promise<void> {
  await walk(page, mover, WAY_TO_THE_FRIENDS, (t) => t.prompt === 'talk' && t.z < -19);
  await waitForTelemetry(page, 'a friend to talk to', (t) => t.prompt === 'talk');
}

test('the friends tell of the list, a talk can be skipped, and the story survives a reload', async ({
  page,
  browserName,
  isMobile,
}) => {
  const problems = watchProblems(page);
  await startWithTelemetry(page);
  expect(await readTelemetry(page)).toMatchObject({ dialogue: '', 'story.things': '' });
  const { mover, press } = await playerFor(page, browserName, isMobile);
  await meetTheFriends(page, mover);

  await mover.interact('Nói');
  const box = page.locator('.dialogue');
  await expect(box).toBeVisible();
  await expect(box.locator('.dialogue__name')).toContainText('Tí');
  await expect(box.locator('.dialogue__line')).toContainText('Xóm Mình Có Gì Vui?');
  // The whole box is on the screen, on the smallest phone as well, and nothing lies over it.
  const [frame, view] = [await box.boundingBox(), page.viewportSize()];
  expect(frame?.x).toBeGreaterThanOrEqual(0);
  expect((frame?.x ?? 0) + (frame?.width ?? 0)).toBeLessThanOrEqual(view?.width ?? 0);
  expect((frame?.y ?? 0) + (frame?.height ?? 0)).toBeLessThanOrEqual(view?.height ?? 0);
  // The game's own controls make way for the talk's, and come back after it.
  const joystick = page.getByRole('group', { name: 'Cần di chuyển' });
  if (isMobile) await expect(joystick).toBeHidden();

  // Whoever listens stands still, whatever they press: first they come to a stop.
  const listening = await waitForTelemetry(
    page,
    'the listener stands',
    (t) => t.dialogue === 'intro-1' && t.speed === 0,
  );
  await mover.head({ x: 0, z: 1 });
  await page.waitForTimeout(400);
  await mover.head({ x: 0, z: 0 });
  const still = await readTelemetry(page);
  expect([still.x, still.z, still.dialogue]).toEqual([listening.x, listening.z, 'intro-1']);

  await press('Tiếp');
  await expect(box.locator('.dialogue__name')).toContainText('Na');
  await waitForTelemetry(page, 'the second line', (t) => t.dialogue === 'intro-2');
  await press('Bỏ qua');
  await expect(box).toBeHidden();
  const told = await waitForTelemetry(page, 'the wind', (t) => t['story.things'] === 'page-found');
  expect(told).toMatchObject({ dialogue: '', 'progress.story': 'met-friends', encounter: 'none' });
  await expect(page.getByText('Xong nhiệm vụ: Nghỉ hè rồi!')).toBeVisible({ timeout: 10_000 });
  if (isMobile) await expect(joystick).toBeVisible();

  await reloadGame(page);
  expect(await readTelemetry(page)).toMatchObject({
    'progress.story': 'met-friends',
    'story.things': 'page-found',
    'story.news': 'bac-tu,mother,ba-sau,father',
  });
  await button(page, 'Tạm dừng').click();
  await button(page, 'Sổ tay').click();
  const story = page.getByRole('region', { name: 'Câu chuyện' });
  await expect(story).toContainText('Chương 1 — Cả xóm thức giấc');
  await expect(story.locator('.mission--active')).toHaveCount(2);
  await expect(story.locator('.mission--locked')).toHaveCount(11);
  expect(problems).toEqual([]);
});

test('the page is handed back to the friends, which ends their part of Chapter 1', async ({
  page,
  browserName,
  isMobile,
}) => {
  const problems = watchProblems(page);
  // A save in which the friends were met and the page was picked up.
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
          discoveredCollectibleIds: [],
          discoveredPlaceIds: [],
          learnedLessonIds: ['walk', 'look', 'sprint', 'jump', 'greet'],
          completedMissionIds: ['first-steps', 'story-meet-friends', 'story-find-page'],
          bestScores: {},
          unlockedCosmeticIds: [],
          wornCosmeticId: '',
          storyFlagIds: ['met-friends', 'page-found'],
        },
      }),
    ] as const,
  );
  await startWithTelemetry(page);
  expect(await readTelemetry(page)).toMatchObject({
    score: 150,
    'story.things': '',
    'story.news': 'ti,na,bac-tu,mother,ba-sau,father',
  });
  // The mission is to bring the page back: the compass points up the lane, to the friends.
  const compass = page.locator('.compass');
  await expect(compass).toHaveAttribute('aria-label', /mục tiêu ở phía trước, cách 25 mét/);
  await expect(compass.locator('.compass__distance')).toHaveText('25 m');
  const { mover, press } = await playerFor(page, browserName, isMobile);
  await meetTheFriends(page, mover);
  // Arrived: there is nothing left to point at.
  await expect(compass).toHaveAttribute('aria-label', /^La bàn\. Nhà mình ở /);
  await mover.interact('Nói');
  const box = page.locator('.dialogue');
  await expect(box.locator('.dialogue__name')).toContainText('Na');
  await press('Tiếp');
  await waitForTelemetry(page, 'the second line', (t) => t.dialogue === 'page-back-2');
  await press('Tiếp');
  await waitForTelemetry(page, 'the last line', (t) => t.dialogue === 'page-back-3');
  // 100 points for the page, on top of whatever was found on the way here.
  const before = (await readTelemetry(page)).score;
  await press('Xong');
  await expect(box).toBeHidden();
  const done = await waitForTelemetry(page, 'the page is back', (t) =>
    String(t['progress.story']).endsWith('page-returned'),
  );
  expect(done.score).toBe(before + 100);
  expect(done['progress.story']).toBe('met-friends,page-found,page-returned');
  expect(done['story.news']).toBe('bac-tu,mother,ba-sau,father');
  await expect(page.getByText('Xong nhiệm vụ: Đủ trang rồi nhé')).toBeVisible({ timeout: 10_000 });
  expect(await page.evaluate((key) => window.localStorage.getItem(key), SAVE_KEY)).toContain(
    'page-returned',
  );
  expect(problems).toEqual([]);
});

/** Everything that happens before the last night of Part Two, in the order in which it does. */
const UP_TO_THE_NIGHT: readonly string[] = STORY_FLAGS.slice(
  0,
  STORY_FLAGS.indexOf('lantern-taken') + 1,
);

test('the night by the river is there after a reload, and the journal keeps its riddles', async ({
  page,
}) => {
  const problems = watchProblems(page);
  await page.addInitScript(
    ([key, text]) => {
      if (window.localStorage.getItem(key) === null) window.localStorage.setItem(key, text);
    },
    [
      SAVE_KEY,
      JSON.stringify({
        version: 4,
        updatedAt: 0,
        progress: {
          discoveredCollectibleIds: ['marbles', 'spinning-top', 'star-lantern'],
          discoveredPlaceIds: [],
          learnedLessonIds: ['walk', 'look', 'sprint', 'jump', 'greet', 'ride', 'throw'],
          completedMissionIds: [],
          bestScores: { 'shortcut-run': 100, bong: 100 },
          unlockedCosmeticIds: [],
          wornCosmeticId: '',
          storyFlagIds: UP_TO_THE_NIGHT,
          purse: { money: 0, fish: {}, giftId: '', jobs: {} },
          foundSecretIds: ['egret-hush'],
        },
      }),
    ] as const,
  );
  await startWithTelemetry(page);
  expect(await readTelemetry(page)).toMatchObject({
    'story.festive': true,
    'story.hold': 2,
    lantern: true,
    'progress.objective': 'story-lamps',
    'progress.secrets': 'egret-hush',
  });
  await button(page, 'Tạm dừng').click();
  await button(page, 'Sổ tay').click();
  const secrets = page.getByRole('region', { name: 'Nhiệm vụ ẩn (1/20)' });
  await expect(secrets.getByRole('listitem')).toHaveCount(20);
  await expect(secrets.getByText('???')).toHaveCount(19);
  await expect(secrets.getByText('Cùng bạn')).toHaveCount(7);
  // Part One is over, and what it ended with is kept; the photograph has yet to be mended.
  const story = page.getByRole('region', { name: 'Câu chuyện' });
  await expect(story.locator('.postcard')).toHaveCount(1);
  expect(problems).toEqual([]);
});
