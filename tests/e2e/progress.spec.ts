import { expect, test, type Page } from '@playwright/test';
import {
  createFingers,
  expectPhase,
  readTelemetry,
  reloadGame,
  startWithTelemetry,
  waitForTelemetry,
  watchProblems,
} from './helpers';
import { button, keyboardMover, touchMover, walk, type Mover } from './movers';
import type { Spot } from './pursuitPath';

test.describe.configure({ timeout: 90_000 });

const SAVE_KEY = 'choc-cho.save';
/** Through the village gate and into the first yard on the left, where the clay pig lies. */
const WAY_TO_THE_PIG: readonly Spot[] = [
  { x: 0, z: -4 },
  { x: -4.9, z: -4.05 },
  { x: -5.2, z: -7.6 },
];

async function moverFor(page: Page, browserName: string, isMobile: boolean): Promise<Mover> {
  if (!isMobile) return keyboardMover(page);
  return touchMover(page, await createFingers(page, browserName));
}

const savedText = (page: Page): Promise<string | null> =>
  page.evaluate((key) => window.localStorage.getItem(key), SAVE_KEY);

async function openJournal(page: Page): Promise<void> {
  await button(page, 'Tạm dừng').click();
  await button(page, 'Sổ tay').click();
  await expect(page.getByRole('dialog', { name: 'Sổ tay Xóm Quẹo' })).toBeVisible();
}

test('what was found survives a reload, and erasing it is asked about and final', async ({
  page,
  browserName,
  isMobile,
}) => {
  const problems = watchProblems(page);
  await startWithTelemetry(page);
  await expect(page.getByRole('region', { name: 'Nhiệm vụ' })).toContainText('Làm quen với xóm');
  expect(await savedText(page)).toBeNull();

  const mover = await moverFor(page, browserName, isMobile);
  await walk(page, mover, WAY_TO_THE_PIG, (t) => t['progress.keepsakes'] === 1);
  const found = await waitForTelemetry(
    page,
    'the clay pig is found',
    (t) => t['progress.keepsakes'] === 1,
  );
  expect(found['progress.places']).toBe(1);
  // The gate, the pig, and nothing for the lessons yet: looking, jumping and waving are left.
  expect(found.score).toBe(30);
  await expect(page.getByText('Nhặt được Lợn đất!')).toBeVisible({ timeout: 10_000 });

  await reloadGame(page);
  const back = await readTelemetry(page);
  expect(back).toMatchObject({ score: 30, 'progress.keepsakes': 1, 'progress.places': 1 });
  await expect(page.getByText('Kỷ vật: 1 trên 16', { exact: true })).toBeAttached();
  await openJournal(page);
  await expect(page.getByRole('region', { name: 'Kỷ vật (1/16)' })).toContainText('Lợn đất');
  await expect(page.getByRole('region', { name: 'Địa điểm (1/30)' })).toBeVisible();

  // Erasing is in the settings. Asked first; saying no changes nothing.
  await button(page, 'Quay lại').click();
  await button(page, 'Cài đặt').click();
  await button(page, 'Xóa tiến trình').click();
  await button(page, 'Giữ lại').click();
  expect(await savedText(page)).toContain('clay-pig');
  await button(page, 'Xóa tiến trình').click();
  await button(page, 'Xóa và chơi lại từ đầu').click();
  await expectPhase(page, 'running');
  const fresh = await waitForTelemetry(page, 'nothing is left', (t) => t.score === 0);
  expect(fresh).toMatchObject({ x: 0, z: 5.5, 'progress.keepsakes': 0, 'progress.places': 0 });
  // The name and the settings stay, as it says beside the button.
  const kept = await page.evaluate(() => Object.keys(window.localStorage).sort());
  expect(kept).toEqual(['choc-cho.name', 'choc-cho.settings']);

  await reloadGame(page);
  expect(await readTelemetry(page)).toMatchObject({ score: 0, 'progress.keepsakes': 0 });
  expect(problems).toEqual([]);
});

test('an outfit that is unlocked is put on and stays on', async ({ page }) => {
  const problems = watchProblems(page);
  await page.addInitScript(
    ([key, text]) => {
      if (window.localStorage.getItem(key) === null) window.localStorage.setItem(key, text);
    },
    [
      SAVE_KEY,
      JSON.stringify({
        version: 1,
        updatedAt: 0,
        progress: {
          discoveredCollectibleIds: [],
          discoveredPlaceIds: ['village-gate', 'tea-stall', 'shop', 'banyan'],
          learnedLessonIds: [],
          completedMissionIds: ['look-around'],
          bestScores: {},
          unlockedCosmeticIds: ['festival'],
          wornCosmeticId: '',
        },
      }),
    ] as const,
  );
  await startWithTelemetry(page);
  expect(await readTelemetry(page)).toMatchObject({ score: 90, 'progress.outfit': 'football' });
  await openJournal(page);
  await expect(page.getByRole('button', { name: /Đêm trăng/ })).toBeDisabled();
  await page.getByRole('button', { name: /Áo đỏ ngày hội/ }).click();
  await button(page, 'Quay lại').click();
  await button(page, 'Tiếp tục').click();
  await waitForTelemetry(page, 'the outfit', (t) => t['progress.outfit'] === 'festival');
  await reloadGame(page);
  expect(await readTelemetry(page)).toMatchObject({ 'progress.outfit': 'festival' });
  expect(problems).toEqual([]);
});

test('a broken save does not keep anybody from playing', async ({ page }) => {
  const problems = watchProblems(page);
  await page.addInitScript((key) => {
    if (window.localStorage.getItem(`${key}.damaged`) === null)
      window.localStorage.setItem(key, '{"version":1,"progress":{"discov');
  }, SAVE_KEY);
  await startWithTelemetry(page);
  await expect(page.getByText(/Bản lưu bị hỏng/)).toBeVisible();
  expect(await readTelemetry(page)).toMatchObject({ score: 0, 'progress.saving': 'recovered' });
  await reloadGame(page);
  expect(await readTelemetry(page)).toMatchObject({ 'progress.saving': 'ok' });
  expect(problems).toEqual([]);
});

test('plays without a save where the browser forbids storage', async ({ page }) => {
  const problems = watchProblems(page);
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('denied', 'SecurityError');
      },
    });
  });
  await startWithTelemetry(page);
  await expect(page.getByText(/Trình duyệt không cho lưu/)).toBeVisible();
  expect(await readTelemetry(page)).toMatchObject({ 'progress.saving': 'unavailable' });
  expect(problems).toEqual([]);
});

for (const viewport of [
  { width: 568, height: 320 },
  { width: 667, height: 375 },
  { width: 320, height: 560 },
]) {
  const size = `${String(viewport.width)}×${String(viewport.height)}`;
  test(`mission, news and journal fit a small phone, ${size}`, async ({
    page,
    browserName,
    isMobile,
  }) => {
    test.skip(!isMobile, 'touch');
    await page.setViewportSize(viewport);
    await startWithTelemetry(page);
    /** Whether nothing in the HUD lies over the panel, and it is on the screen. */
    const expectClear = async (selector: string): Promise<void> => {
      const panel = page.locator(selector);
      await expect(panel).toBeVisible();
      const overlaps = await panel.evaluate((element) => {
        const own = element.getBoundingClientRect();
        const others = '.joystick, .touch-button, .pause-button, .score-badge, .compass';
        const covered = [...document.querySelectorAll(others)].filter((other) => {
          const box = other.getBoundingClientRect();
          return (
            box.left < own.right &&
            own.left < box.right &&
            box.top < own.bottom &&
            own.top < box.bottom
          );
        });
        const inside =
          own.left >= 0 &&
          own.top >= 0 &&
          own.right <= window.innerWidth &&
          own.bottom <= window.innerHeight;
        return { covered: covered.map(({ className }) => className), inside };
      });
      expect(overlaps, selector).toEqual({ covered: [], inside: true });
    };
    await expectClear('.objective');
    // In through the gate, for a piece of news in the mission's place.
    const mover = await touchMover(page, await createFingers(page, browserName));
    await walk(page, mover, [{ x: 0, z: 1 }], (t) => t['progress.places'] === 1);
    await expectClear('.toast--news');

    await openJournal(page);
    // Every control in it is large enough for a finger, and nothing sticks out sideways.
    const layout = await page.locator('.screen').evaluate((dialog) => ({
      small: [...dialog.querySelectorAll('button')]
        .map((control) => control.getBoundingClientRect())
        .filter(({ width, height }) => width < 44 || height < 44).length,
      sideways: dialog.scrollWidth - dialog.clientWidth,
    }));
    expect(layout).toEqual({ small: 0, sideways: 0 });

    // The settings likewise: every control a finger can hit, nothing sticking out sideways.
    await button(page, 'Quay lại').click();
    await button(page, 'Cài đặt').click();
    // Measured once the sheet has come to rest: it grows a little as it comes in.
    await page.evaluate(() =>
      Promise.all(
        (document.querySelector('.panel')?.getAnimations() ?? []).map(({ finished }) => finished),
      ),
    );
    const settings = await page.locator('.screen').evaluate((dialog) => ({
      // A switch or a choice is pressed by its whole row or cell, which is its label.
      small: [...dialog.querySelectorAll('button, input, select')]
        .map((control) => control.closest('label') ?? control)
        .map((target) => ({ name: target.textContent, box: target.getBoundingClientRect() }))
        .filter(({ box }) => box.width < 44 || box.height < 44)
        .map(({ name, box }) => `${name}: ${String(box.width)} x ${String(box.height)}`),
      sideways: dialog.scrollWidth - dialog.clientWidth,
    }));
    expect(settings).toEqual({ small: [], sideways: 0 });
    await button(page, 'Xóa tiến trình').scrollIntoViewIfNeeded();
    await button(page, 'Xóa tiến trình').click();
    await expect(button(page, 'Giữ lại')).toBeInViewport();
    await expect(button(page, 'Xóa và chơi lại từ đầu')).toBeInViewport();
  });
}
