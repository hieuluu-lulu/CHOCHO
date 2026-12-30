import { BOAT_SEATS, FIRST_ROWER, type RaceSide } from '../../shared/boatRace';
import type { FolkPlacement } from './folk';

/**
 * Đua ghe on the river before the meadow: two long boats, eight paddles in each, and a drum that
 * quickens. Lengths in meters, times in seconds. The rules, with their times, are in
 * `shared/boatRace`.
 */

type RaceFolk = Pick<FolkPlacement, 'seed' | 'child' | 'old'> & { readonly name: string };

/** Those of the village who row, boat by boat and seat by seat, as their numbers go. */
export const ROWERS: readonly RaceFolk[] = [
  { name: 'Lực', seed: 9101 },
  { name: 'Thuận', seed: 9102 },
  { name: 'Hậu', seed: 9103 },
  { name: 'Lành', seed: 9104 },
  { name: 'Bền', seed: 9105 },
  { name: 'Sang', seed: 9106 },
  { name: 'Thắm', seed: 9107 },
  { name: 'Tư Chèo', seed: 9108 },
  { name: 'Mạnh', seed: 9111 },
  { name: 'Quý', seed: 9112 },
  { name: 'Đạt', seed: 9113 },
  { name: 'Hoa', seed: 9114 },
  { name: 'Vinh', seed: 9115 },
  { name: 'Phước', seed: 9116 },
  { name: 'Xuân', seed: 9117 },
  { name: 'Năm Lưới', seed: 9118 },
];

/** At the bow of each boat somebody beats the drum, and at its stern somebody steers. */
export const CALLERS: readonly RaceFolk[] = [
  { name: 'Út Trống', seed: 9121, child: true },
  { name: 'Bé Hò', seed: 9122, child: true },
];
export const HELMSMEN: readonly RaceFolk[] = [
  { name: 'Ôn Sào', seed: 9131, old: true },
  { name: 'Ôn Lạch', seed: 9132, old: true },
];

export const rowerName = (who: number): string => ROWERS[who - FIRST_ROWER]?.name ?? '';

/** What a crew has round its heads and shoulders, and on its hull and its flags. */
export interface RaceColors {
  readonly cloth: string;
  readonly hull: string;
  /** Below the waterline. */
  readonly keel: string;
  readonly scale: string;
  readonly trim: string;
}

/** Told apart by light and dark as well as by colour. */
export const RACE_COLORS: Readonly<Record<RaceSide, RaceColors>> = {
  0: { cloth: '#D8382E', hull: '#B32A26', keel: '#6E1B1C', scale: '#E9A63A', trim: '#F6DC8B' },
  1: { cloth: '#2F7FC1', hull: '#1F5E86', keel: '#143C57', scale: '#4FB49A', trim: '#F4F0DC' },
};

/** Where everybody has their place in a boat, whose bow is towards -Z. */
export const RACE_BOAT = {
  /** From stem to stern, and half as wide in the middle; the head and the tail reach farther. */
  length: 7.2,
  beam: 0.68,
  bow: 4,
  stern: 3.95,
  /** What one stands on, and what one sits on, over the waterline. */
  floor: 0.08,
  seat: 0.31,
  gunwale: 0.47,
  /**
   * Four benches, from the bow on, and how far to the side one sits on them; those on the left a
   * little behind the others, so that nobody has a neighbour's elbow in their ear.
   */
  benches: [-1.72, -0.7, 0.32, 1.34],
  aside: 0.31,
  behind: 0.1,
  /** Whoever beats the drum sits with their back to the bow; the drum is between them and the crew. */
  caller: -2.92,
  drum: -2.46,
  helm: 2.52,
} as const;

/** Whoever sits on the left has their paddle on that side. */
export const isPort = (seat: number): boolean => seat % 2 === 1;

/** Where a seat is in its boat: to the right for positive, and behind the middle. */
export function seatAt(seat: number): { readonly x: number; readonly z: number } {
  const { benches, aside, behind } = RACE_BOAT;
  const bench = Math.min(Math.max(Math.floor(seat / 2), 0), BOAT_SEATS / 2 - 1);
  const z = benches[bench] ?? 0;
  return isPort(seat) ? { x: -aside, z: z + behind } : { x: aside, z };
}

export const RACE_CONFIG = {
  /** From this close to where they wait on the bank one can ask for a race. */
  join: 2.8,
  /** Whoever has no seat and goes this far away does not wait for one any longer. */
  far: 26,
  /** Along the pier to the boat at this pace, and over the side in so long. */
  pace: 4.6,
  hop: 0.55,
  /** The drum: this far into a beat all paddles go in; off by `off` seconds is for nothing. */
  call: 0.55,
  off: 0.4,
  least: 10,
  /** So far ahead of the other boat, or behind it, that is told. */
  tells: 3,
  /** The camera looks at a spot that is so much of the lead behind the player, or ahead of them. */
  view: { share: 0.42, most: [-2.6, 3.4] },
  /** So long the winners cheer, and the others hang over their paddles; then they all wave. */
  joy: 4.2,
  greet: 7.5,
} as const;

/** What is told of the race; the UI has the words. */
export type RaceLine =
  /** Somebody else has called for a race; the player has a seat, and waits for the others. */
  | 'called'
  | 'waiting'
  /** There is no seat left; or the race is on already. */
  | 'full'
  | 'nextRound'
  /** No boat goes out in a storm. */
  | 'storm'
  /** Up to the line, paddles up; and off. */
  | 'ready'
  | 'row'
  /** Some way before the other boat, or behind it. */
  | 'ahead'
  | 'behind'
  /** Round the post; and home with all that is left. */
  | 'turn'
  | 'sprint'
  /** The race is over. */
  | 'won'
  | 'lost'
  | 'draw'
  | 'brokenOff';
