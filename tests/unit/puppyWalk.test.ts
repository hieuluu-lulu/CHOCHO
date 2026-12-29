import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { PUPPY_BODY, PUPPY_WALK as WALK, type PuppyDoing } from '../../src/data/puppy';
import { Trail } from '../../src/game/entities/Puppy/Trail';
import { PuppyWalker, type PuppyOwner } from '../../src/game/entities/Puppy/PuppyWalker';
import type { Spot } from '../../src/game/navigation/Spot';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import type { Solid } from '../../src/game/physics/Solid';
import type { Terrain } from '../../src/game/physics/Terrain';

const DT = 1 / 60;
const BOUNDS = { minX: -80, maxX: 80, minZ: -80, maxZ: 80 };
const DEN = { x: 6, z: 6 };

const box = (x: number, z: number, halfX: number, halfZ: number, maxY = 2, minY = 0): Solid => ({
  kind: 'box',
  x,
  z,
  halfX,
  halfZ,
  yaw: 0,
  minY,
  maxY,
});

/** A river from the north to the south, too deep to walk through. */
const RIVER: Terrain = {
  heightAt: (x) => (x > 10 && x < 16 ? -1 : 0),
  waterAt: (x) => (x > 10 && x < 16 ? -0.05 : null),
};

interface Options {
  readonly solids?: readonly Solid[];
  readonly terrain?: Terrain;
  /** Whether the player would see something at a spot. */
  readonly sees?: () => boolean;
}

/** A puppy beside its owner, who goes where the test has them go. */
function walking({ solids = [], terrain, sees = () => true }: Options = {}) {
  const world = new CollisionWorld(solids, BOUNDS, terrain);
  const walker = new PuppyWalker(world, DEN, sees);
  const begun: PuppyDoing[] = [];
  walker.onBegin = (doing) => begun.push(doing);
  const owner: { -readonly [Key in keyof PuppyOwner]: PuppyOwner[Key] } = {
    position: new Vector3(),
    facing: 0,
    swimming: false,
    seat: null,
    asleep: false,
  };
  const state = { along: true, inside: 0, highest: 0, turns: 0 };
  walker.appear(owner, true);
  const step = (): void => {
    const before = walker.doing;
    walker.step(DT, owner, state.along);
    const { x, y, z } = walker.body.position;
    const { radius, climb, height } = PUPPY_BODY;
    state.highest = Math.max(state.highest, y);
    if (walker.doing !== before) state.turns += 1;
    if (!world.isCircleFree(x, z, radius * 0.9, y + climb, y + height)) state.inside += 1;
  };
  const away = (spot: Spot = owner.position): number =>
    Math.hypot(walker.body.position.x - spot.x, walker.body.position.z - spot.z);
  const wait = (seconds: number): void => {
    for (let i = 0; i < Math.round(seconds / DT); i += 1) step();
  };
  /** They go from corner to corner at a pace; the farthest that it falls behind meanwhile. */
  const go = (corners: readonly (readonly [number, number])[], pace: number): number => {
    let behind = 0;
    for (const [x, z] of corners) {
      const to = new Vector3(x, 0, z);
      for (;;) {
        const { position } = owner;
        const left = Math.hypot(to.x - position.x, to.z - position.z);
        if (left < 1e-6) break;
        const share = Math.min((pace * DT) / left, 1);
        owner.facing = Math.atan2(position.x - to.x, position.z - to.z);
        position.x += (to.x - position.x) * share;
        position.z += (to.z - position.z) * share;
        position.y = world.groundHeight(position.x, position.z, 0.3, position.y + 0.4);
        step();
        behind = Math.max(behind, away());
      }
    }
    return behind;
  };
  return { world, walker, owner, state, begun, wait, go, away, step };
}

describe('the way that somebody went', () => {
  it('is kept from the oldest crumb on, and the oldest one makes room', () => {
    const trail = new Trail(3);
    expect([trail.length, trail.at(0), trail.last]).toEqual([0, null, null]);
    const full = [0, 1, 2, 3].map((x) => trail.add({ x, y: 0, z: 0 }));
    expect(full).toEqual([true, true, true, false]);
    expect([trail.length, trail.at(0)?.x, trail.last?.x, trail.at(3)]).toEqual([3, 1, 3, null]);
    trail.drop();
    expect(trail.at(0)?.x).toBe(2);
    trail.clear();
    trail.drop();
    expect(trail.length).toBe(0);
  });

  it('is passed crumb by crumb, and one may leave out what lies behind', () => {
    const trail = new Trail(8);
    for (let x = 0; x < 6; x += 1) trail.add({ x, y: 0, z: 0 });
    trail.pass(0.1, 0, 0.3);
    expect(trail.at(0)?.x).toBe(1);
    trail.pass(3.2, 0.6, 0.3);
    expect(trail.at(0)?.x).toBe(3);
  });
});

describe('a puppy that comes along', () => {
  it('sits beside its owner, and sets off when they do', () => {
    const { walker, wait, go, away } = walking();
    expect([walker.doing, away() < 1]).toEqual(['sits', true]);
    wait(2);
    expect([walker.doing, walker.body.speed]).toEqual(['sits', 0]);
    // A step or two do not bring it to its feet.
    go([[0, -0.8]], 2);
    expect(walker.doing).toBe('sits');
    expect(go([[0, -14]], 3.2)).toBeLessThan(3);
    expect(walker.doing).toBe('follows');
    wait(1.5);
    expect(walker.doing).toBe('sits');
    expect(away()).toBeGreaterThan(0.4);
    expect(away()).toBeLessThan(WALK.start);
    // And looks at them.
    expect(Math.abs(walker.body.bearingTo(0, -14))).toBeLessThan(0.5);
  });

  it('walks with whoever walks, and does not stop and start again', () => {
    for (const pace of [1.6, 3.2, 5.6]) {
      const { state, go } = walking();
      go(
        [
          [0, -20],
          [20, -20],
        ],
        pace,
      );
      expect(state.turns, String(pace)).toBe(1);
    }
  });

  it('keeps up with whoever runs, and with whoever is faster than any dog', () => {
    const far = [
      [0, -60],
      [50, -60],
    ] as const;
    expect(walking().go(far, 5.6)).toBeLessThan(4);
    expect(walking().go(far, 9)).toBeLessThan(6);
  });

  it('goes round the corners that they went round, and through no wall', () => {
    // A wall with its owner behind it: straight on would be through it.
    const { state, go, away, wait } = walking({
      solids: [box(0, -4, 5, 0.2), box(5.2, -7, 0.2, 3)],
    });
    go(
      [
        [7, -1],
        [7, -11],
        [2, -11],
        [2, -6],
      ],
      3.2,
    );
    wait(1.5);
    expect(away()).toBeLessThan(WALK.start);
    expect(state.inside).toBe(0);
  });

  it('comes up the steps into the house, and down again', () => {
    const { walker, go, wait } = walking({ solids: [box(0, -6, 3, 3, 0.14)] });
    go([[0, -6]], 2.6);
    wait(1.2);
    expect(walker.body.position.y).toBeCloseTo(0.14);
    go([[0, 0]], 2.6);
    wait(1.2);
    expect(walker.body.position.y).toBeCloseTo(0);
  });

  it('hops over what they have jumped over', () => {
    // A low wall across the whole village.
    const { walker, owner, state, step, go, wait, away } = walking({
      solids: [box(0, -5, 80, 0.15, 0.7)],
    });
    go([[0, -4]], 3);
    for (let i = 0; i <= 30; i += 1) {
      owner.position.set(0, Math.sin((i / 30) * Math.PI) * 1.1, -4 - (i / 30) * 2);
      step();
    }
    go([[0, -9]], 3);
    wait(4);
    // Over it, and not through it.
    expect(state.highest).toBeGreaterThan(0.7);
    expect(state.highest).toBeLessThan(1);
    expect(walker.body.position.z).toBeLessThan(-5.2);
    expect(walker.body.position.y).toBeCloseTo(0);
    expect(away()).toBeLessThan(WALK.start);
  });

  it('lies down when nothing goes on, falls asleep, and is up at once', () => {
    const { walker, owner, wait, go } = walking();
    const doings = (['rests', 'lies', 'sleeps'] as const).map((_, index) => {
      wait([WALK.bored, WALK.tired - WALK.bored, WALK.asleep - WALK.tired][index] ?? 0);
      wait(0.1);
      return walker.doing;
    });
    expect(doings).toEqual(['rests', 'lies', 'sleeps']);
    go([[0, -4]], 3);
    expect(walker.doing).toBe('follows');
    // When its owner goes to bed it does not take that long.
    wait(1);
    owner.asleep = true;
    wait(0.1);
    expect(walker.doing).toBe('sleeps');
    // And while somebody plays with it, it does not get tired.
    owner.asleep = false;
    walker.attends = true;
    wait(WALK.tired);
    expect(walker.doing).toBe('sits');
  });

  it('is with them wherever they are put, and never in a wall', () => {
    const { walker, owner, wait, away, state } = walking({
      solids: [box(-20.7, 30.6, 0.3, 0.3), box(-19.3, 30.6, 0.3, 0.3)],
    });
    owner.position.set(-20, 0, 30);
    wait(DT);
    expect([away() < 1, walker.doing, state.inside]).toEqual([true, 'sits', 0]);
  });
});

describe('a puppy and what one rides in', () => {
  it('sits in the basket, wherever that goes, and gets off with them', () => {
    const { walker, owner, wait, go, away } = walking();
    owner.seat = 'basket';
    wait(DT);
    expect([walker.riding, walker.doing]).toEqual([true, 'rides']);
    go([[30, -30]], 11);
    expect(away()).toBeLessThan(0.01);
    owner.seat = null;
    wait(DT);
    expect([walker.riding, walker.doing]).toEqual([false, 'sits']);
    expect(away()).toBeGreaterThan(0.3);
    expect(away()).toBeLessThan(1);
  });

  it('jumps out of the basket onto dry land when they ride into a ditch, and waits there', () => {
    // A ditch across the way, and a wall on one side of it.
    const ditch: Terrain = {
      heightAt: (_x, z) => (z < -5 && z > -6.2 ? -0.6 : 0),
      waterAt: (_x, z) => (z < -5 && z > -6.2 ? -0.38 : null),
    };
    const wall = box(1.1, -3.5, 0.1, 3);
    const { walker, owner, state, wait, go, step } = walking({ terrain: ditch, solids: [wall] });
    owner.seat = 'basket';
    go([[0, -4.5]], 4);
    [owner.seat, owner.tumbled] = [null, true];
    step();
    const { position } = walker.body;
    // From before the saddle, and not from under it.
    expect(position.z).toBeLessThan(-4.7);
    expect(position.y).toBeGreaterThan(0.4);
    owner.position.set(0, -0.6, -5.8);
    wait(1.5);
    expect([position.y, state.inside]).toEqual([0, 0]);
    expect(position.z).toBeGreaterThan(-4);
    // On this side of the wall, and clear of the bicycle.
    expect(position.x).toBeLessThan(1);
    expect(Math.hypot(position.x, position.z + 4.5)).toBeGreaterThan(1.2);
    // Nor does it go in after them.
    wait(3);
    expect(position.y).toBe(0);
    owner.tumbled = false;
    owner.position.set(0, 0, -4.4);
    go([[0, 3]], 3);
    expect(Math.hypot(position.x, position.z - 3)).toBeLessThan(WALK.gap);
  });

  it('sits beside them in a boat, on its boards', () => {
    const { walker, owner, wait } = walking({ terrain: RIVER });
    owner.seat = 'boat';
    owner.position.set(13, 0.2, 0);
    wait(DT);
    const { x, y } = walker.body.position;
    expect([walker.doing, y]).toEqual(['rides', 0.2]);
    // To the right of somebody who looks north.
    expect(x).toBeGreaterThan(13.2);
  });
});

describe('a puppy that is left behind', () => {
  it('waits on the shore while they swim, and is there when they come back', () => {
    const { walker, owner, go, wait, away } = walking({ terrain: RIVER });
    go([[9, 0]], 3);
    owner.swimming = true;
    go([[13, 0]], 1.5);
    wait(2);
    expect(walker.body.position.x).toBeLessThan(10);
    expect(walker.doing).not.toBe('follows');
    go([[9, 0]], 1.5);
    owner.swimming = false;
    go([[2, 0]], 3);
    wait(1.5);
    expect(away()).toBeLessThan(WALK.start);
  });

  it('turns up on the other bank, where nobody has seen how', () => {
    for (const seen of [true, false]) {
      const { walker, owner, go, wait, away } = walking({ terrain: RIVER, sees: () => seen });
      go([[9, 0]], 3);
      owner.swimming = true;
      go([[16.5, 0]], 2);
      owner.swimming = false;
      go([[22, 0]], 2);
      const name = seen ? 'watched' : 'unseen';
      // As long as they look at it, it stays where it is, for a while.
      expect(walker.body.position.x < 10, name).toBe(seen);
      if (seen) {
        wait(WALK.patience);
        expect(walker.body.position.x, name).toBeGreaterThan(16);
      }
      go([[26, 0]], 2);
      wait(1.5);
      expect(away(), name).toBeLessThan(WALK.start);
    }
  });
});

describe('a puppy that does as it is told', () => {
  it('looks at what it has been told to, and not round to its owner', () => {
    const { walker, owner, wait } = walking();
    owner.position.set(0, 0, 0);
    wait(0.5);
    const lens = { x: 0, z: -4 };
    walker.goAndDo({ x: 0.6, z: -0.3 }, 'rests', 3, lens);
    wait(2);
    expect(walker.doing).toBe('rests');
    expect(Math.abs(walker.body.bearingTo(lens.x, lens.z))).toBeLessThan(0.4);
    // And once that is over, it is all theirs again.
    walker.perform('sits', 1.5);
    wait(1.4);
    expect(Math.abs(walker.body.bearingTo(0, 0))).toBeLessThan(0.4);
  });

  it('goes to its bowl, turns to it, and eats', () => {
    const { walker, wait, begun, away } = walking();
    const [spot, bowl] = [
      { x: 2, z: -2 },
      { x: 2, z: -2.3 },
    ];
    walker.goAndDo(spot, 'eats', 2, bowl);
    expect(walker.busy).toBe(true);
    wait(0.3);
    expect(walker.doing).toBe('follows');
    for (let i = 0; i < 4 / DT && walker.doing !== 'eats'; i += 1) wait(DT);
    expect([walker.doing, begun]).toEqual(['eats', ['eats']]);
    expect(away(spot)).toBeLessThan(0.3);
    expect(Math.abs(walker.body.bearingTo(bowl.x, bowl.z))).toBeLessThan(0.2);
    wait(2.1);
    expect([walker.busy, walker.doing === 'eats']).toEqual([false, false]);
  });

  it('gives up on a spot that it cannot get to, and eats all the same', () => {
    const { walker, wait } = walking({ solids: [box(3, 0, 0.5, 0.5)] });
    walker.goAndDo({ x: 3, z: 0 }, 'eats', 1, { x: 3.1, z: 0 });
    for (let i = 0; i < WALK.patience / 2 / DT && walker.doing !== 'eats'; i += 1) wait(DT);
    expect(walker.doing).toBe('eats');
  });

  it('spins on the spot, looks at whoever asked, and is itself again', () => {
    const { walker, wait, owner, begun } = walking();
    const before = walker.body.facing;
    walker.perform('spins', 1.6);
    wait(0.8);
    // Twice round: half of it is once.
    expect(walker.body.facing - before).toBeCloseTo(Math.PI * 2, 0);
    wait(1);
    expect([walker.busy, walker.doing]).toEqual([false, 'sits']);
    walker.perform('paw', 1.6);
    wait(1);
    const { x, z } = owner.position;
    expect(Math.abs(walker.body.bearingTo(x, z))).toBeLessThan(0.4);
    expect(begun).toEqual(['spins', 'paw']);
  });

  it('goes home and stays there, and comes along again when it is called', () => {
    const { walker, wait, state, go, away } = walking({ solids: [box(3, 6, 0.2, 2)] });
    state.along = false;
    wait(9);
    expect(away(DEN)).toBeLessThan(0.4);
    expect(walker.doing).not.toBe('follows');
    go([[0, -40]], 5);
    expect(away(DEN)).toBeLessThan(0.4);
    wait(WALK.asleep);
    expect(walker.doing).toBe('sleeps');
    // Somebody comes: it looks up.
    go([[DEN.x, DEN.z - 2]], 6);
    wait(0.5);
    expect(['sits', 'rests']).toContain(walker.doing);
    state.along = true;
    go([[0, -10]], 3);
    wait(1.5);
    expect(away()).toBeLessThan(WALK.start);
  });

  it('begins a visit in its bed if that is where it was told to stay', () => {
    const { walker, owner, away } = walking({ solids: [box(DEN.x, DEN.z, 0.5, 0.5, 0.1)] });
    walker.appear(owner, false);
    expect([away(DEN), walker.body.position.y]).toEqual([0, 0.1]);
  });
});
