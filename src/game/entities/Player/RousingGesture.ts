import { MathUtils } from 'three';
import { WAKING, type Approach } from '../../../data/waking';
import type { PlayerPose } from './PlayerAnimator';

const { lerp, smoothstep } = MathUtils;
const KNOCKS = 3;
const COMES_TO_REST = 0.4;

/** How somebody gets another one out of bed: a hand that shakes them, or knuckles on their door. */
export class RousingGesture {
  #kind: Exclude<Approach, 'talk'> = 'nudge';
  #time = Infinity;

  get active(): boolean {
    return this.#time < WAKING[this.#kind];
  }

  start(kind: Exclude<Approach, 'talk'>): void {
    this.#kind = kind;
    this.#time = 0;
  }

  /** Whoever `walks` on lets go, unless they have only just come to a stop. */
  step(dt: number, walks: boolean): void {
    this.#time += dt;
    if (walks && this.#time > COMES_TO_REST) this.#time = Infinity;
  }

  /** Lays it over a pose. */
  pose(pose: PlayerPose): void {
    if (!this.active) return;
    const lasts = WAKING[this.#kind];
    const time = this.#time;
    const share = smoothstep(time, 0, 0.18) * (1 - smoothstep(time, lasts - 0.22, lasts));
    if (this.#kind === 'nudge') shake(pose, time, share);
    else knock(pose, time / lasts, share);
  }
}

/** Bent over the bed, a hand on their shoulder: hey, wake up! */
function shake(pose: PlayerPose, time: number, share: number): void {
  const push = Math.sin(time * 19);
  pose.lean = lerp(pose.lean, 0.62 + push * 0.03, share);
  pose.nod = lerp(pose.nod, 0.08, share);
  pose.twist = lerp(pose.twist, 0.22 + push * 0.05, share);
  pose.rightArm = lerp(pose.rightArm, 1.3 + push * 0.15, share);
  pose.rightElbow = lerp(pose.rightElbow, 0.4 - push * 0.22, share);
  pose.rightArmSpread = lerp(pose.rightArmSpread, -0.08, share);
  pose.leftArm = lerp(pose.leftArm, 0.75, share);
  pose.leftElbow = lerp(pose.leftElbow, 0.95, share);
  pose.leftArmSpread = lerp(pose.leftArmSpread, 0.06, share);
  pose.leftKnee = lerp(pose.leftKnee, 0.3, share);
  pose.rightKnee = lerp(pose.rightKnee, 0.18, share);
}

/** Three raps with the knuckles, an ear to the door. */
function knock(pose: PlayerPose, at: number, share: number): void {
  const rap = Math.abs(Math.sin(at * Math.PI * KNOCKS)) ** 3;
  pose.lean = lerp(pose.lean, 0.1, share);
  pose.headYaw = lerp(pose.headYaw, 0.35, share);
  pose.rightArm = lerp(pose.rightArm, 1.42 + rap * 0.12, share);
  pose.rightElbow = lerp(pose.rightElbow, 1.35 - rap * 0.75, share);
  pose.rightArmSpread = lerp(pose.rightArmSpread, -0.05, share);
}
