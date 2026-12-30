import type { Spot } from '../../navigation/Spot';
import type { Bounds } from '../../physics/CollisionWorld';
import type { LanternLine } from '../../world/kit/lanternLine';
import type { Stand } from '../group/Stand';
import type { Procession } from './lanternWalk';

/** One of the huts of bài chòi, on its stilts. */
export interface ChoiHut {
  /** The middle of its floor, how high that is above the ground, and the way it looks. */
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly floor: number;
  /** Where one stands before its ladder. */
  readonly foot: Spot;
}

/** Where the fair is held in an area. */
export interface FairPlace {
  /** The eight huts, by their order in the game; and the big one at the end, with the band in it. */
  readonly huts: readonly ChoiHut[];
  readonly bandHut: ChoiHut;
  /** Anh Hiệu, with the tube of cards; whoever runs with the flags; and who plays for them. */
  readonly hieu: Stand;
  readonly runner: Stand;
  readonly band: readonly Stand[];
  /** The mat on which lanterns are made: its free seats, who makes some already, how thick it is. */
  readonly mat: {
    readonly middle: Spot;
    readonly seats: readonly Stand[];
    readonly makers: readonly Stand[];
    readonly thick: number;
  };
  /** Who sells something at the stalls, and where others stand about and look. */
  readonly sellers: readonly Stand[];
  readonly watchers: readonly Stand[];
  /** The ways from outside onto the ground. */
  readonly gates: readonly Spot[];
  /** Lines of lanterns over it. */
  readonly lines: readonly LanternLine[];
  /** The way of the procession, and where those who go along wait for it. */
  readonly parade: Procession;
  /** All of the ground. */
  readonly ground: Bounds;
}
