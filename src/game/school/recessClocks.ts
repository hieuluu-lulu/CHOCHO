/** What goes round and round in the yard by the clock alone, whoever plays it. */

const { cos, floor, max, min, PI } = Math;

/** The rope comes round once in so many seconds. */
const ROPE_TURN = 1.12;

/** The angle of the rope: 0 as it is over their heads, half a turn as it brushes the ground. */
export const ropeAngle = (clock: number): number => ((clock % ROPE_TURN) / ROPE_TURN) * PI * 2;

/** How often it has brushed the ground by now. */
export const ropeTurns = (clock: number): number => floor(clock / ROPE_TURN + 0.5);

/** How high whoever jumps over it is, 0 to 1: off the ground shortly before it gets there. */
export function jumpOver(clock: number): number {
  return max((-cos(ropeAngle(clock)) - 0.25) / 0.75, 0) ** 0.7;
}

const MARBLE_TURN = 4.6;

/** Who of the two shoots, how far they have bent down to aim, and how far the marble has rolled. */
export interface MarbleShot {
  readonly player: number;
  readonly aims: number;
  readonly flick: number;
  readonly roll: number;
}

/** How often one marble has met another by now. */
export const marblesClicked = (clock: number): number => floor((clock - 2.55) / MARBLE_TURN);

export function marbleShot(clock: number): MarbleShot {
  const at = clock % MARBLE_TURN;
  const aims = min(max(at / 0.7, 0), 1) * (1 - min(max((at - 2.7) / 0.5, 0), 1));
  const flick = at > 1.9 && at < 2.25 ? Math.sin(((at - 1.9) / 0.35) * PI) : 0;
  const share = min(max((at - 2.02) / 1.1, 0), 1);
  // Fast at first, and slower and slower.
  return { player: floor(clock / MARBLE_TURN) % 2, aims, flick, roll: 1 - (1 - share) ** 2.4 };
}
