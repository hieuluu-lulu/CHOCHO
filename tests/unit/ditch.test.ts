import { beforeAll, describe, expect, it } from 'vitest';
import { DITCH_CONFIG, FLINGS, SOAK, TUMBLES, type TumbleStyle } from '../../src/data/ditch';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { Ditches, type DitchFall } from '../../src/game/ditch/Ditches';
import { Footing, type Slip } from '../../src/game/ditch/Footing';
import { Tumble, type TumbleEvent } from '../../src/game/ditch/Tumble';
import { Bicycle } from '../../src/game/entities/Bicycle/Bicycle';
import { PlayerController } from '../../src/game/entities/Player/PlayerController';
import type { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import { COUNTRY_CHANNELS, COUNTRY_LANDSCAPE } from '../../src/game/world/countryside/fields';
import { MOUTHS } from '../../src/game/world/countryside/waterworks';
import { DITCH } from '../../src/game/world/neighborhood/layout';
import { CANAL_LEVEL, insideOf } from '../../src/game/world/terrain/Channel';
import { actionsWith } from './actionsWith';
import { createNeighborhoodNav } from './neighborhoodMap';

const DT = 1 / 60;
const land = COUNTRY_LANDSCAPE;
const { radius, height } = PLAYER_CONFIG;
let world: CollisionWorld;
let ditches: Ditches;
beforeAll(() => {
  ({ world } = createNeighborhoodNav());
  ditches = new Ditches(world, COUNTRY_CHANNELS);
}, 120_000);

/** Somebody on foot who heads one way until they fall, or for so long. */
function run(
  from: { x: number; z: number; yaw: number },
  how: { sprint?: boolean; jumpAt?: number; seconds?: number } = {},
): { slip: Slip | null; player: PlayerController; lowest: number } {
  const { x, z, yaw } = from;
  const player = new PlayerController(world, { x, y: world.groundHeight(x, z, 0.3, 1), z, yaw });
  const feet = new Footing(world, ditches, player);
  let lowest = Infinity;
  for (let step = 0; step < (how.seconds ?? 2.5) / DT; step += 1) {
    const jumps = how.jumpAt !== undefined && Math.abs(step * DT - how.jumpAt) < DT / 2;
    player.step(
      DT,
      actionsWith({ moveY: 1, sprint: how.sprint ?? false, jumpPressed: jumps }),
      yaw,
    );
    lowest = Math.min(lowest, player.position.y);
    const slip = feet.onFoot(false);
    if (slip) return { slip, player, lowest };
  }
  return { slip: null, player, lowest };
}

function ride(from: { x: number; z: number; yaw: number }, sprint: boolean): Slip | null {
  const bicycle = new Bicycle(world, from);
  const player = new PlayerController(world, { ...from, y: 0 });
  const feet = new Footing(world, ditches, player);
  bicycle.mount();
  for (let step = 0; step < 4 / DT; step += 1) {
    bicycle.step(DT, actionsWith({ moveY: 1, sprint }), from.yaw);
    const slip = feet.onWheels(bicycle, false);
    if (slip) return slip;
  }
  return null;
}

/** Goes through all of a fall. Returns what happened when, and how long it took. */
function tumble(
  fall: DitchFall,
  start: { x: number; y: number; z: number },
  style: TumbleStyle,
  begins: Slip['begins'],
  look?: (fallen: Tumble) => void,
): { events: TumbleEvent[]; seconds: number; fallen: Tumble } {
  const events: TumbleEvent[] = [];
  const fallen = new Tumble(fall, start, 0, { style, begins, side: 1 }, (event) =>
    events.push(event),
  );
  let steps = 0;
  while (!fallen.over && steps < 1200) {
    fallen.step(DT);
    look?.(fallen);
    steps += 1;
  }
  return { events, seconds: steps * DT, fallen };
}

const [SOUTH, NORTH] = [Math.PI, 0];

describe('the edge of a ditch', () => {
  it('throws whoever runs over it, from either side, and nobody who walks', () => {
    for (const from of [
      { x: 34, z: DITCH.north - 3, yaw: SOUTH },
      { x: 34, z: DITCH.south + 3, yaw: NORTH },
      // The canal in the fields, which is wide.
      { x: 53, z: -100, yaw: -Math.PI / 2 },
    ]) {
      const fast = run(from, { sprint: true });
      expect(fast.slip?.begins, JSON.stringify(from)).toBe('teeter');
      // Not before the edge can be seen under their feet, and not down in the water.
      expect(
        Math.abs(ditches.near(fast.player.position.x, fast.player.position.z)?.inside ?? 9),
      ).toBeLessThan(0.75);
      expect(fast.player.position.y).toBeGreaterThan(-0.1);

      const slow = run(from, { sprint: false, seconds: 5 });
      expect(slow.slip).toBeNull();
      expect(slow.lowest, 'they have waded through it').toBeLessThan(CANAL_LEVEL);
    }
  });

  it('lets whoever runs along it run along it', () => {
    const along = run(
      { x: 24, z: DITCH.north - 0.35, yaw: -Math.PI / 2 },
      { sprint: true, seconds: 2 },
    );
    expect(along.slip).toBeNull();
    const slanting = run(
      { x: 24, z: DITCH.north - 0.9, yaw: -Math.PI / 2 - 0.2 },
      { sprint: true, seconds: 1 },
    );
    expect(slanting.slip).toBeNull();
  });

  it('can be jumped, and catches whoever jumps too short', () => {
    // At a run from right before the edge one gets over.
    const over = run(
      { x: 34, z: DITCH.north - 3, yaw: SOUTH },
      { sprint: true, jumpAt: 0.36, seconds: 1.4 },
    );
    expect(over.slip).toBeNull();
    expect(over.player.position.z).toBeGreaterThan(DITCH.south);
    // From standing beside it, at a walk, one does not.
    const short = run({ x: 34, z: DITCH.north - 1.2, yaw: SOUTH }, { jumpAt: 0.02 });
    expect(short.slip?.begins).toBe('under');
  });

  it('is nowhere on a bridge, nor where a path or a yard lies over the water', () => {
    for (const from of [
      // Over the bridge of the canal, along the path to the south gate, and over a bamboo bridge.
      { x: 54, z: -134, yaw: -Math.PI / 2 },
      { x: 0, z: 6, yaw: SOUTH },
      { x: 114.4, z: -125, yaw: SOUTH },
      { x: 20, z: -169, yaw: NORTH },
    ])
      expect(run(from, { sprint: true, seconds: 2 }).slip, JSON.stringify(from)).toBeNull();
  });

  it('throws a rider over the handlebar at speed, and nobody who rolls up to it', () => {
    for (const from of [
      { x: 34, z: DITCH.north - 5, yaw: SOUTH },
      { x: 34, z: DITCH.south + 5, yaw: NORTH },
    ]) {
      expect(ride(from, false)?.begins).toBe('fling');
      expect(ride(from, true)?.begins).toBe('fling');
    }
    expect(ride({ x: 0, z: 6, yaw: SOUTH }, true), 'over the path').toBeNull();
    // From a standstill right at the edge it only rolls down.
    expect(ride({ x: 34, z: DITCH.north - 0.75, yaw: SOUTH }, false)).toBeNull();
  });
});

describe('a fall into any ditch', () => {
  /** Both banks of every one of them, a step apart. */
  function* banks(): Generator<{ x: number; z: number; inX: number; inZ: number }> {
    for (const channel of COUNTRY_CHANNELS) {
      const { minX, maxX, minZ, maxZ } = channel;
      const alongX = maxX - minX >= maxZ - minZ;
      const [from, to] = alongX ? [minX, maxX] : [minZ, maxZ];
      for (let at = from + 0.2; at < to; at += 0.9)
        for (const side of [1, -1])
          yield alongX
            ? { x: at, z: side > 0 ? minZ - 0.1 : maxZ + 0.1, inX: 0, inZ: side }
            : { x: side > 0 ? minX - 0.1 : maxX + 0.1, z: at, inX: side, inZ: 0 };
    }
  }

  it('ends on dry land within seconds, wherever it happens, and never through a wall', () => {
    let [falls, own, spots] = [0, 0, 0];
    for (const { x, z, inX, inZ } of banks()) {
      if (world.isOutOfBounds({ x, y: 0, z })) continue;
      const y = world.groundHeight(x, z, 0.3, 0.4);
      if (!world.isCircleFree(x, z, radius, y + 0.3, y + height)) continue;
      spots += 1;
      for (const slide of [-0.9, 0, 0.9]) {
        const fall = ditches.fallFrom(x, z, inZ * slide, inX * slide);
        if (!fall) continue;
        falls += 1;
        const at = `${x.toFixed(1)}, ${z.toFixed(1)}`;
        if (fall.outX === fall.inX && fall.outZ === fall.inZ) own += 1;
        // In the water, with room for all of them, and not under a bridge.
        expect(land.heightAt(fall.seat.x, fall.seat.z), at).toBeLessThan(CANAL_LEVEL - 0.25);
        expect(
          MOUTHS.every((mouth) => Math.hypot(mouth.x - fall.seat.x, mouth.z - fall.seat.z) > 0.3),
          at,
        ).toBe(true);
        const { fallen, seconds } = tumble(fall, { x, y, z }, 'behind', 'teeter');
        expect(fallen.over, at).toBe(true);
        expect(seconds, at).toBeLessThan(6);
        const { x: outX, y: outY, z: outZ } = fallen.position;
        expect(world.isMire({ x: outX, y: outY, z: outZ }), at).toBe(false);
        expect(outY, at).toBeGreaterThan(-0.06);
        expect(
          COUNTRY_CHANNELS.every((channel) => insideOf(channel, outX, outZ) <= 0),
          at,
        ).toBe(true);
        expect(world.isCircleFree(outX, outZ, radius, outY + 0.02, outY + height), at).toBe(true);
        // Nor has anything solid been in their way out.
        const { seat, hold } = fall;
        const clear =
          world.isSegmentClear(seat.x, seat.z, hold.x, hold.z, radius, 0.3, height) &&
          world.isSegmentClear(hold.x, hold.z, outX, outZ, radius, outY + 0.02, height);
        expect(clear, at).toBe(true);
      }
    }
    expect(spots).toBeGreaterThan(1200);
    expect(falls / (spots * 3), 'nearly everywhere').toBeGreaterThan(0.8);
    expect(own / falls, 'on the bank they came from').toBeGreaterThan(0.93);
  });

  it('goes through its moments in turn, whichever way they go down', () => {
    const from = { x: 34, y: 0, z: DITCH.north - 0.1 };
    const fall = ditches.fallFrom(from.x, from.z, 0, 0);
    if (!fall) throw new Error('Nobody falls in here');
    for (const style of [...TUMBLES, ...FLINGS]) {
      const begins = (FLINGS as readonly string[]).includes(style) ? 'fling' : 'teeter';
      let deepest = 0;
      let last = new Float64Array([from.x, 0, from.z]);
      const { events, seconds } = tumble(fall, from, style, begins, ({ position }) => {
        deepest = Math.min(deepest, position.y);
        const [x = 0, , z = 0] = last;
        // Nobody is anywhere else all of a sudden.
        expect(Math.hypot(position.x - x, position.z - z)).toBeLessThan(0.12);
        last = new Float64Array([position.x, position.y, position.z]);
      });
      expect(events).toEqual(['slip', 'splash', 'spit', 'climb', 'out', 'shake', 'done']);
      expect(deepest).toBeCloseTo(fall.seat.y, 1);
      expect(seconds).toBeGreaterThan(3);
      expect(seconds).toBeLessThan(5.4);
    }
  });

  it('ends early for whoever wants to move on, and waits for a hand', () => {
    const fall = ditches.fallFrom(34, DITCH.north - 0.1, 0, 0);
    if (!fall) throw new Error('Nobody falls in here');
    const quick = tumble(
      fall,
      { x: 34, y: 0, z: DITCH.north - 0.1 },
      'spin',
      'teeter',
      (fallen) => {
        if (fallen.time > DITCH_CONFIG.collect) fallen.leave();
      },
    );
    expect(quick.seconds).toBeLessThan(4.1);
    const patient = tumble(
      fall,
      { x: 34, y: 0, z: DITCH.north - 0.1 },
      'belly',
      'teeter',
      (fallen) => {
        if (fallen.phase === 'under' && fallen.time < DT * 1.5) fallen.wait(DITCH_CONFIG.wait);
      },
    );
    expect(patient.seconds).toBeGreaterThan(quick.seconds + 3);
    expect(patient.seconds).toBeLessThan(10);
    const haul = ditches.haul(fall.seat, { x: 34, z: DITCH.south + 2 });
    if (!haul) throw new Error('Nobody can stand there');
    let asked = false;
    const helped = tumble(
      fall,
      { x: 34, y: 0, z: DITCH.north - 0.1 },
      'belly',
      'teeter',
      (fallen) => {
        if (fallen.phase === 'under') fallen.wait(DITCH_CONFIG.wait);
        if (asked || fallen.phase !== 'sit' || fallen.share < 1) return;
        asked = fallen.haul(haul);
      },
    );
    // Out on the side of whoever has pulled, and not where they came from.
    expect(helped.fallen.position.z).toBeCloseTo(haul.out.z);
    expect(haul.out.z).toBeGreaterThan(DITCH.south);
    expect(haul.back.z).toBeGreaterThan(haul.out.z);
    expect(SOAK.green).toBe(4);
  });
});
