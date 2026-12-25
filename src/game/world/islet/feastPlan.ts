import { FEAST_TABLE as TABLE } from '../../../data/feast';
import type { FeastSpot } from '../../pastimes/Feast';
import type { GiftPlaces } from '../../pastimes/GiftGiving';
import { FACING } from '../neighborhood/layout';
import { FEAST_HOUSE, ISLET } from '../countryside/isletLayout';

/** Where everything stands in the yard of the family that keeps the day. */

const X = FEAST_HOUSE.x;
/** The tent over the tables. */
export const FEAST_TENT = {
  x: X,
  z: -14.8,
  width: 24,
  depth: 13,
  poles: [-11.8, -6, 6, 11.8],
} as const;
/** In front of the veranda, looking at whoever comes in by the gate. */
export const FEAST_ALTAR = { x: X, z: -22.9 } as const;
/** The top of its table, and how far in front of its middle the gifts of the guests stand on it. */
export const ALTAR_TABLE = { width: 3, depth: 0.86, height: 0.86, gifts: 0.21 } as const;
export const FEAST_KITCHEN = { x: -217.2, z: -25.4 } as const;
export const FEAST_SPEAKER = { x: -234.4, z: -22.8 } as const;
/** Bicycles of the guests stand here in a row. */
export const FEAST_BICYCLES = [-240, -239.1, -238.2, -237.3] as const;

const CLOTHS = ['#C8402F', '#E9A7B8', '#C8402F', '#F2C14E'];
/** Four tables on either side of the way from the gate to the altar. */
export const FEAST_TABLES: readonly {
  readonly x: number;
  readonly z: number;
  readonly cloth: string;
}[] = [-18, -11.9].flatMap((z, row) =>
  [-8.7, -3.5, 3.5, 8.7].map((aside, index) => ({
    x: X + aside,
    z,
    cloth: CLOTHS[(index + row) % CLOTHS.length] ?? '#C8402F',
  })),
);

/** A stool of a table, `place` sixths of a turn round it, and the way somebody on it faces. */
export function stoolAt(
  table: number,
  place: number,
): { readonly x: number; readonly z: number; readonly yaw: number } {
  const { x, z } = FEAST_TABLES[table] ?? { x: 0, z: 0 };
  const yaw = (place / TABLE.stools) * Math.PI * 2;
  return { x: x + Math.sin(yaw) * TABLE.reach, z: z + Math.cos(yaw) * TABLE.reach, yaw };
}

/** The stools that are kept free for a guest: beside the way in, at the tables next to it. */
export const FREE_STOOLS = [
  { table: 2, place: 5 },
  { table: 5, place: 1 },
  { table: 6, place: 5 },
] as const;

/** Those stools as somebody sits down on them, each with its table. */
export const FEAST_STOOLS: readonly FeastSpot[] = FREE_STOOLS.map(({ table, place }) => {
  const { x, z } = FEAST_TABLES[table] ?? { x: 0, z: 0 };
  const floor = ISLET.height;
  const { seat, height } = TABLE;
  return {
    ...stoolAt(table, place),
    floor,
    height: seat,
    table: { x, z, y: floor + height },
  };
});

/** Before the altar, and the places on it that are kept free for what the player brings. */
export const FEAST_GIVING: NonNullable<GiftPlaces['altar']> = {
  x: FEAST_ALTAR.x,
  z: FEAST_ALTAR.z + ALTAR_TABLE.depth / 2 + 0.56,
  yaw: FACING.north,
  floor: ISLET.height,
  height: 0,
  spots: {
    sweets: onAltar(0),
    fruit: onAltar(-0.48),
    flowers: onAltar(0.48),
  },
};

function onAltar(aside: number): { readonly x: number; readonly y: number; readonly z: number } {
  return {
    x: FEAST_ALTAR.x + aside,
    y: ISLET.height + ALTAR_TABLE.height,
    z: FEAST_ALTAR.z + ALTAR_TABLE.gifts,
  };
}
