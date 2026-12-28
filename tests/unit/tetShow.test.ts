import { describe, expect, it } from 'vitest';
import { FIREWORK_HOURS, LION_HOURS, TET_CONFIG, TET_WAKE } from '../../src/data/tet';
import { beatAt, HANDS, raisedAt } from '../../src/game/pastimes/tet/drumTune';
import { FIREWORK, fireworkShow, inTheAir } from '../../src/game/pastimes/tet/fireworkShow';
import { danceAt, stillLion } from '../../src/game/pastimes/tet/lionDance';
import { LionTroupe } from '../../src/game/pastimes/tet/LionTroupe';
import { dancesOf, lapOf, lapTime, paradeAt, spotAlong } from '../../src/game/pastimes/tet/parade';
import { TET_PLACES } from '../../src/game/world/neighborhood/buildTet';

const DT = 1 / 60;
const { parade: route, sky } = TET_PLACES;
const { dance, pace, lane } = TET_CONFIG.lion;

describe('the way of the lion', () => {
  it('goes there and back without a leap', () => {
    const spot = { x: 0, z: 0, yaw: 0 };
    let before = { ...spotAlong(route, 0, spot) };
    for (let meters = 0.1; meters <= lapOf(route); meters += 0.1) {
      const now = { ...spotAlong(route, meters, spot) };
      expect(Math.hypot(now.x - before.x, now.z - before.z)).toBeLessThan(0.11);
      expect(Math.abs(now.z - route.z)).toBeLessThanOrEqual(lane + 1e-6);
      before = now;
    }
    const start = { ...spotAlong(route, 0, spot) };
    expect(Math.hypot(before.x - start.x, before.z - start.z)).toBeLessThan(0.11);
  });

  it('stops for a dance at every place, on the way there and on the way back', () => {
    const stops = dancesOf(route);
    expect(stops).toHaveLength(route.stops.length * 2);
    const time = { meters: 0, dance: null as number | null };
    let [danced, last] = [0, 0];
    for (let seconds = 0; seconds < lapTime(route); seconds += 0.5) {
      paradeAt(route, seconds, time);
      expect(time.meters).toBeGreaterThanOrEqual(last - 1e-6);
      expect(time.meters - last).toBeLessThanOrEqual(pace * 0.5 + 1e-6);
      last = time.meters;
      if (time.dance !== null) danced += 0.5;
    }
    expect(danced).toBeCloseTo(stops.length * dance, -1);
  });

  it('has a dance in which everything stays within what a lion can do', () => {
    const moves = stillLion();
    for (let time = 0; time < dance; time += 0.05) {
      danceAt(time, moves);
      for (const [name, value] of Object.entries(moves))
        expect(Number.isFinite(value), name).toBe(true);
      // To its left is the middle of the road: there is more room than on its other side.
      expect(Math.abs(moves.ahead)).toBeLessThan(1.2);
      expect(moves.aside > -1 && moves.aside < 2.2, String(moves.aside)).toBe(true);
      for (const share of [moves.lift, moves.crouch, moves.mouth, moves.lid]) {
        expect(share).toBeGreaterThanOrEqual(-0.01);
        expect(share).toBeLessThanOrEqual(1.01);
      }
    }
  });
});

describe('the drum', () => {
  it('gives every beat to a hand that is down for it', () => {
    for (let beat = 0; beat < 8; beat += 1) {
      const what = beatAt(beat);
      const hands: readonly (readonly number[])[] =
        what === 'cymbals' ? [HANDS.cymbals] : [HANDS.left, HANDS.right];
      expect(Math.min(...hands.map((strokes) => raisedAt(beat, strokes))), String(beat)).toBe(0);
    }
    expect(raisedAt(3, HANDS.left)).toBeGreaterThan(0.9);
  });
});

describe('the troupe', () => {
  const setup = (seen = { now: false }) => {
    const beats: string[] = [];
    const troupe = new LionTroupe({
      ...{ route, sees: () => seen.now },
      onBeat: (what) => beats.push(what),
    });
    const run = (from: number, seconds: number): void => {
      for (let step = 0; step < seconds / DT; step += 1) troupe.step(DT, from + step * DT);
    };
    return { troupe, beats, run, seen };
  };

  it('comes and goes by the hour, but never before anybody’s eyes', () => {
    const { troupe, run, seen } = setup({ now: true });
    run(LION_HOURS[0] + 20, 1);
    expect(troupe.out).toBe(false);
    seen.now = false;
    run(LION_HOURS[0] + 21, 0.1);
    expect(troupe.out).toBe(true);
    seen.now = true;
    run(LION_HOURS[1] + 1, 1);
    expect(troupe.out).toBe(true);
    seen.now = false;
    run(LION_HOURS[1] + 2, 0.1);
    expect(troupe.out).toBe(false);
  });

  it('is where everybody else has it, whenever one gets there', () => {
    const [early, late] = [setup(), setup()];
    early.run(100, 60);
    late.run(150, 10);
    const [a, b] = [early.troupe.front, late.troupe.front];
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.6);
    expect(early.beats.length).toBeGreaterThan(80);
    expect(new Set(early.beats)).toEqual(new Set(['drum', 'rim', 'cymbals']));
  });

  it('never leaps, and keeps both ends of the lion together', () => {
    const { troupe } = setup();
    for (let step = 0; step < 120 / DT; step += 1) {
      troupe.step(DT, 60 + step * DT);
      const { front, rear, people } = troupe;
      if (step === 0) continue;
      const far = Math.hypot(front.x - front.previousX, front.z - front.previousZ);
      expect(far).toBeLessThan(0.07);
      const long = Math.hypot(front.x - rear.x, front.z - rear.z);
      expect(long).toBeGreaterThan(0.6);
      expect(long).toBeLessThan(2);
      for (const { x, z, previousX, previousZ } of people)
        expect(Math.hypot(x - previousX, z - previousZ)).toBeLessThan(0.12);
    }
  });
});

describe('the fireworks', () => {
  it('are the same for everybody, and all of them over the fields', () => {
    const show = fireworkShow(sky, 206);
    expect(show).toEqual(fireworkShow(sky, 206));
    expect(show.length).toBeGreaterThan(70);
    expect(new Set(show.map(({ kind }) => kind)).size).toBe(3);
    show.forEach(({ x, y, z, at }, index) => {
      expect(x >= sky.minX && x <= sky.maxX && z >= sky.minZ && z <= sky.maxZ).toBe(true);
      expect(y >= FIREWORK.low && y <= FIREWORK.high).toBe(true);
      expect(at).toBeGreaterThanOrEqual(show[index - 1]?.at ?? 0);
    });
    // The last one is out before people go home.
    const last = show.at(-1)?.at ?? 0;
    expect(last + FIREWORK.rise + FIREWORK.burn).toBeLessThanOrEqual(
      FIREWORK_HOURS[1] - FIREWORK_HOURS[0],
    );
    expect(FIREWORK_HOURS[1]).toBeLessThan(TET_WAKE[1]);
  });

  it('never have more in the air than can be drawn, and most of them at the end', () => {
    const show = fireworkShow(sky, 206);
    const length = FIREWORK_HOURS[1] - FIREWORK_HOURS[0];
    const most = (from: number, to: number): number => {
      let many = 0;
      for (let time = from; time < to; time += 0.1) {
        const [first, last] = inTheAir(show, time);
        many = Math.max(many, last - first);
      }
      return many;
    };
    expect(most(0, length - 40)).toBeLessThanOrEqual(5);
    expect(most(length - 28, length)).toBeGreaterThan(5);
    expect(most(0, length)).toBeLessThanOrEqual(9);
    expect(inTheAir(show, -1)).toEqual([0, 0]);
    expect(inTheAir(show, length + 1)).toEqual([show.length, show.length]);
  });
});
