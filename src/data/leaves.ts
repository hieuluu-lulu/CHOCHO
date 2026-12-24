/** Leaves that fall from old trees and are swept together. Meters, seconds, meters per second. */
export const LEAF_CONFIG = {
  /** So many there are in all; when the next one falls, the one that has lain longest is gone. */
  count: 860,
  /** Farther from the player than this nothing falls, and beyond `draw` nothing is drawn. */
  reach: 60,
  draw: 75,
  /** One comes down so often, and this fast; from side to side it swings this far. */
  every: 0.55,
  sink: 0.85,
  swing: 0.42,
  /** The wind takes them along while they fall. */
  drift: [0.9, 0.4],
  /** How long a leaf takes to be gone. */
  fade: 1.4,
  /** They come to lie as far as this from the trunk, in reaches of the crown. */
  spread: 1.2,
  /** A leaf that is stirred up: how it sinks again, and how the air stops it. */
  flutter: 3.4,
  drag: 1.9,
  /** Feet stir up what lies this close from this pace on, and wheels a little more. */
  feet: { radius: 0.5, wheels: 0.75, pace: 1.6, along: 0.42, up: [0.9, 1.5], aside: 0.9 },
  /** The broom takes along what is this close to its tips while it moves at this speed or more. */
  broom: { radius: 0.36, pace: 0.2, push: [0.9, 1.2], up: 0.7 },
  heap: {
    /** As many leaves as this make a full heap, and there are so many when the day begins. */
    full: 220,
    start: 170,
    /** What is swept this close to it joins it. */
    joins: 0.45,
    settle: 9,
    /** Whoever runs through and sends up this many has undone somebody's work. */
    undone: 14,
  },
} as const;

export type LeafKind = 'banyan' | 'bodhi';

/** The colours of what has fallen, from the freshest to the oldest. */
export const LEAF_COLORS: Readonly<Record<LeafKind, readonly string[]>> = {
  banyan: ['#A9A63C', '#D9A92F', '#D08B2B', '#B86A28', '#96562B', '#7A4A2A'],
  bodhi: ['#C9BE45', '#E8C23E', '#E3A734', '#CC8433', '#A8652F', '#D9B04A'],
};
