import { expect, test, type Page } from '@playwright/test';
import { expectPhase, watchProblems } from './helpers';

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

async function expectCanvasFillsViewport(page: Page): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const canvas = document.querySelector('canvas');
        const ratio = Math.min(window.devicePixelRatio, 2);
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
  await page.goto('/');
  await expect(page).toHaveTitle(/CHỌC CHÓ/);
  await expectPhase(page, 'running');
  await expectCanvasFillsViewport(page);

  expect(await countColors(page, await captureCanvas(page))).toBeGreaterThan(40);
  expect(problems).toEqual([]);
});

test('pauses when hidden, freezes the scene and resumes on request', async ({ page }) => {
  const problems = watchProblems(page);
  await page.goto('/');
  await expectPhase(page, 'running');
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
  await page.goto('/');
  await expectPhase(page, 'running');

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
  await expectPhase(page, 'running');
});

test('shows loading progress while assets are pending', async ({ page }) => {
  const gate = Promise.withResolvers<undefined>();
  await page.route(PAVING_URL, async (route) => {
    await gate.promise;
    await route.continue();
  });
  await page.goto('/', { waitUntil: 'commit' });
  await expectPhase(page, 'loading');
  await expect(page.getByRole('progressbar')).toBeVisible();

  gate.resolve(undefined);
  await expectPhase(page, 'running');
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
  await page.goto('/');
  await expectPhase(page, 'running');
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
