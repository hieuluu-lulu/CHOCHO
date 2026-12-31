import type { Cage, StockId, YardLook } from '../../../data/livestock';
import type { BarnAnimal, Barnyard } from '../../entities/Livestock/Barnyard';
import type { Spot } from '../../navigation/Spot';
import type { Bounds } from '../../physics/CollisionWorld';

/** What somebody has in their hands for the animals; the rope has a pig at its other end. */
export type YardLoad = 'bucket' | 'pole' | 'rope';

/**
 * What they are doing just now, for whoever draws it; `share` runs from 0 to 1. `tie`: a rope goes
 * round a pig, or is taken off it. While a pig is held, `share` is how far it has wriggled free.
 */
export interface YardMoment {
  readonly deed:
    | ('uncage' | 'strew' | 'ladle' | 'pour' | 'gather' | 'brood' | 'wash' | 'scratch' | 'cage')
    | ('lunge' | 'hold' | 'sprawl' | 'push' | 'tie');
  readonly share: number;
  /** What it is done to, or with. */
  readonly at: Spot;
  readonly slot: number;
}

/** The yard in which the player stands: their own, or that of a friend. */
export interface Yard {
  readonly barn: Barnyard;
  /** The friend whose yard it is; null for the player's own. */
  readonly host: { readonly seat: number; readonly name: string } | null;
}

/** What the HUD tells of a yard to whoever stands in it. */
export interface YardBoard {
  /** Whose it is, by name; null for one's own. */
  readonly host: string | null;
  readonly pens: readonly {
    readonly id: StockId;
    readonly count: number;
    readonly room: number;
    readonly hungry: boolean;
    readonly eggs: number;
    /**
     * So many nights until the next one is grown, if it is fed every day; null if all are, and in
     * the yard of a friend: only they know.
     */
    readonly nights: number | null;
  }[];
  /** How many eggs the hen sits on, and for how many more nights; null while none does, or a friend's. */
  readonly brood: { readonly eggs: number; readonly nights: number } | null;
  readonly clean: boolean;
  readonly cage: Cage | null;
  /** How worn out the pig is that one runs after, from 0 to 1 in steps; null while none is out. */
  readonly tired: number | null;
}

/** Who of a kind lives in a yard. */
export const livesIn = (look: YardLook, id: StockId): boolean =>
  look.pens[id].animals.some((animal) => animal !== null);

/** Whether a spot lies on a piece of ground, or no farther from it than so much. */
export const lies = ({ x, z }: Spot, on: Bounds, margin = 0): boolean =>
  x > on.minX - margin && x < on.maxX + margin && z > on.minZ - margin && z < on.maxZ + margin;

export type { BarnAnimal };
