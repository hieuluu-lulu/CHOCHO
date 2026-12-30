import { MathUtils } from 'three';
import type { Spot } from '../../navigation/Spot';
import type { HeistPlace } from './HeistPlace';

const { smoothstep } = MathUtils;
/** From the middle of the hole: all the way down this near to it, and upright this far off. */
const ALONG = { low: 0.62, up: 1.02 } as const;
const ASIDE = { low: 0.5, up: 0.8 } as const;

/** How low somebody has to go at a spot to get through the hole in the hedge, from 0 to 1. */
export function holeShare({ hole }: Pick<HeistPlace, 'hole'>, { x, z }: Spot): number {
  const { outside, inside } = hole;
  const [ax, az] = [inside.x - outside.x, inside.z - outside.z];
  const length = Math.max(Math.hypot(ax, az), 1e-6);
  const [dx, dz] = [x - (inside.x + outside.x) / 2, z - (inside.z + outside.z) / 2];
  const along = Math.abs(dx * ax + dz * az) / length;
  const aside = Math.abs(dx * az - dz * ax) / length;
  return (
    (1 - smoothstep(along, ALONG.low, ALONG.up)) * (1 - smoothstep(aside, ASIDE.low, ASIDE.up))
  );
}
