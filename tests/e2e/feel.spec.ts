import { expect, test, type Page } from '@playwright/test';
import {
  createFingers,
  hasWebAudio,
  readTelemetry,
  startWithTelemetry,
  waitForTelemetry,
  watchProblems,
} from './helpers';
import { keyboardMover, touchMover, type Mover } from './movers';
import { RECORDINGS } from '../../src/game/audio/recordings';

test.describe.configure({ timeout: 90_000 });

const RECORDED = Object.keys(RECORDINGS).length;

async function moverFor(page: Page, browserName: string, isMobile: boolean): Promise<Mover> {
  if (!isMobile) return keyboardMover(page);
  return touchMover(page, await createFingers(page, browserName));
}

/** Watches the play for a while: the most that was heard at once, and the most dust in the air. */
async function watch(page: Page, milliseconds: number) {
  let [loudest, voices, dust, rush] = [0, 0, 0, 0];
  for (const end = Date.now() + milliseconds; Date.now() < end;) {
    const t = await readTelemetry(page);
    loudest = Math.max(loudest, Number(t['audio.level']));
    voices = Math.max(voices, Number(t['audio.voices']));
    dust = Math.max(dust, Number(t['feel.dust']));
    rush = Math.max(rush, Number(t['feel.rush']));
    await page.waitForTimeout(40);
  }
  return { loudest, voices, dust, rush };
}

test('steps are heard, a landing raises dust, and nothing is loud or left out', async ({
  page,
  browserName,
  isMobile,
}) => {
  const problems = watchProblems(page);
  await startWithTelemetry(page);
  const mover = await moverFor(page, browserName, isMobile);
  // Every recording, of the dogs and of the monk, arrived and could be unpacked in this browser, if it has sound.
  const sound = await hasWebAudio(page);
  const start = await waitForTelemetry(page, 'sound runs, recordings included', (t) =>
    sound
      ? t['audio.state'] === 'running' && t['audio.recordings'] === RECORDED
      : t['audio.state'] === 'unavailable',
  );

  // Up the road and in through the gate at a run.
  await mover.head({ x: 0, z: -1 });
  const running = await watch(page, 3000);
  await mover.head({ x: 0, z: 0 });
  const ran = await readTelemetry(page);
  if (sound) {
    // Sixteen or so steps and the tune behind them; nowhere near what would be too many at once.
    expect(Number(ran['audio.played']) - Number(start['audio.played'])).toBeGreaterThanOrEqual(8);
    expect(running.voices).toBeGreaterThan(0);
    expect(running.voices).toBeLessThanOrEqual(32);
    expect(running.loudest).toBeGreaterThan(0.002);
    expect(running.loudest).toBeLessThan(0.3);
  }
  // Speed is seen as well: the view widens at a run.
  expect(running.rush).toBeGreaterThan(0.5);

  await mover.jump('Nhảy');
  const jumped = await watch(page, 1500);
  expect(jumped.dust).toBeGreaterThanOrEqual(1);
  const calm = await waitForTelemetry(page, 'the dust settles', (t) => t['feel.dust'] === 0);
  expect(calm['audio.dropped']).toBe(0);
  // How fast it is drawn is measured with `npm run measure`, with nothing else going on.
  expect(calm.fps).toBeGreaterThan(5);
  expect(problems).toEqual([]);
});

test.describe('for whoever asked for less motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('the view does not widen with speed', async ({ page, browserName, isMobile }) => {
    await startWithTelemetry(page);
    const mover = await moverFor(page, browserName, isMobile);
    await mover.head({ x: 0, z: -1 });
    const running = await watch(page, 2500);
    await mover.head({ x: 0, z: 0 });
    expect((await readTelemetry(page)).z).toBeLessThan(0);
    expect(running.rush).toBe(0);
  });
});
