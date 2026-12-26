import { expect, type Locator, type Page } from '@playwright/test';
import { readTelemetry, waitForTelemetry, type Fingers, type Telemetry } from './helpers';
import { directionTo, WAY_REACH, type Spot } from './pursuitPath';

const THUMB = 1;
const ACTION = 3;

export const button = (page: Page, name: string): Locator =>
  page.getByRole('button', { name, exact: true });

export async function centerOf(locator: Locator): Promise<{ x: number; y: number }> {
  const box = await locator.boundingBox();
  if (!box) throw new Error('Element is not visible');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Something that moves the player in one of the directions of the map; north is negative z. */
export interface Mover {
  /** Sets the direction to move in; `{ x: 0, z: 0 }` stands still. Keys can walk as well. */
  head(direction: Spot, sprint?: boolean): Promise<void>;
  /** Presses "interact". */
  interact(label: string): Promise<void>;
  /** Presses "jump": on the bicycle that gets the rider off, and the button says so. */
  jump(label: string): Promise<void>;
  /** Throws a sandal. */
  throwSandal(): Promise<void>;
}

/** The throw button says how many sandals are left; it is found by how its name begins. */
const thrower = (page: Page): Locator => page.getByRole('button', { name: /^Ném dép/ });

/** W, A, S and D with the camera looking north, as it does after the start. At a sprint, unless told not to. */
export function keyboardMover(page: Page): Mover {
  const held = new Set<string>();
  const set = async (key: string, down: boolean): Promise<void> => {
    if (down === held.has(key)) return;
    if (down) {
      held.add(key);
      await page.keyboard.down(key);
    } else {
      held.delete(key);
      await page.keyboard.up(key);
    }
  };
  return {
    async head({ x, z }, sprint = true) {
      await set('ShiftLeft', sprint && (x !== 0 || z !== 0));
      await set('KeyW', z < 0);
      await set('KeyS', z > 0);
      await set('KeyA', x < 0);
      await set('KeyD', x > 0);
    },
    async interact() {
      await page.keyboard.press('KeyE');
    },
    async jump() {
      await page.keyboard.press('Space');
    },
    async throwSandal() {
      await page.keyboard.press('KeyF');
    },
  };
}

/** The joystick, with sprint switched on, and the interact button. */
export async function touchMover(page: Page, fingers: Fingers): Promise<Mover> {
  const stick = await centerOf(page.getByRole('group', { name: 'Cần di chuyển' }));
  await fingers.down(ACTION, await centerOf(button(page, 'Chạy')));
  await fingers.up(ACTION);
  await expect(button(page, 'Chạy')).toHaveAttribute('aria-pressed', 'true');
  let down = false;
  let heading = { x: 0, z: 0 };
  return {
    async head({ x, z }) {
      // The thumb stays where it is while the direction does: every move costs a round trip.
      if (x === heading.x && z === heading.z) return;
      heading = { x, z };
      if (x === 0 && z === 0) {
        if (down) await fingers.up(THUMB);
        down = false;
        return;
      }
      if (!down) await fingers.down(THUMB, stick);
      down = true;
      const length = Math.hypot(x, z);
      await fingers.move(THUMB, { x: stick.x + (x / length) * 48, y: stick.y + (z / length) * 48 });
    },
    async interact(label) {
      await fingers.down(ACTION, await centerOf(button(page, label)));
      await fingers.up(ACTION);
    },
    async jump(label) {
      await fingers.down(ACTION, await centerOf(button(page, label)));
      await fingers.up(ACTION);
    },
    async throwSandal() {
      await fingers.down(ACTION, await centerOf(thrower(page)));
      await fingers.up(ACTION);
    },
  };
}

/** Looks at somebody who does not move, although they try to, before they try something else. */
const STUCK_AFTER = 5;

/** Where the shorter part of the way to a spot ends: one of eight directions leaves it out. */
function besideTheWay(from: Spot, to: Spot): Spot {
  const isAcross = Math.abs(to.x - from.x) > Math.abs(to.z - from.z);
  return isAcross ? { x: from.x, z: to.z } : { x: to.x, z: from.z };
}

/**
 * Walks from spot to spot, deciding the direction anew from the live position about ten times a
 * second, until the last spot is reached or `done` says so. Whoever runs up against something on
 * a slow machine goes along it for a moment, as anybody would. Returns the live values at the end.
 */
export async function walk(
  page: Page,
  mover: Mover,
  way: readonly Spot[] | ((telemetry: Telemetry) => Spot),
  done: (telemetry: Telemetry) => boolean,
  timeout = 60_000,
  sprint = true,
): Promise<Telemetry> {
  const spots = typeof way === 'function' ? null : [...way];
  const deadline = Date.now() + timeout;
  let telemetry = await readTelemetry(page);
  let stuck = 0;
  while (!done(telemetry)) {
    if (Date.now() > deadline) throw new Error(`Still on the way at ${JSON.stringify(telemetry)}`);
    while (
      spots?.[0] &&
      Math.hypot(spots[0].x - telemetry.x, spots[0].z - telemetry.z) <= WAY_REACH
    )
      spots.shift();
    const next = spots ? spots[0] : (way as (telemetry: Telemetry) => Spot)(telemetry);
    if (!next) break;
    stuck = telemetry.speed < 0.2 ? stuck + 1 : 0;
    const goal = stuck > STUCK_AFTER ? besideTheWay(telemetry, next) : next;
    await mover.head(directionTo(telemetry, goal, telemetry.cameraYaw), sprint);
    await page.waitForTimeout(60);
    telemetry = await readTelemetry(page);
  }
  await mover.head({ x: 0, z: 0 });
  return telemetry;
}

/**
 * Walks up to something and stands there. On a slow machine a sprint carries on for a step or two
 * after `done` held; whoever has run past it turns round and walks back, right up to the last
 * spot: some things are in reach only from closer than `WAY_REACH`.
 */
export async function walkUpTo(
  page: Page,
  mover: Mover,
  way: readonly Spot[],
  done: (telemetry: Telemetry) => boolean,
): Promise<Telemetry> {
  const last = way.at(-1);
  if (!last) throw new Error('No way to walk');
  await walk(page, mover, way, done);
  for (let attempt = 0; attempt < 6; attempt += 1) {
    await walk(page, mover, () => last, done, 20_000, false);
    const there = await waitForTelemetry(page, 'standing', ({ speed }) => speed === 0);
    if (done(there)) return there;
  }
  throw new Error('Ran past it six times');
}
