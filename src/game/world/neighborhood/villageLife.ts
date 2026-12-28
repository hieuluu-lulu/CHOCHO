import { CROPS } from '../../../data/crops';
import type { FieldCrop } from '../../../data/scolding';
import type { Spot } from '../../navigation/Spot';
import type { FeastSpot } from '../../pastimes/Feast';
import type { AreaLife } from '../AreaLife';
import { COUNTRY_LANDSCAPE } from '../countryside/fields';
import { GARDEN_BEDS } from '../countryside/gardenLayout';
import { BANYAN, PAGODA_LEAVES } from '../countryside/pagodaLayout';
import { VERANDA_FLOOR } from '../kit/countryHouseFrame';
import { BED } from '../kit/gardenBed';
import { MEAL_TABLE } from '../kit/mealTable';
import { isRiceLand, NEIGHBORHOOD_PADDIES } from './buildBackdrop';
import { HOME_COMPOUND } from './compoundPlan';
import { onMap } from './compounds';
import { HOME } from './homePlan';
import { isOwnGround, OWN_PATCHES, ownBoards } from './ownFarm';

const PLOTS = NEIGHBORHOOD_PADDIES.fields.flatMap(({ plots }) => plots);
const BEDS = GARDEN_BEDS.filter(({ crop }) => crop !== undefined);
/** Whoever steps on the shoulder of a bed has not trodden on what grows in it. */
const SHOULDER = 0.08;
/** On the tray at home the dishes stand closer together than on the table of a feast. */
const DISHES = 0.17;
/** From across the table, and from its free corner: so that nobody hides the dishes, or mother. */
const ROUND_THE_TABLE = [Math.PI, -2.31];
/** So far from the middle of the old tree something leans on its trunk. */
const TRUNK = 1.5;

/** Whether rice stands at a spot; not where it is cut, nor on the bunds between two plots. */
function isRice(x: number, z: number): boolean {
  if (!isRiceLand(x, z)) return false;
  const plot = PLOTS.find(
    ({ minX, maxX, minZ, maxZ }) => x > minX && x < maxX && z > minZ && z < maxZ,
  );
  return plot !== undefined && plot.crop !== 'stubble' && CROPS[plot.crop].height > 0;
}

const isGreens = (x: number, z: number): boolean =>
  BEDS.some(
    (bed) => Math.abs(z - bed.z) < BED.width / 2 - SHOULDER && x > bed.minX && x < bed.maxX,
  );

/** A spot in the player's own compound, on the map. */
function atHome(x: number, z: number): Spot {
  const { minX, minZ } = onMap(HOME_COMPOUND, x, z, x, z);
  return { x: minX, z: minZ };
}

/** A stool at the table at home: where whoever sits there sits, and gets up again behind it. */
function stool(x: number, z: number, yaw: number): FeastSpot {
  const middle = atHome(HOME.meal.x, HOME.meal.z);
  return {
    ...atHome(HOME.meal.x + x, HOME.meal.z + z),
    yaw: HOME_COMPOUND.yaw + yaw,
    floor: VERANDA_FLOOR,
    height: MEAL_TABLE.seat,
    table: { ...middle, y: VERANDA_FLOOR + MEAL_TABLE.height, ring: DISHES },
  };
}

/**
 * From where mother stands, through the door to the kitchen, and round behind whoever sits at the
 * table to her own stool.
 */
const MOTHERS_WAY: readonly (readonly [x: number, z: number])[] = [
  [-2.1, 8.45],
  [HOME.walls.doors.kitchen, HOME.walls.cross],
  [HOME.meal.x - 1.36, HOME.meal.z + 0.1],
  [HOME.meal.x - 0.98, HOME.meal.z + 1.2],
  [HOME.meal.x + 0.5, HOME.meal.z + 1.15],
  [HOME.meal.x + MEAL_TABLE.stool, HOME.meal.z + 0.66],
];

/** It leans on the trunk of the old cây đa, on the side of the heap. */
const BROOM = ((): Spot & { readonly yaw: number } => {
  const { heap } = PAGODA_LEAVES;
  const yaw = Math.atan2(heap.x - BANYAN.x, heap.z - BANYAN.z);
  return { x: BANYAN.x + Math.sin(yaw) * TRUNK, z: BANYAN.z + Math.cos(yaw) * TRUNK, yaw };
})();

/** The ways of the village's everyday life; `isTea` is whether a hedge of tea stands at a spot. */
export function createVillageLife(isTea: (x: number, z: number) => boolean): AreaLife {
  return {
    cropAt(x, z): FieldCrop | null {
      if (isOwnGround(x, z)) return null;
      if (isGreens(x, z)) return 'greens';
      if (isTea(x, z)) return 'tea';
      return isRice(x, z) ? 'rice' : null;
    },
    farm: {
      patches: OWN_PATCHES,
      boards: ownBoards((x, z) => COUNTRY_LANDSCAPE.heightAt(x, z)),
    },
    meal: {
      views: ROUND_THE_TABLE.map((yaw) => HOME_COMPOUND.yaw + yaw),
      // Beside the way in, and behind the table. The one at the wall is mother's.
      stools: [stool(-MEAL_TABLE.stool, 0, -Math.PI / 2), stool(0.02, MEAL_TABLE.stool, 0)],
      seats: [
        {
          stool: stool(MEAL_TABLE.stool, 0.04, Math.PI / 2),
          way: MOTHERS_WAY.map(([x, z]) => atHome(x, z)),
        },
      ],
    },
    broom: BROOM,
  };
}
