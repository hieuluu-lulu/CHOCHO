import { MathUtils } from 'three';
import type { ExpressionId } from '../../../data/expressions';
import { pullOut } from '../Figure/ditchPoses';
import { roar } from '../Figure/laughPoses';
import type { PlayerPose } from './PlayerAnimator';

/** What somebody does who pulls somebody else out of a ditch, and what is so funny after that. */
export interface Helping {
  /** How far down both hands reach, and how hard they pull, 0 to 1. */
  readonly reach: number;
  readonly pull: number;
  readonly laughs: boolean;
}

/** How quickly the body follows, and how quickly it lets go again, per second. */
const [FOLLOWS, LETS_GO] = [20, 9];
/** Laughs with a flat hand on the thigh, as grown-ups do: see `laughPoses`. */
const SLAPS = 1;

/** A hand for somebody in a ditch, over whatever a body was doing before. */
export class HelpingGesture {
  #reach = 0;
  #pull = 0;
  #mirth = 0;
  #clock = 0;
  #face: ExpressionId | null = null;

  /** With which face; null for whoever helps nobody. */
  get face(): ExpressionId | null {
    return this.#face;
  }

  step(dt: number, who: Helping | null): void {
    this.#clock += dt;
    const rate = who ? FOLLOWS : LETS_GO;
    this.#reach = MathUtils.damp(this.#reach, who?.reach ?? 0, rate, dt);
    this.#pull = MathUtils.damp(this.#pull, who?.pull ?? 0, rate, dt);
    this.#mirth = MathUtils.damp(this.#mirth, who?.laughs === true ? 1 : 0, LETS_GO, dt);
    if (!who) this.#face = null;
    else this.#face = who.laughs ? 'laughing' : who.pull > 0.05 ? 'straining' : 'happy';
  }

  pose(pose: PlayerPose): void {
    if (this.#reach > 1e-3) pullOut(pose, this.#reach, this.#pull, this.#clock);
    if (this.#mirth < 1e-3) return;
    const [mirth, clock] = [this.#mirth, this.#clock];
    roar(pose, { mirth, clock, seed: SLAPS, child: false, seated: false, free: 'both' });
  }
}
