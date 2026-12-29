import { PALETTE } from '../../../data/palette';
import {
  HAMLET_FRONT,
  HAMLET_LANE,
  XOM_BEN,
  XOM_CHUA,
  XOM_DUOI,
} from '../countryside/hamletLayout';
import { addBambooBed } from '../kit/bambooBed';
import { addBananaPlant } from '../kit/banana';
import { addBicycle } from '../kit/bicycle';
import { COUNTRY_HOUSE_VERANDA, VERANDA_FLOOR } from '../kit/countryHouseFrame';
import { addClayJar, addDryingTray, addHaystack } from '../kit/farmyard';
import { addHammock } from '../kit/homeRoom';
import { addArecaPalm } from '../kit/palms';
import { addPottedPlant } from '../kit/props';
import type { WorldBuilder } from '../WorldBuilder';
import { HOUSE_DEPTH, type CompoundOptions, type FenceKind, type HouseLooks } from './compounds';
import { WEATHERED } from './compoundPlan';
import { FACING } from './layout';

const { limewash, sunlitCream, wallMint, wallBlue, wallWhite, wallPink, earthWall } = PALETTE;

/** What stands in a yard. Each kind has its place, out of the way from the gate to the door. */
type Thing =
  | 'palms'
  | 'palm'
  | 'banana'
  | 'hay'
  | 'jar'
  | 'jars'
  | 'rice'
  | 'chili'
  | 'peanut'
  | 'hammock'
  | 'bed'
  | 'bicycle'
  | 'flowers';

/** One family's lot: how its house looks, and what they have in their yard. */
interface Family {
  /** What stands to one side of a house of its kind is on that of the gate; the rest is veranda. */
  readonly house: Omit<HouseLooks, 'width' | 'depth' | 'side'>;
  readonly fence: FenceKind;
  readonly gate: 'tile' | 'bamboo';
  /** On which side of the middle one goes in, as seen from the lane: the left (+X) or the right. */
  readonly side: 1 | -1;
  readonly things: readonly Thing[];
}

interface Lot {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  /** Of the frontage, and of the house on it. */
  readonly width: number;
  readonly house: number;
  readonly yard: number;
}

const GATE = { offset: 1.9, width: 2 } as const;

/** Puts the things of a yard where they belong; `far` is the side on which there is no gate. */
function furnish(world: WorldBuilder, { width, house, yard }: Lot, { side, things }: Family): void {
  const far = -side;
  const [corner, near] = [far * (width / 2 - 0.85), side * (width / 2 - 0.7)];
  const porch = { x: far * (house / 2 - 1.35), z: yard + COUNTRY_HOUSE_VERANDA / 2 };
  const deep = yard > 4;
  for (const thing of things)
    switch (thing) {
      case 'palms':
        addArecaPalm(world, { x: corner, z: 1.15, yaw: width, height: 6.9 });
        addArecaPalm(world, { x: near, z: 1.05, yaw: house, height: 6.2 });
        break;
      case 'palm':
        addArecaPalm(world, { x: near, z: 1.05, yaw: yard, height: 7.2 });
        break;
      case 'banana':
        // Far enough from the fence to keep its leaves out of the lane.
        addBananaPlant(world, { x: corner, z: 1.7, yaw: yard, scale: 1.35, solid: true });
        break;
      case 'hay':
        addHaystack(world, { x: corner - far * 0.45, z: deep ? 1.9 : 1.6, scale: 0.8 });
        break;
      case 'jar':
        addClayJar(world, { x: corner, z: yard - 0.55 });
        break;
      case 'jars':
        addClayJar(world, { x: corner, z: yard - 0.55 });
        addClayJar(world, { x: corner, z: yard - 1.5, lid: false });
        break;
      case 'rice':
      case 'chili':
      case 'peanut':
        addDryingTray(world, { x: far * 0.9, z: 1.25, yaw: house, load: thing });
        if (deep) addDryingTray(world, { x: far * 1.6, z: 2.7, yaw: yard, load: thing });
        break;
      case 'hammock':
        addHammock(world, { ...porch, y: VERANDA_FLOOR });
        break;
      case 'bed':
        addBambooBed(world, { ...porch, y: VERANDA_FLOOR });
        break;
      case 'bicycle':
        addBicycle(world, {
          x: far * (house / 2 - 1.2),
          z: yard - 0.35,
          yaw: Math.PI / 2,
          color: far > 0 ? PALETTE.plasticBlue : PALETTE.accentTurquoise,
        });
        break;
      case 'flowers':
        for (const [at, kind] of [
          [1.35, 'bush'],
          [-1.35, 'spiky'],
        ] as const)
          addPottedPlant(world, { x: at, z: yard - 0.3, kind });
        break;
    }
}

const settle = (lot: Lot, family: Family): CompoundOptions => ({
  x: lot.x,
  z: lot.z,
  yaw: lot.yaw,
  width: lot.width,
  fence: family.fence,
  gate: { offset: family.side * GATE.offset, width: GATE.width, style: family.gate },
  house: { ...family.house, side: family.side, width: lot.house, yard: lot.yard },
  furnish(world) {
    furnish(world, lot, family);
  },
});

/** How deep a lot is that has so deep a yard. */
export const lotDepth = (yard: number): number => yard + COUNTRY_HOUSE_VERANDA + HOUSE_DEPTH;

/** Lots on both sides of a lane that runs south from the road, three on each: the west side first. */
function alongLane({ grounds, lane }: typeof XOM_BEN, yard: number): readonly Lot[] {
  const pitch = (grounds.maxZ - HAMLET_FRONT) / 3;
  return ([-1, 1] as const).flatMap((side) =>
    [0, 1, 2].map((row) => ({
      x: lane.x + side * (HAMLET_LANE + 0.35),
      z: HAMLET_FRONT + pitch * (row + 0.5),
      yaw: side < 0 ? FACING.east : FACING.west,
      width: pitch,
      house: 7.4,
      yard,
    })),
  );
}

/** Two rows of three: one looks at the road and the village, the other at the path in the south. */
function inRows({ grounds, lane }: typeof XOM_DUOI, yard: number): readonly Lot[] {
  const [west, east] = [lane.x - HAMLET_LANE - 0.1, lane.x + HAMLET_LANE + 0.1];
  const half = (grounds.maxX + east) / 2;
  const plots = [
    [grounds.minX, west],
    [east, half],
    [half, grounds.maxX],
  ] as const;
  return [
    { z: HAMLET_FRONT, yaw: FACING.north },
    { z: grounds.maxZ - 0.7, yaw: FACING.south },
  ].flatMap((row) =>
    plots.map(([from, to]) => ({
      ...row,
      x: (from + to) / 2,
      width: to - from,
      house: Math.min(to - from - 1, 7.2),
      yard,
    })),
  );
}

const move = (lots: readonly Lot[], families: readonly Family[]): readonly CompoundOptions[] =>
  lots.flatMap((lot, index) => {
    const family = families[index];
    return family ? [settle(lot, family)] : [];
  });

/** Xóm Bến, by the landing: fishermen and those who load the boats. */
const BEN = move(alongLane(XOM_BEN, 2.7), [
  {
    house: { model: 'gian', wall: sunlitCream },
    ...{ fence: 'hedge', gate: 'tile', side: 1 },
    things: ['palms', 'jar', 'hammock'],
  },
  {
    house: { model: 'la', wall: earthWall },
    ...{ fence: 'bamboo', gate: 'bamboo', side: -1 },
    things: ['banana', 'jars', 'bicycle'],
  },
  {
    house: { model: 'chu-l', wall: limewash, paint: 'blue' },
    ...{ fence: 'bamboo', gate: 'bamboo', side: 1 },
    things: ['chili', 'palm', 'bed'],
  },
  {
    house: { model: 'bang', wall: wallMint, paint: 'turquoise' },
    ...{ fence: 'brick', gate: 'tile', side: -1 },
    things: ['palms', 'rice', 'flowers'],
  },
  {
    house: { model: 'gian', wall: wallPink, roof: WEATHERED, paint: 'blue' },
    ...{ fence: 'hedge', gate: 'bamboo', side: 1 },
    things: ['jars', 'hammock', 'palm'],
  },
  {
    house: { model: 'la', wall: earthWall },
    ...{ fence: 'hedge', gate: 'bamboo', side: -1 },
    things: ['banana', 'peanut', 'bed'],
  },
]);

/** Xóm Dưới, right across from the village gate: the families of the market. */
const DUOI = move(inRows(XOM_DUOI, 2.6), [
  {
    house: { model: 'lau', wall: limewash },
    ...{ fence: 'hedge', gate: 'tile', side: -1 },
    things: ['palms', 'rice', 'flowers'],
  },
  {
    house: { model: 'gian', wall: wallMint, paint: 'brown' },
    ...{ fence: 'brick', gate: 'tile', side: 1 },
    things: ['banana', 'bicycle', 'palm'],
  },
  {
    house: { model: 'chu-l', wall: sunlitCream, roof: WEATHERED, paint: 'red' },
    ...{ fence: 'bamboo', gate: 'bamboo', side: -1 },
    things: ['jars', 'hammock', 'chili'],
  },
  {
    house: { model: 'la', wall: earthWall },
    ...{ fence: 'bamboo', gate: 'bamboo', side: 1 },
    things: ['palms', 'peanut', 'jar'],
  },
  {
    house: { model: 'bang', wall: wallPink, paint: 'turquoise' },
    ...{ fence: 'hedge', gate: 'tile', side: -1 },
    things: ['rice', 'bed', 'palm'],
  },
  {
    house: { model: 'ruong', wall: wallWhite, roof: WEATHERED },
    ...{ fence: 'hedge', gate: 'tile', side: 1 },
    things: ['banana', 'jar', 'hammock'],
  },
]);

/** Xóm Chùa, on the road to the pagoda: farmers, with room for a haystack in their yards. */
const CHUA = move(alongLane(XOM_CHUA, 4.2), [
  {
    house: { model: 'gian', wall: wallMint, paint: 'green' },
    ...{ fence: 'hedge', gate: 'tile', side: -1 },
    things: ['hay', 'rice', 'palm'],
  },
  {
    house: { model: 'la', wall: earthWall },
    ...{ fence: 'bamboo', gate: 'bamboo', side: 1 },
    things: ['palms', 'jars', 'hammock'],
  },
  {
    house: { model: 'chu-l', wall: wallPink, roof: WEATHERED, paint: 'brown' },
    ...{ fence: 'bamboo', gate: 'bamboo', side: -1 },
    things: ['hay', 'chili', 'bed'],
  },
  {
    house: { model: 'ruong', wall: limewash },
    ...{ fence: 'hedge', gate: 'tile', side: 1 },
    things: ['banana', 'rice', 'bicycle'],
  },
  {
    house: { model: 'bang', wall: sunlitCream, paint: 'green' },
    ...{ fence: 'brick', gate: 'tile', side: -1 },
    things: ['palms', 'flowers', 'peanut', 'jar'],
  },
  {
    house: { model: 'gian', wall: wallBlue, roof: WEATHERED },
    ...{ fence: 'hedge', gate: 'bamboo', side: 1 },
    things: ['hay', 'jar', 'palm'],
  },
]);

export const HAMLETS = { ben: BEN, duoi: DUOI, chua: CHUA } as const;
export const HAMLET_COMPOUNDS: readonly CompoundOptions[] = [...BEN, ...DUOI, ...CHUA];
