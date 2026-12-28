import { RAID_RULES, type RaidPlayer, type RaidState } from '../../../../shared/gardenRaid';
import type { RaidLine } from '../../../data/raid';
import type { RaidCrew } from './RaidCrew';

/** What the player has to know to be told how it stands. */
export interface RaidSituation {
  readonly state: RaidState;
  readonly me: RaidPlayer;
  readonly crew: RaidCrew;
  /** Whether they are away from the garden for too long already. */
  readonly strays: boolean;
}

/** How sure bà Tám is of the player before that is told. */
const NOTICED = 0.12;
const SURE = 0.6;

/** How the round went that is over, for the player. */
export function outcomeOf({ ending }: RaidState, guarded: boolean): RaidLine {
  if (ending === 'full') return guarded ? 'raided' : 'full';
  if (ending === 'time-up') return guarded ? 'kept' : 'timeUp';
  return 'brokenOff';
}

/** What is told while a round goes on. */
export function lineOf({ state, me, crew, strays }: RaidSituation): RaidLine {
  const { role, load, who } = me;
  if (role === 'waits' || role === 'ready') return 'nextRound';
  if (state.phase === 'doze') return role === 'guards' ? 'shutEyes' : 'dozing';
  if (strays) return 'comeBack';
  if (role === 'guards') return 'guard';
  if (role === 'sorry') return 'backToBasket';
  const { granny, plays } = crew;
  if (plays) {
    if (granny.quarry === who) return 'chased';
    const doubt = granny.doubtOf(who);
    if (granny.awake && doubt > NOTICED) return doubt > SURE ? 'suspect' : 'watched';
    if (granny.busy) return 'diversion';
  }
  if (load.length >= RAID_RULES.arms) return 'handsFull';
  return load.length > 0 ? 'carry' : 'sneak';
}
