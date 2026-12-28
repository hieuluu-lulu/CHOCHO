import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import {
  insideIslet,
  ISLET,
  ISLET_HUT,
  KITE_STAND,
  NORTH_LANE,
  ORCHARD,
  SOUTH_LANE,
} from '../countryside/isletLayout';
import { addBambooClump } from '../kit/bamboo';
import { addCountryHouse, type CountryHouseOptions } from '../kit/countryHouse';
import { addClayJar, addDryingTray, addHaystack } from '../kit/farmyard';
import { addFieldHut } from '../kit/fieldHut';
import { addKiteStand } from '../kit/kiteStand';
import { addMangoTree } from '../kit/mangoTree';
import { addArecaPalm } from '../kit/palms';
import { addBananaPlant } from '../kit/banana';
import { addTree } from '../kit/plants';
import { addStoneBench } from '../kit/props';
import { addShed } from '../kit/sheds';
import { addFence } from '../neighborhood/compounds';
import { FACING, HEDGE } from '../neighborhood/layout';
import type { WorldBuilder } from '../WorldBuilder';

/** Fixes how the trees of the orchard stand. */
const ORCHARD_SEED = 88;
const ORCHARD_PITCH = 5.8;
const ON_TOP = ISLET.run + 0.6;

type Home = Omit<CountryHouseOptions, 'depth' | 'open' | 'solid'> &
  Required<Pick<CountryHouseOptions, 'x' | 'z' | 'yaw' | 'model'>>;

const { north, south, east } = FACING;
const WEATHERED = '#C99A8A';
const [MINT, YELLOW, PINK, BLUE, CREAM] = ['#BFD8C2', '#F1CE77', '#E7B8A5', '#B7D3DE', '#F7E7C4'];
/** The houses in the north of the island: two rows along the lane, and two west of the feast. */
const NORTH_HOMES: readonly Home[] = [
  { x: -262, z: -45, yaw: south, width: 8.6, model: 'gian', wall: MINT, annex: 'right' },
  { x: -249, z: -45.4, yaw: south, width: 9, model: 'lau', wall: YELLOW, roof: WEATHERED },
  {
    ...{ x: -235.6, z: -45, yaw: south, width: 8.4 },
    ...{ model: 'bang', wall: PINK, paint: 'turquoise', annex: 'left' },
  },
  { x: -222.4, z: -45.4, yaw: south, width: 9, model: 'chu-l', wall: BLUE, paint: 'brown' },
  { x: -209.4, z: -45, yaw: south, width: 8, model: 'la', wall: CREAM },
  { x: -249.6, z: -60.4, yaw: south, width: 8.6, model: 'ruong', wall: CREAM, annex: 'left' },
  {
    ...{ x: -234.4, z: -61, yaw: south, width: 9 },
    ...{ model: 'gian', wall: MINT, roof: WEATHERED, paint: 'brown' },
  },
  {
    ...{ x: -219.4, z: -60.2, yaw: south, width: 8.4 },
    ...{ model: 'bang', side: -1, wall: YELLOW, paint: 'green' },
  },
  {
    ...{ x: -256, z: -27.6, yaw: north, width: 9 },
    ...{ model: 'chu-l', side: -1, wall: PINK, annex: 'right' },
  },
  {
    ...{ x: -256, z: -14, yaw: east, width: 8.4 },
    ...{ model: 'gian', wall: BLUE, roof: WEATHERED, paint: 'blue' },
  },
];
/** And those along the lane in the south. */
const SOUTH_HOMES: readonly Home[] = [
  { x: -260, z: 30.6, yaw: north, width: 8.4, model: 'ruong', wall: YELLOW, annex: 'left' },
  {
    ...{ x: -247, z: 30.2, yaw: north, width: 8.8 },
    ...{ model: 'chu-l', wall: MINT, roof: WEATHERED, paint: 'red' },
  },
  { x: -233.6, z: 30.6, yaw: north, width: 8.4, model: 'lau', side: -1, wall: PINK },
  { x: -249.4, z: 43, yaw: north, width: 8.4, model: 'bang', wall: BLUE, annex: 'right' },
  { x: -235.4, z: 44, yaw: north, width: 8.6, model: 'gian', wall: CREAM, paint: 'red' },
];

export const ISLET_HOMES: readonly Home[] = [...NORTH_HOMES, ...SOUTH_HOMES];

/** The lanes in the north with their gardens, and the open grass where kites are flown. */
export function buildNorthHomes(world: WorldBuilder): void {
  world.within({ y: ISLET.height }, () => {
    for (const home of NORTH_HOMES) addCountryHouse(world, home);
    // Hedges between the gardens along the lane, each open in front of its house.
    const front = NORTH_LANE.minZ - 0.6;
    for (const [from, to] of [
      [-269, -264.6],
      [-259.4, -251.4],
      [-246.6, -238],
      [-233.2, -224.8],
      [-220, -211.8],
      [-207, -202.6],
    ] as const)
      addFence(world, 'hedge', from, front, to, front);
    for (const x of [-255.6, -242.2, -229, -215.8])
      addFence(world, 'hedge', x, front - HEDGE / 2, x, -49.6);
    scatter(world, {
      arecas: [
        [-268, -47.4, 7],
        [-267, -50, 6.4],
        [-242.6, -52.6, 7.4],
        [-228.6, -53.4, 6.8],
        [-214.8, -53, 7.6],
        [-203.4, -47.4, 6.6],
        [-257.2, -63, 7],
        [-212.4, -64.4, 6.4],
        [-264.8, -20, 7.2],
        [-265, -22.6, 6.4],
      ],
      bananas: [
        [-256.6, -52, 1.7],
        [-241.6, -65, 1.6],
        [-227, -66.4, 1.7],
        [-202.4, -52.4, 1.6],
        [-270.4, -42.4, 1.7],
        [-265.6, -9.6, 1.6],
        [-247.4, -20.4, 1.5],
      ],
      jars: [
        [-256.6, -41],
        [-230.2, -41],
        [-217, -41.2],
        [-244, -57],
        [-261.8, -31.4],
      ],
    });
    addHaystack(world, { x: -242, z: -61.4, scale: 0.95 });
    addHaystack(world, { x: -211.6, z: -57, scale: 0.85 });
    addDryingTray(world, { x: -252.6, z: -40.4, load: 'chili' });
    addDryingTray(world, { x: -225.6, z: -40.6, load: 'rice' });
    addDryingTray(world, { x: -248.6, z: -55.4, load: 'rice' });
    addShed(world, { x: -270.4, z: -30, yaw: east });
    for (const [x, z] of [
      [-244, -71.4],
      [-236, -72],
      [-228, -71],
      [-262, -58.6],
      [-207, -54.6],
    ] as const)
      addBambooClump(world, { x, z, yaw: x });

    // The open grass in the north-east, with the stand of kites.
    addKiteStand(world, { ...KITE_STAND, yaw: south });
    addTree(world, { x: -191, z: -17, scale: 1.9, solid: true });
    addTree(world, { x: -203.6, z: -30.6, scale: 1.8, solid: true });
    addStoneBench(world, { x: -193, z: -15.4, yaw: FACING.west });
    addStoneBench(world, { x: -201.4, z: -29, yaw: east });
  });
}

/** The lane in the south, the gardens behind the shops, and the orchard with its hut. */
export function buildSouthHomes(world: WorldBuilder): void {
  world.within({ y: ISLET.height }, () => {
    for (const home of SOUTH_HOMES) addCountryHouse(world, home);
    const front = SOUTH_LANE.maxZ + 0.6;
    for (const [from, to] of [
      [-267, -262.6],
      [-257.4, -249.4],
      [-244.6, -236],
      [-231.2, -227.4],
    ] as const)
      addFence(world, 'hedge', from, front, to, front);
    for (const x of [-253.6, -240.4]) addFence(world, 'hedge', x, front + HEDGE / 2, x, 35.4);
    addOrchard(world);
    addFieldHut(world, { ...ISLET_HUT, yaw: north });
    addHaystack(world, { x: -226.4, z: 28.4, scale: 0.9 });
    addDryingTray(world, { x: -214.4, z: 27.4, load: 'chili' });
    scatter(world, {
      arecas: [
        [-242, 38.6, 7.2],
        [-255.6, 38, 6.6],
        [-266.6, 34.6, 7],
        [-228.4, 48.6, 6.8],
        [-198.6, 25.6, 7.4],
      ],
      bananas: [
        [-257.6, 45.4, 1.7],
        [-242.4, 47.8, 1.6],
        [-228, 38, 1.7],
        [-237.6, 18.4, 1.4],
        [-219, 18.5, 1.4],
        [-256.4, 18.6, 1.5],
      ],
      jars: [
        [-231.8, 17.9],
        [-224.4, 17.9],
        [-215.2, 17.9],
        [-250.4, 17.9],
        [-262.4, 17.9],
      ],
    });
    addTree(world, { x: -264.8, z: 45, scale: 1.7, solid: true });
  });
}

interface Greenery {
  readonly arecas: readonly (readonly [x: number, z: number, height: number])[];
  readonly bananas: readonly (readonly [x: number, z: number, scale: number])[];
  readonly jars: readonly (readonly [x: number, z: number])[];
}

function scatter(world: WorldBuilder, { arecas, bananas, jars }: Greenery): void {
  for (const [x, z, height] of arecas) addArecaPalm(world, { x, z, yaw: x, height });
  for (const [x, z, scale] of bananas)
    addBananaPlant(world, { x, z, yaw: x + z, scale, solid: true });
  jars.forEach(([x, z], index) => {
    addClayJar(world, { x, z, lid: index % 2 === 0 });
  });
}

/** Rows of mango trees, none of them quite in line, and a fence of flowers towards the lane. */
function addOrchard(world: WorldBuilder): void {
  const random = createRandom(ORCHARD_SEED);
  for (let x = ORCHARD.minX; x <= ORCHARD.maxX; x += ORCHARD_PITCH) {
    for (let z = ORCHARD.minZ + 4; z <= ORCHARD.maxZ; z += ORCHARD_PITCH) {
      const spot = { x: x + (random() - 0.5) * 1.6, z: z + (random() - 0.5) * 1.6 };
      const [scale, yaw] = [1.6 + random() * 0.3, random() * Math.PI * 2];
      // Clear of the way round the island, which cuts the corner off the orchard.
      if (insideIslet(spot.x, spot.z) < ON_TOP + 5) continue;
      addMangoTree(world, { ...spot, yaw, scale });
    }
  }
  world.place({ x: -216, z: 26.4 }, (prop) => {
    prop.box(PALETTE.wood, 1.2, 0.34, 0.6, {}, 'wood');
    for (let mango = 0; mango < 7; mango += 1)
      prop.cylinder(PALETTE.mango, 0.1, 0.12, {
        x: (mango - 3) * 0.15,
        y: 0.32,
        z: (mango % 2) * 0.2 - 0.1,
        topRadius: 0.05,
        sides: 6,
      });
    prop.solidBox(1.2, 0.46, 0.6);
  });
}
