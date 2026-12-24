import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { RIVER_CONFIG } from '../../src/data/river';
import { Bicycle } from '../../src/game/entities/Bicycle/Bicycle';
import { ISLET_LANDING } from '../../src/game/world/countryside/isletLayout';
import { RIVER_BERTHS } from '../../src/game/world/countryside/riverBerths';
import { LANDING } from '../../src/game/world/neighborhood/buildRiverside';
import { MEADOW } from '../../src/game/world/neighborhood/layout';
import { NEIGHBORHOOD_PASTIMES } from '../../src/game/world/neighborhood/neighborhoodPastimes';
import { actionsWith } from './actionsWith';
import { createNeighborhoodNav } from './neighborhoodMap';

const { radius, height, stepHeight } = PLAYER_CONFIG;
/** One who rowed the boat, and as many friends as a room holds. */
const SEATS = [0, 1, 2, 3];
const { world } = createNeighborhoodNav();

it.each(RIVER_BERTHS.map((berth, index) => ({ name: `${berth.id} ${String(index)}`, berth })))(
  'whoever comes to $name by boat stands on its boards, and so does the bicycle',
  ({ berth: { ashore, bicycle, row } }) => {
    for (const seat of SEATS) {
      const aside = seat * RIVER_CONFIG.lift.ashore;
      const feet = new Vector3(ashore.x + row.x * aside, ashore.y, ashore.z + row.z * aside);
      const still = new Vector3();
      const at = feet.clone();
      expect(world.groundHeight(at.x, at.z, 0.1, at.y + stepHeight)).toBeCloseTo(ashore.y, 1);
      world.resolveCircle(at, still, radius, at.y + stepHeight, at.y + height);
      expect(at.distanceTo(feet)).toBeLessThan(0.05);

      const spot = {
        ...bicycle,
        x: bicycle.x + row.x * aside * 2,
        z: bicycle.z + row.z * aside * 2,
      };
      const ride = new Bicycle(world, spot);
      ride.mount();
      const before = ride.position.clone();
      for (let step = 0; step < 30; step += 1) ride.step(1 / 60, actionsWith({}), 0);
      // It neither falls nor is pushed out of anything.
      expect(ride.position.distanceTo(before)).toBeLessThan(0.08);
      expect(ride.position.y).toBeGreaterThan(world.terrainHeight(spot.x, spot.z) - 0.01);
    }
  },
);

it('hears whoever calls for the ferry from any corner of its landings', () => {
  const { ferry } = NEIGHBORHOOD_PASTIMES;
  if (!ferry) throw new Error('No ferry');
  for (const [board, foot, out, { z, length, width }] of [
    [ferry.village.board, MEADOW.west, -1, LANDING],
    [ferry.islet.board, ISLET_LANDING.x, 1, ISLET_LANDING],
  ] as const)
    for (const along of [0.4, length - radius])
      for (const side of [-1, 1]) {
        const corner = { x: foot + out * along, z: z + side * (width / 2 - radius) };
        expect(Math.hypot(corner.x - board.x, corner.z - board.z)).toBeLessThan(board.radius);
      }
});
