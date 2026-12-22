import type { Bounds } from '../../physics/CollisionWorld';
import type { EncounterRules } from '../../systems/EncounterSystem';
import type { AreaNotice } from '../../systems/InteractionSystem';
import { NEIGHBORHOOD_BOUNDS } from './layout';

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

/** The village notice board stands against the bamboo between the gate and the tea stall. */
export const NOTICE_BOARD = { x: -4.1, z: -0.1 } as const;

/** It is read from the road in front of it. */
export const NEIGHBORHOOD_NOTICES: readonly AreaNotice[] = [
  { id: 'village-board', x: NOTICE_BOARD.x, z: NOTICE_BOARD.z + 0.9, radius: 2 },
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
  },
};
