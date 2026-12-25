import { createRandom } from '../../../utils/createRandom';
import type { Bounds } from '../../physics/CollisionWorld';
import { area, DITCH, EAST_LAND, ROAD } from '../neighborhood/layout';
import type { Way } from '../terrain/Way';
import { HUMP, SOUTH, SOUTH_EDGE } from './southLayout';

/**
 * No rice grows by the sea, where the ground is salt and sandy. South of the dike road the last of
 * the paddies give way to salt pans, north of it to watermelons, and behind the dune stands a belt
 * of casuarinas against the wind.
 *
 *     x = 190           214           250   256
 *      paddies | lake |  melons | hut | trees | dune
 *     ================= dike road ============+=====
 *      paddies |palms  pans |way| pans        | dune
 *              |            |   |yard| pans   |
 *     ~~~~~~~~~~~~~~~~~~~~ canal ~~~~~~~~~~~~~~
 *                 more pans, out of reach
 */
export const SALT: Bounds = area(191.4, DITCH.south + 0.5, 249.4, SOUTH.south - 0.4);
/** The way of clay between them, from the road to the yard where the salt is heaped up. */
export const SALT_WAY = { x: 214, half: 1.3, end: 37.4 } as const;
export const SALT_WAYS: readonly Way[] = [
  {
    id: 'salt',
    width: SALT_WAY.half * 2,
    bank: 0.55,
    nodes: [
      [SALT_WAY.x, ROAD.south - 0.4, 0],
      [SALT_WAY.x, HUMP.z, HUMP.y],
      [SALT_WAY.x, HUMP.down, 0.12],
      [SALT_WAY.x, 25, 0.12],
      [SALT_WAY.x, SALT_WAY.end, 0.12],
    ],
  },
];

/** What a pan is just now: full of sea water, setting, white with salt, or a pond for shrimps. */
export type PanStage = 'brine' | 'setting' | 'ripe' | 'pond';

/** One pan, from the middle of the bund on one side of it to the middle of that on the other. */
export interface SaltPan extends Bounds {
  readonly stage: PanStage;
}

/** Bunds of clay are this wide all in all, and so high. */
export const SALT_BUND = { width: 0.76, height: 0.09 } as const;

const STAGES: Readonly<Record<string, PanStage>> = { b: 'brine', g: 'setting', r: 'ripe' };
/** Seen from above, north at the top. The dot is left out for the yard. */
const WEST_PANS = ['bgr', 'brg', 'bgr', 'ggr', 'brr'] as const;
const EAST_PANS = ['rgrgb', 'rrgbb', 'grrgb', '.rggb', '.grbb'] as const;
/** The way and its banks lie between the two halves. */
const BESIDE_WAY = SALT_WAY.half + 0.35;

function layPans(plan: readonly string[], { minX, maxX, minZ, maxZ }: Bounds): SaltPan[] {
  const depth = (maxZ - minZ) / plan.length;
  return plan.flatMap((line, row) => {
    const width = (maxX - minX) / line.length;
    return Array.from(line).flatMap((letter, column): SaltPan[] => {
      const stage = STAGES[letter];
      if (!stage) return [];
      const [x, z] = [minX + column * width, minZ + row * depth];
      return [{ minX: x, maxX: x + width, minZ: z, maxZ: z + depth, stage }];
    });
  });
}

const WEST: Bounds = { ...SALT, maxX: SALT_WAY.x - BESIDE_WAY };
const EAST: Bounds = { ...SALT, minX: SALT_WAY.x + BESIDE_WAY };
export const WEST_SALT = layPans(WEST_PANS, WEST);
export const EAST_SALT = layPans(EAST_PANS, EAST);
/** Every pan that one can walk into. */
export const SALT_PANS: readonly SaltPan[] = [...WEST_SALT, ...EAST_SALT];

/** Where the salt is brought to and kept, beside the end of the way. */
export const SALT_YARD: Bounds = {
  minX: EAST.minX - 0.3,
  maxX: EAST.minX + (EAST.maxX - EAST.minX) / 5,
  minZ: SALT.minZ + ((SALT.maxZ - SALT.minZ) * 3) / 5,
  maxZ: SALT.maxZ,
};

/** The pan in a row and a column of one half, counted from the north-west from 0. */
export function panAt(half: 'west' | 'east', column: number, row: number): SaltPan {
  const { minX, maxX, minZ, maxZ } = half === 'west' ? WEST : EAST;
  const across = half === 'west' ? WEST_PANS[0].length : EAST_PANS[0].length;
  const x = minX + ((column + 0.5) / across) * (maxX - minX);
  const z = minZ + ((row + 0.5) / WEST_PANS.length) * (maxZ - minZ);
  const pan = SALT_PANS.find((each) => holds(each, x, z));
  if (!pan) throw new Error(`No pan ${String(column)}, ${String(row)} in the ${half}`);
  return pan;
}

export const holds = ({ minX, maxX, minZ, maxZ }: Bounds, x: number, z: number): boolean =>
  x >= minX && x <= maxX && z >= minZ && z <= maxZ;

/** Cuts a stretch of the coast that nobody gets to into pans, `keepOff` left out of it. */
function layFar(
  { minX, maxX, minZ, maxZ }: Bounds,
  size: readonly [wide: number, deep: number],
  stages: readonly PanStage[],
  seed: number,
  keepOff: readonly (readonly [x: number, z: number])[],
): SaltPan[] {
  const random = createRandom(seed);
  const [columns, rows] = [
    Math.round((maxX - minX) / size[0]),
    Math.round((maxZ - minZ) / size[1]),
  ];
  const pans: SaltPan[] = [];
  for (let row = 0; row < rows; row += 1)
    for (let column = 0; column < columns; column += 1) {
      const pan: SaltPan = {
        minX: minX + ((maxX - minX) * column) / columns,
        maxX: minX + ((maxX - minX) * (column + 1)) / columns,
        minZ: minZ + ((maxZ - minZ) * row) / rows,
        maxZ: minZ + ((maxZ - minZ) * (row + 1)) / rows,
        stage: stages[Math.floor(random() * stages.length)] ?? 'brine',
      };
      const taken = keepOff.some(
        ([x, z]) => x > pan.minX - 7 && x < pan.maxX + 7 && z > pan.minZ - 6 && z < pan.maxZ + 8,
      );
      if (!taken) pans.push(pan);
    }
  return pans;
}

/** From here on to the east there is no rice in the south, and none beyond the northern canal. */
export const NO_RICE = { south: 190, north: 209.6 } as const;
/** The houses of those who work here; see the backdrop. */
export const SALT_HAMLET = [214, 58] as const;

/** More of the same beyond the southern canal, as far as one sees. */
export const FAR_SALT: readonly SaltPan[] = layFar(
  area(NO_RICE.south + 1, SOUTH_EDGE + 0.6, SOUTH.east - 0.4, EAST_LAND.maxZ - 50),
  [8.6, 7.4],
  ['brine', 'setting', 'ripe', 'ripe'],
  6200,
  [SALT_HAMLET],
);
/** Beyond the northern canal they keep shrimps in ponds. */
export const SHRIMP_PONDS = (northEdge: number): readonly SaltPan[] =>
  layFar(
    area(NO_RICE.north, EAST_LAND.minZ, SOUTH.east + 3, northEdge),
    [14, 12.4],
    ['pond'],
    6300,
    [],
  );

/** The field of watermelons between the lake and the road, and the yard with the watch hut. */
export const MELONS: Bounds = area(204.4, -13.6, 233.6, 2);
export const MELON_ROWS = { first: -12.1, pitch: 2.4, count: 6, from: 204.9, to: 227.4 } as const;
export const MELON_HUT = { x: 230.9, z: -8.6 } as const;
export const MELON_STAND = { x: 230.6, z: 0.5 } as const;

/** Between the way round the lake and the canal stand young casuarinas in rows. */
export const WINDBREAK: Bounds = area(241.4, -72, 249.4, 2.6);
/** One more hollow between the knolls of tea, too close to the sea for rice. */
const HOLLOW: Bounds = area(230.6, -123, 249.4, -110.5);

/** Where the paddies leave off. */
export const RICELESS: readonly Bounds[] = [
  area(NO_RICE.south, SALT.minZ - 1, SALT.maxX + 1, SALT.maxZ + 1),
  MELONS,
  WINDBREAK,
  HOLLOW,
];

/** Whether the ground is clay or sand that is worked, on which no grass grows. */
export function isWorkedCoast(x: number, z: number): boolean {
  if (x < NO_RICE.south) return false;
  if (holds(MELONS, x, z)) return true;
  if (z > SOUTH_EDGE) return x < SOUTH.east;
  return holds(SALT, x, z) && Math.abs(x - SALT_WAY.x) > BESIDE_WAY - 0.1;
}

/** The pan that one stands in, off its bunds; undefined on them. */
export function panUnder(x: number, z: number): SaltPan | undefined {
  if (!holds(SALT, x, z)) return undefined;
  const off = SALT_BUND.width / 2;
  return SALT_PANS.find(
    ({ minX, maxX, minZ, maxZ }) =>
      x > minX + off && x < maxX - off && z > minZ + off && z < maxZ - off,
  );
}
