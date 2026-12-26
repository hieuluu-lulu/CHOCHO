import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  expectPhase,
  hasWebAudio,
  pressPlay,
  readTelemetry,
  reloadGame,
  waitForTelemetry,
  watchProblems,
} from './helpers';
import { button } from './movers';

test.describe.configure({ timeout: 90_000 });

const SETTINGS_KEY = 'choc-cho.settings';

/** Presses a control of a menu: with a finger where there is a touch screen. */
async function press(target: Locator, isMobile: boolean): Promise<void> {
  if (isMobile) await target.tap();
  else await target.click();
}

async function openTitle(page: Page): Promise<void> {
  await page.goto('/?debug');
  await expectPhase(page, 'title', 20_000);
  await expect(page.locator('#debug-panel')).toContainText('audio.state');
}

/** Pauses the running game and opens the settings from the pause menu. */
async function openSettingsFromPause(page: Page, isMobile: boolean): Promise<void> {
  await press(button(page, 'Tạm dừng'), isMobile);
  await expectPhase(page, 'paused');
  await press(button(page, 'Cài đặt'), isMobile);
  await expect(page.getByRole('dialog', { name: 'Cài đặt' })).toBeVisible();
}

/** Leaves the settings and the pause menu for the game. */
async function backToTheGame(page: Page, isMobile: boolean): Promise<void> {
  await press(button(page, 'Quay lại'), isMobile);
  await press(button(page, 'Tiếp tục'), isMobile);
  await expectPhase(page, 'running');
}

test('the title leads to the game, the collection and the credits, and fits the screen', async ({
  page,
  isMobile,
}) => {
  const problems = watchProblems(page);
  await openTitle(page);
  expect(await readTelemetry(page)).toMatchObject({ view: 'title', 'audio.state': 'locked' });
  await expect(button(page, 'Chơi ngay')).toBeFocused();
  await expect(button(page, 'Tiếp tục')).toBeDisabled();
  await expect(page.getByText('Chưa có lần chơi nào được lưu.')).toBeVisible();

  // Once it has come to rest, the menu is all on the screen, and every button is large enough
  // for a thumb.
  await page.evaluate(() =>
    Promise.all(
      (document.querySelector('.title')?.getAnimations() ?? []).map(({ finished }) => finished),
    ),
  );
  const [panel, view] = [await page.locator('.title').boundingBox(), page.viewportSize()];
  expect(panel?.x).toBeGreaterThanOrEqual(0);
  expect(panel?.y).toBeGreaterThanOrEqual(0);
  expect((panel?.x ?? 0) + (panel?.width ?? 0)).toBeLessThanOrEqual(view?.width ?? 0);
  expect((panel?.y ?? 0) + (panel?.height ?? 0)).toBeLessThanOrEqual(view?.height ?? 0);
  for (const each of await page.locator('.title__menu .button').all()) {
    expect((await each.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }
  // The village behind it is alive: the picture changes while nobody touches anything.
  const first = await page.locator('#game-canvas').screenshot();
  await expect
    .poll(async () => (await page.locator('#game-canvas').screenshot()).equals(first))
    .toBe(false);

  await press(button(page, 'Giới thiệu'), isMobile);
  const about = page.getByRole('dialog', { name: 'Giới thiệu' });
  await expect(about).toContainText('Xóm Mình Có Gì Vui?');
  // It opens at its top, also where it is longer than the screen.
  await expect(about.getByRole('heading')).toBeInViewport();
  await expect(button(page, 'Quay lại')).toBeFocused();
  await press(button(page, 'Quay lại'), isMobile);
  await press(button(page, 'Bộ sưu tập'), isMobile);
  await expect(page.getByRole('dialog', { name: 'Sổ tay Xóm Quẹo' })).toBeVisible();
  await press(button(page, 'Quay lại'), isMobile);

  await pressPlay(page);
  const sound = await hasWebAudio(page);
  const playing = await waitForTelemetry(
    page,
    'the game is on and sound runs',
    (t) => t.view === 'play' && t['audio.state'] === (sound ? 'running' : 'unavailable'),
  );
  expect(playing).toMatchObject({ x: 0, z: 5.5 });
  if (sound) {
    // The tune is heard: something comes out, and not too much of it.
    const heard = await waitForTelemetry(page, 'the tune', (t) => Number(t['audio.level']) > 0.002);
    expect(Number(heard['audio.level'])).toBeLessThan(0.3);
  }
  await expect(button(page, 'Tạm dừng')).toBeVisible();
  expect(problems).toEqual([]);
});

test('settings take effect at once, survive a reload, and the pause menu leads back to the title', async ({
  page,
  isMobile,
}) => {
  const problems = watchProblems(page);
  await openTitle(page);
  await pressPlay(page);
  // Into the village a few steps, so that there is something to continue later.
  if (isMobile) {
    const stick = await page.getByRole('group', { name: 'Cần di chuyển' }).boundingBox();
    const [x, y] = [
      (stick?.x ?? 0) + (stick?.width ?? 0) / 2,
      (stick?.y ?? 0) + (stick?.height ?? 0) / 2,
    ];
    await page.touchscreen.tap(x, y);
  }
  await page.keyboard.down('KeyW');
  await waitForTelemetry(page, 'the gate is found', (t) => t['progress.places'] === 1);
  await page.keyboard.up('KeyW');
  const before = await waitForTelemetry(page, 'standing', (t) => t.speed === 0);
  // A phone starts "auto" a level lower than a desk does.
  expect(before.quality).toBe(isMobile ? 'medium' : 'high');
  const sound = await hasWebAudio(page);
  if (sound) expect(before['audio.music']).toBeCloseTo(0.36, 2);
  const ratio = (): Promise<number> =>
    page.evaluate(() => {
      const canvas = document.querySelector('canvas');
      return (canvas?.width ?? 0) / (canvas?.clientWidth ?? 1);
    });
  if (isMobile) expect(await ratio()).toBeCloseTo(1.5, 1);

  await openSettingsFromPause(page, isMobile);
  await expect(button(page, 'Quay lại')).toBeFocused();
  await expect(page.getByText(/Đang dùng mức/)).toBeVisible();
  await press(page.getByRole('radio', { name: 'Thấp' }), isMobile);
  await expect(page.getByText(/Không có bóng đổ/)).toBeVisible();
  await page.getByRole('slider', { name: 'Nhạc' }).fill('0');
  await page.getByRole('slider', { name: 'Hiệu ứng' }).fill('100');
  await page.getByRole('slider', { name: 'Độ nhạy camera' }).fill('200');
  await press(page.getByRole('switch', { name: 'Hiện gợi ý phím khi chơi' }), isMobile);
  if (isMobile) await press(page.getByRole('radio', { name: 'Lớn' }), isMobile);
  const stored = (): Promise<string | null> =>
    page.evaluate((key) => window.localStorage.getItem(key), SETTINGS_KEY);
  expect(JSON.parse((await stored()) ?? '{}')).toMatchObject({
    version: 1,
    settings: {
      graphicsQuality: 'low',
      musicVolume: 0,
      sfxVolume: 1,
      sensitivity: 2,
      controlHints: false,
    },
  });
  await backToTheGame(page, isMobile);

  // What was set is what the game does now.
  const after = await waitForTelemetry(
    page,
    'the settings hold',
    (t) =>
      t.quality === 'low' && (!sound || (Number(t['audio.music']) < 0.001 && t['audio.sfx'] === 1)),
  );
  // Without shadows there is a whole pass less to draw.
  expect(after.drawCalls).toBeLessThan(before.drawCalls - 10);
  if (isMobile) {
    expect(await ratio()).toBe(1);
    const base = await page.locator('.joystick__base').boundingBox();
    expect(base?.width).toBeCloseTo(124 * 1.2, 0);
  } else {
    await expect(page.locator('.hud-hint')).toHaveCount(0);
    await expect(page.locator('.kit')).toHaveCount(0);
  }

  await reloadGame(page);
  const back = await waitForTelemetry(page, 'the settings are back', (t) => t.quality === 'low');
  expect(back['progress.places']).toBe(1);
  await waitForTelemetry(
    page,
    'the tune stays off',
    (t) => t['audio.state'] === (sound ? 'running' : 'unavailable'),
  );
  expect(Number((await readTelemetry(page))['audio.music'])).toBeLessThan(0.001);

  // Out to the title, where there is now something to continue, and back in.
  await press(button(page, 'Tạm dừng'), isMobile);
  await press(button(page, 'Về màn hình chính'), isMobile);
  await expectPhase(page, 'title');
  await expect(button(page, 'Tiếp tục')).toBeEnabled();
  await expect(button(page, 'Chơi ngay')).toHaveCount(0);
  await waitForTelemetry(page, 'the world idles', (t) => t.view === 'title');
  await press(button(page, 'Cài đặt'), isMobile);
  await expect(page.getByRole('slider', { name: 'Độ nhạy camera' })).toHaveValue('200');
  await expect(page.getByRole('radio', { name: 'Thấp' })).toBeChecked();
  await press(button(page, 'Quay lại'), isMobile);

  // Starting over is asked about, and leaves the settings alone.
  await press(button(page, 'Chơi mới'), isMobile);
  await expect(page.getByRole('alertdialog', { name: 'Chơi lại từ đầu?' })).toBeVisible();
  await press(button(page, 'Giữ lại'), isMobile);
  await press(button(page, 'Chơi mới'), isMobile);
  await press(button(page, 'Xóa và chơi mới'), isMobile);
  await expectPhase(page, 'running');
  const fresh = await waitForTelemetry(page, 'a new game', (t) => t.view === 'play');
  expect(fresh).toMatchObject({ x: 0, z: 5.5, score: 0, 'progress.places': 0, quality: 'low' });
  expect(await stored()).toContain('"sensitivity":2');
  expect(problems).toEqual([]);
});

test('the mouse turns the camera as fast, and the way up, that the settings say', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Looks around with a mouse.');
  await page.addInitScript((key) => {
    if (window.sessionStorage.getItem('prepared')) return;
    window.sessionStorage.setItem('prepared', 'yes');
    window.localStorage.removeItem(key);
  }, SETTINGS_KEY);
  await openTitle(page);
  await pressPlay(page);
  // From the middle of the window: that is where Firefox takes a captured mouse to be, so that the
  // first move from anywhere else would be a leap.
  const { width = 0, height = 0 } = page.viewportSize() ?? {};
  const [x, y] = [width / 2, height / 2];
  /** Drags the mouse to the right and down, and says how far the camera turned. */
  const drag = async (): Promise<{ yaw: number; pitch: number }> => {
    // Once the mouse is captured every move turns the camera, also the one to where the drag
    // begins. Going back to the spawn afterwards puts the camera where it always starts.
    await page.mouse.move(x, y);
    // Going back is not offered twice within three seconds of play.
    await page.waitForTimeout(3300);
    await page.keyboard.press('KeyR');
    const from = await waitForTelemetry(
      page,
      'the camera is where it starts',
      (t) => t.cameraYaw === 0 && t.cameraPitch === 0.28,
    );
    await page.mouse.down();
    await page.mouse.move(x + 80, y + 30, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(300);
    const to = await readTelemetry(page);
    await page.keyboard.press('Escape');
    await expectPhase(page, 'paused');
    return { yaw: to.cameraYaw - from.cameraYaw, pitch: to.cameraPitch - from.cameraPitch };
  };
  /** Leaves the pause menu for the game; the press takes the mouse back. */
  const resume = async (): Promise<void> => {
    await button(page, 'Tiếp tục').click();
    await expectPhase(page, 'running');
  };
  // The first drag is what captures the mouse, part of the way through it. It is not measured:
  // the two that are start with the mouse captured already.
  await drag();
  await resume();
  const plain = await drag();
  expect(plain.yaw).toBeLessThan(-0.05);
  expect(plain.pitch).toBeGreaterThan(0.02);

  await button(page, 'Cài đặt').click();
  await page.getByRole('slider', { name: 'Độ nhạy camera' }).fill('200');
  await page.getByRole('switch', { name: 'Đảo chiều lên xuống của camera' }).click();
  await button(page, 'Quay lại').click();
  await resume();
  const fast = await drag();
  // Twice as far for the same movement of the hand, and up where it was down.
  expect(Math.abs(fast.yaw / plain.yaw - 2)).toBeLessThan(0.25);
  expect(Math.abs(fast.pitch / plain.pitch + 2)).toBeLessThan(0.25);
});

test('the game is played in English when that is chosen, and in Vietnamese again', async ({
  page,
  isMobile,
}) => {
  const problems = watchProblems(page);
  await openTitle(page);
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
  await press(button(page, 'Cài đặt'), isMobile);
  await expect(page.getByText('Đổi ngôn ngữ sẽ tải lại trang.')).toBeVisible();
  // Choosing another language is another visit: the page loads again, in that language.
  await page.getByRole('combobox', { name: 'Ngôn ngữ' }).selectOption('en');
  await expectPhase(page, 'title', 20_000);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(button(page, 'Play now')).toBeFocused();
  await expect(button(page, 'Continue')).toBeDisabled();
  await expect(page.locator('canvas')).toHaveAttribute('aria-label', 'The 3D view of the game');

  await pressPlay(page);
  await expect(button(page, 'Pause')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Mission' })).toContainText('Getting to know');
  await expect(page.locator('.compass')).toHaveAttribute('aria-label', /^Compass\. Home is /);
  await press(button(page, 'Pause'), isMobile);
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
  await press(button(page, 'Journal'), isMobile);
  await expect(page.getByRole('region', { name: 'Story' })).toContainText('School is out!');
  await press(button(page, 'Back'), isMobile);

  await press(button(page, 'Settings'), isMobile);
  await page.getByRole('combobox', { name: 'Language' }).selectOption('vi');
  await expectPhase(page, 'title', 20_000);
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
  await expect(page.locator('.title__primary')).toBeFocused();
  await expect(page.getByRole('navigation', { name: 'Màn hình chính' })).toBeVisible();
  expect(problems).toEqual([]);
});
