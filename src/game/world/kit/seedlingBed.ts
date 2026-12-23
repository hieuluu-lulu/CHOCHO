import { PALETTE } from '../../../data/palette';
import type { Bounds } from '../../physics/CollisionWorld';
import type { WorldBuilder } from '../WorldBuilder';
import { tube } from './shapes';

/**
 * A corner of a paddy that waits to be planted: a stake at each corner with a string between
 * them, and bundles of seedlings, mạ, standing ready in the water along one side.
 */
export function addSeedlingBed(world: WorldBuilder, { minX, maxX, minZ, maxZ }: Bounds): void {
  const [halfX, halfZ] = [(maxX - minX) / 2, (maxZ - minZ) / 2];
  world.place({ x: (minX + maxX) / 2, z: (minZ + maxZ) / 2 }, (prop) => {
    const corners = [
      [-halfX, -halfZ],
      [halfX, -halfZ],
      [halfX, halfZ],
      [-halfX, halfZ],
    ] as const;
    corners.forEach(([x, z], index) => {
      const [toX, toZ] = corners[(index + 1) % corners.length] ?? [x, z];
      prop.shape(tube([x, -0.1, z], [x, 0.62, z], 0.028, 5), PALETTE.bambooOld);
      prop.shape(tube([x, 0.5, z], [toX, 0.5, toZ], 0.008, 3), PALETTE.straw);
    });
    for (let bundle = 0; bundle < 5; bundle += 1) {
      const [x, z] = [-halfX - 0.7 - (bundle % 2) * 0.3, -halfZ + 0.5 + bundle * 0.72];
      for (let blade = 0; blade < 7; blade += 1) {
        const angle = blade * 0.9 + bundle;
        const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
        const tip = [x + dx * 0.15, 0.42, z + dz * 0.15] as const;
        prop.shape(
          tube([x + dx * 0.05, 0, z + dz * 0.05], [...tip], 0.018, 3, 0.006),
          blade % 2 ? PALETTE.riceYoung : PALETTE.riceGreen,
        );
      }
      prop.cylinder(PALETTE.straw, 0.075, 0.05, { x, y: 0.12, z, sides: 6 });
    }
  });
}
