/**
 * Measures the built game in a real browser: frame times, draw calls and triangles per level of
 * quality, what a visit downloads, and whether memory stays level over many visits to the title.
 *
 *   npm run build && npm run measure
 *   npm run measure -- --only frames --route market --out measurements.json
 *
 * Every part takes about a minute. Nothing else should run meanwhile: the frames are measured one
 * after the other for the same reason. The numbers are those of the machine it runs on; say which
 * one when you write them down.
 */
import { writeFileSync } from 'node:fs';
import { arch, cpus, release, type } from 'node:os';
import { parseArgs } from 'node:util';
import { chromium, devices } from '@playwright/test';
import { preview } from 'vite';

const { values: options } = parseArgs({
  options: {
    /** What to serve: the production build. */
    dir: { type: 'string', default: 'dist' },
    /** One of `frames`, `download` and `memory`; all of them if left out. */
    only: { type: 'string' },
    /** Where the frames are counted: `hamlet` or `market`. */
    route: { type: 'string', default: 'hamlet' },
    /** Only the devices whose name contains this, e.g. `2560`. */
    device: { type: 'string', default: '' },
    /** Writes the results to this file as JSON as well. */
    out: { type: 'string' },
    /** Browser channel: `chromium`, `chrome` or `msedge`. */
    channel: { type: 'string', default: 'chromium' },
  },
});

const PORT = 4179;
/** What the pause menu calls the way back to the title. */
const TITLE_BUTTON = 'Về màn hình chính';
/** And what the field for the player's name is called. */
const NAME_FIELD = 'Tên của bạn';
const SETTINGS_KEY = 'choc-cho.settings';
const DESKTOP = { viewport: { width: 1280, height: 720 } };
const PHONE = devices['Pixel 7 landscape'];
const SETUPS = [
  { name: 'Desktop 1280×720', context: DESKTOP, slowdown: 1, levels: ['low', 'medium', 'high'] },
  {
    name: 'Desktop 2560×1440',
    context: { viewport: { width: 2560, height: 1440 } },
    slowdown: 1,
    levels: ['high'],
  },
  {
    name: 'Pixel 7 landscape, CPU 4× slower',
    context: PHONE,
    slowdown: 4,
    levels: ['low', 'medium'],
  },
];
/** Keys held one after the other, and for how long: the places that are the most to draw. */
const ROUTES = {
  // In through the gate and up the main lane, past Vàng's yard, to the friends at the crossroads.
  hamlet: [
    [['KeyW', 'ShiftLeft'], 3600],
    [['KeyD', 'ShiftLeft'], 500],
    [['KeyA', 'ShiftLeft'], 900],
  ],
  // East along the dike road to the arch, and in between the market's stalls.
  market: [
    [['KeyD', 'ShiftLeft'], 10800],
    [['KeyW', 'ShiftLeft'], 2600],
  ],
};

const server = await preview({
  build: { outDir: options.dir },
  preview: { port: PORT, strictPort: true },
  logLevel: 'warn',
});
const url = `http://localhost:${String(PORT)}/`;
const browser = await chromium.launch({ channel: options.channel });
const results = {
  machine: `${cpus()[0]?.model.trim() ?? 'unknown CPU'}, ${type()} ${release()} ${arch()}`,
  browser: `${options.channel} ${browser.version()}`,
  renderer: '',
  frames: [],
  download: null,
  memory: [],
};

try {
  const wants = (part) => options.only === undefined || options.only === part;
  if (wants('download')) results.download = await measureDownload();
  if (wants('frames')) await measureFrames(options.route);
  if (wants('memory')) results.memory = await measureMemory();
} finally {
  await browser.close();
  await server.close();
}
console.log(`${results.machine}; ${results.browser}; ${results.renderer}`);
if (options.out) writeFileSync(options.out, `${JSON.stringify(results, null, 2)}\n`);

/** What the first visit takes over the network, by kind, and when it can be played. */
async function measureDownload() {
  const context = await browser.newContext(DESKTOP);
  const page = await context.newPage();
  const session = await context.newCDPSession(page);
  await session.send('Network.enable');
  const kinds = new Map();
  const requests = new Map();
  session.on('Network.responseReceived', ({ requestId, response }) => {
    requests.set(requestId, response.url);
  });
  session.on('Network.loadingFinished', ({ requestId, encodedDataLength }) => {
    const extension = /\.(\w+)(?:\?|$)/.exec(requests.get(requestId) ?? '')?.[1] ?? 'html';
    const kind = kinds.get(extension) ?? { files: 0, bytes: 0 };
    kinds.set(extension, { files: kind.files + 1, bytes: kind.bytes + encodedDataLength });
  });
  await page.goto(url);
  await page.waitForSelector('[data-phase="title"]', { state: 'attached' });
  await page.waitForTimeout(1500);
  await context.close();
  const files = Object.fromEntries(
    [...kinds].map(([kind, { files, bytes }]) => [kind, { files, kB: round(bytes / 1000) }]),
  );
  const total = [...kinds.values()].reduce((sum, { bytes }) => sum + bytes, 0);
  console.log(`Download of a first visit: ${(total / 1000).toFixed(0)} kB`, JSON.stringify(files));
  return { totalKB: round(total / 1000), files };
}

/** Plays a route at each level of quality and counts what is drawn. */
async function measureFrames(route) {
  const legs = ROUTES[route];
  if (!legs) throw new Error(`No route ${route}`);
  for (const { name, context: device, slowdown, levels } of SETUPS) {
    if (!name.includes(options.device)) continue;
    for (const level of levels) {
      const { context, page } = await play(device, level, slowdown);
      await page.evaluate(() => {
        window.measured.on = true;
      });
      for (const [keys, time] of legs) {
        for (const key of keys) await page.keyboard.down(key);
        await page.waitForTimeout(time);
        for (const key of keys) await page.keyboard.up(key);
      }
      const { renderer, ...stats } = await page.evaluate(readFrames);
      results.renderer = renderer;
      results.frames.push({ setup: name, level, route, ...stats });
      console.log(
        `${name}, ${level}, ${route}: ${stats.fps.toFixed(1)} fps, ` +
          `p95 ${stats.p95.toFixed(1)} ms, worst ${stats.worst.toFixed(1)} ms, ` +
          `at most ${String(stats.draws)} draws and ${(stats.triangles / 1000).toFixed(0)}k triangles`,
      );
      await context.close();
    }
  }
}

/** Goes from the title into the game and back many times: the heap and the GPU must level out. */
async function measureMemory() {
  const { context, page } = await play(DESKTOP, 'medium', 1);
  const session = await context.newCDPSession(page);
  const trend = [];
  for (let visit = 0; visit <= 12; visit += 1) {
    if (visit > 0) {
      await page.keyboard.down('KeyW');
      await page.keyboard.down('ShiftLeft');
      await page.waitForTimeout(1000);
      await page.keyboard.up('ShiftLeft');
      await page.keyboard.up('KeyW');
      await page.keyboard.press('Escape');
      await page.waitForSelector('[data-phase="paused"]', { state: 'attached' });
      await page.locator('.panel button', { hasText: TITLE_BUTTON }).click();
      await page.waitForSelector('[data-phase="title"]', { state: 'attached' });
      await enter(page);
    }
    if (visit % 3 !== 0) continue;
    await session.send('HeapProfiler.collectGarbage');
    const now = await page.evaluate(() => ({
      heapMB: performance.memory.usedJSHeapSize / 1e6,
      gpuObjects: window.measured.objects,
    }));
    trend.push({ visits: visit, heapMB: round(now.heapMB), gpuObjects: now.gpuObjects });
    console.log(
      `After ${String(visit)} visits: heap ${now.heapMB.toFixed(1)} MB, ` +
        `${String(now.gpuObjects)} buffers and textures`,
    );
  }
  await context.close();
  return trend;
}

/** Opens the game at a level of quality and enters it, with everything drawn being counted. */
async function play(device, level, slowdown) {
  const context = await browser.newContext(device);
  const page = await context.newPage();
  if (slowdown > 1) {
    const session = await context.newCDPSession(page);
    await session.send('Emulation.setCPUThrottlingRate', { rate: slowdown });
  }
  await page.addInitScript(countDraws);
  await page.addInitScript(
    ([key, graphicsQuality]) => {
      localStorage.setItem(key, JSON.stringify({ version: 1, settings: { graphicsQuality } }));
    },
    [SETTINGS_KEY, level],
  );
  await page.goto(url);
  await page.waitForSelector('[data-phase="title"]', { state: 'attached', timeout: 60_000 });
  await enter(page, true);
  await page.waitForTimeout(500);
  return { context, page };
}

/** Whoever plays for the first time is asked for a name before that. */
async function enter(page, isNew = false) {
  await page.locator('.title__primary').click();
  if (isNew) {
    await page.getByRole('textbox', { name: NAME_FIELD }).fill('Bin');
    await page.keyboard.press('Enter');
  }
  await page.waitForSelector('[data-phase="running"]', { state: 'attached' });
}

/** Runs in the page, before anything else: counts draws, triangles and what lives on the GPU. */
function countDraws() {
  const measured = { on: false, frames: [], draws: 0, triangles: 0, objects: 0 };
  window.measured = measured;
  let [calls, corners] = [0, 0];
  const gl = WebGL2RenderingContext.prototype;
  const wrap = (name, before) => {
    const original = gl[name];
    gl[name] = function (...args) {
      before(args);
      return original.apply(this, args);
    };
  };
  const count = (vertices, instances = 1) => {
    calls += 1;
    corners += vertices * instances;
  };
  wrap('drawElements', ([, vertices]) => count(vertices));
  wrap('drawArrays', ([, , vertices]) => count(vertices));
  wrap('drawElementsInstanced', ([, vertices, , , instances]) => count(vertices, instances));
  wrap('drawArraysInstanced', ([, , vertices, instances]) => count(vertices, instances));
  for (const kind of ['Buffer', 'Texture', 'VertexArray', 'Program', 'Framebuffer']) {
    wrap(`create${kind}`, () => (measured.objects += 1));
    wrap(`delete${kind}`, () => (measured.objects -= 1));
  }
  let last = performance.now();
  const tick = (now) => {
    if (measured.on) {
      measured.frames.push(now - last);
      measured.draws = Math.max(measured.draws, calls);
      measured.triangles = Math.max(measured.triangles, corners / 3);
    }
    [calls, corners] = [0, 0];
    last = now;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/** Runs in the page: the frames since counting began, summed up. */
function readFrames() {
  const { frames, draws, triangles } = window.measured;
  const sorted = [...frames].sort((a, b) => a - b);
  const sum = frames.reduce((total, time) => total + time, 0);
  const probe = document.createElement('canvas').getContext('webgl2');
  const info = probe?.getExtension('WEBGL_debug_renderer_info');
  const one = (value) => Math.round(value * 10) / 10;
  return {
    fps: one((frames.length * 1000) / sum),
    p95: one(sorted[Math.floor(sorted.length * 0.95)] ?? 0),
    worst: one(sorted.at(-1) ?? 0),
    draws,
    triangles: Math.round(triangles),
    renderer: info ? String(probe.getParameter(info.UNMASKED_RENDERER_WEBGL)) : 'unknown GPU',
  };
}

function round(value) {
  return Math.round(value * 10) / 10;
}
