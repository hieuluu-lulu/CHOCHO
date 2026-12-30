import { addBananaPlant } from '../kit/banana';
import { addDogYardGate, DOG_YARD_GATE_POST } from '../kit/dogYardGate';
import {
  addBrickSteps,
  addChoppingBlock,
  addCistern,
  addDogBed,
  addDogBowls,
  addSedgeMat,
  addSpiritScreen,
  addWashingLine,
  addWoodStack,
} from '../kit/dogYardThings';
import { addClayGable } from '../kit/clayGable';
import { addClayJar, addHaystack } from '../kit/farmyard';
import { COUNTRY_HOUSE_VERANDA } from '../kit/countryHouseFrame';
import { addHedgeHole } from '../kit/hedgeHole';
import { addOldFarmhouse } from '../kit/house/oldFarmhouse';
import { addJackfruitTree } from '../kit/jackfruitTree';
import { addOldHedge } from '../kit/oldHedge';
import { addArecaPalm } from '../kit/palms';
import { FACING, run } from '../neighborhood/layout';
import type { WorldBuilder } from '../WorldBuilder';
import {
  DOG_YARD,
  DOG_YARD_BRICKS,
  DOG_YARD_GATE,
  DOG_YARD_HEAP,
  DOG_YARD_HEDGE,
  DOG_YARD_HOLE,
  DOG_YARD_HOUSE,
  HEIST_PLACE,
} from './dogYardLayout';

/** The hedge round the yard, all of it but the gate and the hole. */
function buildHedge(world: WorldBuilder): void {
  const { minX, maxX, minZ, maxZ } = DOG_YARD;
  const { thickness, height } = DOG_YARD_HEDGE;
  const half = thickness / 2;
  const gate = DOG_YARD_GATE.width / 2 + DOG_YARD_GATE_POST;
  const hole = DOG_YARD_HOLE.width / 2;
  const hedge = (x1: number, z1: number, x2: number, z2: number, broken?: 1 | -1): void => {
    addOldHedge(world, { ...run(x1, z1, x2, z2, thickness), height, ...(broken && { broken }) });
  };
  // North and south reach round the corners, the other two stand between them.
  hedge(minX - half, minZ, DOG_YARD_HOLE.x - hole, minZ, 1);
  hedge(DOG_YARD_HOLE.x + hole, minZ, maxX + half, minZ, -1);
  hedge(minX - half, maxZ, maxX + half, maxZ);
  hedge(minX, minZ + half, minX, maxZ - half);
  hedge(maxX, minZ + half, maxX, DOG_YARD_GATE.z - gate);
  hedge(maxX, DOG_YARD_GATE.z + gate, maxX, maxZ - half);
}

/** The house, with its back to the west, and what stands before it. */
function buildHouse(world: WorldBuilder): void {
  const { minX, maxX, minZ, maxZ } = DOG_YARD_HOUSE;
  const depth = maxX - minX - COUNTRY_HOUSE_VERANDA;
  addOldFarmhouse(world, {
    ...{ x: minX + depth / 2, z: (minZ + maxZ) / 2, yaw: FACING.east },
    ...{ width: maxZ - minZ, depth },
  });
  addClayGable(world, { x: minX + depth / 2, z: minZ, width: depth });
  addSpiritScreen(world, { x: -10.2, z: -65.7, yaw: FACING.east, width: 2.4 });
  // The rain runs off the roof into the jars at its corner.
  addClayJar(world, { x: -14, z: -70.5, lid: false });
  addClayJar(world, { x: -15.1, z: -70.6 });
  addDogBowls(world, { x: -12.9, z: -70.5, yaw: 0.5 });
}

/** The corner behind the house, where the dogs keep what they have carried home. */
function buildHoard(world: WorldBuilder): void {
  addSedgeMat(world, { ...DOG_YARD_HEAP, length: 2.1, width: 1.5, yaw: 0.05 });
  addDogBed(world, { ...HEIST_PLACE.dogs.ven, yaw: 0.2 });
  addJackfruitTree(world, { x: -19.3, z: -75.2, yaw: 0.4 });
  // Between the two and the jars there is a way for the largest of the dogs, and only one.
  addHaystack(world, { x: -13.5, z: -74.9, scale: 0.82 });
  addWoodStack(world, { x: -13.9, z: -73, yaw: Math.PI / 2, length: 1.4 });
}

/** The yard itself, along its hedges: the middle is left to the dogs. */
function buildYard(world: WorldBuilder): void {
  addCistern(world, { x: -7.5, z: -75.7, width: 1.7, depth: 1, yaw: FACING.south });
  addWashingLine(world, { x: -9.6, z: -62.7, length: 3.8 });
  addChoppingBlock(world, { x: -13, z: -61.9, yaw: 0.6 });
  // Areca before the house and banana behind it, as the saying has it.
  addArecaPalm(world, { x: -5.95, z: -74, yaw: 0.7, height: 7.4 });
  addArecaPalm(world, { x: -6.2, z: -62.7, yaw: 2.4, height: 6.6 });
  addBananaPlant(world, { x: -21.5, z: -64.4, yaw: 0.8, scale: 1.7, solid: true });
  addBananaPlant(world, { x: -21.55, z: -67.6, yaw: 2.9, scale: 1.5, solid: true });
}

/** The house of ông Cửu and his three dogs, with all that one needs to steal some sandals back. */
export function buildDogYard(world: WorldBuilder): void {
  buildHedge(world);
  addDogYardGate(world, {
    ...{ x: DOG_YARD.maxX, z: DOG_YARD_GATE.z, yaw: FACING.east },
    ...{ width: DOG_YARD_GATE.width, text: 'NHÀ CÓ CHÓ' },
  });
  addHedgeHole(world, {
    ...{ x: DOG_YARD_HOLE.x, z: DOG_YARD.minZ, yaw: FACING.north },
    ...{ width: DOG_YARD_HOLE.width, thickness: DOG_YARD_HEDGE.thickness },
  });
  buildHouse(world);
  buildHoard(world);
  buildYard(world);
  const { lookout } = HEIST_PLACE;
  addBrickSteps(world, {
    ...{ x: lookout.x, z: lookout.z, width: 1.5, deep: 1.1, step: 0.55 },
    heights: [DOG_YARD_BRICKS.height, ...[...DOG_YARD_BRICKS.steps].reverse()],
  });
}
