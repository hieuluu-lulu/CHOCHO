import type { Spot } from '../../navigation/Spot';
import type { TransitionReason } from './dogFsm';
import type { DogState } from './DogState';

/**
 * What a dog that guards a yard has to mind while somebody is after what lies in there. Whoever
 * keeps the watch (`PackWatch`) writes it anew in every step; the dog goes by it instead of
 * noticing people by how near they are.
 */
export interface DogDuty {
  /** It stays where it lives, lying down, and whether it has nodded off there. */
  lies: boolean;
  naps: boolean;
  /** Where it comes to for the fish; null while it does not care enough. And who has the fish. */
  begs: Readonly<Spot> | null;
  readonly fish: Spot;
  /** From where there was a sound, or a whistle; null once all is quiet. */
  heeds: Readonly<Spot> | null;
  /** The child that it runs out of the yard, or where the hedge ends that. */
  quarry: Readonly<Spot> | null;
}

export const createDuty = (): DogDuty => ({
  ...{ lies: false, naps: false, begs: null, heeds: null, quarry: null },
  fish: { x: 0, z: 0 },
});

/** How it goes about it: meters, seconds. */
export const DUTY = {
  /** At the gate it is there from this close on, and still is while it is nudged about. */
  begs: { arrive: 0.35, stays: 0.9 },
  /** It barks where it stands first, keeps so far behind a child, and has enough after so long. */
  seesOff: { bark: 0.45, behind: 1.5, longest: 6 },
  /**
   * For so long it eats, with its nose this far from the fish; what is out of reach is left. Then it
   * lies there for so long, at least and at most, before it goes home.
   */
  eats: { lasts: 6.5, reach: 0.5, timeout: 14, rests: [9, 16] },
} as const;

/** What a dog on duty does next, and why: the most urgent first. */
export interface Order {
  readonly state: Extract<DogState, 'SEE_OFF' | 'LISTEN' | 'BEG'>;
  readonly reason: TransitionReason;
}
const SEE_OFF: Order = { state: 'SEE_OFF', reason: 'intruder' };
const LISTEN: Order = { state: 'LISTEN', reason: 'heard' };
const BEG: Order = { state: 'BEG', reason: 'lured' };

/** What its duty has it do now; null if it may do as it likes. */
export function orderOf(duty: DogDuty | null): Order | null {
  if (!duty) return null;
  if (duty.quarry) return SEE_OFF;
  if (duty.heeds) return LISTEN;
  return duty.begs ? BEG : null;
}
