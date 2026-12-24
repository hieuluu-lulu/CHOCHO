import { PALETTE } from '../../../data/palette';
import type { PavedStrip, Strip } from '../createGround';
import {
  BANYAN_SQUARE,
  CROSS_LANES,
  FEAST_GATE,
  FEAST_YARD,
  FERRY_SQUARE,
  FERRY_WALK,
  ISLET,
  NORTH_LANE,
  SOUTH_LANE,
  STREET,
} from '../countryside/isletLayout';
import { area } from '../neighborhood/layout';

const { height: level } = ISLET;
const BRICK = PALETTE.wallPink;
const SLABS = PALETTE.sunlitCream;
/** Half the width of the slabs down the middle of the street. */
const SLAB = 1.5;
const MIDDLE = (STREET.minZ + STREET.maxZ) / 2;
const { minX: WEST, maxX: EAST } = STREET;

/** The street and both squares are paved, and so is the yard where the tables stand. */
export const ISLET_PAVING: readonly PavedStrip[] = [
  { ...area(WEST, STREET.minZ, EAST, MIDDLE - SLAB), tint: BRICK, level },
  { ...area(WEST, MIDDLE - SLAB, EAST, MIDDLE + SLAB), tint: SLABS, level },
  { ...area(WEST, MIDDLE + SLAB, EAST, STREET.maxZ), tint: BRICK, level },
  { ...FERRY_SQUARE, tint: SLABS, level },
  { ...FERRY_WALK, tint: SLABS, level },
  { ...BANYAN_SQUARE, tint: SLABS, level },
  {
    ...area(
      FEAST_GATE.x - FEAST_GATE.width / 2,
      FEAST_YARD.maxZ,
      FEAST_GATE.x + FEAST_GATE.width / 2,
      STREET.minZ,
    ),
    tint: SLABS,
    level,
  },
  {
    ...area(FEAST_YARD.minX + 0.6, -24.2, FEAST_YARD.maxX - 0.6, FEAST_YARD.maxZ),
    tint: BRICK,
    level,
  },
];

const HALF = CROSS_LANES.width / 2 - 0.2;
/** Lanes of trodden earth between the houses. */
export const ISLET_EARTH: readonly Strip[] = [
  { ...NORTH_LANE, level },
  { ...SOUTH_LANE, level },
  ...[CROSS_LANES.east, CROSS_LANES.west].flatMap((x) => [
    { ...area(x - HALF, NORTH_LANE.maxZ, x + HALF, STREET.minZ), level },
    { ...area(x - HALF, STREET.maxZ, x + HALF, SOUTH_LANE.minZ), level },
  ]),
];
