import { ROOM_CAPACITY } from '../../shared/protocol';
import { PLAYER_COLORS } from './playerColors';

/** The numbers there are for the back of a football shirt. */
export type ShirtNumber = 7 | 9 | 10 | 11;
/** What the player wears who plays alone. */
export const OWN_NUMBER: ShirtNumber = 10;

/** What sets those who have a place in a room apart. */
export interface Team {
  /**
   * Of their shirt, unless they wear one they have earned, and of their name, their dot on the
   * compass and in the list.
   */
  readonly color: string;
  /** On the back of whatever they wear. */
  readonly number: ShirtNumber;
}

interface Seat extends Team {
  /**
   * Where they start out, in meters to the right of the spawn: nobody inside another, and nobody
   * on the left, where the bicycle stands.
   */
  readonly side: number;
  /** And how far to the left of its place in the hamlet their bicycle does: they stand in a row. */
  readonly parking: number;
}

/** The places in a room, in the order in which they are taken. The first is as if alone. */
const SEATS: readonly [Seat, ...Seat[]] = [
  { color: PLAYER_COLORS.shirt, number: OWN_NUMBER, side: 0, parking: 0 },
  { color: '#D0402F', number: 7, side: 1.15, parking: 0.85 },
  { color: '#2F8F4E', number: 9, side: 2.3, parking: 1.7 },
  { color: '#7A4FB0', number: 11, side: 3.45, parking: 2.55 },
];

if (SEATS.length < ROOM_CAPACITY) throw new Error('Not every place in a room has a shirt');

export function seatOf(seat: number): Seat {
  return SEATS[seat] ?? SEATS[0];
}
