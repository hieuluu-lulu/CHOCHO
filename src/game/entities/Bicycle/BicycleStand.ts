import type { BoxSolid } from '../../physics/Solid';

/** What a bicycle on its stand blocks: low enough to be jumped onto. */
export const STAND_SOLID = { width: 0.44, height: 0.62, length: 1.2 } as const;
/** So far under the ground is the body of a bicycle that somebody has taken. */
const NOWHERE = -500;

type Body = { -readonly [Key in keyof BoxSolid]: BoxSolid[Key] };

/** Where a bicycle of the village belongs, and stands until somebody borrows it. */
export interface BicycleStand {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  /** Each has its own, by which it is known again. */
  readonly color: string;
  /** In the way for as long as it stands there. A world that has this object knows at once. */
  readonly body: Body;
}

/** It has been taken from its stand, or is back on it. The dogs go round the place either way. */
export function occupy({ body, y }: BicycleStand, stands: boolean): void {
  body.minY = stands ? y : NOWHERE;
  body.maxY = body.minY + STAND_SOLID.height;
}
