import type { CulvertMouth } from '../kit/culvert';
import { DITCH, FACING, ROAD } from '../neighborhood/layout';
import { bankFor, CANAL_LEVEL, depthInBounds, waterlineOf } from '../terrain/Channel';
import type { Canal } from '../water/waterSheet';
import { SALT_WAY } from './coastFields';
import { COUNTRY_LANDSCAPE } from './fields';
import { BRIDGE, CANAL, COUNTRY, COUNTRY_WATER, CROSS_CANAL } from './layout';
import { GROVE, GROVE_BRIDGE } from './groveLayout';
import { HAMLET_SITES, LANE_CROSSINGS } from './hamletLayout';
import { EAST_CANAL, PLANK_BRIDGE } from './eastLayout';
import {
  BEHIND_BEACH,
  CULVERT,
  FAIR_CROSSING,
  FIELD_PATH,
  HUMP,
  PATH,
  SOUTH,
  YARD_CROSSING,
} from './southLayout';

/** A mouth of a culvert, and the name of what it leads under. */
export interface Mouth extends CulvertMouth {
  readonly under: string;
  readonly x: number;
  readonly z: number;
}

/** The bank of a way ends this far below the land, or at a high way below the water. */
const [FOOT, DEEP] = [-0.15, CANAL_LEVEL - 0.05];
/** So far off its edge the bank of a way has come down to a height. */
const footOf = (height: number, bank: number, down = FOOT): number => (height - down) / bank;

const DITCH_MIDDLE = (DITCH.north + DITCH.south) / 2;
/** The wall at the end of a canal stands out this far from the ground behind it. */
const PROUD = 0.14;
/** A little lower than the land and the roads on it, which run on above the pipes. */
const LEVEL_WITH_LAND = -0.02;
/** Where water begins within a canal. */
const IN_CANAL = waterlineOf(bankFor({ minX: 0, maxX: 3, minZ: 0, maxZ: 9 }));

const SMALL = {
  span: DITCH.south - DITCH.north,
  top: LEVEL_WITH_LAND,
  back: 0.4,
  pipes: 1,
  bore: 0.24,
} as const;
const LARGE = { top: LEVEL_WITH_LAND, back: 0.5, pipes: 3, bore: 0.32 } as const;

/** Both ends of the pipe that carries the ditch under a path. */
function underPath(under: string, x: number, width: number): Mouth[] {
  const top = 0.06;
  const reach = width / 2 + footOf(HUMP.y, PATH.bank);
  const pipe = { under, ...SMALL, top, back: footOf(top, PATH.bank) + 0.12, z: DITCH_MIDDLE };
  return [
    { ...pipe, x: x - reach, yaw: FACING.west },
    { ...pipe, x: x + reach, yaw: FACING.east },
  ];
}

/** Where a canal ends at the river, behind a wall that keeps that out. */
function atRiver(
  z: number,
  kind: typeof SMALL | (typeof LARGE & { readonly span: number }),
): Mouth {
  return { under: 'bank', ...kind, top: 0.1, x: COUNTRY.west + PROUD, z, yaw: FACING.east };
}

/** The river stands higher than the canals: that is what the dyke is for. */
const RIVER_LEVEL = 0.04;
/** The dyke of the grove, where the northern canal runs out under it into the river. */
const DYKE = { x: -73, z: -173.5, height: 3.2, half: 1.7, bank: 0.55 } as const;
const DYKE_REACH = DYKE.half + footOf(DYKE.height, DYKE.bank, DEEP);
const THROUGH_DYKE = {
  under: 'dyke',
  span: 3,
  top: 0.36,
  back: footOf(0.36, DYKE.bank, DEEP) + 0.12,
  pipes: 2,
  bore: 0.5,
  z: DYKE.z,
} as const;
const ROADSIDE = ROAD.north - 0.6 - PROUD;
/** Beside the dune, where the eastern canal passes under the road. */
const LAST = COUNTRY.east + CANAL / 2;
const FROM_AFAR = { under: 'land', ...LARGE, span: CANAL, wings: [] } as const;

/** Along both edges of a square in front of something, that lies over the ditch. */
function underSquare(
  under: string,
  { west, east }: { readonly west: number; readonly east: number },
): Mouth[] {
  return [
    { under, ...SMALL, x: west - PROUD, z: DITCH_MIDDLE, yaw: FACING.west },
    { under, ...SMALL, x: east + PROUD, z: DITCH_MIDDLE, yaw: FACING.east },
  ];
}

/** Wherever water goes under something, or comes out from under it. */
export const MOUTHS: readonly Mouth[] = [
  ...underPath('path-round', FIELD_PATH.west, PATH.width),
  ...underPath('path-gate', FIELD_PATH.x, PATH.width),
  ...underPath('path-east', FIELD_PATH.east, PATH.width),
  ...underPath('path-salt', SALT_WAY.x, SALT_WAY.half * 2),
  // In front of the new market, of the yard of the communal house, of the ground of the fair, and
  // of every hamlet.
  ...underSquare('market', CULVERT),
  ...underSquare('yard', YARD_CROSSING),
  ...underSquare('fair', FAIR_CROSSING),
  ...LANE_CROSSINGS.flatMap((crossing, index) =>
    underSquare(`lane-${HAMLET_SITES[index]?.id ?? ''}`, crossing),
  ),
  // From the ditch under the road into the canal that begins north of it.
  {
    under: 'road',
    ...LARGE,
    span: EAST_CANAL.east - EAST_CANAL.west,
    x: (EAST_CANAL.west + EAST_CANAL.east) / 2,
    z: ROADSIDE,
    yaw: FACING.north,
  },
  {
    under: 'road',
    ...SMALL,
    x: (EAST_CANAL.west + EAST_CANAL.east) / 2,
    z: DITCH.north + 0.2,
    yaw: FACING.south,
    wings: [],
  },
  { under: 'last-road', ...LARGE, span: 3, x: LAST, z: ROADSIDE, yaw: FACING.north },
  {
    under: 'last-road',
    ...LARGE,
    span: 3,
    x: LAST,
    z: DITCH.north + PROUD,
    yaw: FACING.south,
    // In the west the ditch begins right beside it.
    wings: [-1],
  },
  // What runs off the old market gathers here.
  {
    under: 'old-market',
    ...LARGE,
    span: CROSS_CANAL.east - CROSS_CANAL.west,
    x: (CROSS_CANAL.west + CROSS_CANAL.east) / 2,
    z: CROSS_CANAL.south - PROUD,
    yaw: FACING.north,
  },
  // Whatever comes from farther away than anybody gets.
  { ...FROM_AFAR, x: COUNTRY.east + CANAL - PROUD, z: COUNTRY.north - CANAL / 2, yaw: FACING.west },
  { ...FROM_AFAR, x: GROVE.maxX + CANAL - PROUD, z: GROVE.minZ - CANAL / 2, yaw: FACING.west },
  { ...FROM_AFAR, x: LAST, z: BEHIND_BEACH - PROUD, yaw: FACING.north },
  atRiver(DITCH_MIDDLE, SMALL),
  atRiver(SOUTH.south + 1.5, { ...LARGE, span: 3 }),
  atRiver(GROVE.minZ - 1.5, { ...LARGE, span: 3 }),
  { ...THROUGH_DYKE, x: DYKE.x + DYKE_REACH, yaw: FACING.east, sluice: true },
  { ...THROUGH_DYKE, x: DYKE.x - DYKE_REACH, yaw: FACING.west, water: RIVER_LEVEL },
];

/** Something that has got stuck at a bank: which way the bank runs, as a yaw. */
export interface Stuck {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

const BRIDGES = [BRIDGE, GROVE_BRIDGE, PLANK_BRIDGE];
/** This far from mouths, ways and bridges the water is kept clear. */
const CLEAR = 4.5;
const isClear = (x: number, z: number): boolean =>
  COUNTRY_LANDSCAPE.distanceToWay(x, z) > 2 &&
  ![...MOUTHS, ...BRIDGES].some((spot) => Math.hypot(spot.x - x, spot.z - z) < CLEAR);

/**
 * Spots along the banks of the canals, in turn on either side, every so many meters and so far out
 * from the water's edge. The narrow ditches are left out, and where two canals meet.
 */
export function alongBanks(every: number, out: number, start = 0): Stuck[] {
  const spots: Stuck[] = [];
  for (const canal of COUNTRY_WATER) {
    const [sizeX, sizeZ] = [canal.maxX - canal.minX, canal.maxZ - canal.minZ];
    if (Math.min(sizeX, sizeZ) < 2) continue;
    const alongX = sizeX >= sizeZ;
    const length = Math.max(sizeX, sizeZ);
    let side = 0;
    for (let at = start; at < length; at += every) {
      side = 1 - side;
      const inside = IN_CANAL + out;
      const across = side === 0 ? inside : Math.min(sizeX, sizeZ) - inside;
      const [x, z] = alongX
        ? [canal.minX + at, canal.minZ + across]
        : [canal.minX + across, canal.minZ + at];
      if (isClear(x, z) && !meets(canal, x, z)) spots.push({ x, z, yaw: alongX ? 0 : Math.PI / 2 });
    }
  }
  return spots;
}

const meets = (canal: Canal, x: number, z: number): boolean =>
  COUNTRY_WATER.some((other) => other !== canal && depthInBounds(other, x, z) > -2.5);
