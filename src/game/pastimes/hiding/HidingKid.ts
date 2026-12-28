import { HIDE_CONFIG as CONFIG } from '../../../data/hiding';
import type { Spot } from '../../navigation/Spot';
import type { Stand } from '../group/Stand';
import { Walker } from '../group/Walker';

/**
 * `idle`: stands about at the arch. `running`: on the way somewhere. `counting`: with the eyes
 * shut. `hidden`: dressed up, among the people. `joy`: was found, and laughs about it. `looking`:
 * looks about for somebody; `pointing`: has seen them.
 */
type Mood = 'counting' | 'hidden' | 'joy' | 'looking' | 'pointing';
export type KidMood = Mood | 'idle' | 'running';

/** One of the children of the village who play trốn tìm: where they are and what they are up to. */
export class HidingKid extends Walker<Mood> {
  /** Who they pass themselves off as; 0 while they are only themselves. */
  guise = 0;
  /** How much they give themselves away at the moment, 0 to 1: they giggle, and peep. */
  tell = 0;

  constructor(who: number, home: Stand) {
    super(who, home, ['hidden', 'counting']);
  }

  override go(
    way: readonly Spot[],
    goal: Stand,
    then: Mood | 'idle',
    pace: number = CONFIG.kid.run,
  ): void {
    super.go(way, goal, then, pace);
  }

  protected override settle(): void {
    this.tell = 0;
  }
}
