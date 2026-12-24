import { BoxGeometry, type BufferGeometry, type Vector3 } from 'three';
import { chance } from '../../utils/chance';
import { shaded } from './kit/loft';

/** Red, green and blue, each as a share of what was painted. */
export type Tone = readonly [number, number, number];

/** Walls lower than this stay clean: kerbs, steps, tables. */
const LOWEST_WALL = 1.6;
/** Corners along a wall this often, so that no two meters of it look the same. */
const COLUMN = 1.5;
/** Damp climbs about this high, and no blotch comes this close to the top, where a gable follows. */
const DAMP = 0.7;
const CLEAN = 0.9;
const MOSSY: Tone = [0.4, 0.46, 0.3];

/** Smooth noise from 0 to 1 whose hills are about one unit apart. */
export function mottle(x: number, y: number): number {
  const [column, row] = [Math.floor(x), Math.floor(y)];
  const ease = (value: number): number => value * value * (3 - 2 * value);
  const [u, v] = [ease(x - column), ease(y - row)];
  const near = chance(column, row) * (1 - u) + chance(column + 1, row) * u;
  const far = chance(column, row + 1) * (1 - u) + chance(column + 1, row + 1) * u;
  return near * (1 - v) + far * v;
}

export function blend(from: Tone, to: Tone, share: number): Tone {
  const at = Math.min(Math.max(share, 0), 1);
  return [
    from[0] + (to[0] - from[0]) * at,
    from[1] + (to[1] - from[1]) * at,
    from[2] + (to[2] - from[2]) * at,
  ];
}

/** Whether something is a wall that sun and rain have worked on. */
export function weathers(width: number, height: number, depth: number): boolean {
  return height >= LOWEST_WALL && Math.max(width, depth) >= 1;
}

/**
 * The walls of a building as one box: blotched by the sun, and green with damp along its foot if it
 * stands on the ground.
 */
export function createWornWalls(
  width: number,
  height: number,
  depth: number,
  onGround: boolean,
): BufferGeometry {
  const rows = [0, 0.16, 0.42, DAMP + 0.2, height - Math.min(CLEAN, height / 4), height];
  const across = (length: number): number => Math.max(Math.ceil(length / COLUMN), 1);
  const box = new BoxGeometry(width, height, depth, across(width), rows.length - 1, across(depth));
  const positions = box.getAttribute('position');
  for (let corner = 0; corner < positions.count; corner += 1) {
    const row = Math.round((positions.getY(corner) / height + 0.5) * (rows.length - 1));
    positions.setY(corner, (rows[row] ?? 0) - height / 2);
  }
  const seed = width * 3.7 + depth * 1.9;
  return shaded(box, ({ x, y, z }: Vector3) => {
    const along = x + z * 1.3 + seed;
    const up = y + height / 2;
    const blotch = (mottle(along * 0.8, up * 0.7) - 0.5) * 0.3;
    const tone = 1 + blotch * Math.min((height - up) / CLEAN, 1);
    if (!onGround) return [tone, tone, tone];
    const damp = 1 - up / (DAMP * (0.45 + mottle(along * 1.1, 7.7) * 1.1));
    return blend([tone, tone, tone], MOSSY, damp * 0.95);
  });
}
