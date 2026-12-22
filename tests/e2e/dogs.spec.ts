import { expect, test, type Page } from '@playwright/test';
import {
  createFingers,
  expectPhase,
  readTelemetry,
  startWithTelemetry,
  waitForTelemetry,
  watchProblems,
  type Telemetry,
} from './helpers';

// A dog takes its time to calm down and walk home; these tests are longer than the others.
test.describe.configure({ timeout: 90_000 });
/** Long enough for a dog to calm down or get home on a machine that is busy with other tests. */
const PATIENCE = 25_000;

const VANG_HOME = { x: -6, z: 18.8 };
const MUC_HOME = { x: 5.6, z: 2.6 };
const AT_PEACE = ['IDLE', 'WANDER'];

const fromHome = (telemetry: Telemetry, id: string, home: { x: number; z: number }): number =>
  Math.hypot(Number(telemetry[`${id}.x`]) - home.x, Number(telemetry[`${id}.z`]) - home.z);

/** Waits for a dog to be in a state and returns the live values of that moment. */
const waitForState = (page: Page, id: string, state: string, timeout?: number) =>
  waitForTelemetry(page, `${id} is ${state}`, (t) => t[`${id}.state`] === state, timeout);

test.describe('with the keyboard', () => {
  test.skip(({ isMobile }) => isMobile, 'keyboard');

  test('Vàng warns, chases, catches, calms down and goes home', async ({ page }) => {
    const problems = watchProblems(page);
    await startWithTelemetry(page, 'practice');
    const start = await readTelemetry(page);
    expect(AT_PEACE).toContain(start['vang.state']);
    expect(AT_PEACE).toContain(start['muc.state']);

    // Backwards and to the left: towards the corner where Vàng lives.
    await page.keyboard.down('KeyS');
    await page.keyboard.down('KeyA');
    // It stays where it is while it warns: a dog that was strolling brakes first.
    const warned = await waitForTelemetry(
      page,
      'Vàng stands and warns',
      (t) =>
        ['NOTICE_PLAYER', 'BARK_REACT'].includes(String(t['vang.state'])) &&
        Number(t['vang.speed']) < 0.5,
    );
    expect(warned['vang.sees']).toBe(true);
    await waitForTelemetry(page, 'close to Vàng', (t) => Number(t['vang.distance']) < 3.8);
    await page.keyboard.up('KeyA');
    await page.keyboard.up('KeyS');

    await waitForTelemetry(
      page,
      'Vàng runs for the player',
      (t) => t['vang.state'] === 'CHASE_PLAYER' && Number(t['vang.speed']) > 2,
    );
    const caught = await waitForTelemetry(page, 'caught', (t) => t['vang.reason'] === 'caught');
    expect(caught['vang.state']).toBe('COOLDOWN');
    // Right in front of the player, not inside.
    expect(caught['vang.distance']).toBeGreaterThan(0.6);
    expect(caught['vang.distance']).toBeLessThan(1.1);

    // Back to the spawn, which is out of its way.
    await page.keyboard.press('KeyR');
    await waitForState(page, 'vang', 'RETURN_HOME', PATIENCE);
    const home = await waitForState(page, 'vang', 'IDLE', PATIENCE);
    expect(home['vang.reason']).toBe('arrived');
    expect(fromHome(home, 'vang', VANG_HOME)).toBeLessThan(0.5);
    expect(problems).toEqual([]);
  });

  test('Mực runs away from the player and comes back when left alone', async ({ page }) => {
    const problems = watchProblems(page);
    await startWithTelemetry(page, 'practice');

    // Down to the front wall, then along it to where Mực lives.
    await page.keyboard.down('KeyW');
    await waitForTelemetry(page, 'near the gate', ({ z }) => z < 3.4, PATIENCE);
    await page.keyboard.up('KeyW');
    await page.keyboard.down('KeyD');
    const fleeing = await waitForState(page, 'muc', 'FLEE_PLAYER', PATIENCE);
    await page.keyboard.up('KeyD');
    expect(fleeing['muc.reason']).toBe('provoked');

    const away = await waitForTelemetry(
      page,
      'Mực keeps its distance',
      (t) => Number(t['muc.distance']) > 6,
    );
    expect(['FLEE_PLAYER', 'COOLDOWN']).toContain(away['muc.state']);

    // It was never caught: it stops because it is tired or out of sight.
    const resting = await waitForState(page, 'muc', 'COOLDOWN', PATIENCE);
    expect(['tired', 'shaken-off']).toContain(resting['muc.reason']);
    await page.keyboard.press('KeyR');
    await waitForState(page, 'muc', 'RETURN_HOME', PATIENCE);
    const home = await waitForState(page, 'muc', 'IDLE', PATIENCE);
    expect(fromHome(home, 'muc', MUC_HOME)).toBeLessThan(0.5);
    expect(problems).toEqual([]);
  });
});

test.describe('with touch', () => {
  test.skip(({ isMobile }) => !isMobile, 'touch');

  test('a dog chases a player who walks up to it with the joystick', async ({
    page,
    browserName,
  }) => {
    const problems = watchProblems(page);
    await startWithTelemetry(page, 'practice');
    const fingers = await createFingers(page, browserName);
    const box = await page.getByRole('group', { name: 'Cần di chuyển' }).boundingBox();
    if (!box) throw new Error('No joystick');
    const stick = { x: box.x + box.width / 2, y: box.y + box.height / 2 };

    // Backwards and to the left: towards the corner where Vàng lives.
    await fingers.down(1, stick);
    await fingers.move(1, { x: stick.x - 34, y: stick.y + 34 });
    await waitForTelemetry(page, 'close to Vàng', (t) => Number(t['vang.distance']) < 3.8);
    await fingers.up(1);

    await waitForState(page, 'vang', 'CHASE_PLAYER');
    await waitForTelemetry(page, 'caught', (t) => t['vang.reason'] === 'caught');

    // Back to the safe spot from the pause menu; the dog goes home by itself.
    await page.getByRole('button', { name: 'Tạm dừng' }).click();
    await page.getByRole('button', { name: 'Về điểm an toàn' }).click();
    await expectPhase(page, 'running');
    await waitForState(page, 'vang', 'RETURN_HOME', PATIENCE);
    const home = await waitForState(page, 'vang', 'IDLE', PATIENCE);
    expect(fromHome(home, 'vang', VANG_HOME)).toBeLessThan(0.5);
    expect(problems).toEqual([]);
  });
});
