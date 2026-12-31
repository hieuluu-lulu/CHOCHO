import { addBambooBed } from '../kit/bambooBed';
import { addBananaPlant } from '../kit/banana';
import { addClayJar } from '../kit/farmyard';
import { addScarecrow } from '../kit/fieldProps';
import { addGardenBed } from '../kit/gardenBed';
import { addHarvestBasket } from '../kit/gardenTools';
import { addArecaPalm } from '../kit/palms';
import { addArbour } from '../kit/trellis';
import type { WorldBuilder } from '../WorldBuilder';
import { ARBOUR, GARDEN_BEDS, rowAt, type GardenBed, type GardenSide } from './gardenLayout';

/** What stands taller than a knee, and throws a shadow that is missed when it is not there. */
const isTall = ({ crop }: GardenBed): boolean => crop === 'tomato';

function layBed(world: WorldBuilder, { minX, maxX, z, crop, row, side }: GardenBed): void {
  addGardenBed(world, {
    x: (minX + maxX) / 2,
    z,
    length: maxX - minX,
    crop,
    seed: 4100 + row * 2 + (side === 'west' ? 1 : 0),
  });
}

/** The beds on one side of the way with everything that grows low on them. */
export function buildGardenBeds(world: WorldBuilder, side: GardenSide): void {
  for (const bed of GARDEN_BEDS) if (bed.side === side && !isTall(bed)) layBed(world, bed);
}

/** Tomatoes on their stakes, the roof of gourds, and what the gardeners have left standing. */
export function buildGardenFrames(world: WorldBuilder): void {
  for (const bed of GARDEN_BEDS) if (isTall(bed)) layBed(world, bed);
  addArbour(world, { ...ARBOUR, seed: 4200 });
  // A day bed in its shade, for when the sun is high.
  addBambooBed(world, { x: ARBOUR.x - 0.9, z: ARBOUR.z - 0.2 });
  // Jars of water beside the way, and baskets that wait to be carried to the market.
  const beside = (side: GardenSide, row: number): number => {
    const bed = GARDEN_BEDS.find((each) => each.side === side && each.row === row);
    if (!bed) throw new Error(`No bed ${String(row)} in the ${side} of the garden`);
    return side === 'west' ? bed.maxX : bed.minX;
  };
  addClayJar(world, { x: beside('west', 3) - 0.1, z: rowAt(2.5), lid: false });
  addClayJar(world, { x: beside('east', 6) + 0.1, z: rowAt(5.5), lid: false });
  addHarvestBasket(world, {
    x: beside('east', 22) + 0.1,
    z: rowAt(21.5),
    load: 'cabbage',
    seed: 3,
  });
  addHarvestBasket(world, { x: beside('east', 9) + 0.1, z: rowAt(8.5), load: 'tomato', seed: 4 });
  addHarvestBasket(world, {
    x: beside('east', 20) + 0.1,
    z: rowAt(19.5),
    load: 'pumpkin',
    seed: 5,
  });
  addScarecrow(world, { x: -38.6, z: rowAt(4.5), yaw: 2.2 });
  addScarecrow(world, { x: -26, z: rowAt(22.5), yaw: 0.7 });
  // In its corners, where they take the sun from nobody.
  addBananaPlant(world, { x: -40.2, z: -39.6, yaw: 0.8, scale: 1.7, solid: true });
  addBananaPlant(world, { x: -39.4, z: -41.6, yaw: 2.9, scale: 1.5, solid: true });
  addArecaPalm(world, { x: -25, z: -28.2, height: 7 });
  addArecaPalm(world, { x: -24.9, z: -32.4, yaw: 2, height: 6.2 });
}
