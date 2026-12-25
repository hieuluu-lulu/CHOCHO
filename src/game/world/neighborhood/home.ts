import type { HomePlaces } from '../../pastimes/HomePlaces';
import { BED_HEIGHT } from '../kit/bambooBed';
import { VERANDA_FLOOR } from '../kit/countryHouseFrame';
import { MAT_HEIGHT } from '../kit/homeFurniture';
import { HOME_COMPOUND } from './compoundPlan';
import { onMap } from './compounds';
import { HOME } from './homePlan';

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
const { bed, mat, beside, reach, shelf, room, hats } = HOME;

/** The player's home in Xóm Quẹo: the first compound on the left behind the village gate. */
export const NEIGHBORHOOD_HOME: HomePlaces = {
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
};
