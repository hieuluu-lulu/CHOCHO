import { describe, expect, it } from 'vitest';
import { HERD_CONFIG as CONFIG, type HerdEnd } from '../../src/data/herd';
import { AnimalBody } from '../../src/game/entities/Fauna/AnimalBody';
import { Charge } from '../../src/game/entities/Fauna/Charge';
import { DT } from './trading';

type Kind = 'buffalo' | 'cow';
/** How fast the player runs, in meters per second. */
const RUN = 6;

/** A pasture of 60 by 60 meters without anything on it, unless there is a wall. */
function meadow(kind: Kind, wall: (x: number, z: number) => boolean = () => false) {
  const body = new AnimalBody(0, 0, 0, 0);
  const foe = { x: 0, z: -5, out: false };
  const pasture = {
    holds: (x: number, z: number) => Math.max(Math.abs(x), Math.abs(z)) < 30,
    isFree: (x: number, z: number) => !wall(x, z),
    landAt: () => 0,
  };
  const charge = new Charge(body, kind, pasture, foe);
  /** Goes on until it is over; the player does whatever `flee` says. */
  const play = (flee: (seconds: number) => void = () => undefined): HerdEnd => {
    for (let seconds = 0; seconds < 40; seconds += DT) {
      flee(seconds);
      const [x, z] = [body.x, body.z];
      charge.step(DT);
      // Never as fast as whoever runs, and never off its pasture.
      expect(Math.hypot(body.x - x, body.z - z) / DT).toBeLessThan(RUN - 0.5);
      expect(pasture.holds(body.x, body.z)).toBe(true);
      if (charge.end) return charge.end;
    }
    throw new Error('It never ends');
  };
  return { body, foe, charge, play };
}

describe('a buffalo that has seen a red cloth', () => {
  it('warns first: it turns, bows its head and scrapes the ground, on the spot', () => {
    const { body, foe, charge } = meadow('buffalo');
    [foe.x, foe.z] = [4, 0];
    const paws = new Set<number>();
    for (let time = 0; time < CONFIG.warns - 0.05; time += DT) {
      expect(charge.phase).toBe('warns');
      expect(charge.step(DT)).toBe(0);
      paws.add(Math.sign(Math.round(body.paw * 10)));
    }
    expect([body.x, body.z]).toEqual([0, 0]);
    expect(body.yaw).toBeCloseTo(-Math.PI / 2, 1);
    expect(body.bow).toBeGreaterThan(0.7);
    expect(paws.has(1) && paws.has(-1)).toBe(true);
    charge.step(0.1);
    expect(charge.phase).toBe('runs');
  });

  it.each(['buffalo', 'cow'] as const)('sends whoever stays flying, with one nudge: %s', (kind) => {
    const { charge, play } = meadow(kind);
    expect(play()).toBe('tossed');
    // Then it snorts, and is done.
    expect(charge.phase).toBe('snorts');
    for (let time = 0; time < CONFIG.snorts + 0.1; time += DT) charge.step(DT);
    expect(charge.phase).toBe('over');
  });

  it.each(['buffalo', 'cow'] as const)('is outrun by whoever runs at once: %s', (kind) => {
    const { foe, play } = meadow(kind);
    const end = play((seconds) => {
      if (seconds > CONFIG.warns) foe.z -= RUN * DT;
    });
    expect(['outrun', 'safe']).toContain(end);
  });

  it('lets go of whoever is out of reach, up high or in the water', () => {
    const { foe, play } = meadow('buffalo');
    const end = play((seconds) => {
      foe.out = seconds > 2;
    });
    expect(end).toBe('safe');
  });

  it('does not go through a wall, nor try for ever', () => {
    const { body, play } = meadow('buffalo', (_, z) => z < -2);
    expect(['safe', 'tired']).toContain(play());
    expect(body.z).toBeGreaterThan(-2.01);
  });

  it('comes to a stop when there is nobody any more', () => {
    const { charge } = meadow('buffalo');
    for (let time = 0; time < CONFIG.warns + 0.5; time += DT) charge.step(DT);
    charge.drop();
    expect([charge.end, charge.phase]).toEqual(['safe', 'snorts']);
  });
});
