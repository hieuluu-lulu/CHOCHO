import { PLAYER_COLORS } from './playerColors';

/** The number on the shirt of the player who plays alone. */
export const OWN_NUMBER = 10;

/** What sets those who have a place in a room apart. */
export interface Team {
  /**
   * Of their shirt, unless they wear one they have earned, and of their name, their dot on the
   * compass and in the list.
   */
  readonly color: string;
  /** On the back of whatever they wear. */
  readonly number: number;
}

interface Seat extends Team {
  /**
   * Where they start out, in meters to the right of the spawn and behind it: nobody inside
   * another, and nobody on the left, where the bicycle stands.
   */
  readonly side: number;
  readonly back: number;
  /**
   * And how far to the left of its place in the hamlet their bicycle does: they stand in a row,
   * and in a second one beyond the last people on the right.
   */
  readonly parking: number;
}

/** From one to the next: people beside and behind each other, and bicycles. */
const APART = { side: 1.15, back: 1.2, parking: 0.85 } as const;
const ROW = 4;
/** So many meters to the right of the first bicycle the second row of them begins. */
const SECOND_ROW = 11.2;

/** Beyond the sixteenth the spots are used again: whoever came first has long walked off. */
function placed(one: number): Omit<Seat, keyof Team> {
  const seat = one % TEAMS.length;
  const [group, place] = [Math.floor(seat / ROW), seat % ROW];
  const [across, behind] = [Math.floor(group / 2), group % 2];
  const half = TEAMS.length / 2;
  return {
    side: (across * ROW + place) * APART.side,
    back: behind * APART.back,
    parking: seat < half ? seat * APART.parking : -SECOND_ROW - (seat - half) * APART.parking,
  };
}

/**
 * The shirts, by the place in a room, in the order in which they are taken: the first is as if
 * alone. After the last of them the colours come again, with numbers that nobody has yet.
 */
const TEAMS: readonly [Team, ...Team[]] = [
  { color: PLAYER_COLORS.shirt, number: OWN_NUMBER },
  { color: '#D0402F', number: 7 },
  { color: '#2F8F4E', number: 9 },
  { color: '#7A4FB0', number: 11 },
  { color: '#E98A2B', number: 8 },
  { color: '#159A9C', number: 5 },
  { color: '#D9588F', number: 3 },
  { color: '#CFA018', number: 2 },
  { color: '#74492C', number: 4 },
  { color: '#7DB32E', number: 6 },
  { color: '#1F3A8A', number: 1 },
  { color: '#932A4C', number: 12 },
  { color: '#5DB5E6', number: 14 },
  { color: '#6F7A86', number: 15 },
  { color: '#C084D6', number: 16 },
  { color: '#33333D', number: 18 },
];

/** The first number that is on none of them. */
const NEXT_NUMBER = Math.max(...TEAMS.map(({ number }) => number)) + 1;

export function seatOf(seat: number): Seat {
  const { color, number } = TEAMS[seat % TEAMS.length] ?? TEAMS[0];
  return {
    color,
    number: seat < TEAMS.length ? number : NEXT_NUMBER + seat - TEAMS.length,
    ...placed(seat),
  };
}
