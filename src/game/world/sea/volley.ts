import { FACING } from '../neighborhood/layout';
import { BEACH_NET } from '../countryside/seaLayout';

/** Bóng chuyền bãi biển: two against two, who only want to keep the ball in the air. */
interface Post {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

/** Where the four of them stand, on either side of the net, looking at it. */
export const VOLLEY_POSTS: readonly Post[] = [
  { x: BEACH_NET.x - 1.5, z: BEACH_NET.z - 2.3, yaw: FACING.south },
  { x: BEACH_NET.x + 1.4, z: BEACH_NET.z + 2.5, yaw: FACING.north },
  { x: BEACH_NET.x + 1.6, z: BEACH_NET.z - 2.7, yaw: FACING.south },
  { x: BEACH_NET.x - 1.3, z: BEACH_NET.z + 2.2, yaw: FACING.north },
];
/** Who plays it to whom, over and over. */
const RALLY = [0, 1, 2, 3, 1, 0, 3, 2] as const;
/** Seconds that the ball is in the air each time, how high it is played from, and how high it flies. */
const FLIGHT = 1.35;
const HANDS = 1.72;
const ARC = 1.75;
/** It leaves the hands a little in front of whoever plays it. */
const AHEAD = 0.28;

const playerAt = (turn: number): Post =>
  VOLLEY_POSTS[RALLY[turn % RALLY.length] ?? 0] ?? { ...BEACH_NET, yaw: 0 };

/** Where the ball is at a time, above the sand they stand on; written into `out`. */
export function ballAt(time: number, out: { x: number; y: number; z: number }): void {
  const turn = Math.floor(time / FLIGHT);
  const share = time / FLIGHT - turn;
  const [from, to] = [playerAt(turn), playerAt(turn + 1)];
  const [fromX, fromZ] = [from.x - Math.sin(from.yaw) * AHEAD, from.z - Math.cos(from.yaw) * AHEAD];
  const [toX, toZ] = [to.x - Math.sin(to.yaw) * AHEAD, to.z - Math.cos(to.yaw) * AHEAD];
  out.x = fromX + (toX - fromX) * share;
  out.z = fromZ + (toZ - fromZ) * share;
  out.y = HANDS + ARC * 4 * share * (1 - share);
}

/**
 * How far somebody has their hands up to the ball, 0 to 1, and past it, for the push that sends it
 * on: `post` is their place in the list.
 */
export function reachFor(
  post: number,
  time: number,
): { readonly up: number; readonly push: number } {
  const turn = Math.floor(time / FLIGHT);
  const share = time / FLIGHT - turn;
  // It comes to them at the end of a flight, and leaves them at the beginning of the next one.
  const comes = playerAt(turn + 1) === VOLLEY_POSTS[post];
  const leaves = playerAt(turn) === VOLLEY_POSTS[post];
  const up = comes ? Math.max((share - 0.45) / 0.55, 0) : leaves ? Math.max(1 - share / 0.4, 0) : 0;
  const push = leaves ? Math.max(1 - Math.abs(share - 0.06) / 0.16, 0) : 0;
  return { up: up * up * (3 - 2 * up), push };
}
