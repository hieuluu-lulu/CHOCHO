/**
 * As a guest at a friend's: their parents are at home there, say something kind to the friend of
 * their child, and go on with their day. Lengths in meters, times in seconds.
 */

/** The parents of a friend, who are nobody's to the player. */
export const HOST_IDS = ['host-mother', 'host-father'] as const;
export type HostId = (typeof HOST_IDS)[number];

/** What she says to whoever comes in, by the time of the day. */
export const GREETINGS = [
  'visit-morning',
  'visit-noon',
  'visit-afternoon',
  'visit-evening',
] as const;

/** What they have to say to whoever stays for a chat, one thing after the other. */
export const CHATS = {
  'host-mother': ['visit-tea', 'visit-sandals', 'visit-child', 'visit-dogs'],
  'host-father': ['visit-fish', 'visit-chess', 'visit-fields'],
} as const satisfies Readonly<Record<HostId, readonly string[]>>;

export type VisitLine =
  | (typeof GREETINGS)[number]
  | (typeof CHATS)[HostId][number]
  /** Their child is at the table, or in bed; dinner is not for guests; and all are asleep. */
  | ('visit-dinner' | 'visit-asleep' | 'visit-table' | 'visit-night')
  /** The player has a house of their own now, or lives by the gate again; and nobody lives here. */
  | ('moved' | 'moved-back' | 'vacant');

export const VISIT_CONFIG = {
  /** From so near one talks to them. */
  reach: 1.9,
  /** So long something that they say can be read, and what the player thinks to themselves. */
  says: 5,
  thinks: 4.5,
  /** Whoever comes in has been seen after a moment. */
  notices: 0.6,
  /** So near the table one is told whose dinner that is, but not before so long. */
  table: 1.6,
  until: 3,
  /** Whoever has been so far from the house comes for another visit. */
  gone: 14,
  /** From so near one sees that nobody lives in a house. */
  door: 2.4,
  /** Farther than this from the house nobody sees who comes and goes in there. */
  unseen: 24,
} as const;

/** From when to when he is at home, in seconds since sunrise; for the rest of the day he works. */
const AT_HOME: readonly (readonly [from: number, to: number])[] = [
  [0, 62],
  [232, 392],
  [566, 1080],
];

/** Whether the father of a house is at home at this hour. */
export function isFatherHome(time: number): boolean {
  return AT_HOME.some(([from, to]) => time >= from && time < to);
}

/** What is said to whoever comes in at this hour. */
export function greetingAt(time: number): (typeof GREETINGS)[number] {
  if (time < 200) return 'visit-morning';
  if (time < 345) return 'visit-noon';
  return time < 560 ? 'visit-afternoon' : 'visit-evening';
}
