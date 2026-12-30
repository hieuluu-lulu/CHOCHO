import { FAN_KIDS, FANS_CONFIG } from '../../../data/football';
import type { Spot } from '../../navigation/Spot';
import { Homegoers, walkerGoesHome, type Heavens, type WaysHome } from '../group/Homegoers';
import type { Stand } from '../group/Stand';
import { Walker } from '../group/Walker';

/** Tells these children from those of other games: it says who lives where. */
const HOMES = 4161;
/** They step back to where they stand at this pace. */
const PACE = 1.4;

/** `watch`: their eyes on the ball. `joy`: a goal! */
export type FanMood = 'watch' | 'joy';

/**
 * A few children who look on from beside the field: their eyes follow the ball, they clap, and at
 * a goal they jump for joy, whoever has scored it. When it gets dark, or rains, they are off like
 * those who play.
 */
export class TouchlineFans {
  readonly kids: readonly Walker<FanMood>[];
  readonly homegoers: Homegoers;

  constructor(stands: readonly Stand[], hush: Heavens, ways: WaysHome | null) {
    this.kids = FAN_KIDS.slice(0, stands.length).map(
      ({ seed }, index) => new Walker<FanMood>(seed, stands[index] ?? { x: 0, z: 0, yaw: 0 }),
    );
    this.homegoers = new Homegoers(this.kids.map(walkerGoesHome), hush, ways, HOMES);
  }

  /** Goal! */
  rejoice(): void {
    this.kids.forEach((kid, index) => {
      if (kid.mood === 'watch' && !this.homegoers.isLeaving(index)) kid.stay('joy');
    });
  }

  /** One step; `ball` is where it is in a match, and null while there is none to be seen. */
  step(dt: number, late: boolean, ball: Spot | null): void {
    this.homegoers.step(dt, late);
    this.kids.forEach((kid, index) => {
      kid.step(dt);
      if (this.homegoers.isGone(index) || this.homegoers.isLeaving(index)) return;
      const { mood, home } = kid;
      if (mood === 'idle') {
        if (ball && !late) kid.stay('watch');
      } else if (mood === 'watch' && (!ball || late)) kid.go([home], home, 'idle', PACE);
      // Not all of them calm down at once.
      else if (mood === 'joy' && kid.since > FANS_CONFIG.joy + (index % 3) * 0.3) kid.stay('watch');
      if (ball && mood === 'watch') kid.turnTo(ball.x, ball.z, dt * FANS_CONFIG.turn);
    });
  }
}
