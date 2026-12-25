import type { Vector3 } from 'three';
import { BICYCLE_CONFIG } from '../../../data/bicycle';
import { PLAYER_CONFIG } from '../../../data/playerConfig';
import type { CollisionWorld } from '../../physics/CollisionWorld';

const { radius: RADIUS, height: HEIGHT, stepHeight: STEP_HEIGHT } = PLAYER_CONFIG;

/** The sides of a bicycle, by the sign of the way to them. */
export const LEFT = -1;
export const RIGHT = 1;

/**
 * Writes into `out` where somebody stands who gets off a bicycle: on the first of the sides with
 * room for them, else right there, which is always free.
 */
export function spotBeside(
  world: CollisionWorld,
  bicycle: Readonly<Vector3>,
  facing: number,
  sides: readonly number[],
  out: Vector3,
): void {
  const { x, y, z } = bicycle;
  const [minY, maxY] = [y + STEP_HEIGHT, y + HEIGHT];
  out.set(x, y, z);
  for (const side of sides) {
    const offset = side * BICYCLE_CONFIG.dismountOffset;
    const besideX = x + Math.cos(facing) * offset;
    const besideZ = z - Math.sin(facing) * offset;
    if (!world.isCircleFree(besideX, besideZ, RADIUS, minY, maxY)) continue;
    if (!world.isSegmentClear(x, z, besideX, besideZ, RADIUS, minY, maxY)) continue;
    out.set(besideX, y, besideZ);
    return;
  }
}
