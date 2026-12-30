import { describe, expect, it } from 'vitest';
import { Mesh } from 'three';
import { COUNTRY_CHANNELS, COUNTRY_LANDSCAPE } from '../../src/game/world/countryside/fields';
import { COUNTRY_WATER, COUNTRY_WAYS } from '../../src/game/world/countryside/layout';
import { alongBanks, MOUTHS } from '../../src/game/world/countryside/waterworks';
import { MIRE_DEPTH } from '../../src/game/physics/Terrain';
import { NEIGHBORHOOD_GROUND } from '../../src/game/world/neighborhood/ground';
import { DITCH } from '../../src/game/world/neighborhood/layout';
import { CANAL_LEVEL, depthInBounds, insideOf } from '../../src/game/world/terrain/Channel';
import { LANE_CROSSINGS } from '../../src/game/world/countryside/hamletLayout';
import { FAIR_CROSSING } from '../../src/game/world/countryside/southLayout';
import { createBanks } from '../../src/game/world/terrain/createBanks';
import type { Canal } from '../../src/game/world/water/waterSheet';
import { createNeighborhoodNav, roam } from './neighborhoodMap';

const land = COUNTRY_LANDSCAPE;
const alongX = ({ minX, maxX, minZ, maxZ }: Canal): boolean => maxX - minX >= maxZ - minZ;
const isInCanal = (x: number, z: number, room = 0): boolean =>
  COUNTRY_WATER.some((canal) => depthInBounds(canal, x, z) > room);

describe('canals and ditches', () => {
  it('lie well below the land and every road beside them', () => {
    expect(CANAL_LEVEL).toBeLessThan(-0.3);
    for (const canal of COUNTRY_WATER) {
      const [middle, z] = [(canal.minX + canal.maxX) / 2, (canal.minZ + canal.maxZ) / 2];
      // Not where a path is carried over it.
      const x =
        [middle, middle + 6, middle + 12, middle - 6].find(
          (at) =>
            land.distanceToWay(at, z) > 4 &&
            ![...LANE_CROSSINGS, FAIR_CROSSING].some(
              ({ west, east }) => at > west - 1 && at < east + 1,
            ),
        ) ?? middle;
      expect(land.heightAt(x, z)).toBeLessThan(CANAL_LEVEL - 0.2);
      expect(land.isMire(x, z)).toBe(true);
    }
    // Nothing of the grass is left over them.
    expect(NEIGHBORHOOD_GROUND.plan.dug).toBe(COUNTRY_WATER);
  });

  it('have dry banks that one gets down and up again', () => {
    // Across the ditch, away from any path, and across the canal by the bridge.
    for (const spot of [
      (t: number): [number, number] => [34, DITCH.north - 0.6 + t],
      (t: number): [number, number] => [55.2 + t, -100],
    ]) {
      const heights = Array.from({ length: 140 }, (_, step) => land.heightAt(...spot(step * 0.04)));
      for (let step = 1; step < heights.length; step += 1)
        expect(Math.abs((heights[step] ?? 0) - (heights[step - 1] ?? 0))).toBeLessThan(0.11);
      expect(Math.max(...heights)).toBeGreaterThan(0.06);
      expect(Math.min(...heights)).toBeLessThan(CANAL_LEVEL - 0.2);
    }
    const dry = land.heightAt(34, DITCH.north + 0.15);
    expect(dry).toBeLessThan(MIRE_DEPTH);
    expect(land.isMire(34, DITCH.north + 0.15)).toBe(false);
  });

  it('never cut a way in two: every one is carried over', () => {
    for (const [index, way] of COUNTRY_WAYS.entries())
      for (const { x, z, y } of land.stations[index] ?? []) {
        if (!isInCanal(x, z)) continue;
        expect(land.heightAt(x, z), `${way.id} at ${String(x)}, ${String(z)}`).toBeCloseTo(y, 1);
        const beside = MOUTHS.filter((mouth) => Math.hypot(mouth.x - x, mouth.z - z) < 9);
        expect(beside.length, `culvert under ${way.id}`).toBeGreaterThanOrEqual(2);
        for (const { top } of beside) expect(top, `${way.id} lies above it`).toBeLessThan(y - 0.05);
      }
  });

  it('end at the wall of a culvert, or in another canal', () => {
    for (const canal of COUNTRY_WATER) {
      const [x, z] = [(canal.minX + canal.maxX) / 2, (canal.minZ + canal.maxZ) / 2];
      const ends = alongX(canal)
        ? [[canal.minX, z, -1, 0] as const, [canal.maxX, z, 1, 0] as const]
        : [[x, canal.minZ, 0, -1] as const, [x, canal.maxZ, 0, 1] as const];
      for (const [atX, atZ, outX, outZ] of ends) {
        const goesOn = isInCanal(atX + outX * 0.3, atZ + outZ * 0.3);
        const walled = MOUTHS.some((mouth) => Math.hypot(mouth.x - atX, mouth.z - atZ) < 0.5);
        const covered = land.distanceToWay(atX - outX * 0.3, atZ - outZ * 0.3) < 8 && atX < -79;
        expect(goesOn || walled || covered, `${String(atX)}, ${String(atZ)}`).toBe(true);
      }
    }
  });

  it('run clear under the bridges', () => {
    for (const [x, z] of [
      [58, -134],
      [114.4, -121.6],
      [20, -173.5],
    ] as const)
      expect(land.heightAt(x, z)).toBeLessThan(CANAL_LEVEL - 0.2);
  });

  it('have walls of culverts that nobody trips over on the road', () => {
    for (const { under, top } of MOUTHS) {
      if (['market', 'yard', 'road'].includes(under)) expect(top).toBeLessThanOrEqual(0);
      expect(top, under).toBeLessThan(0.4);
    }
  });

  it('have what floats in them in the water, clear of culverts and bridges', () => {
    const rafts = alongBanks(19, 0.42, 7);
    expect(rafts.length).toBeGreaterThan(25);
    for (const { x, z } of rafts) {
      expect(land.heightAt(x, z)).toBeLessThan(CANAL_LEVEL);
      expect(MOUTHS.every((mouth) => Math.hypot(mouth.x - x, mouth.z - z) > 3)).toBe(true);
    }
  });

  it('are lined with banks, seen from above, with none across a junction', () => {
    const { children } = createBanks(land, COUNTRY_CHANNELS);
    expect(children.length).toBeGreaterThanOrEqual(COUNTRY_WATER.length);
    for (const child of children) {
      if (!(child instanceof Mesh)) throw new Error('Only meshes were expected');
      const { geometry } = child as Mesh;
      const [position, normal] = [
        geometry.getAttribute('position'),
        geometry.getAttribute('normal'),
      ];
      for (let corner = 0; corner < position.count; corner += 1) {
        expect(normal.getY(corner)).toBeGreaterThan(0);
        const [x, y, z] = [position.getX(corner), position.getY(corner), position.getZ(corner)];
        const deep = COUNTRY_CHANNELS.some((channel) => insideOf(channel, x, z) > 1);
        if (deep) expect(y, `${String(x)}, ${String(z)}`).toBeLessThan(CANAL_LEVEL);
      }
    }
  });

  it('can be crossed on foot anywhere: whoever climbs down gets out on the other side', () => {
    const { world } = createNeighborhoodNav();
    const within = { minX: 20, maxX: 32, minZ: 8.6, maxZ: 14 };
    const north = roam(world, 0.35, within, { x: 26, y: 0, z: 9.6 });
    expect(north.reaches(26, DITCH.south + 0.3)).toBe(true);
    const south = roam(world, 0.35, within, { x: 26, y: 0, z: DITCH.south + 0.3 });
    expect(south.reaches(26, 9.6)).toBe(true);
    expect([...north.traps, ...south.traps]).toEqual([]);
  });
});
