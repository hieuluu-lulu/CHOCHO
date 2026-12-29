import type { Vector3 } from 'three';
import type { Scolder } from '../../data/scolding';
import type { WordLine } from '../../data/words';
import type { Spot } from '../navigation/Spot';
import type { Point3 } from '../physics/CollisionWorld';

/** Somebody else in the room, as far as bicycles go; a `Companion` is one. */
export interface Rider {
  readonly seat: number;
  readonly name: string;
  /** Whether they play right now, and can be heard of. */
  readonly present: boolean;
  /** Where they are. */
  readonly feet: Readonly<Vector3>;
  /** Whose bicycle they have borrowed, how that stands, and where it is; see `shared/loans`. */
  readonly loan: number;
  readonly loanState: number;
  readonly loanAt: Readonly<Vector3>;
  readonly loanFacing: number;
  /** Whether their own stands there for anybody to take, where, and to whom they have lent it. */
  readonly parked: boolean;
  readonly ownAt: Readonly<Vector3>;
  readonly ownFacing: number;
  readonly lent: number;
}

/** The others, for whoever borrows and lends. */
export interface RidersRoom {
  /** The player's own place; null while they are in no room. */
  readonly seat: number | null;
  /** Strangers borrow nothing from each other. */
  readonly open: boolean;
  readonly riders: readonly Rider[];
}

/** Somebody of the village who can be asked. */
export interface Lender extends Spot {
  /** How one speaks to them. */
  readonly voice: Scolder;
  /** They look at the player for so long; and wave to them. */
  listen(seconds: number): void;
  wave(): void;
}

/** What is said about it: by somebody of the village, by the player, or by nobody. */
export type SaysLoan = (
  who: Scolder | 'you' | 'self',
  line: WordLine,
  seconds: number,
  name?: string,
) => void;

/** What the interactions have to know of all this; a `Borrowing` is one. */
export interface Loans {
  /** Whether the player waits for an answer. */
  readonly asking: boolean;
  /** Whose is in reach, as of the last look: the name of a friend, or null for the village's. */
  readonly lender: string | null;
  /** Looks for a bicycle to borrow. Returns how far it is; Infinity if there is none. */
  look(player: Point3): number;
}

export const NO_LOANS: Loans = { asking: false, lender: null, look: () => Infinity };
