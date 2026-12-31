import { PALETTE } from '../../../data/palette';
import { addChickenCoop } from '../kit/backyard/chickenCoop';
import { addDuckHut } from '../kit/backyard/duckHut';
import { addDuckPond } from '../kit/backyard/duckPond';
import { addLuffaTrellis } from '../kit/backyard/luffaTrellis';
import { addPigsty } from '../kit/backyard/pigsty';
import { addPegRack, addWallow, addWaterBowl, addYardLamp } from '../kit/backyard/yardThings';
import { addWicketFrame, addWicketLeaf, WICKET } from '../kit/backyard/wicketGate';
import { addBananaPlant } from '../kit/banana';
import { BACK_DOOR } from '../kit/countryHouseFrame';
import { addClayJar, BRAN_JAR } from '../kit/farmyard';
import { addBambooFence } from '../kit/hedges';
import type { Bounds } from '../../physics/CollisionWorld';
import type { Strip } from '../createGround';
import type { InlandWater } from '../water/waterSheet';
import { WorldBuilder } from '../WorldBuilder';
import { HOME_COMPOUND } from './compoundPlan';
import { onMap, type CompoundOptions } from './compounds';
import { FRIEND_COMPOUNDS } from './friendsLane';
import { HOME } from './homePlan';
import { FACING, run } from './layout';

const { back } = HOME;
const WALL = HOME.house.middle + HOME.house.depth / 2;
/** So far to either side of its middle the yard is fenced off at its far end. */
const FAR_END = 4.05;
/** From the hinge of the gate to the middle of its gap. */
const HINGE = WICKET.width / 2 - 0.02;

const middleOf = ({ minX, maxX, minZ, maxZ }: Bounds) => ({
  x: (minX + maxX) / 2,
  z: (minZ + maxZ) / 2,
});
/** In the sun behind the house everything looks away from its wall. */
const OUTWARDS = FACING.south;

/**
 * The yard behind a house as all of the eight have it, in the coordinates of a compound: what is
 * raised there, with the fence at its far end. The fences at its sides belong to the block.
 */
export function raiseBackyard(): WorldBuilder {
  const yard = new WorldBuilder();
  const [sty, coop, hut] = back.solid;
  const { pond, mud, gate, trellis } = back;
  addPigsty(yard, { ...middleOf(sty), yaw: FACING.west });
  addChickenCoop(yard, { ...middleOf(coop), yaw: FACING.east });
  addDuckHut(yard, { ...middleOf(hut), yaw: FACING.west });
  const { x, z, halfX, halfZ, level, bank } = pond;
  addDuckPond(yard, {
    ...{ x, z, halfX, halfZ, level },
    ramp: Math.atan2((bank.z - z) / halfZ, (bank.x - x) / halfX),
  });
  addWallow(yard, mud);
  addLuffaTrellis(yard, {
    ...{ x: trellis.x, z: (trellis.from + trellis.to) / 2, yaw: FACING.east },
    long: trellis.to - trellis.from,
  });
  addBananaPlant(yard, { ...back.banana, yaw: 0.6, scale: 1.05, solid: true });
  addWaterBowl(yard, back.bowl);
  // Its lid is one of the things that people move: see `YardProps`.
  addClayJar(yard, { ...back.jar, lid: false, tall: BRAN_JAR.tall, heap: PALETTE.strawShade });
  // On the wall of the house: where the long pole lies, and a lamp for the evening.
  addPegRack(yard, { x: back.pole.x, z: WALL, yaw: OUTWARDS });
  addYardLamp(yard, { ...back.lamp, yaw: OUTWARDS });
  yard.place({ x: back.door.x, z: WALL + 0.24 }, (prop) => {
    prop.box(PALETTE.stone, BACK_DOOR.width + 0.16, 0.05, 0.42, {}, 'plaster');
  });

  const beside = WICKET.width / 2 + WICKET.beside * 2;
  addWicketFrame(yard, { x: gate.x, z: back.fence });
  for (const [from, to] of [
    [-FAR_END, gate.x - beside],
    [gate.x + beside, FAR_END],
  ] as const)
    addBambooFence(yard, run(from, back.fence, to, back.fence));
  return yard;
}

/** The leaf of its gate, hung where `GATE_HINGE` is. */
export function raiseWicketLeaf(): WorldBuilder {
  const leaf = new WorldBuilder();
  leaf.place({}, addWicketLeaf);
  return leaf;
}

/** Where the leaf is hung, and the middle of the gap that it shuts, in the same coordinates. */
export const GATE_HINGE = { x: back.gate.x - HINGE, z: back.fence } as const;
export const GATE_GAP = { x: back.gate.x, z: back.fence } as const;

/** Everybody who has such a yard: the home by the gate and those along the lane of the friends. */
const HOMES: readonly CompoundOptions[] = [HOME_COMPOUND, ...FRIEND_COMPOUNDS];
const { minX, maxX, maxZ } = back.bounds;

/** Paved along the wall of the house, under the eaves. */
export const BACKYARD_PAVING: readonly Bounds[] = HOMES.map((home) =>
  onMap(home, minX, WALL, maxX, back.paved),
);

/** Trodden and scratched bare as far as the gate. */
export const BACKYARD_EARTH: readonly Strip[] = HOMES.map((home) => ({
  ...onMap(home, minX, back.paved, maxX, maxZ + 0.1),
  yard: true,
}));

/** The water of their ponds; the bank stands round it and hides where it ends. */
export const BACKYARD_PONDS: readonly InlandWater[] = HOMES.map((home, index) => {
  const { x, z, halfX, halfZ, level } = back.pond;
  const under = 0.06;
  return {
    ...onMap(home, x - halfX - under, z - halfZ - under, x + halfX + under, z + halfZ + under),
    ...{ id: `duck-pond-${String(index)}`, round: true, edge: 'brick', level, current: 0 },
  };
});
