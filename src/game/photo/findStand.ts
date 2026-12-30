import { Vector3 } from 'three';
import { PHOTO_CONFIG as CONFIG } from '../../data/photo';
import type { Spot } from '../navigation/Spot';
import type { CollisionWorld, Point3 } from '../physics/CollisionWorld';
import { PICTURE_ASPECT } from './frame';

/** Where a camera is put up, which way it looks, and where whoever put it up goes and stands. */
export interface Stand {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  /** The way it is tilted to have them in the middle, if they stand higher or lower. */
  readonly pitch: number;
  /** From here it is set up, and there one stands before it. */
  readonly work: Spot;
  readonly place: Spot;
}

/** Turned so far from the way the player faces, the nearest first. */
const TURNS = [0, 0.35, -0.35, 0.75, -0.75, 1.25, -1.25, 1.9, -1.9, 2.6, -2.6, Math.PI];
/**
 * It is dearer to go round than to come a little closer; and dearer still to have half a wall on
 * the picture, or the back of somebody's head.
 */
const COST = { turn: 1, nearer: 0.9, walk: 0.25, blocked: 0.55, person: 0.8 } as const;
/** Looked for on the picture: so far to either side of its middle, and up, as shares of it. */
const LOOKS = [
  ...([
    [-0.8, 0.1],
    [-0.45, 0.1],
    [0.45, 0.1],
    [0.8, 0.1],
  ] as const),
  ...([
    [-0.8, -0.5],
    [0.8, -0.5],
  ] as const),
];
/** Somebody is so wide. */
const BODY = 0.35;
/** Between these heights over the ground nothing is in the way of legs, and of a face. */
const LOW = 0.32;
const HIGH = 1.5;
/** Water up to here wets no more than the feet. */
const DAMP = 0.02;
/** The middle of whoever stands there, for the lens to look at. */
const MIDDLE = 0.86;
/** Half of the picture, from its middle up, a meter from the lens. */
const HALF = Math.tan(CONFIG.views[CONFIG.view] / 2);
/** Nothing comes closer than this to the line between a face and the lens. */
const CLEAR = 0.14;

interface Choice {
  readonly turn: number;
  readonly distance: number;
  /** So far ahead of the player the camera stands: the rest of the way they step back. */
  readonly ahead: number;
  readonly cost: number;
}

const CHOICES: readonly Choice[] = TURNS.flatMap((turn) =>
  CONFIG.stand.distances.flatMap((distance, step) =>
    // Right before the player, so that they step back from it; or some way off.
    [CONFIG.stand.reach, distance / 2, distance].map((ahead, walk) => ({
      ...{ turn, distance, ahead },
      cost: Math.abs(turn) * COST.turn + step * COST.nearer * 0.5 + walk * COST.walk,
    })),
  ),
).sort((one, two) => one.cost - two.cost);

/**
 * Looks for a place for the camera round whoever wants to take a picture: on dry and level ground,
 * out of everybody's way, with nothing between the lens and them, and as little as possible right
 * before it. `within` says of a spot whether it is in a house, since nobody takes pictures through
 * a door; `people` are those who stand about. Null if there is no such place.
 */
export function findStand(
  world: CollisionWorld,
  from: Point3,
  facing: number,
  within: (spot: Point3) => boolean = () => false,
  people: readonly Spot[] = [],
): Stand | null {
  const inside = within(from);
  const [lens, sight] = [new Vector3(), new Vector3()];
  const { reach, room, slope, clear } = CONFIG.stand;
  let [best, least]: [Stand | null, number] = [null, Infinity];

  /** The ground at a spot; null where nobody can stand. */
  const floorAt = (x: number, z: number): number | null => {
    const y = world.groundHeight(x, z, 0.12, from.y + slope);
    const spot = { x, y, z };
    if (Math.abs(y - from.y) > slope || world.isOutOfBounds(spot)) return null;
    if (world.depthOver(spot) > DAMP || world.isMire(spot) || within(spot) !== inside) return null;
    return world.isCircleFree(x, z, room, y + LOW, y + HIGH) ? y : null;
  };

  /** What it costs that something, or somebody, is right before a lens that looks along `yaw`. */
  const clutter = (yaw: number, distance: number, wide: number): number => {
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    let cost = 0;
    for (const [aside, up] of LOOKS) {
      const [right, high] = [aside * wide * PICTURE_ASPECT, up * wide];
      sight.set(right * cos - sin, high, -right * sin - cos).normalize();
      if (world.castSphere(lens, sight, clear, 0.05) < clear) cost += COST.blocked;
    }
    for (const { x, z } of people) {
      const [dx, dz] = [x - lens.x, z - lens.z];
      const depth = -dx * sin - dz * cos;
      const off = Math.abs(dx * cos - dz * sin);
      if (depth < -BODY || depth > distance - BODY) continue;
      if (off < Math.max(depth, 0) * wide * PICTURE_ASPECT + BODY) cost += COST.person;
    }
    return cost;
  };

  for (const { turn, distance, ahead, cost } of CHOICES) {
    if (cost >= least) break;
    // The way from the player to the camera: back along it the lens looks.
    const heading = facing + turn;
    const [dx, dz] = [-Math.sin(heading), -Math.cos(heading)];
    const [x, z] = [from.x + dx * ahead, from.z + dz * ahead];
    const place = { x: x - dx * distance, z: z - dz * distance };
    const y = floorAt(x, z);
    if (y === null) continue;
    const ground = ahead === distance ? from.y : floorAt(place.x, place.z);
    if (ground === null) continue;
    const [low, high] = [Math.max(y, ground, from.y) + LOW, Math.max(y, ground, from.y) + HIGH];
    if (!world.isSegmentClear(x, z, place.x, place.z, room * 0.9, low, high)) continue;
    lens.set(x, y + CONFIG.lens, z);
    sight.set(place.x - x, ground + MIDDLE - lens.y, place.z - z);
    const length = sight.length();
    sight.divideScalar(length);
    if (world.castSphere(lens, sight, length, CLEAR) < length - 0.01) continue;
    const yaw = Math.atan2(dx, dz);
    const pitch = Math.asin(sight.y);
    const total = cost + clutter(yaw, distance, HALF);
    if (total >= least) continue;
    const work = { x: x - dx * reach, z: z - dz * reach };
    [best, least] = [{ x, y, z, yaw, pitch, work, place }, total];
  }
  return best;
}
