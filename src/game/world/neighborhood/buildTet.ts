import { Group } from 'three';
import type { Spot } from '../../navigation/Spot';
import type { TetPlaces } from '../../pastimes/tet/TetPlaces';
import type { BuiltArea } from '../Area';
import type { SurfaceMaterials } from '../surfaces';
import { WorldBuilder, type LightSpot } from '../WorldBuilder';
import { poleAt, stringOf, type LanternLine } from '../kit/lanternLine';
import {
  addCakeMat,
  addCakePot,
  addCakeStep,
  addCouplet,
  addNewYearBanner,
  addNewYearPole,
  CAKE_BOWLS,
  CAKE_MAT,
} from '../kit/newYear';
import { addNewYearPlant, type NewYearPlant } from '../kit/newYearPlants';
import { addMelonHeap } from '../kit/watermelon';
import { FACING } from './layout';

/** The cakes are wrapped and boiled in the yard of the communal house, west of its steps. */
const POT = { x: -34.6, z: 21.1 } as const;
const MAT = { x: -30.6, z: 20.9 } as const;
/** Whoever stirs the pot; and how far from the middle of the mat one sits at its edge. */
const STOKER = { x: POT.x - 1.02, z: POT.z + 0.1, yaw: FACING.east } as const;
const EDGE = 0.96;
const onMat = ({ x, z }: Spot): Spot => ({ x: MAT.x + x, z: MAT.z + z });
/** Lines of lanterns: across the dike road, and along its southern edge. */
const ACROSS = { north: 3.55, south: 9, height: 4.3 } as const;
const ALONG = { z: 9.1, height: 3.5 } as const;

const across = (x: number): LanternLine => ({
  ...{ from: { x, z: ACROSS.north }, to: { x, z: ACROSS.south }, height: ACROSS.height },
});
const along = (from: number, to: number): LanternLine => ({
  ...{ from: { x: from, z: ALONG.z }, to: { x: to, z: ALONG.z }, height: ALONG.height },
});
const lane = (from: number, to: number, z: number): LanternLine => ({
  ...{ from: { x: from, z }, to: { x: to, z }, height: 3.4 },
});
const LINES: readonly LanternLine[] = [
  ...[-31, -12, 24, 40, 74].map(across),
  ...[along(4, 11), along(11, 18), along(18, 25), along(29, 36), along(36, 43), along(43, 50)],
  // Over the main lane of the hamlet, and before the communal house.
  { from: { x: -2.3, z: -6 }, to: { x: 2.3, z: -6 }, height: 4 },
  { from: { x: -2.3, z: -13 }, to: { x: 2.3, z: -13 }, height: 4 },
  { from: { x: -28.6, z: 22.4 }, to: { x: -19.4, z: 22.4 }, height: 3.3 },
  // Along the flower market, and in the market itself, which is open late on these days.
  ...[
    [47, 54],
    [54, 61],
    [69.5, 76.5],
    [76.5, 83.5],
  ].map(([from = 0, to = 0]) => lane(from, to, 3.35)),
  ...[lane(49.5, 58.5, -8.2), lane(73.5, 81, -8.2)],
  ...[-3.4, -6.4, -14.6].map((z) => lane(62, 68.2, z)),
];

interface Pot {
  readonly kind: NewYearPlant;
  readonly x: number;
  readonly z: number;
}

/** Chợ hoa: on both sides of the arch of the market, small pots in front and trees behind them. */
const FLOWER_MARKET = { front: 2.75, back: 1.25, west: [47, 61.6], east: [68.6, 84] } as const;
const TREES: readonly NewYearPlant[] = ['apricot', 'kumquat', 'apricot', 'peach'];

function row([from, to]: readonly [number, number]): Pot[] {
  const { front, back } = FLOWER_MARKET;
  const small = Math.floor((to - from) / 0.8);
  const big = Math.floor((to - from) / 1.9);
  return [
    ...Array.from({ length: small }, (_, index): Pot => ({
      ...{ kind: 'marigold', x: from + index * 0.8, z: front + (index % 2) * 0.12 },
    })),
    ...Array.from({ length: big }, (_, index): Pot => ({
      ...{ kind: TREES[index % TREES.length] ?? 'apricot', x: from + 0.4 + index * 1.9, z: back },
    })),
  ];
}

const isFree = ({ x, z }: Pot): boolean =>
  SELLERS.every((seller) => Math.hypot(seller.x - x, seller.z - z) > 0.9);

const SELLERS = [
  { x: 54.6, z: 1.9, yaw: FACING.south },
  { x: 75.8, z: 1.9, yaw: FACING.south },
] as const;

/** Where the pots stand: at the gates, before the communal house, and at the flower market. */
export const NEW_YEAR_POTS: readonly Pot[] = [
  { kind: 'apricot', x: -4.1, z: 1.5 },
  { kind: 'apricot', x: 4.1, z: 1.5 },
  { kind: 'marigold', x: -3.4, z: 2.2 },
  { kind: 'marigold', x: 3.4, z: 2.2 },
  { kind: 'apricot', x: -27.7, z: 22 },
  { kind: 'apricot', x: -20.3, z: 22 },
  { kind: 'kumquat', x: -26.9, z: 21.4 },
  { kind: 'kumquat', x: -21.1, z: 21.4 },
  ...row(FLOWER_MARKET.west).filter(isFree),
  ...row(FLOWER_MARKET.east).filter(isFree),
];

/**
 * The village in stretches from west to east, by where each of them ends: each is a block of its
 * own, so that what lies out of view is left out.
 */
const ENDS = [-12, 16, 44, 66, Infinity] as const;

class Stretches {
  readonly blocks: readonly WorldBuilder[] = ENDS.map(() => new WorldBuilder());

  at(x: number): WorldBuilder {
    const block = this.blocks[ENDS.findIndex((end) => x < end)];
    if (!block) throw new Error(`Nowhere: ${String(x)}`);
    return block;
  }
}

/** The poles, one where two lines meet, and the strings between them. */
function addLanternLines(stretches: Stretches): void {
  const poles = new Map<string, readonly [x: number, z: number, height: number]>();
  for (const { from, to, height } of LINES)
    for (const { x, z } of [from, to]) poles.set(`${String(x)} ${String(z)}`, [x, z, height]);
  for (const [x, z, height] of poles.values())
    stretches.at(x).place({}, (prop) => {
      const { geometry, color } = poleAt({ x, z }, height);
      prop.shape(geometry, color).solidCylinder(0.06, height, { x, z });
    });
  for (const line of LINES)
    stretches.at((line.from.x + line.to.x) / 2).place({}, (prop) => {
      for (const { geometry, color } of stringOf(line)) prop.shape(geometry, color);
    });
}

/** Puts up everything for Tết. */
function build(stretches: Stretches, year: string): void {
  NEW_YEAR_POTS.forEach((pot, index) => {
    addNewYearPlant(stretches.at(pot.x), { ...pot, yaw: index * 1.3, seed: 60 + index });
  });
  addLanternLines(stretches);
  const road = (ACROSS.north + ACROSS.south) / 2;
  const span = ACROSS.south - ACROSS.north;
  addNewYearBanner(stretches.at(12.5), {
    ...{ x: 12.5, z: road, yaw: FACING.east, width: span, height: 4.5 },
    text: 'CHÚC MỪNG NĂM MỚI',
  });
  addNewYearBanner(stretches.at(-19.5), {
    ...{ x: -19.5, z: road, yaw: FACING.east, width: span, height: 4.5 },
    text: `XUÂN ${year.toUpperCase()}`,
  });
  for (const [x, words] of [
    [3.05, ['TẾT', 'ĐẾN', 'BÌNH', 'AN']],
    [-3.05, ['XUÂN', 'SANG', 'NHƯ', 'Ý']],
  ] as const)
    addCouplet(stretches.at(x), { x, y: 0.75, z: 0.62, yaw: FACING.south, words });
  const yard = stretches.at(MAT.x);
  addNewYearPole(yard, { x: -21.8, z: 20, yaw: -0.5 });
  addCakePot(yard, POT);
  addCakeStep(yard, { x: STOKER.x, z: STOKER.z });
  addCakeMat(yard, MAT);
  for (const x of [45.4, 85.2]) addMelonHeap(stretches.at(x), { x, z: 2 });
}

/** Everything that is put up for Tết, and taken away after it. `year` is what it is called. */
export function raiseTet(
  year: string,
  materials: SurfaceMaterials,
): BuiltArea & { readonly lights: readonly LightSpot[] } {
  const stretches = new Stretches();
  build(stretches, year);
  const { blocks } = stretches;
  const object = new Group();
  object.name = 'tet';
  blocks.forEach((block, index) => object.add(block.build(`tet-${String(index)}`, materials)));
  return {
    object,
    solids: blocks.flatMap(({ solids }) => solids),
    lights: blocks.flatMap(({ lights }) => lights),
  };
}

export const TET_PLACES: TetPlaces = {
  pot: POT,
  stoker: STOKER,
  seats: [
    { x: MAT.x - 0.48, z: MAT.z - EDGE, yaw: FACING.south },
    { x: MAT.x + 0.52, z: MAT.z - EDGE, yaw: FACING.south },
    { x: MAT.x - 1.4, z: MAT.z, yaw: FACING.east },
  ],
  wrappers: [
    { x: MAT.x - 0.48, z: MAT.z + EDGE, yaw: FACING.north },
    { x: MAT.x + 0.52, z: MAT.z + EDGE, yaw: FACING.north },
  ],
  mat: CAKE_MAT.thick,
  bowls: {
    leaves: onMat(CAKE_BOWLS.leaves),
    rice: onMat(CAKE_BOWLS.rice),
    beans: onMat(CAKE_BOWLS.beans),
    pork: onMat(CAKE_BOWLS.pork),
  },
  sellers: SELLERS,
  parade: { z: 6.3, west: -30, east: 61.5, stops: [-22, 1, 32, 56] },
  lines: LINES,
  sky: { minX: -30, maxX: 60, minZ: 62, maxZ: 96 },
};
