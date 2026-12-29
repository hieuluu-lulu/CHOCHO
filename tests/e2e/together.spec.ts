import { expect, test, type Browser, type Page } from '@playwright/test';
import {
  createFingers,
  expectPhase,
  LOAD_TIMEOUT,
  startWithTelemetry,
  waitForTelemetry,
  watchProblems,
  type Telemetry,
} from './helpers';
import { button, keyboardMover, touchMover, walk, walkUpTo, type Mover } from './movers';
import type { Spot } from './pursuitPath';

// Two games or three run side by side in each of these, so they take turns with each other.
test.describe.configure({ mode: 'default', timeout: 120_000 });

/**
 * Playwright's WebKit never finds an address of its own to offer to another window, not even for
 * two connections within one empty page. What Safari does has to be tried in Safari.
 */
const NO_WIRES = 'This WebKit has no connections from window to window';

const SPAWN = { x: 0, z: 5.5 };
/** Where the bicycle stands, on the road in front of the gate. */
const BICYCLE = { x: -1.4, z: 4.3 };

/** A window of somebody else: nothing of this one is shared with it. */
async function openWindow(browser: Browser, url: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto(url);
  await expectPhase(page, 'title', LOAD_TIMEOUT);
  return page;
}

/** Presses as the player of this device would, so that the game keeps to its touch layout. */
async function press(page: Page, name: string, touch: boolean): Promise<void> {
  const target = button(page, name);
  if (touch) await target.tap();
  else await target.click();
}

/** Tí opens a room, and Na comes in by the link. Both are in the game at the end. */
async function meet(host: Page, browser: Browser, touch: boolean) {
  await host.goto('/?debug');
  await expectPhase(host, 'title', LOAD_TIMEOUT);
  await press(host, 'Chơi cùng bạn', touch);
  await host.getByLabel('Tên của bạn').fill('Tí');
  await press(host, 'Tạo phòng mới', touch);
  const code = ((await host.locator('.invite__code').textContent()) ?? '').slice(-5);
  expect(code).toMatch(/^[A-Z2-9]{5}$/);

  const guest = await openWindow(browser, `/?debug&room=${code}`);
  const problems = watchProblems(guest);
  await guest.getByLabel('Tên của bạn').fill('Na');
  await expect(guest.getByLabel('Mã phòng')).toHaveValue(code);
  await press(guest, 'Vào phòng', touch);
  await expectPhase(guest, 'running');
  await expect(host.getByRole('listitem').filter({ hasText: 'Na' })).toBeVisible();
  await press(host, 'Vào chơi', touch);
  await expectPhase(host, 'running');
  return { guest, code, problems };
}

/** Na says something and cheers, with the keyboard, and Tí reads the one and sees the other. */
async function talk(host: Page, guest: Page): Promise<void> {
  const words = 'Tí ơi, ra đình chơi đi!';
  await expect(guest.locator('.chat__hint')).toBeVisible();
  await guest.keyboard.press('Enter');
  const field = guest.getByRole('textbox', { name: 'Trò chuyện với cả phòng' });
  await expect(field).toBeFocused();
  // What is typed is typed, and moves nobody: W, A, S and D are letters here.
  const before = await waitForTelemetry(guest, 'Na stands', (t) => t.speed === 0);
  await guest.keyboard.type(words);
  await guest.keyboard.press('Enter');
  await expect(field).toHaveCount(0);
  await expect(host.locator('.chat__line')).toHaveText(`Na: ${words}`);
  await expect(guest.locator('.chat__line--me')).toHaveText(`Na: ${words}`);
  await waitForTelemetry(host, 'it hangs over Na', (t) => t['friend1.says'] === words);
  const after = await waitForTelemetry(guest, 'over Na too', (t) => t['company.says'] === words);
  expect([after.x, after.z]).toEqual([before.x, before.z]);

  // A cheer lasts under two seconds: Na cheers again until Tí has seen both hands up.
  await expect(async () => {
    await guest.keyboard.press('Digit3');
    const cheers = (t: Telemetry): boolean =>
      Number(t['friend1.leftArmSpread']) > 2 && Number(t['friend1.rightArmSpread']) > 2;
    await waitForTelemetry(host, 'Na cheers', cheers, 2500);
  }).toPass({ timeout: 12_000 });
}

/** Na walks, waves, and rides off on the bicycle, and Tí sees all of it. */
async function goAbout(host: Page, guest: Page, mover: Mover, touch: boolean): Promise<void> {
  // Each has a spot of their own in front of the gate, and sees the other on theirs.
  const seen = await waitForTelemetry(host, 'Na is seen', (t) => t['friend1.known'] === true);
  expect([seen.x, seen.z]).toEqual([SPAWN.x, SPAWN.z]);
  expect(seen['friend1.x']).toBeCloseTo(1.15);
  const other = await waitForTelemetry(guest, 'Tí is seen', (t) => t['friend0.known'] === true);
  expect([other['friend0.name'], other['friend0.x']]).toEqual(['Tí', SPAWN.x]);
  await expect(host.locator('.company')).toContainText('Na');

  // A wave takes less than a second: on a slow machine Na waves again until Tí has seen it.
  await expect(async () => {
    await mover.interact(touch ? 'Chào' : 'E');
    const isWaving = (t: Telemetry): boolean => Number(t['friend1.rightArmSpread']) > 1;
    await waitForTelemetry(host, 'Na waves', isWaving, 2500);
  }).toPass({ timeout: 12_000 });

  if (!touch) await talk(host, guest);

  const there = await walkUpTo(guest, mover, [BICYCLE], (t) => t.prompt === 'mount');
  await waitForTelemetry(
    host,
    'Na is where Na has walked to',
    (t) => Math.hypot(Number(t['friend1.x']) - there.x, Number(t['friend1.z']) - there.z) < 0.6,
  );
  await mover.interact(touch ? 'Lên xe' : 'E');
  await waitForTelemetry(host, 'Na rides', (t) => t['friend1.bicycle'] === 1);
  // To the middle of the gate first, and through it. Whoever swings wide of it on a slow machine
  // comes back to it, and whoever is past it does not turn round.
  const upTheLane = ({ x, z }: Telemetry): Spot =>
    z > -1 && Math.abs(x) > 0.7 ? { x: 0, z: 1.8 } : { x: 0, z: -8 };
  const ride = (): Promise<Telemetry> =>
    walk(guest, mover, upTheLane, (t) => t.z < -5 || !t.riding);
  let far = await ride();
  // On a slow machine Na may even turn so late that they end up in the ditch: then they climb out,
  // go back to the bicycle, and set off again.
  for (let falls = 0; !far.riding && falls < 2; falls += 1) {
    const { 'bicycle.x': x, 'bicycle.z': z } = far;
    const spot = { x: Number(x), z: Number(z) };
    await walkUpTo(guest, mover, [spot], (t) => t.prompt === 'mount');
    await mover.interact(touch ? 'Lên xe' : 'E');
    await waitForTelemetry(guest, 'Na is on it again', (t) => t.riding);
    far = await ride();
  }
  await waitForTelemetry(host, 'Na rides up the lane', (t) => Number(t['friend1.z']) < -4);
  expect(far.riding).toBe(true);
  // Tí has not moved, and has a bicycle of their own that still stands there.
  const still = await waitForTelemetry(host, 'Tí stands', (t) => t.speed === 0);
  expect([still.x, still.z, still.riding]).toEqual([SPAWN.x, SPAWN.z, false]);
  expect([still['bicycle.x'], still['bicycle.z']]).toEqual([BICYCLE.x, BICYCLE.z]);
}

/** Na takes a break, goes on, and goes home. */
async function partWays(host: Page, guest: Page, touch: boolean): Promise<void> {
  await press(guest, 'Tạm dừng', touch);
  await waitForTelemetry(host, 'Na is on a break', (t) => t['friend1.away'] === true);
  await expect(host.locator('.company')).toContainText('tạm nghỉ');
  await press(guest, 'Tiếp tục', touch);
  await waitForTelemetry(host, 'Na is back', (t) => t['friend1.away'] === false);
  await press(guest, 'Tạm dừng', touch);
  await press(guest, 'Rời phòng, về màn hình chính', touch);
  await waitForTelemetry(host, 'Na is gone', (t) => t['company.friends'] === 0);
  await expect(host.locator('.company')).toContainText('Na về nhà rồi.');
}

test('two players meet in a room and see each other walk, wave and ride', async ({
  page,
  browser,
  browserName,
  isMobile,
}) => {
  test.skip(browserName === 'webkit', NO_WIRES);
  const problems = watchProblems(page);
  const { guest, problems: others } = await meet(page, browser, isMobile);
  const mover = isMobile
    ? await touchMover(guest, await createFingers(guest, browserName))
    : keyboardMover(guest);
  await goAbout(page, guest, mover, isMobile);
  await partWays(page, guest, isMobile);
  expect(problems).toEqual([]);
  expect(others).toEqual([]);
  await guest.context().close();
});

test('in a room nothing in the corner lies over the rest when the player gets hungry', async ({
  page,
  browserName,
  isMobile,
}) => {
  test.skip(browserName === 'webkit', NO_WIRES);
  test.skip(isMobile, 'The line of keys is for a keyboard');
  await page.goto('/?debug');
  await expectPhase(page, 'title', LOAD_TIMEOUT);
  await press(page, 'Chơi cùng bạn', false);
  await page.getByLabel('Tên của bạn').fill('Tí');
  await press(page, 'Tạo phòng mới', false);
  await press(page, 'Vào chơi', false);
  await expectPhase(page, 'running');
  await expect(page.locator('.company')).toBeVisible();
  // It takes minutes of play to get hungry: this is only about where the badge pushes the others.
  await page.locator('.time-badge').evaluate((time) => {
    const badge = document.createElement('p');
    badge.className = 'hunger-badge';
    time.after(badge);
  });
  const corner = ['.hunger-badge', '.company', '.kit'];
  for (const width of [1280, 860]) {
    await page.setViewportSize({ width, height: 720 });
    const boxes = await Promise.all(corner.map((part) => page.locator(part).boundingBox()));
    const [hunger, company, keys] = boxes.map((box) => ({
      top: box?.y ?? NaN,
      bottom: (box?.y ?? NaN) + (box?.height ?? NaN),
    }));
    expect(company?.top).toBeGreaterThanOrEqual(hunger?.bottom ?? NaN);
    expect(keys?.top).toBeGreaterThanOrEqual(company?.bottom ?? NaN);
    // One line of keys, and not a sheet from top to bottom.
    expect((keys?.bottom ?? NaN) - (keys?.top ?? NaN)).toBeLessThan(60);
  }
});

test('a room is found by its code, and not by another', async ({
  page,
  browser,
  browserName,
  isMobile,
}) => {
  test.skip(browserName === 'webkit', NO_WIRES);
  const { guest, code } = await meet(page, browser, isMobile);
  const third = await openWindow(browser, '/?debug');
  await press(third, 'Chơi cùng bạn', isMobile);
  const field = third.getByLabel('Mã phòng');
  await field.fill('22222');
  await press(third, 'Vào phòng', isMobile);
  // The exchange looks for whoever has that number for five seconds before it gives up.
  await expect(third.getByRole('alert')).toHaveText(/Không có phòng nào/, { timeout: 15_000 });
  // Small letters and a dash will do, and there is room for a third.
  await field.fill(`${code.slice(0, 2).toLowerCase()}-${code.slice(2)}`);
  await press(third, 'Vào phòng', isMobile);
  await expectPhase(third, 'running');
  await waitForTelemetry(page, 'two friends', (t) => t['company.friends'] === 2);
  // Whoever closes the window is gone at once, without a word.
  await guest.context().close();
  await waitForTelemetry(page, 'one friend', (t) => t['company.friends'] === 1);
  await third.context().close();
});

test('whoever opened a room closes the window, and the others stay together in it', async ({
  page,
  browser,
  browserName,
  isMobile,
}) => {
  test.skip(browserName === 'webkit', NO_WIRES);
  const { guest, code, problems } = await meet(page, browser, isMobile);
  const third = await openWindow(browser, `/?debug&room=${code}`);
  await third.getByLabel('Tên của bạn').fill('Bin');
  await press(third, 'Vào phòng', isMobile);
  await expectPhase(third, 'running');
  await waitForTelemetry(guest, 'all three', (t) => t['company.friends'] === 2);

  // The room was kept by this very window. One of the others goes on with it.
  await page.context().close();
  for (const [window, other] of [
    [guest, 'Bin'],
    [third, 'Na'],
  ] as const) {
    await waitForTelemetry(window, `${other} is still there`, (t) => t['company.friends'] === 1);
    // Below the list it says for a while that Tí has gone home.
    await expect(window.locator('.company').getByRole('listitem')).toHaveText([
      new RegExp(`^${other}`),
    ]);
  }
  // What one of them does the other one sees.
  await expect(async () => {
    if (isMobile) await press(guest, 'Chào', true);
    else await guest.keyboard.press('Digit1');
    const waves = (t: Telemetry): boolean =>
      Object.entries(t).some(
        ([key, value]) => /^friend\d+\.rightArmSpread$/.test(key) && Number(value) > 1,
      );
    await waitForTelemetry(third, 'Na waves', waves, 2500);
  }).toPass({ timeout: 20_000 });

  // And the code still leads there.
  const late = await openWindow(browser, `/?debug&room=${code}`);
  await late.getByLabel('Tên của bạn').fill('Mít');
  await press(late, 'Vào phòng', isMobile);
  await expectPhase(late, 'running');
  await waitForTelemetry(late, 'Na and Bin', (t) => t['company.friends'] === 2);
  expect(problems).toEqual([]);
  for (const window of [late, third, guest]) await window.context().close();
});

test('strangers meet in xóm chung without a code, and talk with ready-made lines', async ({
  page,
  browser,
  browserName,
  isMobile,
}, { project }) => {
  test.skip(browserName === 'webkit', NO_WIRES);
  // The village is one for everybody, also for the same test on another device at this moment.
  const names = [`Tí ${project.name.slice(-9)}`, `Na ${project.name.slice(-9)}`] as const;
  await page.goto('/?debug');
  await expectPhase(page, 'title', LOAD_TIMEOUT);
  const guest = await openWindow(browser, '/?debug');
  const problems = [watchProblems(page), watchProblems(guest)];
  for (const [index, window] of [page, guest].entries()) {
    await press(window, 'Xóm chung', isMobile);
    await window.getByRole('textbox').fill(names[index] ?? '');
    await window.getByRole('textbox').press('Enter');
    await expectPhase(window, 'running');
    await expect(window.locator('.company__room')).toHaveText(/^Xóm chung: \d+ người$/);
  }
  // Each knows the other by the name, wherever in the village their place is.
  const isThere = (t: Telemetry, name: string): boolean =>
    Object.entries(t).some(([key, value]) => key.endsWith('.name') && value === name);
  await waitForTelemetry(page, 'Na is there', (t) => isThere(t, names[1]));
  await waitForTelemetry(guest, 'Tí is there', (t) => isThere(t, names[0]));

  if (isMobile) await press(guest, 'Nói', true);
  else await guest.keyboard.press('Enter');
  await expect(guest.getByRole('group', { name: 'Nói với cả xóm' })).toBeVisible();
  // There is nothing to write on: strangers have these lines, and no others.
  await expect(guest.getByRole('textbox')).toHaveCount(0);
  if (isMobile) await press(guest, 'Đi chọc chó không bây?', true);
  else await guest.keyboard.press('Digit2');
  const said = `${names[1]}: Đi chọc chó không bây?`;
  await expect(page.locator('.chat__line').filter({ hasText: said })).toBeVisible();
  await expect(guest.locator('.chat__line--me')).toHaveText(said);

  await guest.context().close();
  await waitForTelemetry(page, 'Na is gone', (t) => !isThere(t, names[1]));
  expect(problems.flat()).toEqual([]);
});

test('whoever plays alone is in no room, and has nothing on the screen about one', async ({
  page,
}) => {
  const problems = watchProblems(page);
  const sockets: string[] = [];
  page.on('websocket', (socket) => sockets.push(socket.url()));
  const scripts: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'script') scripts.push(request.url());
  });
  await startWithTelemetry(page);
  const { 'company.seat': seat } = await waitForTelemetry(
    page,
    'playing',
    (t) => t.view === 'play',
  );
  expect(seat).toBe(-1);
  await expect(page.locator('.company')).toHaveCount(0);
  expect(sockets).toEqual([]);
  // What it takes to find others is not even fetched.
  expect(scripts.length).toBeGreaterThan(0);
  for (const url of scripts)
    expect((await (await page.request.get(url)).text()).includes('PeerJS'), url).toBe(false);
  expect(problems).toEqual([]);
});
