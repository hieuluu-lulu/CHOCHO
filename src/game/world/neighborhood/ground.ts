import { PALETTE } from '../../../data/palette';
import type { Bounds } from '../../physics/CollisionWorld';
import type { GroundPlan, PavedStrip } from '../createGround';
import type { LitVolume } from '../createDaylight';
import type { PlantingBed } from '../createVegetation';
import { alongEdge, findPavingEdges } from '../pavingEdges';
import { H_FRONT, PASSAGE, VILLAGE_YARD } from './buildVillageYard';
import { brickYard, gateApron } from './compounds';
import { ALL_COMPOUNDS, BLOCK_SPLIT, D_NORTH, POND_PATH } from './compoundPlan';
import { area, BACK, CROSS, DITCH, EDGE, FENCE, HEDGE, LANE, MAIN, ROAD, VERGE } from './layout';

/** Tufts tried per meter of verge, and per square meter of open ground. */
const VERGE_DENSITY = 2.2;
const GARDEN_DENSITY = 0.5;
/** Old red brick, for the yards; worn sandy slabs for the main lane. */
const BRICK = PALETTE.wallPink;
const SLABS = PALETTE.sunlitCream;
/** How far the dike road is drawn, well into the haze. */
const FAR = 100;

const HALF = MAIN - VERGE;
const WEST = EDGE.west + VERGE;
const EAST = EDGE.east - VERGE;
const NORTH = EDGE.north + VERGE;
const SIDE = LANE + VERGE;
const BACK_LANE = BACK - VERGE;
const CROSS_LANE = { minZ: CROSS.north + VERGE, maxZ: CROSS.south - VERGE } as const;

/** Lanes of trodden earth, as rectangles that touch but do not overlap. */
const EARTH: readonly Bounds[] = [
  area(-FAR, ROAD.north, FAR, ROAD.south),
  { minX: WEST, maxX: -HALF, ...CROSS_LANE },
  { minX: HALF, maxX: EAST, ...CROSS_LANE },
  area(WEST, NORTH, EAST, BACK_LANE),
  area(WEST, BACK_LANE, -SIDE, CROSS_LANE.minZ),
  area(SIDE, BACK_LANE, EAST, CROSS_LANE.minZ),
  // The path along the pond, the passage behind the village yard and the footpath to the west lane.
  area(HALF, POND_PATH.minZ + VERGE, SIDE, POND_PATH.maxZ - 0.15),
  area(PASSAGE.minX + 0.2, BACK_LANE, PASSAGE.maxX, VILLAGE_YARD.minZ),
  area(-SIDE, VILLAGE_YARD.minZ + 0.3, VILLAGE_YARD.minX, -32.9),
];

/** What is laid with slabs or brick: the main lane, the yards and the ground under every gate. */
const PAVED: readonly PavedStrip[] = [
  { ...area(-HALF, BACK_LANE, HALF, ROAD.north), tint: SLABS },
  { ...area(VILLAGE_YARD.minX, VILLAGE_YARD.minZ, -HALF, CROSS_LANE.minZ), tint: BRICK },
  { ...area(PASSAGE.maxX, H_FRONT, -HALF, VILLAGE_YARD.minZ), tint: BRICK },
  // In front of the shop and in the yard beside it.
  { ...area(HALF, CROSS_LANE.maxZ, BLOCK_SPLIT - FENCE / 2, D_NORTH - HEDGE / 2), tint: BRICK },
  ...ALL_COMPOUNDS.flatMap((compound) => [
    { ...brickYard(compound), tint: BRICK },
    { ...gateApron(compound), tint: BRICK },
  ]),
];

const surfaced = [...PAVED, ...EARTH];
const edges = findPavingEdges(surfaced);
/** Verges only grow where somebody walks past them. */
const NEAR: Bounds = {
  minX: EDGE.west - 2,
  maxX: EDGE.east + 2,
  minZ: EDGE.north,
  maxZ: DITCH.north,
};

const plan: GroundPlan = {
  paved: PAVED,
  earth: EARTH,
  curbs: [],
  dirt: [
    // Under the haystacks and at the feet of the palms, where nothing grows.
    [-19.7, -5.1, 2.3, 2],
    [4.9, -3.4, 2, 2.2],
    [16.7, -35.7, 2.2, 2],
    [-15.6, -40.4, 2.1, 1.9],
    [16.4, -26.8, 1.7, 3.9],
    // Worn corners and the edges of the dike road.
    [-3.4, 3.1, 1.6, 0.8],
    [3.2, 3, 1.3, 0.7],
    [-13.6, 8.7, 2.4, 0.7],
    [11.8, 8.6, 1.9, 0.6],
    [-2.6, -20, 1.1, 1.9],
    [2.7, -43, 1.4, 0.8],
    [-11.3, -35.2, 1.3, 0.9],
  ],
};

function clip(bed: Bounds, to: Bounds): Bounds | null {
  const clipped = {
    minX: Math.max(bed.minX, to.minX),
    maxX: Math.min(bed.maxX, to.maxX),
    minZ: Math.max(bed.minZ, to.minZ),
    maxZ: Math.min(bed.maxZ, to.maxZ),
  };
  return clipped.minX < clipped.maxX && clipped.minZ < clipped.maxZ ? clipped : null;
}

const meadow = (bounds: Bounds, density = GARDEN_DENSITY): PlantingBed => ({
  ...bounds,
  attempts: Math.round((bounds.maxX - bounds.minX) * (bounds.maxZ - bounds.minZ) * density),
});

/** Tufts grow along every verge, and thinly over every garden, bank and patch of grass. */
const beds: readonly PlantingBed[] = [
  ...edges.flatMap((edge) => {
    const verge = clip(alongEdge(edge, VERGE), NEAR);
    if (!verge) return [];
    const length = Math.max(verge.maxX - verge.minX, verge.maxZ - verge.minZ);
    return [{ ...verge, attempts: Math.ceil(length * VERGE_DENSITY) }];
  }),
  meadow(area(EDGE.west, EDGE.north, EDGE.east, EDGE.south)),
  meadow(area(EDGE.west, EDGE.south, EDGE.east, DITCH.north), 0.8),
  // Beyond the fences, between them and the first paddies.
  meadow(area(EDGE.east + FENCE, EDGE.north, EDGE.east + 0.9, ROAD.north), 2),
  meadow(area(-9, EDGE.north - 0.9, 9, EDGE.north - FENCE), 2),
];

/** The hamlet's ground: earth lanes with grass verges, brick yards and gardens. */
export const NEIGHBORHOOD_GROUND = { plan, beds } as const;

/** Whether a spot is paved or trodden bare, so that nothing is planted there. */
export function isPaved(x: number, z: number): boolean {
  return surfaced.some(
    (strip) => x >= strip.minX && x <= strip.maxX && z >= strip.minZ && z <= strip.maxZ,
  );
}

/** What the sun's shadows have to cover: the hamlet, the dike road and the tallest bamboo. */
export const NEIGHBORHOOD_LIT: LitVolume = {
  minX: EDGE.west - 1.5,
  maxX: EDGE.east + 1,
  minZ: EDGE.north - 1.5,
  maxZ: DITCH.north + 0.5,
  height: 11,
};
