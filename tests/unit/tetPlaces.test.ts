// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { TET_CONFIG, TET_FOLK, TROUPE } from '../../src/data/tet';
import type { Spot } from '../../src/game/navigation/Spot';
import { spotAlong } from '../../src/game/pastimes/tet/parade';
import { createNeighborhood } from '../../src/game/world/neighborhood/createNeighborhood';
import { NEIGHBORHOOD_FOLK } from '../../src/game/world/neighborhood/neighborhoodFolk';
import { createFakeAssets } from './fakeAssets';
import { createNeighborhoodNav } from './neighborhoodMap';

const { world } = createNeighborhoodNav();
const { tet } = createNeighborhood(createFakeAssets());
if (!tet) throw new Error('No Tết');
const { places } = tet;
const { solids } = tet.raise('Đinh Mùi');
const people = NEIGHBORHOOD_FOLK.flatMap((group) => group.people);

/** How far a spot is from a way that goes from corner to corner. */
function awayFrom({ x, z }: Spot, way: readonly (readonly [number, number])[]): number {
  let nearest = Infinity;
  way.forEach(([ax, az], index) => {
    const [bx, bz] = way[index + 1] ?? [ax, az];
    const [dx, dz] = [bx - ax, bz - az];
    const along = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1);
    const share = Math.min(Math.max(along, 0), 1);
    nearest = Math.min(nearest, Math.hypot(ax + dx * share - x, az + dz * share - z));
  });
  return nearest;
}

describe('what is put up for Tết', () => {
  it('stands where nothing else does, and in nobody’s way', () => {
    expect(solids.length).toBeGreaterThan(60);
    for (const solid of solids) {
      const [{ x, z }, label] = [solid, `${String(solid.x)} ${String(solid.z)}`];
      expect(world.isCircleFree(x, z, 0.05, 0.3, 1.2), label).toBe(true);
      for (const { x: px, z: pz, route, back, seed } of people) {
        if (!route) {
          expect(Math.hypot(px - x, pz - z), `${label} at ${String(seed)}`).toBeGreaterThan(0.45);
          continue;
        }
        const first = route[0] ?? [px, pz];
        const way = back === true ? route : [...route, first];
        expect(awayFrom(solid, way), `${label} on the way of ${String(seed)}`).toBeGreaterThan(0.3);
      }
    }
  });

  it('leaves the road to the lion, there and back', () => {
    const { parade } = places;
    const spot = { x: 0, z: 0, yaw: 0 };
    for (let meters = 0; meters < 190; meters += 0.5) {
      const { x, z } = spotAlong(parade, meters, spot);
      const label = `${x.toFixed(1)} ${z.toFixed(1)}`;
      expect(world.isCircleFree(x, z, 0.4, 0.3, 1.4), label).toBe(true);
      for (const solid of solids)
        expect(Math.hypot(solid.x - x, solid.z - z), label).toBeGreaterThan(0.75);
    }
  });

  it('has room for those who join in, and for those who work there', () => {
    const { stoker, wrappers, sellers, seats, pot } = places;
    expect([stoker].length + wrappers.length + sellers.length).toBe(
      Object.values(TET_FOLK).flat().length,
    );
    const stands = [stoker, ...wrappers, ...sellers, ...seats];
    stands.forEach((stand, index) => {
      const label = `stand ${String(index)}`;
      expect(world.isCircleFree(stand.x, stand.z, PLAYER_CONFIG.radius, 0.2, 1.3), label).toBe(
        true,
      );
      for (const other of stands.slice(index + 1))
        expect(Math.hypot(stand.x - other.x, stand.z - other.z), label).toBeGreaterThan(0.75);
      for (const solid of solids)
        if (stand !== stoker && stand !== solid)
          expect(Math.hypot(stand.x - solid.x, stand.z - solid.z), label).toBeGreaterThan(0.5);
    });
    // The pot is within reach of the stick, and close enough for a cake to be thrown into it.
    expect(Math.hypot(stoker.x - pot.x, stoker.z - pot.z)).toBeLessThan(1.2);
    for (const seat of seats) expect(Math.hypot(seat.x - pot.x, seat.z - pot.z)).toBeLessThan(5.2);
  });

  it('is seen to by people who are nobody else', () => {
    const seeds = new Set(people.map(({ seed }) => seed));
    const own = [...Object.values(TET_FOLK).flat(), ...TROUPE.map(({ seed }) => seed)];
    expect(new Set(own).size).toBe(own.length);
    for (const seed of own) expect(seeds.has(seed), String(seed)).toBe(false);
  });

  it('lets the lion come close enough to snap, and no closer', () => {
    const { near, reach } = TET_CONFIG.lion;
    expect(near).toBeGreaterThan(1.5);
    expect(near).toBeLessThan(reach);
  });
});
