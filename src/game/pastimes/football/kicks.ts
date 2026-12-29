import { MathUtils, type Vector3 } from 'three';
import { FOOTBALL_CONFIG as CONFIG, GOAL } from '../../../data/football';
import type { Spot } from '../../navigation/Spot';
import type { GoalFrame } from './GoalFrame';

const HALF_GOAL = GOAL.width / 2;

/** How far to the left of the way somebody faces something lies, from -π to π. */
const aside = (facing: number, dx: number, dz: number): number =>
  MathUtils.euclideanModulo(facing - Math.atan2(-dx, -dz) + Math.PI, Math.PI * 2) - Math.PI;

/**
 * A shot from where the ball is: straight ahead, or, near enough to the goal and turned towards it,
 * into the corner that one is turned to. `lift` is from 0 to 1. Writes how it flies into `out`.
 */
export function aimKick(
  goal: GoalFrame,
  from: Spot,
  facing: number,
  running: number,
  lift: number,
  out: Vector3,
): Vector3 {
  const { kick } = CONFIG;
  const [toGoalX, toGoalZ] = [goal.x - from.x, goal.z - from.z];
  const off = aside(facing, toGoalX, toGoalZ);
  let [dx, dz] = [-Math.sin(facing), -Math.cos(facing)];
  if (Math.hypot(toGoalX, toGoalZ) < kick.aim.distance && Math.abs(off) < kick.aim.angle) {
    // Turned to one side one shoots for that corner: to the left is west only in the north.
    const corner = MathUtils.clamp(off / kick.corner, -1, 1) * (HALF_GOAL - kick.inside);
    const aim = goal.x + corner * goal.out - from.x;
    const length = Math.hypot(aim, toGoalZ);
    [dx, dz] = [aim / length, toGoalZ / length];
  }
  const speed = kick.speed + running * kick.run;
  return out.set(dx * speed, MathUtils.lerp(kick.lift[0], kick.lift[1], lift), dz * speed);
}

/** Somebody the ball can be passed to. */
export interface Mate extends Spot {
  readonly facing: number;
  readonly speed: number;
}

/** Whom somebody means who looks that way; null for nobody. */
export function mateAhead<One extends Mate>(
  mates: readonly One[],
  from: Spot,
  facing: number,
): One | null {
  const { angle, nearest, distance } = CONFIG.pass;
  let [chosen, least]: [One | null, number] = [null, Infinity];
  for (const mate of mates) {
    const [dx, dz] = [mate.x - from.x, mate.z - from.z];
    const away = Math.hypot(dx, dz);
    const off = Math.abs(aside(facing, dx, dz));
    if (away < nearest || off > angle) continue;
    const cost = off + away * distance;
    if (cost < least) [chosen, least] = [mate, cost];
  }
  return chosen;
}

/** A pass to somebody, or to where they will have run by then. Writes how it flies into `out`. */
export function aimPass(from: Spot, mate: Mate, out: Vector3): Vector3 {
  const { arrives, meter, fastest, lift } = CONFIG.pass;
  let [x, z] = [mate.x, mate.z];
  let speed: number = arrives;
  // Where they will be depends on how long it takes, and that on where they will be.
  for (let round = 0; round < 2; round += 1) {
    const away = Math.hypot(x - from.x, z - from.z);
    speed = Math.min(arrives + away * meter, fastest);
    const ahead = (away / ((speed + arrives) / 2)) * mate.speed * 0.8;
    x = mate.x - Math.sin(mate.facing) * ahead;
    z = mate.z - Math.cos(mate.facing) * ahead;
  }
  const [dx, dz] = [x - from.x, z - from.z];
  const length = Math.max(Math.hypot(dx, dz), 1e-6);
  return out.set((dx / length) * speed, lift, (dz / length) * speed);
}
