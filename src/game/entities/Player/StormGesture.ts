import { MathUtils } from 'three';
import { braveStorm, type Drenched } from '../Figure/stormPoses';
import type { PlayerMotion, PlayerPose } from './PlayerAnimator';

const DAMPING = 9;
/** Slower than this somebody stands still. */
const STILL = 0.3;
/** Under a roof they stand for so long before they settle down to wait. */
const PATIENCE = 1.1;

/** What a storm does to somebody on their feet: a hand over the head, a wait under a roof, a jump. */
export class StormGesture {
  readonly #who: { -readonly [Key in keyof Drenched]: Drenched[Key] } = {
    ...{ seed: 2, clock: 0, hurried: 0, waiting: 0, fright: 0, free: 'both' },
  };
  #still = 0;

  step(dt: number, motion: PlayerMotion): void {
    const { horizontalSpeed: speed, weather = null } = motion;
    const who = this.#who;
    who.clock += dt;
    this.#still = speed < STILL ? this.#still + dt : 0;
    const free = weather !== null && isFree(motion);
    const drips = free && weather.wet;
    const waits = free && weather.dry && this.#still > PATIENCE;
    who.hurried = MathUtils.damp(who.hurried, drips ? 1 : 0, DAMPING, dt);
    who.waiting = MathUtils.damp(who.waiting, waits ? 1 : 0, DAMPING / 2, dt);
    who.fright = free ? weather.fright : 0;
  }

  pose(pose: PlayerPose): void {
    const { hurried, waiting, fright } = this.#who;
    if (Math.max(hurried, waiting, fright) > 1e-3) braveStorm(pose, this.#who);
  }
}

/** Whether they are on their feet, with nothing in their hands and nothing else to do. */
function isFree(motion: PlayerMotion): boolean {
  const { grounded, riding, posture, laden, armful, creeping, afloat, arms, ringed } = motion;
  const busy = [riding, laden, armful, creeping, ringed].includes(true);
  const { sweeping = null } = motion;
  return (
    grounded &&
    !busy &&
    sweeping === null &&
    (posture ?? null) === null &&
    (afloat ?? null) === null &&
    (arms ?? null) === null
  );
}
