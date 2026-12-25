import { expect, test, type Page } from '@playwright/test';
import { expectPhase, LOAD_TIMEOUT, pressPlay, startGame, watchProblems } from './helpers';

const PAVING_URL = '**/assets/textures/paving.png';

async function setHidden(page: Page, hidden: boolean): Promise<void> {
  await page.evaluate((value) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => value });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
}

/** Screenshot of the canvas alone, without the UI drawn above it. */
async function captureCanvas(page: Page): Promise<Buffer> {
  return page.screenshot({ style: '#ui-root { visibility: hidden }' });
}

/** Number of distinct colours (quantised to 4 bits per channel) in a PNG. */
async function countColors(page: Page, png: Buffer): Promise<number> {
  return page.evaluate(async (base64) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('2D canvas unavailable');
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, image.width, image.height);
    const colors = new Set<number>();
    for (let i = 0; i < data.length; i += 4) {
      const [r = 0, g = 0, b = 0] = data.subarray(i, i + 3);
      colors.add(((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4));
    }
    return colors.size;
  }, png.toString('base64'));
}

interface LoadingRecord {
  /** When each phase was first shown, in milliseconds since the page was opened. */
  readonly phases: Readonly<Record<string, number>>;
  /** Every value the loading bar took, in order. */
  readonly values: readonly number[];
}

/**
 * Makes the page note when it shows which phase and what its loading bar says. Recorded in the
 * page itself, so a busy test runner cannot miss anything. Call before navigating.
 */
async function recordLoading(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const phases: Record<string, number> = {};
    const values: number[] = [];
    Object.assign(window, { loadingRecord: { phases, values } });
    new MutationObserver(() => {
      const phase = document.querySelector('[data-phase]')?.getAttribute('data-phase');
      if (phase && !(phase in phases)) phases[phase] = performance.now();
      const shown = document.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow');
      if (typeof shown !== 'string') return;
      const value = Number(shown);
      if (value !== values.at(-1)) values.push(value);
    }).observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['data-phase', 'aria-valuenow'],
    });
  });
}

async function readLoadingRecord(page: Page): Promise<LoadingRecord> {
  return page.evaluate(() => (window as unknown as { loadingRecord: LoadingRecord }).loadingRecord);
}

async function expectCanvasFillsViewport(page: Page): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const canvas = document.querySelector('canvas');
        // The quality "auto" starts at: high at a desk, medium on a phone or a tablet.
        const most = window.matchMedia('(pointer: coarse)').matches ? 1.5 : 2;
        const ratio = Math.min(window.devicePixelRatio, most);
        return (
          canvas?.clientWidth === window.innerWidth &&
          canvas.clientHeight === window.innerHeight &&
          Math.abs(canvas.width - window.innerWidth * ratio) <= 1 &&
          Math.abs(canvas.height - window.innerHeight * ratio) <= 1
        );
      }),
    )
    .toBe(true);
}

test('boots into a rendered scene without browser errors', async ({ page }) => {
  const problems = watchProblems(page);
  await startGame(page);
  await expect(page).toHaveTitle(/CHỌC CHÓ/);
  await expectCanvasFillsViewport(page);

  expect(await countColors(page, await captureCanvas(page))).toBeGreaterThan(40);
  expect(problems).toEqual([]);
});

test('shows the loading bar filling up, then the title, and plays at one press', async ({
  page,
}) => {
  const problems = watchProblems(page);
  await recordLoading(page);
  await page.goto('/', { waitUntil: 'commit' });

  // It is painted at once, but a page that builds the village answers nobody for some seconds.
  const bar = page.getByRole('progressbar', { name: /Đang/ });
  await expect(bar).toBeVisible({ timeout: LOAD_TIMEOUT });

  // Nobody touches anything: the title is simply there once the bar is full.
  await expectPhase(page, 'title', LOAD_TIMEOUT);
  await expect(bar).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Chơi ngay' })).toBeFocused();
  await expect(page.getByRole('button', { name: 'Tạm dừng' })).toHaveCount(0);

  const { phases, values } = await readLoadingRecord(page);
  // The bar takes two seconds at the least, however quickly the files arrive.
  expect((phases.title ?? NaN) - (phases.loading ?? NaN)).toBeGreaterThanOrEqual(1500);
  // One press, and the game is on.
  await pressPlay(page);
  await expect(page.getByRole('button', { name: 'Tạm dừng' })).toBeVisible();
  // It started empty, filled up in several steps without going back, and was seen full.
  expect(values[0]).toBe(0);
  expect(values.at(-1)).toBe(100);
  expect(new Set(values).size).toBeGreaterThanOrEqual(5);
  expect(values).toEqual([...values].sort((a, b) => a - b));
  expect(problems).toEqual([]);
});

test('pauses when hidden, freezes the scene and resumes on request', async ({ page }) => {
  const problems = watchProblems(page);
  await startGame(page);
  const running = await captureCanvas(page);
  await expect.poll(async () => (await captureCanvas(page)).equals(running)).toBe(false);

  await setHidden(page, true);
  await setHidden(page, false);
  await expectPhase(page, 'paused');
  const resume = page.getByRole('button', { name: 'Tiếp tục' });
  await expect(resume).toBeFocused();
  const box = await resume.boundingBox();
  expect(box?.height).toBeGreaterThanOrEqual(44);

  const paused = await captureCanvas(page);
  await page.waitForTimeout(500);
  expect((await captureCanvas(page)).equals(paused)).toBe(true);

  await resume.click();
  await expectPhase(page, 'running');
  await expect.poll(async () => (await captureCanvas(page)).equals(paused)).toBe(false);
  expect(problems).toEqual([]);
});

test('follows resizes and orientation changes, also while paused', async ({ page }) => {
  const problems = watchProblems(page);
  await startGame(page);

  await page.setViewportSize({ width: 390, height: 780 });
  await expectCanvasFillsViewport(page);

  await setHidden(page, true);
  await setHidden(page, false);
  await expectPhase(page, 'paused');
  await page.setViewportSize({ width: 780, height: 390 });
  await expectCanvasFillsViewport(page);
  expect(await countColors(page, await captureCanvas(page))).toBeGreaterThan(40);
  expect(problems).toEqual([]);
});

test('names the asset that failed to load and recovers on retry', async ({ page }) => {
  await page.route(PAVING_URL, (route) => route.abort());
  await page.goto('/');
  await expectPhase(page, 'error');
  await expect(page.getByRole('alertdialog')).toContainText('textures/paving.png');

  await page.unroute(PAVING_URL);
  await page.getByRole('button', { name: 'Thử lại' }).click();
  // The retry shows the loading bar again, from the start.
  await expectPhase(page, 'loading');
  await expect(page.getByRole('progressbar')).toBeVisible();
  await expectPhase(page, 'title', LOAD_TIMEOUT);
});

test('shows loading progress while assets are pending', async ({ page }) => {
  const gate = Promise.withResolvers<undefined>();
  await page.route(PAVING_URL, async (route) => {
    await gate.promise;
    await route.continue();
  });
  await page.goto('/', { waitUntil: 'commit' });
  await expectPhase(page, 'loading');
  const bar = page.getByRole('progressbar');
  await expect(bar).toBeVisible();
  await expect(bar).toHaveAttribute('aria-valuemin', '0');
  await expect(bar).toHaveAttribute('aria-valuemax', '100');
  await expect(page.getByText(/^\d+%$/)).toBeVisible();
  await expect(page.getByText('ngoài đời hãy để các bạn chó yên bình')).toBeVisible();

  // Well past the two seconds the bar takes by itself, it still waits for the missing file: some
  // way along, because the other files are in, and not full.
  await page.waitForTimeout(3500);
  await expectPhase(page, 'loading');
  const shown = Number(await bar.getAttribute('aria-valuenow'));
  expect(shown).toBeGreaterThan(0);
  expect(shown).toBeLessThan(100);

  gate.resolve(undefined);
  await expectPhase(page, 'title', LOAD_TIMEOUT);
});

test('explains missing WebGL support', async ({ page }) => {
  const problems = watchProblems(page);
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto('/');
  await expectPhase(page, 'error');
  await expect(page.getByRole('alertdialog')).toContainText('WebGL 2');
  expect(problems).toEqual([]);
});

test('recovers from a lost WebGL context', async ({ page }) => {
  await startGame(page);
  await page.evaluate(() => {
    const extension = document
      .querySelector('canvas')
      ?.getContext('webgl2')
      ?.getExtension('WEBGL_lose_context');
    if (!extension) throw new Error('WEBGL_lose_context unavailable');
    extension.loseContext();
    Object.assign(window, {
      restoreContext: () => {
        extension.restoreContext();
      },
    });
  });
  await expectPhase(page, 'recovering');

  await page.evaluate(() => {
    (window as unknown as { restoreContext: () => void }).restoreContext();
  });
  await expectPhase(page, 'running');
  // The status changes just before the first frame on the restored context is drawn.
  await expect.poll(async () => countColors(page, await captureCanvas(page))).toBeGreaterThan(40);
});
