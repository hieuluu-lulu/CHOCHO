import { MathUtils } from 'three';
import type { ExpressionId } from '../../../data/expressions';
import type { Tumbling } from '../../ditch/Tumble';
import { tumble } from '../Figure/ditchPoses';
import type { PlayerPose } from './PlayerAnimator';

/** So quickly a joint gets to where the next moment wants it, and all of it lets go again. */
const JOINTS = 26;
const LETS_GO = 11;
/** What is turned right round is not turned back again. */
const ROUND = ['leftArm', 'rightArm', 'tilt'] as const satisfies readonly (keyof PlayerPose)[];

/** Falling into a ditch and getting out of it, over whatever a body was doing before. */
export class TumbleGesture {
  readonly #shown: PlayerPose;
  readonly #goal: PlayerPose;
  readonly #joints: readonly (keyof PlayerPose)[];
  #share = 0;
  #face: ExpressionId | null = null;

  constructor(createPose: () => PlayerPose) {
    this.#shown = createPose();
    this.#goal = createPose();
    this.#joints = Object.keys(this.#goal) as (keyof PlayerPose)[];
  }

  /** With which face; null for whoever has not fallen in. */
  get face(): ExpressionId | null {
    return this.#face;
  }

  /** `now` is how they stood, ran or rode the moment before. */
  step(dt: number, who: Tumbling | null, now: PlayerPose): void {
    this.#face = who ? faceOf(who) : null;
    if (!who) {
      this.#share = MathUtils.damp(this.#share, 0, LETS_GO, dt);
      return;
    }
    if (this.#share < 0.02) Object.assign(this.#shown, now);
    this.#share = 1;
    const [shown, goal] = [this.#shown, this.#goal];
    tumble(goal, who);
    for (const joint of ROUND) shown[joint] = goal[joint] - wrap(goal[joint] - shown[joint]);
    const share = 1 - Math.exp(-JOINTS * dt);
    for (const joint of this.#joints) shown[joint] += (goal[joint] - shown[joint]) * share;
  }

  pose(pose: PlayerPose): void {
    if (this.#share < 1e-3) return;
    for (const joint of this.#joints)
      pose[joint] = MathUtils.lerp(pose[joint], this.#at(joint), this.#share);
  }

  /** While it lets go of them, arms that have gone round and round are where they would hang. */
  #at(joint: keyof PlayerPose): number {
    const to = this.#shown[joint];
    return this.#share < 1 && (ROUND as readonly string[]).includes(joint) ? wrap(to) : to;
  }
}

const wrap = (angle: number): number =>
  MathUtils.euclideanModulo(angle + Math.PI, Math.PI * 2) - Math.PI;

/** Frightened, then sorry for themselves, and in the end it is very funny. */
function faceOf({ phase, time, awaits }: Tumbling): ExpressionId {
  switch (phase) {
    case 'teeter':
      return 'scared';
    case 'drop':
    case 'fling':
      return 'yelping';
    case 'under':
      return 'breathless';
    case 'sit':
      if (time < 0.6) return 'breathless';
      if (time < 0.94) return 'straining';
      return awaits ? 'sorry' : 'embarrassed';
    case 'climb':
    case 'hauled':
      return 'straining';
    case 'drip':
      return time < 0.95 ? 'embarrassed' : 'laughing';
  }
}
