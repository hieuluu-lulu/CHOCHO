import { expect, test, type Page } from '@playwright/test';
import { createFingers, startWithTelemetry, waitForTelemetry, watchProblems } from './helpers';
import { button, keyboardMover, touchMover, walkUpTo } from './movers';

test.describe.configure({ timeout: 120_000 });

/** From the gate of the hamlet along the road, and in through the arch of the market. */
const WAY_TO_THE_KIDS = [
  { x: 20, z: 4.6 },
  { x: 65, z: 4.6 },
  { x: 65, z: -1.9 },
  { x: 61.7, z: -2.1 },
];

const roster = (page: Page, role: string) =>
  page.locator('.game-panel__one').filter({ has: page.locator(`.game-panel__role--${role}`) });

test('trốn tìm is played with the children at the market', async ({
  page,
  browserName,
  isMobile,
}) => {
  const problems = watchProblems(page);
  await startWithTelemetry(page);
  const mover = isMobile
    ? await touchMover(page, await createFingers(page, browserName))
    : keyboardMover(page);
  await walkUpTo(page, mover, WAY_TO_THE_KIDS, (t) => t.prompt === 'callHide');
  const press = async (key: string, name: string): Promise<void> => {
    if (isMobile) await button(page, name).tap();
    else await page.keyboard.press(key);
  };
  await press('KeyE', 'Rủ trốn tìm');

  // The face to the pillar: nothing is seen, and what is said aloud is counted in fives.
  const curtain = page.locator('.count-curtain');
  await expect(curtain).toBeVisible();
  // Each number stands there for half a second only: any of them from twenty on will do.
  await expect(page.locator('.count-curtain__said')).toHaveText(
    /^(Hai|Ba|Bốn|Năm|Sáu|Bảy|Tám|Chín) (mươi|lăm)…$/,
  );
  await expect(roster(page, 'hides')).toHaveCount(4);
  await expect(roster(page, 'seeks')).toHaveCount(1);
  await expect(curtain).toHaveCount(0, { timeout: 12_000 });
  await waitForTelemetry(page, 'the children hide', (t) => t['hide.phase'] === 'seek');
  await expect(page.getByText('Đã thấy 0/4')).toBeVisible();

  // Whoever goes away does not play on.
  await walkUpTo(
    page,
    mover,
    [
      { x: 65, z: 4.6 },
      { x: 65, z: 16 },
    ],
    (t) => t['hide.phase'] === '',
  );
  await expect(page.locator('.game-panel')).toHaveCount(0);
  expect(problems).toEqual([]);
});
