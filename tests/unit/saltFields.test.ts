import { describe, expect, it } from 'vitest';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { Bicycle } from '../../src/game/entities/Bicycle/Bicycle';
import { COAST_FOLK } from '../../src/game/world/countryside/coastFieldFolk';
import {
  holds,
  MELON_ROWS,
  MELONS,
  NO_RICE,
  panUnder,
  RICELESS,
  SALT,
  SALT_PANS,
  SALT_WAY,
  SALT_YARD,
} from '../../src/game/world/countryside/coastFields';
import { COUNTRY_PADDIES } from '../../src/game/world/countryside/fields';
import { FACING } from '../../src/game/world/neighborhood/layout';
import { NEIGHBORHOOD_FINDS } from '../../src/game/world/neighborhood/neighborhoodFinds';
import { actionsWith } from './actionsWith';
import { createNeighborhoodNav, roam } from './neighborhoodMap';

const DT = 1 / 60;
const { world } = createNeighborhoodNav();
const walking = roam(
  world,
  PLAYER_CONFIG.stepHeight,
  { minX: 186, maxX: 250, minZ: -20, maxZ: 42 },
  { x: 214, y: 0, z: 6 },
);
const stoodAt = (x: number, z: number): boolean =>
  walking.spots.some((spot) => Math.hypot(spot.x - x, spot.z - z) < 0.6);

describe('the land behind the dune', () => {
  it('grows no rice: the ground there is salt', () => {
    for (const { id, plots } of COUNTRY_PADDIES)
      for (const { minX, maxX, minZ, maxZ } of plots) {
        const [x, z] = [(minX + maxX) / 2, (minZ + maxZ) / 2];
        expect(
          RICELESS.some((bounds) => holds(bounds, x, z)),
          `${id} ${x.toFixed()},${z.toFixed()}`,
        ).toBe(false);
        if (z > 9) expect(maxX, id).toBeLessThanOrEqual(NO_RICE.south + 1);
      }
  });

  it('is laid out in pans that do not overlap, with salt in every stage', () => {
    expect(new Set(SALT_PANS.map(({ stage }) => stage)).size).toBe(3);
    for (const [index, pan] of SALT_PANS.entries()) {
      const [x, z] = [(pan.minX + pan.maxX) / 2, (pan.minZ + pan.maxZ) / 2];
      expect(panUnder(x, z)).toBe(pan);
      expect(SALT_PANS.findIndex((other) => holds(other, x, z))).toBe(index);
    }
    // On a bund, and on the way between them, one stands in no pan.
    expect(panUnder(SALT_PANS[0]?.minX ?? 0, 14)).toBeUndefined();
    expect(panUnder(SALT_WAY.x, 20)).toBeUndefined();
  });

  it('can be walked over, pan by pan and along every row of melons', () => {
    // Salt stands about in heaps, and there are mills: but most of every pan is free to walk in.
    const crowded = SALT_PANS.filter((pan) => {
      const cells = ((pan.maxX - pan.minX) * (pan.maxZ - pan.minZ)) / 0.16;
      return walking.spots.filter(({ x, z }) => holds(pan, x, z)).length < cells * 0.4;
    });
    expect(crowded).toEqual([]);
    expect(stoodAt(SALT_YARD.minX + 1, SALT_YARD.minZ + 3.6)).toBe(true);
    for (let row = 0; row + 1 < MELON_ROWS.count; row += 1)
      for (const x of [
        MELON_ROWS.from + 2,
        (MELON_ROWS.from + MELON_ROWS.to) / 2,
        MELON_ROWS.to - 1,
      ])
        expect(stoodAt(x, MELON_ROWS.first + (row + 0.5) * MELON_ROWS.pitch), String(row)).toBe(
          true,
        );
    expect(walking.traps).toEqual([]);
  });

  it('can be ridden through, down the way and over the bunds', () => {
    const ride = (x: number, z: number, yaw: number, seconds: number): Bicycle => {
      const bicycle = new Bicycle(world, { x, z, yaw });
      bicycle.mount();
      for (let step = 0; step < seconds / DT; step += 1) {
        bicycle.step(DT, actionsWith({ moveY: 1 }), yaw);
        expect(bicycle.crashed).toBe(false);
      }
      return bicycle;
    };
    expect(ride(SALT_WAY.x, 7, FACING.south, 4.5).position.z).toBeGreaterThan(24);
    // Clear of the rakers and of the heaps, right across a row of pans.
    const across = ride(209, SALT.minZ + 4.4, FACING.west, 4).position;
    expect(across.x).toBeLessThan(203);
  });

  it('leaves whoever works there free ground to stand and walk on', () => {
    for (const { id, people } of COAST_FOLK)
      for (const { task, x, z, route = [] } of people) {
        for (const [atX, atZ] of [[x, z] as const, ...route]) {
          const land = world.terrainHeight(atX, atZ);
          if (task === 'sit' || task === 'sell') continue;
          const free = world.isCircleFree(atX, atZ, 0.25, land + 0.35, land + 1.4);
          expect(free, `${id} ${task} ${atX.toFixed(1)},${atZ.toFixed(1)}`).toBe(true);
        }
      }
    expect(holds(MELONS, MELON_ROWS.from, MELON_ROWS.first)).toBe(true);
  });

  it('is a place to be found', () => {
    const place = NEIGHBORHOOD_FINDS.places.find(({ id }) => id === 'salt-fields');
    expect(place && holds(SALT, place.x, place.z) && stoodAt(place.x, place.z)).toBe(true);
  });
});
