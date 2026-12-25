import { onLand } from '../countryside/onLand';
import { BAY } from '../countryside/seaLayout';
import { FIELD_PATH, SOUTH } from '../countryside/southLayout';
import { addFieldHut } from '../kit/fieldHut';
import { addScarecrow } from '../kit/fieldProps';
import { addBananaPlant } from '../kit/banana';
import { addTree } from '../kit/plants';
import { addReeds } from '../kit/riverside';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { seal } from './barriers';
import { addHarvest } from './harvest';
import { DITCH, FACING, MARKET_SOUTH, ROAD } from './layout';

/** On the bund along the ditch. */
const BUND = DITCH.south + 0.35;
const MIDDLE = (MARKET_SOUTH.minX + MARKET_SOUTH.maxX) / 2;

/** The paddies south of the road, from the river to the market: what stands in them. */
export function buildSouthWest(world: WorldBuilder): void {
  // The canal is as far as anybody gets, all along the south.
  const [west, east] = [SOUTH.west - 1, SOUTH.east + 1];
  const south = { z: SOUTH.south + 0.4, sizeZ: 0.4 };
  seal(world, { x: (west + east) / 2, sizeX: east - west, ...south }, -1);
  // Behind the beach the salt pans go on across the canal.
  const behind = BAY.south - south.z;
  seal(world, { x: east - 0.6, z: south.z + behind / 2, sizeX: 0.4, sizeZ: behind }, -1);
  const at = placer(world);
  at(-9.5, 26.6, (spot) => {
    addScarecrow(world, { ...spot, yaw: 0.25 });
  });
  at(-38, 21, (spot) => {
    addScarecrow(world, { ...spot, yaw: 1.4 });
  });
  at(FIELD_PATH.x + 3.6, 30.2, (spot) => {
    addFieldHut(world, { ...spot, yaw: FACING.west });
  });
  for (const x of [-15.5, 17.8, -62.4, 34])
    at(x, BUND, (spot) => {
      addBananaPlant(world, { ...spot, yaw: x, scale: 1.6, solid: true });
    });
  at(-45, BUND + 0.2, (spot) => {
    addTree(world, { ...spot, scale: 1.4, solid: true });
  });
  addHarvest(world, ({ front, minZ }) => minZ > ROAD.south && front < MIDDLE);
  for (let x = -74; x < 40; x += 9.5)
    addReeds(world, { x, z: SOUTH.south + 1.4 + (Math.abs(x) % 2) * 0.4, count: 6, spread: 0.7 });
}

/** And those from the market to the last canal, which one can wade to the dune by the sea. */
export function buildSouthEast(world: WorldBuilder): void {
  const at = placer(world);
  at(112, 25.4, (spot) => {
    addScarecrow(world, { ...spot, yaw: 2.2 });
  });
  at(170, 24, (spot) => {
    addScarecrow(world, { ...spot, yaw: 0.8 });
  });
  for (const x of [90.4, 118, 186])
    at(x, BUND, (spot) => {
      addBananaPlant(world, { ...spot, yaw: x, scale: 1.6, solid: true });
    });
  addHarvest(world, ({ front, minZ }) => minZ > ROAD.south && front > MIDDLE);
  for (let x = 92; x < 188; x += 11)
    addReeds(world, { x, z: SOUTH.south + 1.4 + (x % 2) * 0.4, count: 6, spread: 0.7 });
}

function placer(world: WorldBuilder) {
  return (x: number, z: number, build: (origin: Offset) => void): void => {
    onLand(world, { x, z }, () => {
      build({ x, z });
    });
  };
}
