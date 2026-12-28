import { expect, test, type Page } from '@playwright/test';
import {
  createFingers,
  expectPhase,
  LOAD_TIMEOUT,
  pressPlay,
  readTelemetry,
  waitForTelemetry,
  watchProblems,
} from './helpers';
import { button, keyboardMover, touchMover, walkUpTo } from './movers';

test.describe.configure({ timeout: 120_000 });

/** From the gate of the hamlet into the yard of the communal house, and to the mat. */
const WAY_TO_THE_MAT = [
  { x: -24, z: 4.6 },
  { x: -24, z: 15.6 },
  { x: -29, z: 17.6 },
  { x: -31.08, z: 19.2 },
];

/** Tết is chosen in the settings, as a player would who cannot wait for it. */
async function celebrate(page: Page, isMobile: boolean): Promise<void> {
  const press = async (name: string): Promise<void> => {
    if (isMobile) await button(page, name).tap();
    else await button(page, name).click();
  };
  await page.goto('/?debug');
  await expectPhase(page, 'title', LOAD_TIMEOUT);
  await press('Cài đặt');
  const group = page.getByRole('group', { name: 'Khi nào ăn Tết' });
  await expect(group.getByRole('radio', { name: 'Tắt' })).toBeChecked();
  const always = group.getByRole('radio', { name: 'Luôn có' });
  if (isMobile) await always.tap();
  else await always.click();
  await expect(page.getByText('Ngày nào cũng là Tết.')).toBeVisible();
  await press('Quay lại');
  await pressPlay(page);
  await expect(page.locator('#debug-panel')).toContainText('cameraDistance');
}

test('a bánh chưng is wrapped for Tết, and goes into the pot', async ({
  page,
  browserName,
  isMobile,
}) => {
  const problems = watchProblems(page);
  await celebrate(page, isMobile);
  expect(Number((await readTelemetry(page))['tet.elders'])).toBeGreaterThan(20);
  const mover = isMobile
    ? await touchMover(page, await createFingers(page, browserName))
    : keyboardMover(page);
  const press = async (name: string): Promise<void> => {
    if (isMobile) await button(page, name).tap();
    else await page.keyboard.press('KeyE');
  };
  await walkUpTo(page, mover, WAY_TO_THE_MAT, (t) => t.prompt === 'sitAtMat');
  await press('Gói bánh');
  for (let laid = 1; laid <= 7; laid += 1) {
    await waitForTelemetry(page, 'both hands are free', (t) => t.prompt === 'wrapCake');
    await press('Gói tiếp');
    await waitForTelemetry(page, 'it is laid in', (t) => t['tet.cake'] === laid);
  }
  await waitForTelemetry(page, 'it boils', (t) => t['tet.cakes'] === 1);
  await expect(page.getByText(/bánh/i).first()).toBeVisible();
  expect(problems).toEqual([]);
});
