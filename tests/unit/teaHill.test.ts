import { describe, expect, it } from 'vitest';
import { COUNTRY_LANDSCAPE } from '../../src/game/world/countryside/fields';
import { HILL_TOP, TEA_HILL, TEA_KNOLLS } from '../../src/game/world/countryside/eastLayout';
import { TEA_FOLK } from '../../src/game/world/countryside/teaFolk';
import {
  outBetween,
  ROW_SPACING,
  spotOnRow,
  TeaRows,
} from '../../src/game/world/countryside/teaRows';

const TREE = { x: 178, z: -132 };
const rows = new TeaRows(COUNTRY_LANDSCAPE, (x, z) => Math.hypot(x - TREE.x, z - TREE.z) > 1);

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

  it('stand on the slope, highest in the middle of a row and open between two of them', () => {
    const hill = rows.hills[0];
    if (!hill) throw new Error('no hill');
    const angle = 1.9;
    const out = outBetween(14);
    const [x, z] = spotOnRow(hill, out + ROW_SPACING / 2, angle);
    const hedge = rows.hedgeAt(x, z);
    expect(hedge?.y).toBeCloseTo(COUNTRY_LANDSCAPE.heightAt(x, z) + 0.66, 1);
    expect(rows.hedgeAt(...spotOnRow(hill, out, angle))).toBeNull();
    expect(rows.covers(...spotOnRow(hill, out, angle))).toBe(true);
  });

  it('leave ways, trees and the stand at the top free', () => {
    for (const { x, z } of COUNTRY_LANDSCAPE.stations.flat()) expect(rows.hedgeAt(x, z)).toBeNull();
    expect(rows.hedgeAt(TREE.x, TREE.z)).toBeNull();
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
