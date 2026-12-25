import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { addCasuarina } from '../kit/casuarina';
import { addCoconutPalm } from '../kit/coconutPalm';
import { addFieldHut } from '../kit/fieldHut';
import {
  addMillStand,
  addSaltHeap,
  addSaltRidge,
  addSaltShed,
  addSaltStore,
} from '../kit/saltWorks';
import { addParasol, addStoolTable } from '../kit/streetLife';
import { addMelonHeap, addMelonRow, addMelonSlices } from '../kit/watermelon';
import { FACING } from '../neighborhood/layout';
import type { WorldBuilder } from '../WorldBuilder';
import type { MillPlace } from '../salt/SaltMills';
import {
  FAR_SALT,
  MELON_HUT,
  MELON_ROWS,
  MELON_STAND,
  NO_RICE,
  panAt,
  SALT,
  SALT_BUND,
  SALT_PANS,
  SALT_WAY,
  SALT_YARD,
  WINDBREAK,
  type SaltPan,
} from './coastFields';
import { onLand } from './onLand';

const HEAP_SEED = 6400;

/** On the crossing of two bunds, at the south-western corner of a pan. */
const cornerOf = ({ minX, maxZ }: SaltPan): { x: number; z: number } => ({ x: minX, z: maxZ });

/** The windmills stand where bunds cross and look out for the wind from the sea. */
export const SALT_MILLS: readonly MillPlace[] = [
  { ...cornerOf(panAt('west', 1, 1)), yaw: FACING.east + 0.2 },
  { ...cornerOf(panAt('east', 3, 0)), yaw: FACING.east - 0.15 },
  { ...cornerOf(panAt('east', 3, 3)), yaw: FACING.east + 0.1 },
];

/** Whoever rakes stands here, and draws the salt into a ridge in front of their feet. */
export const RAKERS = [
  { pan: panAt('west', 2, 1), yaw: FACING.south },
  { pan: panAt('east', 1, 1), yaw: FACING.north },
  { pan: panAt('east', 2, 2), yaw: FACING.south },
].map(({ pan, yaw }) => ({
  x: (pan.minX + pan.maxX) / 2 - 0.9,
  z: (pan.minZ + pan.maxZ) / 2 + (yaw === FACING.north ? 1.1 : -1.1),
  yaw,
  pan,
}));

/** The pans that one walks among: their bunds, what has been raked together, and the yard. */
export function buildSalt(world: WorldBuilder): void {
  const { height, width } = SALT_BUND;
  for (const { minX, maxX, minZ, maxZ } of SALT_PANS)
    // Each pan has the bunds to its north and west; the last ones run along the edge.
    world.place({ x: (minX + maxX) / 2, z: (minZ + maxZ) / 2 }, (prop) => {
      const [wide, deep] = [maxX - minX, maxZ - minZ];
      prop.solidBox(wide, height, width * 0.7, { z: -deep / 2 });
      prop.solidBox(width * 0.7, height, deep, { x: -wide / 2 });
      if (maxX > SALT.maxX - 0.1) prop.solidBox(width * 0.7, height, deep, { x: wide / 2 });
      if (maxZ > SALT.maxZ - 0.1) prop.solidBox(wide, height, width * 0.7, { z: deep / 2 });
    });

  const random = createRandom(HEAP_SEED);
  for (const pan of SALT_PANS) if (pan.stage === 'ripe') heapUp(world, pan, random);
  for (const { x, z, yaw } of RAKERS)
    addSaltRidge(world, { x, z: z - Math.cos(yaw) * 1.25, length: 2.4 });
  for (const place of SALT_MILLS) addMillStand(world, place);

  // The yard: the shed, the pile under its mats, and what has just been tipped out.
  const { minX, maxX, minZ, maxZ } = SALT_YARD;
  const middle = (minX + maxX) / 2;
  addSaltShed(world, { x: middle + 0.4, z: maxZ - 2.4, yaw: FACING.north });
  addSaltStore(world, { x: middle + 0.5, z: minZ + 2.2 });
  for (const [dx, z, size] of [
    [-1.9, minZ + 5.2, 0.78],
    [0.1, minZ + 5.5, 0.9],
    [2.2, minZ + 5.1, 0.72],
  ] as const)
    addSaltHeap(world, { x: middle + dx, z, size });

  // Along both sides of the way it waits to be carried to the yard.
  for (let z = SALT.minZ + 2.3; z < minZ - 1; z += 3.1)
    for (const side of [-1, 1])
      addSaltHeap(world, {
        x: SALT_WAY.x + side * 2.15,
        z: z + (random() - 0.5) * 0.7,
        size: 0.42 + random() * 0.14,
      });
  // Palms on the last bund, where the rice begins.
  for (const [index, z] of [13.6, 19.4, 26, 33.4].entries())
    onLand(world, { x: NO_RICE.south + 0.2, z }, () => {
      addCoconutPalm(world, {
        x: NO_RICE.south + 0.2,
        z,
        yaw: FACING.west + index,
        height: 6.6 + (index % 3) * 0.7,
        lean: 1.4,
      });
    });
}

/** Two or three rows of cones, raked together within the last days. */
function heapUp(world: WorldBuilder, pan: SaltPan, random: () => number): void {
  const [x, z] = [(pan.minX + pan.maxX) / 2, (pan.minZ + pan.maxZ) / 2];
  const worked = RAKERS.some((raker) => raker.pan === pan);
  const spots = worked
    ? [
        [1.9, -1.3],
        [1.9, 0.2],
        [1.9, 1.6],
      ]
    : [-1.75, 0, 1.75].flatMap((dx) => [
        [dx, -1.05],
        [dx, 1.05],
      ]);
  for (const [dx = 0, dz = 0] of spots) {
    if (!worked && random() < 0.12) continue;
    addSaltHeap(world, {
      x: x + dx + (random() - 0.5) * 0.3,
      z: z + dz + (random() - 0.5) * 0.3,
      size: 0.52 + random() * 0.18,
    });
  }
}

/** Cones on the pans beyond the canal, which nobody gets to. */
export function buildFarSalt(world: WorldBuilder): void {
  const random = createRandom(HEAP_SEED + 1);
  for (const { stage, minX, maxX, minZ, maxZ } of FAR_SALT) {
    if (stage !== 'ripe') continue;
    for (const [across, along] of [
      [0.27, 0.3],
      [0.73, 0.3],
      [0.27, 0.7],
      [0.73, 0.7],
      [0.5, 0.5],
    ] as const) {
      if (random() < 0.15) continue;
      addSaltHeap(world, {
        x: minX + (maxX - minX) * across + (random() - 0.5) * 0.5,
        z: minZ + (maxZ - minZ) * along + (random() - 0.5) * 0.5,
        size: 0.62 + random() * 0.2,
        solid: false,
        sides: 7,
      });
    }
  }
}

/** Watermelons on sand between the lake and the road, with a hut to watch them from. */
export function buildMelons(world: WorldBuilder): void {
  const { first, pitch, count, from, to } = MELON_ROWS;
  for (let row = 0; row < count; row += 1)
    addMelonRow(world, {
      x: (from + to) / 2,
      z: first + row * pitch,
      length: to - from,
      seed: 4720 + row,
    });
  addFieldHut(world, { ...MELON_HUT, yaw: FACING.south });
  addMelonHeap(world, { x: MELON_HUT.x - 0.6, z: MELON_HUT.z + 4.2 });
  // By the road they are sold: a table in the shade, and one cut open to be tasted.
  const { x, z } = MELON_STAND;
  world.place({ x, z }, (prop) => {
    addParasol(prop, PALETTE.plasticRed, { x: 0.4, z: 0.4 });
    prop.box(PALETTE.wood, 1.5, 0.06, 0.7, { y: 0.56 });
    for (const [dx, dz] of [
      [-0.65, -0.27],
      [0.65, -0.27],
      [-0.65, 0.27],
      [0.65, 0.27],
    ] as const)
      prop.box(PALETTE.woodDark, 0.06, 0.56, 0.06, { x: dx, z: dz });
    prop.solidBox(1.5, 0.62, 0.7);
    addMelonSlices(prop, [-0.42, 0.62, 0]);
    addMelonSlices(prop, [0.08, 0.62, 0.12]);
  });
  addMelonHeap(world, { x: x - 1.9, z: z - 0.1 });
  addStoolTable(world, { x: x - 1.2, z: z - 2.6, color: PALETTE.plasticBlue });
}

/** Rừng phi lao: young casuarinas in rows, which keep wind and sand off the fields. */
export function buildWindbreak(world: WorldBuilder): void {
  const random = createRandom(HEAP_SEED + 2);
  const { minX, maxX, minZ, maxZ } = WINDBREAK;
  for (const [row, share] of [0.24, 0.78].entries())
    for (let z = minZ + 2 + row * 1.8; z < maxZ - 3; z += 3.7) {
      const spot = {
        x: minX + (maxX - minX) * share + (random() - 0.5) * 0.9,
        z: z + (random() - 0.5) * 0.9,
      };
      onLand(world, spot, () => {
        addCasuarina(world, { ...spot, height: 5.6 + random() * 1.8, solid: true });
      });
    }
}
