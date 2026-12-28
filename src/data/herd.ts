/**
 * Chọc trâu, chọc bò: a red cloth is waved at a grown buffalo or cow, which has a word to say about
 * that. It never leaves its pasture, it is slower than whoever runs, and it turns badly. Lengths in
 * meters, times in seconds, speeds in meters per second, angles in radians.
 */
export const HERD_CONFIG = {
  /** The cloth is waved from no nearer and no farther than this, on foot. */
  reach: { least: 2.6, most: 7 },
  /** A calf only looks on: whoever is smaller than this. */
  grown: 0.85,
  /** It lowers its head and scrapes the ground for so long, turning this fast, and a hoof this often. */
  warns: 1.6,
  faces: 3.4,
  scrape: 0.42,
  /** Then it comes: it gathers speed, and gets round a corner no faster than `turn`. */
  pace: { buffalo: 4.5, cow: 4.9 },
  gathers: 3.2,
  turn: 1.5,
  stride: 2.1,
  /** For so long at most; farther from it than `lost` one has got away. */
  lasts: 13,
  lost: 17,
  /** Whoever stands this much higher than the ground is out of its reach, as are those who swim. */
  high: 0.7,
  /** The room it needs, all round; without that much before it, it stops. */
  room: 0.9,
  /** One nudge, once it is this near and has them before it; and off they fly. */
  nudge: { near: 1.75, ahead: 0.55 },
  toss: { speed: 5.6, lift: 6.6, dazed: 1.35 },
  /** Down again, one rubs one's backside for so long. */
  sore: 1.8,
  /** Afterwards it stands and snorts, and has no more of it for a while. */
  snorts: 1.8,
  calm: 9,
  /** How it went is told for so long. */
  told: 4,
} as const;

/** How it ended: left behind, out of reach, out of breath, or with a flight into the grass. */
export type HerdEnd = 'outrun' | 'safe' | 'tired' | 'tossed';
