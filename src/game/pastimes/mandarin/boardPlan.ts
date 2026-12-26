import { MANDARIN_CONFIG as CONFIG } from '../../../data/mandarin';
import type { Spot } from '../../navigation/Spot';
import { ENDS, HAND, isEnd, PILES, RING, ROW, type Side } from './rules';

/** Where a board is drawn on the ground: its long side lies east and west. */
export interface BoardPlace extends Spot {
  /** How high the ground is there. */
  readonly floor: number;
}

/** A place on or beside the board, seen from its middle, and which way whoever sits there looks. */
export interface Stool extends Spot {
  readonly yaw: number;
}

const { square, pile, stool, onlooker } = CONFIG;
/** How far the middle of a half circle is from that of the board: its round side bulges out. */
const END = (ROW / 2) * square + square * 0.42;

/** Side 0 sits in the south and looks north, side 1 the other way. */
const STOOLS: readonly [Stool, Stool] = [
  { x: 0, z: stool.away, yaw: 0 },
  { x: 0, z: -stool.away, yaw: Math.PI },
];
/** From here one looks on. */
const ONLOOKER: Stool = {
  x: onlooker.aside,
  z: onlooker.along,
  yaw: Math.atan2(onlooker.aside, onlooker.along),
};

/** Where one sits on a side, or beside the board for null. */
export const stoolOf = (side: Side | null): Stool => (side === null ? ONLOOKER : STOOLS[side]);

const SPOTS: readonly Spot[] = Array.from({ length: HAND + PILES.length + 1 }, (_, place) => {
  // What is in somebody's hand is wherever their hand is.
  if (place === HAND) return { x: 0, z: 0 };
  // Whoever sits in the north has their left in the east.
  const side = place >= RING ? (place === PILES[0] ? 0 : 1) : place <= ROW ? 0 : 1;
  const way = side === 0 ? 1 : -1;
  if (place > HAND) return { x: pile.aside * way, z: pile.along * way };
  if (isEnd(place)) return { x: place === ENDS[0] ? END : -END, z: 0 };
  return { x: ((place % (ROW + 1)) - (ROW - 1) / 2) * square * way, z: (square / 2) * way };
});

/** The middle of a place of the board, seen from the middle of all of it. */
export const spotOf = (place: number): Spot => SPOTS[place] ?? { x: 0, z: 0 };
