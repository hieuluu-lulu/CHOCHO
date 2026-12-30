import type { HeistKidMood, HeistWord, VictimMood } from '../../pastimes/heist/HeistCrew';
import type { Kid } from '../../pastimes/football/Kid';

/** What is shown of somebody who plays along; the rest is a matter of the game. */
interface Shown<Mood extends string> {
  readonly body: Kid;
  readonly who: number;
  readonly mood: Mood | 'idle' | 'running';
  readonly since: number;
  /** Whether they are on their way somewhere, on tiptoe or hopping. */
  readonly walks: boolean;
}

export interface ShownKid extends Shown<HeistKidMood> {
  /** They run from the dogs. */
  readonly flees: boolean;
  /** The pair that they are after. */
  readonly target: number | null;
  /** What they say just now. */
  readonly word: HeistWord | null;
}

export interface ShownVictim extends Shown<VictimMood> {
  /** Whether they have both sandals on. */
  readonly shod: boolean;
  readonly word: 'lost' | 'found' | null;
}
