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

// Walking the length of the main lane and waiting for a dog to go home takes its time.
test.describe.configure({ timeout: 90_000 });
const PATIENCE = 25_000;

/** The spawn on the dike road, in front of the village gate. */
const SPAWN = { x: 0, z: 5.5 };
/** The bamboo hedge with the village gate in it. */
const GATE_LINE = -1;
/** Vàng's yard opens onto the main lane here, and this is where it lies in wait. */
const VANG_GATE = -13.8;
const VANG_HOME = { x: -5.2, z: -15.2 };
const AT_PEACE = ['IDLE', 'WANDER'];

const fromVangsHome = (telemetry: Telemetry): number =>
  Math.hypot(Number(telemetry['vang.x']) - VANG_HOME.x, Number(telemetry['vang.z']) - VANG_HOME.z);

const waitForVang = (page: Page, state: string, timeout?: number) =>
  waitForTelemetry(page, `Vàng is ${state}`, (t) => t['vang.state'] === state, timeout);

test.describe('with the keyboard', () => {
  test.skip(({ isMobile }) => isMobile, 'keyboard');

  test('walks in through the gate and up the lane, where Vàng chases the visitor off', async ({
    page,
  }) => {
    const problems = watchProblems(page);
    await startWithTelemetry(page);
    const start = await readTelemetry(page);
    expect([start.x, start.y, start.z]).toEqual([SPAWN.x, 0, SPAWN.z]);
    expect(AT_PEACE).toContain(start['vang.state']);
    expect(AT_PEACE).toContain(start['muc.state']);

    // Straight ahead: through the gate and up the main lane, on the ground all the way.
    await page.keyboard.down('KeyW');
    await page.keyboard.down('ShiftLeft');
    const inside = await waitForTelemetry(page, 'through the gate', ({ z }) => z < GATE_LINE - 3);
    expect(Math.abs(inside.x)).toBeLessThan(0.5);
    await waitForTelemetry(page, 'up the lane', ({ z }) => z < VANG_GATE + 4, PATIENCE);
    await page.keyboard.up('ShiftLeft');
    const atGate = await waitForTelemetry(page, 'at the gate', ({ z }) => z < VANG_GATE + 0.3);
    await page.keyboard.up('KeyW');
    expect(atGate.y).toBe(0);

    // Sideways into the yard, until the dog has had enough.
    await page.keyboard.down('KeyA');
    await waitForTelemetry(page, 'close to Vàng', (t) => Number(t['vang.distance']) < 3.8);
    await page.keyboard.up('KeyA');
    await waitForVang(page, 'CHASE_PLAYER', PATIENCE);
    const caught = await waitForTelemetry(page, 'caught', (t) => t['vang.reason'] === 'caught');
    // It has the visitor by the shorts, at arm's length, and hangs on.
    expect(caught['vang.state']).toBe('TUG');
    expect(caught['vang.distance']).toBeGreaterThan(0.6);

    // The road outside the gate is out of its reach: it gives up and goes home.
    await page.keyboard.press('KeyR');
    await waitForTelemetry(page, 'respawned', ({ x, z }) => x === SPAWN.x && z === SPAWN.z);
    await waitForVang(page, 'RETURN_HOME', PATIENCE);
    const home = await waitForVang(page, 'IDLE', PATIENCE);
    expect(fromVangsHome(home)).toBeLessThan(0.5);
    expect(problems).toEqual([]);
  });

  test('follows the dike road past the market and the school, and wades into the paddies', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await startWithTelemetry(page);
    await page.keyboard.down('ShiftLeft');

    // A hundred and thirty metres east, past the village hall, the market and the turning to xóm
    // Đồng, up to the school: the road is everybody's. (Its far end is a unit test's business.)
    await page.keyboard.down('KeyD');
    const east = await waitForTelemetry(page, 'level with the school', ({ x }) => x > 130, 45_000);
    expect(east).toMatchObject({ y: 0, encounter: 'none' });
    await page.keyboard.up('KeyD');

    await page.keyboard.down('KeyS');
    // Down from the road into the mud, where nobody runs, and no farther than the paddies go.
    const mud = await waitForTelemetry(page, 'in the mud', ({ y }) => y < -0.2, PATIENCE);
    expect(mud.z).toBeGreaterThan(8);
    const south = await waitForTelemetry(
      page,
      'at the end of the paddies',
      ({ z, speed }) => z > 12 && speed < 0.1,
      PATIENCE,
    );
    expect(south.z).toBeLessThan(42);
  });
});

test.describe('with touch', () => {
  test.skip(({ isMobile }) => !isMobile, 'touch');

  test('walks into the village with the joystick and is chased out of a yard', async ({
    page,
    browserName,
  }) => {
    const problems = watchProblems(page);
    await startWithTelemetry(page);
    const fingers = await createFingers(page, browserName);
    const box = await page.getByRole('group', { name: 'Cần di chuyển' }).boundingBox();
    if (!box) throw new Error('No joystick');
    const stick = { x: box.x + box.width / 2, y: box.y + box.height / 2 };

    await fingers.down(1, stick);
    await fingers.move(1, { x: stick.x, y: stick.y - 48 });
    const inside = await waitForTelemetry(page, 'through the gate', ({ z }) => z < GATE_LINE - 3);
    expect(Math.abs(inside.x)).toBeLessThan(0.5);
    await waitForTelemetry(page, 'at the gate', ({ z }) => z < VANG_GATE + 0.3, PATIENCE);
    await fingers.move(1, { x: stick.x - 48, y: stick.y });
    await waitForTelemetry(page, 'close to Vàng', (t) => Number(t['vang.distance']) < 3.8);
    await fingers.up(1);

    await waitForVang(page, 'CHASE_PLAYER', PATIENCE);
    await waitForTelemetry(page, 'caught', (t) => t['vang.reason'] === 'caught');

    await page.getByRole('button', { name: 'Tạm dừng' }).click();
    await page.getByRole('button', { name: 'Về điểm an toàn' }).click();
    await expectPhase(page, 'running');
    await waitForTelemetry(page, 'respawned', ({ x, z }) => x === SPAWN.x && z === SPAWN.z);
    await waitForVang(page, 'RETURN_HOME', PATIENCE);
    const home = await waitForVang(page, 'IDLE', PATIENCE);
    expect(fromVangsHome(home)).toBeLessThan(0.5);
    expect(problems).toEqual([]);
  });
});
