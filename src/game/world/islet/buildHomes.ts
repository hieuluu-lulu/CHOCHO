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
import { addCountryHouse } from '../kit/countryHouse';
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

interface Home {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly width: number;
  readonly wall: string;
  readonly roof?: string;
  readonly annex?: 'left' | 'right';
}

const { north, south, east } = FACING;
const WEATHERED = '#C99A8A';
/** The houses in the north of the island: two rows along the lane, and two west of the feast. */
const NORTH_HOMES: readonly Home[] = [
  { x: -232, z: -45, yaw: south, width: 8.6, wall: '#BFD8C2', annex: 'right' },
  { x: -219, z: -45.4, yaw: south, width: 9, wall: '#F1CE77', roof: WEATHERED },
  { x: -205.6, z: -45, yaw: south, width: 8.4, wall: '#E7B8A5', annex: 'left' },
  { x: -192.4, z: -45.4, yaw: south, width: 9, wall: '#B7D3DE' },
  { x: -179.4, z: -45, yaw: south, width: 8, wall: '#F7E7C4', roof: WEATHERED },
  { x: -219.6, z: -60.4, yaw: south, width: 8.6, wall: '#F7E7C4', annex: 'left' },
  { x: -204.4, z: -61, yaw: south, width: 9, wall: '#BFD8C2', roof: WEATHERED },
  { x: -189.4, z: -60.2, yaw: south, width: 8.4, wall: '#F1CE77' },
  { x: -226, z: -27.6, yaw: north, width: 9, wall: '#E7B8A5', annex: 'right' },
  { x: -226, z: -14, yaw: east, width: 8.4, wall: '#B7D3DE', roof: WEATHERED },
];
/** And those along the lane in the south. */
const SOUTH_HOMES: readonly Home[] = [
  { x: -230, z: 30.6, yaw: north, width: 8.4, wall: '#F1CE77', annex: 'left' },
  { x: -217, z: 30.2, yaw: north, width: 8.8, wall: '#BFD8C2', roof: WEATHERED },
  { x: -203.6, z: 30.6, yaw: north, width: 8.4, wall: '#E7B8A5' },
  { x: -219.4, z: 43, yaw: north, width: 8.4, wall: '#B7D3DE', annex: 'right' },
  { x: -205.4, z: 44, yaw: north, width: 8.6, wall: '#F7E7C4' },
];

/** The lanes in the north with their gardens, and the open grass where kites are flown. */
export function buildNorthHomes(world: WorldBuilder): void {
  world.within({ y: ISLET.height }, () => {
    for (const home of NORTH_HOMES) addCountryHouse(world, home);
    // Hedges between the gardens along the lane, each open in front of its house.
    const front = NORTH_LANE.minZ - 0.6;
    for (const [from, to] of [
      [-239, -234.6],
      [-229.4, -221.4],
      [-216.6, -208],
      [-203.2, -194.8],
      [-190, -181.8],
      [-177, -172.6],
    ] as const)
      addFence(world, 'hedge', from, front, to, front);
    for (const x of [-225.6, -212.2, -199, -185.8])
      addFence(world, 'hedge', x, front - HEDGE / 2, x, -49.6);
    scatter(world, {
      arecas: [
        [-238, -47.4, 7],
        [-237, -50, 6.4],
        [-212.6, -52.6, 7.4],
        [-198.6, -53.4, 6.8],
        [-184.8, -53, 7.6],
        [-173.4, -47.4, 6.6],
        [-227.2, -63, 7],
        [-182.4, -64.4, 6.4],
        [-234.8, -20, 7.2],
        [-235, -22.6, 6.4],
      ],
      bananas: [
        [-226.6, -52, 1.7],
        [-211.6, -65, 1.6],
        [-197, -66.4, 1.7],
        [-172.4, -52.4, 1.6],
        [-240.4, -42.4, 1.7],
        [-235.6, -9.6, 1.6],
        [-217.4, -20.4, 1.5],
      ],
      jars: [
        [-226.6, -41],
        [-200.2, -41],
        [-187, -41.2],
        [-214, -57],
        [-231.8, -31.4],
      ],
    });
    addHaystack(world, { x: -212, z: -61.4, scale: 0.95 });
    addHaystack(world, { x: -181.6, z: -57, scale: 0.85 });
    addDryingTray(world, { x: -222.6, z: -40.4, load: 'chili' });
    addDryingTray(world, { x: -195.6, z: -40.6, load: 'rice' });
    addDryingTray(world, { x: -218.6, z: -55.4, load: 'rice' });
    addShed(world, { x: -240.4, z: -30, yaw: east });
    for (const [x, z] of [
      [-214, -71.4],
      [-206, -72],
      [-198, -71],
      [-232, -58.6],
      [-177, -54.6],
    ] as const)
      addBambooClump(world, { x, z, yaw: x });

    // The open grass in the north-east, with the stand of kites.
    addKiteStand(world, { ...KITE_STAND, yaw: south });
    addTree(world, { x: -161, z: -17, scale: 1.9, solid: true });
    addTree(world, { x: -173.6, z: -30.6, scale: 1.8, solid: true });
    addStoneBench(world, { x: -163, z: -15.4, yaw: FACING.west });
    addStoneBench(world, { x: -171.4, z: -29, yaw: east });
  });
}

/** The lane in the south, the gardens behind the shops, and the orchard with its hut. */
export function buildSouthHomes(world: WorldBuilder): void {
  world.within({ y: ISLET.height }, () => {
    for (const home of SOUTH_HOMES) addCountryHouse(world, home);
    const front = SOUTH_LANE.maxZ + 0.6;
    for (const [from, to] of [
      [-237, -232.6],
      [-227.4, -219.4],
      [-214.6, -206],
      [-201.2, -197.4],
    ] as const)
      addFence(world, 'hedge', from, front, to, front);
    for (const x of [-223.6, -210.4]) addFence(world, 'hedge', x, front + HEDGE / 2, x, 35.4);
    addOrchard(world);
    addFieldHut(world, { ...ISLET_HUT, yaw: north });
    addHaystack(world, { x: -196.4, z: 28.4, scale: 0.9 });
    addDryingTray(world, { x: -184.4, z: 27.4, load: 'chili' });
    scatter(world, {
      arecas: [
        [-212, 38.6, 7.2],
        [-225.6, 38, 6.6],
        [-236.6, 34.6, 7],
        [-198.4, 48.6, 6.8],
        [-168.6, 25.6, 7.4],
      ],
      bananas: [
        [-227.6, 45.4, 1.7],
        [-212.4, 47.8, 1.6],
        [-198, 38, 1.7],
        [-207.6, 18.4, 1.4],
        [-189, 18.5, 1.4],
        [-226.4, 18.6, 1.5],
      ],
      jars: [
        [-201.8, 17.9],
        [-194.4, 17.9],
        [-185.2, 17.9],
        [-220.4, 17.9],
        [-232.4, 17.9],
      ],
    });
    addTree(world, { x: -234.8, z: 45, scale: 1.7, solid: true });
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
  world.place({ x: -186, z: 26.4 }, (prop) => {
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
