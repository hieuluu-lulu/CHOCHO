import { Vector3 } from 'three';
import { BORROW_CONFIG } from '../../data/borrowing';
import { PLAYER_CONFIG } from '../../data/playerConfig';
import type { CollisionWorld } from '../physics/CollisionWorld';

/** Somebody wheels a bicycle onto its stand: by these spots it goes, and by those go their feet. */
export interface WayHome {
  readonly bicycle: readonly Vector3[];
  readonly feet: readonly Vector3[];
}

/** How wide a bicycle is that is wheeled along, and which part of it bumps into things. */
const FRAME = { radius: 0.16, from: 0.3, to: 0.6 } as const;
/** Where one can stand who holds it, beside and behind it, so far from its middle; and before it. */
const ARM = 0.78;
const ROUND_IT = [
  ...[1.2, 1.6, 2, 2.6, Math.PI, -2.6, -2, -1.6, -1.2].map((turn) => ({ turn, arm: ARM })),
  ...[0.4, 0, -0.4].map((turn) => ({ turn, arm: 1 })),
] as const;
/** Its neighbours are gone round, to so far behind it or before it. */
const CLEAR = 1.15;

/**
 * How a bicycle that stands here, with somebody beside it, gets back to where it belongs: straight,
 * or from behind or before it if something is in between. Null if none of that works.
 */
export function wayHome(
  world: CollisionWorld,
  bicycle: Readonly<Vector3>,
  feet: Readonly<Vector3>,
  stand: Readonly<Vector3>,
  yaw: number,
): WayHome | null {
  const { step } = BORROW_CONFIG;
  if (Math.abs(stand.y - bicycle.y) > step || Math.abs(stand.y - feet.y) > step) return null;
  const ends = [around(stand, yaw + Math.PI, CLEAR), around(stand, yaw, CLEAR)];
  const wheels = wayTo(bicycle, stand, ends, (from, to) => {
    const top = Math.max(from.y, to.y);
    return isClear(world, from, to, FRAME.radius, top + FRAME.from, top + FRAME.to);
  });
  if (!wheels) return null;
  const { radius, stepHeight, height } = PLAYER_CONFIG;
  const walks = (from: Readonly<Vector3>, to: Readonly<Vector3>): boolean => {
    const top = Math.max(from.y, to.y);
    return isClear(world, from, to, radius, top + stepHeight, top + height);
  };
  const round = [around(stand, yaw + Math.PI, CLEAR + ARM), around(stand, yaw, CLEAR + ARM)];
  let best: readonly Vector3[] | null = null;
  for (const { turn, arm } of ROUND_IT) {
    const way = wayTo(feet, around(stand, yaw + turn, arm), round, walks);
    if (way && (!best || lengthOf(way) < lengthOf(best))) best = way;
  }
  return best && { bicycle: wheels, feet: best };
}

/** The spot that lies so great a share of a way from its beginning. */
export function alongWay(way: readonly Vector3[], share: number, out: Vector3): Vector3 {
  let left = lengthOf(way) * share;
  for (let index = 1; index < way.length; index += 1) {
    const [from, to] = [way[index - 1], way[index]];
    if (!from || !to) break;
    const length = from.distanceTo(to);
    if (left <= length || index === way.length - 1)
      return out.lerpVectors(from, to, length < 1e-6 ? 1 : Math.min(left / length, 1));
    left -= length;
  }
  return way[0] ? out.copy(way[0]) : out;
}

export function lengthOf(way: readonly Vector3[]): number {
  let length = 0;
  for (let index = 1; index < way.length; index += 1) {
    const [from, to] = [way[index - 1], way[index]];
    if (from && to) length += from.distanceTo(to);
  }
  return length;
}

const around = ({ x, y, z }: Readonly<Vector3>, heading: number, distance: number): Vector3 =>
  new Vector3(x - Math.sin(heading) * distance, y, z - Math.cos(heading) * distance);

function wayTo(
  from: Readonly<Vector3>,
  to: Readonly<Vector3>,
  round: readonly Vector3[],
  isFree: (from: Readonly<Vector3>, to: Readonly<Vector3>) => boolean,
): readonly Vector3[] | null {
  const [start, end] = [new Vector3().copy(from), new Vector3().copy(to)];
  if (isFree(from, to)) return [start, end];
  for (const by of round) if (isFree(from, by) && isFree(by, to)) return [start, by, end];
  return null;
}

const isClear = (
  world: CollisionWorld,
  from: Readonly<Vector3>,
  to: Readonly<Vector3>,
  radius: number,
  low: number,
  high: number,
): boolean => world.isSegmentClear(from.x, from.z, to.x, to.z, radius, low, high);
