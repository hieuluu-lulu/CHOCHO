import { describe, expect, it } from 'vitest';
import { LEAF_CONFIG } from '../../src/data/leaves';
import {
  LeafFall,
  type Broom,
  type LeafGround,
  type Walker,
} from '../../src/game/entities/Leaves/LeafFall';
import { addBodhiTree, BODHI_CROWN } from '../../src/game/world/kit/bodhiTree';
import { addOldBanyan, BANYAN_CROWN } from '../../src/game/world/kit/oldBanyan';
import { PAGODA_LEAVES } from '../../src/game/world/countryside/pagodaLayout';
import { WorldBuilder } from '../../src/game/world/WorldBuilder';

const DT = 1 / 60;
const FLOOR = 0.2;
const GROUND: LeafGround = {
  trees: [{ kind: 'banyan', x: 0, z: 0, reach: 5, from: 4, to: 7, trunk: 1 }],
  heap: { x: 4, z: 0, radius: 0.7, height: 0.3 },
  clear: [{ minX: -5, maxX: -2, minZ: -2, maxZ: 2 }],
};
const still: Walker = { x: 20, z: 0, speed: 0, facing: 0, riding: false, grounded: true };
const plant = (): LeafFall => new LeafFall(GROUND, () => FLOOR);
const run = (fall: LeafFall, seconds: number, walker = still, brooms: Broom[] = []): void => {
  for (let step = 0; step < seconds / DT; step += 1) fall.update(DT, walker, brooms);
};

describe('the leaves of the old trees', () => {
  it('lie about from the first moment, a heap of them swept together already', () => {
    const fall = plant();
    expect(fall.heaped).toBe(LEAF_CONFIG.heap.start);
    const lying = fall.leaves.filter(({ state }) => state === 'lying');
    expect(lying.length).toBe(LEAF_CONFIG.count - LEAF_CONFIG.heap.start);
    for (const { x, y, z } of lying) {
      expect(y).toBeGreaterThan(FLOOR);
      expect(y).toBeLessThan(FLOOR + 0.03);
      expect(Math.hypot(x, z)).toBeGreaterThan(1);
      expect(x > -5 && x < -2 && Math.abs(z) < 2).toBe(false);
    }
  });

  it('keep falling, slowly, and there are always as many', () => {
    const fall = plant();
    run(fall, 12);
    const falling = fall.leaves.filter(({ state }) => state === 'falling');
    expect(falling.length).toBeGreaterThan(3);
    const before = new Map(falling.map((leaf) => [leaf, leaf.y]));
    run(fall, 1);
    for (const [leaf, y] of before) expect(leaf.y).toBeLessThan(y + 0.2);
    run(fall, 40);
    expect(fall.leaves).toHaveLength(LEAF_CONFIG.count);
    for (const { y, state } of fall.leaves) {
      expect(Number.isFinite(y)).toBe(true);
      if (state === 'lying') expect(y).toBeLessThan(FLOOR + 0.03);
    }
  });

  it('are the same every time', () => {
    const [one, other] = [plant(), plant()];
    run(one, 5);
    run(other, 5);
    expect(one.leaves.map(({ x, z }) => [x, z])).toEqual(other.leaves.map(({ x, z }) => [x, z]));
  });

  it('are taken along by a broom, towards the heap and not away from it', () => {
    const fall = plant();
    const leaf = fall.leaves.find(
      ({ state, x, z }) => state === 'lying' && Math.hypot(x - 4, z) > 2,
    );
    if (!leaf) throw new Error('No leaf lies about');
    const { x, z } = leaf;
    const [toX, toZ] = [4 - x, -z];
    const far = Math.hypot(toX, toZ);
    const away = { x, z, velocityX: -toX / far, velocityZ: -toZ / far };
    fall.update(DT, still, [away]);
    expect(leaf.state).toBe('lying');
    fall.update(DT, still, [{ ...away, velocityX: toX / far, velocityZ: toZ / far }]);
    expect(leaf.state).toBe('stirred');
    run(fall, 1.5);
    expect(Math.hypot(leaf.x - 4, leaf.z)).toBeLessThan(far - 0.2);
  });

  it('fly up when somebody runs through the heap, and not when they walk softly', () => {
    const fall = plant();
    const visitor = { ...still, x: 4, z: 0 };
    expect(fall.update(DT, { ...visitor, speed: 1 }, []).stirred).toBe(0);
    const { stirred, undone } = fall.update(DT, { ...visitor, speed: 5 }, []);
    expect(undone).toBeGreaterThanOrEqual(LEAF_CONFIG.heap.undone);
    expect(stirred).toBeGreaterThanOrEqual(undone);
    expect(fall.heaped).toBe(LEAF_CONFIG.heap.start - undone);
    const flying = fall.leaves.filter(({ state }) => state === 'stirred');
    run(fall, 0.15);
    expect(flying.some(({ y }) => y > FLOOR + 0.15)).toBe(true);
    run(fall, 3);
    expect(fall.leaves.some(({ state }) => state === 'stirred')).toBe(false);
  });

  it('wait for somebody to see them', () => {
    const fall = plant();
    run(fall, 5, { ...still, x: LEAF_CONFIG.reach + 5 });
    expect(fall.leaves.every(({ moves }) => moves <= 2)).toBe(true);
  });
});

describe('the old trees of the pagoda', () => {
  it.each([
    ['cây đa', addOldBanyan, BANYAN_CROWN],
    ['cây đề', addBodhiTree, BODHI_CROWN],
  ] as const)('%s keeps its crown over everybody’s head, and its trunk solid', (_, add, crown) => {
    const world = new WorldBuilder();
    add(world, { x: 10, z: 10 });
    const trunk = world.solids.find(
      ({ kind, minY, maxY }) => kind === 'cylinder' && minY === 0 && maxY >= crown.underside,
    );
    expect(trunk).toMatchObject({ x: 10, z: 10 });
    const above = world.solids.filter(({ minY }) => minY >= crown.underside);
    expect(above).toHaveLength(1);
  });

  it('sheds its leaves where the novice sweeps', () => {
    const { heap, trees } = PAGODA_LEAVES;
    const nearest = Math.min(...trees.map(({ x, z }) => Math.hypot(x - heap.x, z - heap.z)));
    expect(nearest).toBeLessThan(9);
  });
});
