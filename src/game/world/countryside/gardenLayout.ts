import type { Bounds } from '../../physics/CollisionWorld';
import { BED, type Vegetable } from '../kit/gardenBed';
import { BAMBOO, HOME_YARD, TI_GARDEN } from '../neighborhood/layout';
import { COUNTRY_LANDSCAPE } from './fields';
import { GARDEN } from './layout';

/** A bed lies across the way, from beside it out to the edge of the garden. */
export interface GardenBed {
  readonly side: GardenSide;
  /** Counted from the dike road. */
  readonly row: number;
  /** Left out where only the gourds of the arbour come up, along its posts. */
  readonly crop?: Vegetable;
  readonly minX: number;
  readonly maxX: number;
  readonly z: number;
}

export type GardenSide = 'west' | 'east';

/** From one bed to the next; what is left between them is a furrow to walk in. */
export const ROW_PITCH = 1.76;
const FIRST_ROW = -0.7;
/** Beds begin this far from the middle of the way, clear of its bank, and end at a verge. */
const BESIDE_WAY = 3.15;
const VERGE = 0.6;
/** A shorter bed is not worth the digging. */
const SHORTEST = 2.5;

/** The hut in which the gardeners rest, with some room round it. */
export const GARDEN_HUT = { x: -27.4, z: -30.4 } as const;
const HUT_ROOM = 3.1;

/** Gourds climb over these rows, and nothing else is grown there. */
const ARBOUR_ROWS = { side: 'west', from: 8, to: 11 } as const;

/** The bed next to the dike road is the player's own: they dig and plant it themselves. */
const OWN_BED = { side: 'west', row: 0 } as const;

type Planting = readonly (readonly [crop: Vegetable, rows: number])[];
const PLANTING: Readonly<Record<GardenSide, Planting>> = {
  west: [
    ['lettuce', 3],
    ['red-lettuce', 2],
    ['morning-glory', 3],
    // The arbour: these rows are left out.
    ['onion', 4],
    ['cabbage', 3],
    ['onion', 2],
    ['tomato', 3],
    ['lettuce', 7],
  ],
  east: [
    ['mustard', 3],
    ['cabbage', 3],
    ['onion', 2],
    ['tomato', 3],
    ['red-lettuce', 1],
    ['lettuce', 2],
    ['morning-glory', 2],
    ['onion', 3],
    ['pumpkin', 3],
    ['cabbage', 2],
    ['mustard', 3],
  ],
};

export const rowAt = (row: number): number => FIRST_ROW - row * ROW_PITCH;

/** Where the middle of the way runs past a row. */
function wayAt(z: number): number {
  const way = COUNTRY_LANDSCAPE.plan.ways.findIndex(({ id }) => id === 'west');
  let [nearest, x] = [Infinity, 0];
  for (const station of COUNTRY_LANDSCAPE.stations[way] ?? []) {
    const off = Math.abs(station.z - z);
    if (off < nearest) [nearest, x] = [off, station.x];
  }
  return x;
}

/**
 * Where the garden ends in the east: at the edge of the paddies of old, but beside the hamlet at
 * the bamboo round Tí's garden, and at the fence of the yard behind the player's house.
 */
function eastEnd(z: number): number {
  const [from, to] = [z - ROW_PITCH / 2, z + ROW_PITCH / 2];
  const beside = ({ minZ, maxZ }: Bounds): boolean => from < maxZ && to > minZ;
  if (from < HOME_YARD.maxZ - 0.1 && to > HOME_YARD.minZ) return HOME_YARD.minX - VERGE;
  const outside = { ...TI_GARDEN, minZ: TI_GARDEN.minZ - BAMBOO };
  return beside(outside) ? TI_GARDEN.minX - BAMBOO - VERGE : GARDEN.maxX - VERGE;
}

/** How far a row reaches along X on one side of the way. */
function reachOf(side: GardenSide, z: number): readonly [minX: number, maxX: number] {
  // Where the way bends it is the nearest of it that counts, all along the width of the bed.
  const near = [-BED.width, 0, BED.width].map((off) => wayAt(z + off));
  return side === 'west'
    ? [GARDEN.minX + VERGE, Math.min(...near) - BESIDE_WAY]
    : [Math.max(...near) + BESIDE_WAY, eastEnd(z)];
}

const underArbour = (side: GardenSide, row: number): boolean =>
  side === ARBOUR_ROWS.side && row >= ARBOUR_ROWS.from && row <= ARBOUR_ROWS.to;
const alongArbour = (row: number): boolean => row === ARBOUR_ROWS.from || row === ARBOUR_ROWS.to;

function bedsOn(side: GardenSide): GardenBed[] {
  const crops = PLANTING[side].flatMap(([crop, rows]) =>
    Array.from({ length: rows }, (): Vegetable => crop),
  );
  return crops.flatMap((crop, row) => {
    const z = rowAt(row);
    const [minX, maxX] = reachOf(side, z);
    if (z - BED.width / 2 < GARDEN.minZ || maxX - minX < SHORTEST) return [];
    if (side === OWN_BED.side && row === OWN_BED.row) return [{ side, row, minX, maxX, z }];
    if (underArbour(side, row)) return alongArbour(row) ? [{ side, row, minX, maxX, z }] : [];
    const atHut =
      Math.abs(z - GARDEN_HUT.z) < HUT_ROOM && minX < GARDEN_HUT.x + HUT_ROOM && side === 'east';
    return atHut ? [] : [{ side, row, crop, minX, maxX, z }];
  });
}

/** Every bed of the garden. */
export const GARDEN_BEDS: readonly GardenBed[] = [...bedsOn('west'), ...bedsOn('east')];

/** The player's own bed among them. */
export const OWN_GARDEN_BED = ((): GardenBed => {
  const bed = GARDEN_BEDS.find(({ side, row }) => side === OWN_BED.side && row === OWN_BED.row);
  if (!bed) throw new Error('No bed for the player');
  return bed;
})();

/** The roof of gourds, over where the beds would be. */
export const ARBOUR = ((): { x: number; z: number; width: number; depth: number } => {
  const { side, from, to } = ARBOUR_ROWS;
  const [near, far] = [rowAt(from), rowAt(to)];
  const reaches = [near, (near + far) / 2, far].map((z) => reachOf(side, z));
  const minX = Math.max(...reaches.map(([x]) => x)) + 0.2;
  const maxX = Math.min(...reaches.map(([, x]) => x)) - 0.1;
  return { x: (minX + maxX) / 2, z: (near + far) / 2, width: maxX - minX, depth: near - far };
})();

/** Trodden earth between the beds and under the arbour: one strip for each run of rows. */
export const GARDEN_EARTH: readonly Bounds[] = [
  ...GARDEN_BEDS.map(({ minX, maxX, z }) => ({
    minX: minX - 0.35,
    maxX: maxX + 0.35,
    minZ: z - ROW_PITCH / 2,
    maxZ: z + ROW_PITCH / 2,
  })),
  {
    minX: ARBOUR.x - ARBOUR.width / 2 - 0.3,
    maxX: ARBOUR.x + ARBOUR.width / 2 + 0.3,
    minZ: rowAt(ARBOUR_ROWS.to) + ROW_PITCH / 2,
    maxZ: rowAt(ARBOUR_ROWS.from) - ROW_PITCH / 2,
  },
];

/** The furrow on the side of a bed that is nearer to the road, or on the other one. */
export function furrowBeside(side: GardenSide, row: number, nearer = true): number {
  const bed = GARDEN_BEDS.find((each) => each.side === side && each.row === row);
  if (!bed) throw new Error(`No bed ${String(row)} in the ${side} of the garden`);
  return bed.z + (nearer ? 1 : -1) * (ROW_PITCH / 2);
}
