import { BED_SIZE } from '../../../data/garden';
import type { HomePlaces } from '../../pastimes/HomePlaces';
import { BAMBOO_BED, BED_HEIGHT } from '../kit/bambooBed';
import { COUNTRY_GATE_PILLAR } from '../kit/countryGate';
import { VERANDA_FLOOR } from '../kit/countryHouseFrame';
import { MAT_HEIGHT, SIDEBOARD } from '../kit/homeFurniture';
import { HOME_COMPOUND } from './compoundPlan';
import { onMap } from './compounds';
import { HOME } from './homePlan';
import { HEDGE } from './layout';

const { yaw } = HOME_COMPOUND;

/** A spot in the compound's own coordinates, on the map. */
const at = (x: number, z: number): { readonly x: number; readonly z: number } => {
  const { minX, minZ } = onMap(HOME_COMPOUND, x, z, x, z);
  return { x: minX, z: minZ };
};

/** Where the player's mother stands: behind her tea table, looking at whoever comes in. */
export const MOTHER = {
  ...at(HOME.mother.x, HOME.mother.z),
  y: VERANDA_FLOOR,
  facing: yaw - 0.95,
} as const;

/** Their heads lie at the far end from the altar, on the pillow. */
const LYING = { yaw: yaw + Math.PI / 2, floor: VERANDA_FLOOR } as const;
const { bed, mat, beside, reach, shelf, room, hats, sideboard, furnish, beds, puppy } = HOME;
/** Whatever stands against the wall on the left of the door looks into the room. */
const LEFT_WALL = yaw - Math.PI / 2;

/**
 * Two boards with their name: one hangs under the lintel of the gate and looks at the lane, one
 * hangs from the pillar towards the village gate, out over the verge, for whoever comes along.
 */
const { gate } = HOME_COMPOUND;
const PILLAR = gate.offset + (gate.width + COUNTRY_GATE_PILLAR) / 2;
const BOARDS = { y: 1.93, under: HEDGE / 2 - 0.1, out: -0.6 } as const;

/** The player's home in Xóm Quẹo: the first compound on the left behind the village gate. */
export const NEIGHBORHOOD_HOME: HomePlaces = {
  yard: at(0, 3.6),
  nameBoards: [
    { ...at(gate.offset, BOARDS.under), y: BOARDS.y, yaw: yaw + Math.PI },
    { ...at(PILLAR, BOARDS.out), y: BOARDS.y, yaw: yaw + Math.PI / 2, arm: HEDGE / 2 - BOARDS.out },
  ],
  room: onMap(HOME_COMPOUND, room.minX, room.minZ, room.maxX, room.maxZ),
  floor: VERANDA_FLOOR,
  bed: {
    ...at(bed.x + bed.hips, bed.z),
    ...LYING,
    height: BED_HEIGHT,
    out: { ...at(beside.x, beside.bed), yaw },
  },
  mat: {
    ...at(mat.x + bed.hips, mat.z),
    ...LYING,
    height: MAT_HEIGHT,
    out: { ...at(beside.x, beside.mat), yaw },
  },
  wardrobe: at(reach.x, reach.z),
  shelf: { ...at(shelf.x, shelf.z), y: VERANDA_FLOOR, yaw },
  // They hang against the wall, whose board looks into the room.
  hats: hats.z.map((z) => ({
    ...at(hats.x, z),
    y: VERANDA_FLOOR + hats.y,
    yaw: yaw + Math.PI / 2,
  })),
  furnishings: {
    wall: {
      ...at(furnish.wall.x, furnish.wall.z),
      y: VERANDA_FLOOR + furnish.wall.y,
      yaw: LEFT_WALL,
      stand: at(furnish.wall.stand.x, furnish.wall.stand.z),
    },
    sideboard: {
      ...at(sideboard.x, sideboard.z),
      y: VERANDA_FLOOR + SIDEBOARD.height,
      yaw: LEFT_WALL,
      stand: at(furnish.sideboard.stand.x, furnish.sideboard.stand.z),
    },
    bed: {
      ...at(bed.x, bed.z),
      y: VERANDA_FLOOR + BAMBOO_BED.height,
      yaw,
      stand: at(furnish.bed.stand.x, furnish.bed.stand.z),
    },
    floor: {
      ...at(furnish.floor.x, furnish.floor.z),
      y: VERANDA_FLOOR + furnish.floor.y,
      yaw,
      stand: at(furnish.floor.stand.x, furnish.floor.stand.z),
    },
    ceiling: {
      ...at(furnish.ceiling.x, furnish.ceiling.z),
      y: VERANDA_FLOOR + furnish.ceiling.y,
      yaw,
      stand: at(furnish.ceiling.stand.x, furnish.ceiling.stand.z),
    },
  },
  // Row after row, each from the hedge towards the way in.
  garden: { beds: beds.z.flatMap((z) => beds.x.map((x) => at(x, z))), yaw },
  puppy: {
    nest: { ...at(puppy.nest.x, puppy.nest.z), yaw: yaw + 0.5 },
    bowl: at(puppy.bowl.x, puppy.bowl.z),
  },
};

/** Weeds keep this far away from a vegetable bed. */
const WEEDED = BED_SIZE / 2 + 0.12;

/** Whether a spot is dug over for vegetables, so that no grass grows there. */
export function isDug(x: number, z: number): boolean {
  return NEIGHBORHOOD_HOME.garden.beds.some(
    (bed) => Math.abs(x - bed.x) < WEEDED && Math.abs(z - bed.z) < WEEDED,
  );
}
