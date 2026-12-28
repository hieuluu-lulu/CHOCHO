import type { WorldBuilder } from '../../WorldBuilder';
import {
  COUNTRY_HOUSE_VERANDA,
  frameCountryHouse,
  OVERHANG,
  type CountryHouseFrame,
} from '../countryHouseFrame';
import { television } from './crowns';
import { frontBay } from './frontGable';
import { FLAT_ROOF_RISE, flatRoof, SLAB_UNDERSIDE } from './flatRoof';
import { besideBayFront, ironFront, shutteredFront, timberFront, wattleFront } from './fronts';
import { hippedRoof, hipRoofRise, LEAN_TO_PITCH } from './hipRoof';
import type { HouseModule, HousePaint, HouseSite } from './site';
import { THATCH_EAVE, THATCH_PITCH, thatchedRoof, thatchOf } from './thatchedRoof';
import { gabledRoof, notchedRoof } from './tiledRoof';
import { upperFloor, upperFloorRise } from './upperFloor';
import {
  bambooPorch,
  carvedPorch,
  clayFloor,
  pillarPorch,
  roundPorch,
  squarePorch,
  timberPorch,
  verandaFloor,
} from './veranda';
import { earthWalls, paintedWalls, plasterWalls } from './walls';
import { leanToWing, thatchedWing, type HouseWing } from './wings';

/** The kinds of houses that there are in the country, each put together from the same modules. */
export const HOUSE_MODEL_IDS = ['gian', 'ruong', 'chu-l', 'bang', 'la', 'lau'] as const;
export type HouseModelId = (typeof HOUSE_MODEL_IDS)[number];

interface HouseModel {
  /** How high its walls and its roof are; what is on the ground is the same for all of them. */
  readonly frame: (width: number, depth: number) => CountryHouseFrame;
  /** What it is made of, from the ground up. */
  readonly modules: readonly HouseModule[];
  readonly wing: HouseWing;
  readonly paint: HousePaint;
  /** Its windows have a second row of wooden bars, towards the room. */
  readonly barsInside?: true;
  /** Where along its rear wall there is a window, as shares of its width. */
  readonly rear: readonly number[];
}

/** The eave of the veranda lies so far before the front wall. */
const EAVE_RUN = COUNTRY_HOUSE_VERANDA + OVERHANG.front;
/** Walls under thatch are lower, and so is the ceiling between them. */
const LOW_WALLS = 2.62;
const THATCH_TOP = 0.42;

/** Under a slab of concrete there is as much room everywhere. */
const flat =
  (rise: (depth: number) => number): HouseModel['frame'] =>
  (width, depth) => {
    const frame = frameCountryHouse(width, depth);
    return { ...frame, top: frame.wallHeight + rise(depth), under: () => SLAB_UNDERSIDE };
  };

export const HOUSE_MODELS_BY_ID: Readonly<Record<HouseModelId, HouseModel>> = {
  // Nhà ba gian: limewash, wooden columns and two slopes of tiles.
  gian: {
    frame: frameCountryHouse,
    modules: [plasterWalls, verandaFloor, timberPorch, shutteredFront, gabledRoof],
    wing: thatchedWing,
    paint: 'turquoise',
    barsInside: true,
    rear: [],
  },
  // Nhà rường: an old family's, with a front all of wood and a roof of four slopes.
  ruong: {
    frame(width, depth) {
      const frame = frameCountryHouse(width, depth);
      const { front, wallHeight } = frame;
      const eave = frame.under(front - EAVE_RUN);
      return {
        ...frame,
        top: wallHeight + hipRoofRise(depth),
        under: (z) => eave + LEAN_TO_PITCH * (z - front + EAVE_RUN),
      };
    },
    modules: [plasterWalls, verandaFloor, carvedPorch, timberFront, hippedRoof],
    wing: leanToWing,
    paint: 'brown',
    rear: [0.25],
  },
  // Nhà cấp bốn chữ L: one bay steps forward under a gable of its own.
  'chu-l': {
    frame: frameCountryHouse,
    modules: [
      ...[paintedWalls, verandaFloor, pillarPorch, besideBayFront],
      ...[notchedRoof, frontBay, television],
    ],
    wing: thatchedWing,
    paint: 'green',
    rear: [-0.25],
  },
  // Nhà mái bằng: concrete, with everything that a family keeps on such a roof.
  bang: {
    frame: flat(() => FLAT_ROOF_RISE),
    modules: [paintedWalls, verandaFloor, squarePorch, ironFront, flatRoof],
    wing: leanToWing,
    paint: 'blue',
    rear: [0.22],
  },
  // Nhà lá vách đất: clay, bamboo and thatch.
  la: {
    frame(width, depth) {
      const { halfZ, middle, rise } = thatchOf(depth);
      const eave = middle - halfZ;
      const peak = THATCH_EAVE + rise;
      return {
        ...frameCountryHouse(width, depth),
        wallHeight: LOW_WALLS,
        peak,
        top: peak + THATCH_TOP,
        under: (z) => THATCH_EAVE + THATCH_PITCH * (z - eave),
      };
    },
    modules: [earthWalls, clayFloor, bambooPorch, wattleFront, thatchedRoof],
    wing: thatchedWing,
    paint: 'brown',
    rear: [],
  },
  // Nhà lầu: two floors, a balcony and a terrace.
  lau: {
    frame: flat(upperFloorRise),
    modules: [plasterWalls, verandaFloor, roundPorch, ironFront, upperFloor],
    wing: leanToWing,
    paint: 'green',
    rear: [-0.25, 0.25],
  },
};

/** The measures of a house of some kind, in its own coordinates. */
export function frameHouse(model: HouseModelId, width: number, depth: number): CountryHouseFrame {
  return HOUSE_MODELS_BY_ID[model].frame(width, depth);
}

/** Puts a house together where the frame of the world is. */
export function raiseHouse(
  world: WorldBuilder,
  model: HouseModelId,
  site: HouseSite,
  annex?: 'left' | 'right',
): void {
  const { modules, wing } = HOUSE_MODELS_BY_ID[model];
  for (const add of modules) add(world, site);
  if (annex) wing(world, site, annex === 'left' ? -1 : 1);
}
