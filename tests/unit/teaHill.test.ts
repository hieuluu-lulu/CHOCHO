import { describe, expect, it } from 'vitest';
import { COUNTRY_LANDSCAPE } from '../../src/game/world/countryside/fields';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import { HILL_TOP, TEA_HILL, TEA_KNOLLS } from '../../src/game/world/countryside/eastLayout';
import { TEA_FOLK } from '../../src/game/world/countryside/teaFolk';
import {
  outBetween,
  ROW_SPACING,
  spotOnRow,
  TeaRows,
} from '../../src/game/world/countryside/teaRows';
import { buildNeighborhood } from '../../src/game/world/neighborhood/createNeighborhood';
import { NEIGHBORHOOD_BOUNDS } from '../../src/game/world/neighborhood/layout';
import { createFakeMaterials } from './fakeAssets';

const { solids } = buildNeighborhood(createFakeMaterials());
const world = new CollisionWorld(solids, NEIGHBORHOOD_BOUNDS, COUNTRY_LANDSCAPE);
const rows = new TeaRows(
  COUNTRY_LANDSCAPE,
  (x, z) => world.groundHeight(x, z, 0.75, Infinity) === COUNTRY_LANDSCAPE.heightAt(x, z),
);
const bushes = rows.hills.flatMap((hill) => hill.bushes);

describe('The rows of tea', () => {
  it('grow on the hill and on every knoll beside it', () => {
    expect(rows.hills).toHaveLength(1 + TEA_KNOLLS.length);
    for (const hill of rows.hills) {
      const long = hill.rows.flatMap(({ out, runs }) =>
        runs.map(({ from, to }) => (to - from) * out),
      );
      expect(long.length, hill.rise.id).toBeGreaterThan(8);
      expect(Math.min(...long), hill.rise.id).toBeGreaterThan(1);
    }
  });

  it('are made of single bushes, each on the slope and none quite like the next', () => {
    expect(bushes.length).toBeGreaterThan(3500);
    for (const { x, z, radius, height } of bushes) {
      const top = rows.hedgeAt(x, z);
      expect(top?.y ?? 0).toBeGreaterThanOrEqual(COUNTRY_LANDSCAPE.heightAt(x, z) + height - 1e-6);
      expect(radius).toBeGreaterThan(0.3);
      expect(radius).toBeLessThan(ROW_SPACING / 2 - 0.05);
    }
    expect(new Set(bushes.map(({ radius }) => radius)).size).toBeGreaterThan(bushes.length * 0.95);
  });

  it('touch along their row, never overgrow each other, and leave a way between two rows', () => {
    for (const { bushes: grown } of rows.hills) {
      let touching = 0;
      grown.slice(1).forEach((bush, index) => {
        const before = grown[index];
        const apart = before ? Math.hypot(bush.x - before.x, bush.z - before.z) : Infinity;
        expect(apart).toBeGreaterThan(0.6);
        if (before && apart < bush.radius + before.radius + 0.12) touching += 1;
      });
      expect(touching / grown.length).toBeGreaterThan(0.6);
    }
    const [hill] = rows.hills;
    if (!hill) throw new Error('no hill');
    for (let angle = 1.7; angle < 2.1; angle += 0.01) {
      const between = spotOnRow(hill, outBetween(14), angle);
      expect(rows.hedgeAt(...between)).toBeNull();
      expect(rows.covers(...between)).toBe(true);
    }
  });

  it('leave ways, trees and the stand at the top free', () => {
    for (const { x, z } of COUNTRY_LANDSCAPE.stations.flat()) expect(rows.hedgeAt(x, z)).toBeNull();
    for (const { x, z } of bushes) expect(world.isCircleFree(x, z, 0.4, 0, 30)).toBe(true);
    expect(rows.hedgeAt(HILL_TOP.x + 3, HILL_TOP.z)).toBeNull();
    expect(rows.hedgeAt(TEA_HILL.x + TEA_HILL.halfX + 2, TEA_HILL.z)).toBeNull();
  });

  it('have pickers between them, never in the middle of a hedge', () => {
    const pickers = TEA_FOLK.flatMap(({ people }) => people).filter(({ task }) => task === 'pick');
    expect(pickers.length).toBeGreaterThan(8);
    for (const { x, z, yaw } of pickers) {
      const spot = `${x.toFixed(1)}, ${z.toFixed(1)}`;
      expect(rows.covers(x, z), spot).toBe(true);
      expect(rows.hedgeAt(x, z), spot).toBeNull();
      // They reach for the hedge in front of them, and there is one.
      expect(rows.hedgeAt(x - Math.sin(yaw) * 0.6, z - Math.cos(yaw) * 0.6), spot).not.toBeNull();
    }
  });

  it('let the carrier through', () => {
    const [lane] = TEA_FOLK.filter(({ id }) => id === 'tea-lane');
    const route = lane?.people[0]?.route ?? [];
    route.slice(1).forEach(([toX, toZ], index) => {
      const [fromX, fromZ] = route[index] ?? [toX, toZ];
      for (let share = 0; share <= 1; share += 0.05)
        expect(
          rows.hedgeAt(fromX + (toX - fromX) * share, fromZ + (toZ - fromZ) * share),
        ).toBeNull();
    });
  });
});
