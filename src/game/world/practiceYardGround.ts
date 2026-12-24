import type { GroundPlan } from './createGround';
import type { LitVolume } from './createDaylight';
import type { PlantingBed } from './createVegetation';

const LANE_WIDTH = 5;
const LANE_LENGTH = 60;
const CURB_WIDTH = 0.18;

const plan: GroundPlan = {
  grass: { minX: -100, maxX: 100, minZ: -100, maxZ: 100 },
  // A lane along Z, through the gate.
  paved: [
    { minX: -LANE_WIDTH / 2, maxX: LANE_WIDTH / 2, minZ: -LANE_LENGTH / 2, maxZ: LANE_LENGTH / 2 },
  ],
  earth: [],
  curbs: [-1, 1].map((side) => ({
    minX: side * (LANE_WIDTH / 2 + CURB_WIDTH / 2) - CURB_WIDTH / 2,
    maxX: side * (LANE_WIDTH / 2 + CURB_WIDTH / 2) + CURB_WIDTH / 2,
    minZ: -LANE_LENGTH / 2,
    maxZ: LANE_LENGTH / 2,
  })),
  dirt: [
    [-8, 12.6, 1.7, 1.1],
    [-9.6, 15.5, 1, 1.8],
    [9.7, 18.2, 1.2, 1.5],
    [-4.8, 8.6, 1.5, 1],
    [5.6, 3.2, 1.3, 0.9],
    [-6.5, -4, 2, 1.3],
    [7.5, -5.5, 1.6, 1.2],
  ],
};

/** Tufts grow in the yard, on the apron in front of the gate and in the strip behind the walls. */
const beds: readonly PlantingBed[] = [{ minX: -13, maxX: 13, minZ: -11, maxZ: 24, attempts: 520 }];

/** The practice yard's ground: a paved lane through the gate, grass and worn patches. */
export const PRACTICE_YARD_GROUND = {
  plan,
  beds,
  /** Tufts keep this far from the middle of the lane. */
  lane: LANE_WIDTH / 2 + 0.3,
} as const;

/** What the sun's shadows have to cover: the yard and its walls. */
export const PRACTICE_YARD_LIT: LitVolume = { minX: -12, maxX: 12, minZ: -1, maxZ: 23, height: 6 };
