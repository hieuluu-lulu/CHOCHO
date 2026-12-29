import type { RaceSide } from '../../../../shared/boatRace';
import type { Spot } from '../../navigation/Spot';
import type { Bounds } from '../../physics/CollisionWorld';
import type { Stand } from '../group/Stand';

/** The water that a boat has to itself, and the post it goes round. */
export interface RaceLane {
  readonly post: Spot;
  /** Where one steps from the pier into the boat; it lies along here while nobody races. */
  readonly quay: { readonly x: number; readonly from: number; readonly to: number };
  /** Where its crew waits on the bank, whenever they are not on board: two at the ends last. */
  readonly ashore: readonly Stand[];
}

/** Somebody on the bank, and what they do as the boats come by. */
export interface Onlooker extends Stand {
  readonly seed: number;
  readonly name?: string;
  readonly child?: boolean;
  readonly old?: boolean;
  /** Close to the water, with a nón to splash with; or they wave it, or jump up and down. */
  readonly cheers: 'splash' | 'hat' | 'jump' | 'clap';
}

/**
 * Where ghe are raced: there and back round a post, each boat round its own. The way goes out to
 * the north on the right of the post, round it to the left, and home on its other side.
 */
export interface RacePlace {
  readonly lanes: Readonly<Record<RaceSide, RaceLane>>;
  /** Boats keep so far from their posts. */
  readonly round: number;
  /** Where the bows are at the start, and must be again at the finish: a line from east to west. */
  readonly line: number;
  /** The middle of a boat at the start, and at the pier; and where it turns round at home. */
  readonly start: number;
  readonly berth: number;
  readonly home: number;
  /** Where one asks for a race. */
  readonly meeting: Spot;
  /** From the bank onto the pier; and along the middle of it to either boat. */
  readonly pier: Spot;
  readonly crowd: readonly Onlooker[];
  /** All of the bank that they walk on. */
  readonly ground: Bounds;
}
