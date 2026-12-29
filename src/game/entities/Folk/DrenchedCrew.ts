import { MathUtils } from 'three';
import type { ExpressionId } from '../../../data/expressions';
import type { Cover, Drenchable } from '../../pastimes/group/Homegoers';
import { braveStorm } from '../Figure/stormPoses';
import type { PlayerPose } from '../Player/PlayerAnimator';

/** How fast hands go up over a head, and come down again under a roof, per second. */
const RATE = { runs: 7, under: 4 } as const;

/** Whether they have both hands free for it, only the left one, or their arms full. */
export type Hands = 'both' | 'left' | 'none';

/**
 * How people who play along in a game bear a storm: they run with their hands over their head, hug
 * themselves under a roof, and start at a clap. One for each crew that is drawn.
 */
export class DrenchedCrew {
  readonly #who: Drenchable;
  readonly #amounts: readonly { hurried: number; waiting: number }[];
  readonly #state = {
    ...{ seed: 0, clock: 0, hurried: 0, waiting: 0, fright: 0 },
    free: 'both' as 'both' | 'left',
  };

  constructor(who: Drenchable, count: number) {
    this.#who = who;
    this.#amounts = Array.from({ length: count }, () => ({ hurried: 0, waiting: 0 }));
  }

  coverOf(index: number): Cover | null {
    return this.#who.coverOf(index);
  }

  step(dt: number): void {
    this.#amounts.forEach((amounts, index) => {
      const cover = this.#who.coverOf(index);
      amounts.hurried = MathUtils.damp(amounts.hurried, cover === 'runs' ? 1 : 0, RATE.runs, dt);
      amounts.waiting = MathUtils.damp(amounts.waiting, cover === 'under' ? 1 : 0, RATE.under, dt);
    });
  }

  /** On top of whatever their legs do. */
  pose(index: number, pose: PlayerPose, clock: number, hands: Hands = 'both'): void {
    const amounts = this.#amounts[index];
    if (!amounts) return;
    const { hurried, waiting } = amounts;
    const fright = this.#who.clap;
    if (hurried + waiting + fright < 0.01) return;
    if (hands === 'none') {
      // Bent over whatever they hold on to.
      pose.lean += 0.22 * hurried;
      pose.nod -= 0.2 * Math.max(hurried, fright);
      return;
    }
    Object.assign(this.#state, { seed: index, clock, hurried, waiting, fright, free: hands });
    braveStorm(pose, this.#state);
  }

  /** What is to be read in their face for it; null while the weather is fine. */
  feeling(index: number, clock: number): ExpressionId | null {
    if (this.#who.clap > 0.25) return 'scared';
    switch (this.#who.coverOf(index)) {
      case 'runs':
        return 'surprised';
      // It is an adventure, too.
      case 'under':
        return (clock / 7 + index * 0.377) % 1 < 0.45 ? 'cold' : 'happy';
      case 'returns':
        return 'happy';
      case null:
        return null;
    }
  }
}
