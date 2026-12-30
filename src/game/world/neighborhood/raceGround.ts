import type { Onlooker, RaceLane, RacePlace } from '../../pastimes/race/RacePlace';
import type { Stand } from '../../pastimes/group/Stand';
import { FACING, MEADOW } from './layout';

/**
 * Bến đua ghe: north of the wharf, where the meadow comes down to the river. A floating pier of
 * bamboo with a quay for each boat, and from there the course up along the village side, out of the
 * way of everybody else who is on the river.
 */
const BANK = MEADOW.west;
/** Boats go round their posts this close to them. */
const ROUND = 1.9;
/** The posts are so far apart that not even the sweep of two bows meets between them. */
const POSTS = { x: [-87.3, -96.9], z: -148.64 } as const;
/** Coming home they turn just clear of the quays, and are straight again by the start. */
const HOME = -47.1;
const START = HOME - 1.5;
const BERTH = -40.2;

/** Bè tre: a raft of bamboo from the bank to the farther boat, and a quay along either of them. */
export const RACE_PIER = {
  z: -35,
  width: 1.9,
  /** Its far end, and that of the quays. */
  end: -94.8,
  quay: { width: 1, end: -42.3 },
  /** How high one stands over the water, and the ramp from the bank. */
  height: 0.22,
} as const;

/** Between the boat and the quay there is this much, from the middle of the one to that of the other. */
const ALONGSIDE = 1.2;

/** Bamboo poles with flags on them, between the lanes and on either side of them. */
export const RACE_POLES = {
  rows: [BANK - 2.7, (POSTS.x[0] + POSTS.x[1]) / 2, POSTS.x[1] - 4.8],
  from: -59,
  to: -139.5,
  every: 11.5,
} as const;

/** Everything out here belongs to the race: no boat that is called for comes this way. */
export const RACE_WATER = {
  minX: -103,
  maxX: BANK,
  minZ: -155,
  maxZ: RACE_PIER.z + 1.8,
} as const;

const quayOf = (post: number): RaceLane['quay'] => ({
  x: post + ROUND + ALONGSIDE,
  from: RACE_PIER.z - RACE_PIER.width / 2,
  to: RACE_PIER.quay.end,
});

/** A crew that waits on the bank stands in a loose half circle, and talks. */
function gathered(x: number, z: number, turn: number): Stand[] {
  return Array.from({ length: 10 }, (_, index) => {
    const row = index % 2;
    const angle = turn + (index / 10) * Math.PI * 1.7;
    const reach = 1.5 + row * 0.75;
    const spot = { x: x + Math.cos(angle) * reach, z: z + Math.sin(angle) * reach };
    // Towards the middle of them.
    return { ...spot, yaw: Math.atan2(spot.x - x, spot.z - z) };
  });
}

const EDGE = BANK + 0.95;

/** Old and young along the bank, those with a nón close to the water. */
const ON_THE_BANK: readonly Onlooker[] = [
  { x: EDGE, z: -39.1, yaw: FACING.west - 0.7, seed: 9201, cheers: 'splash' },
  { x: EDGE + 0.5, z: -38, yaw: FACING.west - 0.5, seed: 9202, cheers: 'jump', child: true },
  { x: EDGE, z: -37.1, yaw: FACING.west - 0.6, seed: 9203, cheers: 'splash' },
  { x: EDGE, z: -33.2, yaw: FACING.west - 0.8, seed: 9204, cheers: 'splash', child: true },
  { x: EDGE + 0.9, z: -32.6, yaw: FACING.west - 0.8, seed: 9205, cheers: 'clap', old: true },
  { x: EDGE + 0.1, z: -29.6, yaw: FACING.west - 0.9, seed: 9206, cheers: 'hat' },
  { x: EDGE + 0.9, z: -29, yaw: FACING.west - 0.9, seed: 9207, cheers: 'jump', child: true },
  { x: EDGE + 0.2, z: -28.2, yaw: FACING.west - 1, seed: 9208, cheers: 'clap', old: true },
  { x: EDGE + 2, z: -39, yaw: FACING.west - 0.9, seed: 9209, cheers: 'jump', child: true },
  { x: EDGE + 1.7, z: -37.7, yaw: FACING.west - 0.7, seed: 9210, cheers: 'hat', old: true },
];

/** And a few up on the dike: two half way, the others where the boats go round their posts. */
const ON_THE_DIKE: readonly Onlooker[] = [
  { x: -73.6, z: -104.5, yaw: FACING.west + 0.3, seed: 9211, cheers: 'hat' },
  { x: -73.4, z: -105.7, yaw: FACING.west + 0.2, seed: 9212, cheers: 'jump', child: true },
  { x: -72.4, z: -140.6, yaw: FACING.west + 0.3, seed: 9213, cheers: 'clap', old: true },
  { x: -72.3, z: -141.7, yaw: FACING.west + 0.2, seed: 9214, cheers: 'jump', child: true },
  { x: -72.7, z: -145.2, yaw: FACING.west, seed: 9215, cheers: 'hat' },
  { x: -72.8, z: -146.3, yaw: FACING.west - 0.1, seed: 9216, cheers: 'jump', child: true },
];

export const RACE_GROUND: RacePlace = {
  lanes: {
    0: {
      post: { x: POSTS.x[0], z: POSTS.z },
      quay: quayOf(POSTS.x[0]),
      ashore: gathered(-74.6, -34.2, 0.4),
    },
    1: {
      post: { x: POSTS.x[1], z: POSTS.z },
      quay: quayOf(POSTS.x[1]),
      ashore: gathered(-74.8, -27.6, 0.9),
    },
  },
  round: ROUND,
  line: START - 4,
  start: START,
  berth: BERTH,
  home: HOME,
  meeting: { x: BANK + 1.5, z: RACE_PIER.z },
  pier: { x: BANK - 0.6, z: RACE_PIER.z },
  crowd: [...ON_THE_BANK, ...ON_THE_DIKE],
  ground: { minX: BANK + 0.35, maxX: -67.4, minZ: MEADOW.north + 0.4, maxZ: -25 },
};
