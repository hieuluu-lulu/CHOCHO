import type { TitleShot } from '../../camera/TitleCamera';
import type { BicyclePlacement } from '../../entities/Bicycle/Bicycle';
import type { Bounds } from '../../physics/CollisionWorld';
import type { EncounterRules } from '../../systems/EncounterSystem';
import type { AreaNotice } from '../../systems/InteractionSystem';
import { FACING, NEIGHBORHOOD_BOUNDS } from './layout';

/**
 * Outside the village gate no dog follows (the dogs' area ends at the gate): whoever gets out
 * here has got away.
 */
export const NEIGHBORHOOD_SAFE_ZONE: Bounds = {
  minX: NEIGHBORHOOD_BOUNDS.minX,
  maxX: NEIGHBORHOOD_BOUNDS.maxX,
  minZ: 0.6,
  maxZ: NEIGHBORHOOD_BOUNDS.maxZ,
};

/**
 * Somebody has left a child's bicycle on the road in front of the gate, a step from the spawn. It
 * points through the gate, between the pillars: whoever gets on and pedals rides into the village.
 */
export const NEIGHBORHOOD_BICYCLE: BicyclePlacement = { x: -1.4, z: 4.3, yaw: -0.12 };

/**
 * Behind the title: the village gate from over the ditch, the camera swaying a little from side
 * to side, the lane and the roofs behind it. A dog trots along the dike road, across the picture
 * and back.
 */
export const NEIGHBORHOOD_TITLE: TitleShot = {
  focus: { x: 0.4, y: 1.7, z: 0 },
  distance: 16,
  height: 2.4,
  yaw: 0.3,
  swing: 0.14,
  period: 26,
  aside: 4.4,
  below: 3.2,
  stroll: { from: { x: -11, z: 7.3 }, to: { x: 9, z: 7.3 } },
};

/** The village notice board stands against the bamboo between the gate and the tea stall. */
export const NOTICE_BOARD = { x: -4.1, z: -0.1 } as const;
/** The board that says when the next fair is stands beside the road, before the gate of bãi hội. */
export const FAIR_NOTICE = { x: -44.9, z: 9.35 } as const;

/** Both are read from the road in front of them. */
export const NEIGHBORHOOD_NOTICES: readonly AreaNotice[] = [
  { id: 'village-board', x: NOTICE_BOARD.x, z: NOTICE_BOARD.z + 0.9, radius: 2 },
  { id: 'fair-board', x: FAIR_NOTICE.x, z: FAIR_NOTICE.z - 0.9, radius: 1.7 },
];

/**
 * Mực's round, for whoever runs after it: out of the village yard by the passage, east along the
 * back lane, down the east lane, back along the pond and into the yard again, to the bench under
 * the banyan. About 85 m: 14 s at a sprint and 26 s at a walk. The time is generous, so that
 * a thumb on a small screen makes it too; it runs out on whoever stops or loses the way.
 */
export const NEIGHBORHOOD_ENCOUNTERS: EncounterRules = {
  safeZones: [NEIGHBORHOOD_SAFE_ZONE],
  pursuits: {
    muc: {
      markers: [
        { x: -11.3, z: -36.2 },
        { x: -11.3, z: -41.8 },
        { x: -5.6, z: -44.2 },
        { x: 5.6, z: -44.2 },
        { x: 20.2, z: -44.2 },
        { x: 20.2, z: -32.3 },
        { x: 8.4, z: -32.3 },
        { x: -4.5, z: -27.3 },
      ],
      timeLimit: 40,
    },
    // Bông's round: once round the football field by the path, anticlockwise from the
    // fisherman's hut, and back to it. About 95 m.
    bong: {
      markers: [
        { x: -74, z: -28.5 },
        { x: -74, z: -34.2 },
        { x: -61, z: -34.2 },
        { x: -48, z: -34.2 },
        { x: -48, z: -21 },
        { x: -48, z: -8.2 },
        { x: -61, z: -8.2 },
        { x: -74, z: -8.2 },
        { x: -74, z: -16.4 },
      ],
      timeLimit: 40,
    },
  },
  runs: [
    // Both of Na's shortcuts in one round, from the crossroads and back to it: across the village
    // yard, by the passage to the back lane, down beside the big house, out through its gate and
    // home along the pond. About 95 m: 16 s at a sprint, 30 s at a walk.
    {
      id: 'shortcut-run',
      start: { x: -1.3, z: -21.2 },
      markers: [
        { x: -4.6, z: -24.2 },
        { x: -11.3, z: -31.2 },
        { x: -11.3, z: -41.2 },
        { x: -4, z: -44.2 },
        { x: 4.3, z: -43.4 },
        { x: 4.3, z: -36.4 },
        { x: 7, z: -34.6 },
        { x: 3.6, z: -32.3 },
        { x: 0, z: -29 },
        { x: 0, z: -20.6 },
      ],
      timeLimit: 35,
    },
    // Chú Bảy's new bell, tried out along the whole of the dike road, from the market's arch to
    // the river landing: a slalom from one verge to the other, on the road that no dog enters.
    // About 140 m: 18 s flat out and 28 s at an easy pace.
    {
      id: 'bell-ride',
      bell: true,
      start: { x: 62, z: 4.4 },
      bicycle: { x: 60, z: 5.9, yaw: FACING.west },
      markers: [
        { x: 47, z: 4.7 },
        { x: 33, z: 7.1 },
        { x: 19, z: 4.7 },
        { x: 5, z: 7.1 },
        { x: -9, z: 4.9 },
        { x: -23, z: 7.1 },
        { x: -37, z: 4.7 },
        { x: -51, z: 7.1 },
        { x: -65, z: 4.7 },
        { x: -77, z: 5.9 },
      ],
      timeLimit: 45,
    },
    // Once round the whole village: up onto the river's dyke, past the kiln, over the bamboo
    // bridge, by the pasture and xóm Đồng and home along the dike road. About 640 m: 75 s flat
    // out, two minutes at an easy pace. Two dogs along the way love bicycles.
    {
      id: 'village-loop',
      start: { x: -27, z: 4.3 },
      bicycle: { x: -28.6, z: 5.9, yaw: FACING.west },
      markers: [
        { x: -34.4, z: -34 },
        { x: -56.5, z: -63 },
        { x: -70, z: -99 },
        { x: -65, z: -147 },
        { x: -31, z: -151.6 },
        { x: 6, z: -150.4 },
        { x: 46, z: -134.4 },
        { x: 84, z: -129 },
        { x: 102, z: -92 },
        { x: 98.4, z: -48 },
        { x: 100.6, z: -4 },
        { x: 65, z: 6 },
        { x: 20, z: 6 },
        { x: -24, z: 6 },
      ],
      timeLimit: 130,
    },
  ],
};
