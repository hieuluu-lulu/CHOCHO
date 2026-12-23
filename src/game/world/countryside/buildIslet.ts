import { createRandom } from '../../../utils/createRandom';
import { addBambooClump } from '../kit/bamboo';
import { addDryingTray, addHaystack, addClayJar } from '../kit/farmyard';
import { addFieldHut } from '../kit/fieldHut';
import { addKiteStand } from '../kit/kiteStand';
import { addMangoTree } from '../kit/mangoTree';
import { addArecaPalm } from '../kit/palms';
import { addBananaPlant, addTree } from '../kit/plants';
import { addStoneBench } from '../kit/props';
import { addBoat, addFishRack, addJetty, addReeds } from '../kit/riverside';
import { addShed } from '../kit/sheds';
import { addSignpost } from '../kit/signs';
import { FACING } from '../neighborhood/layout';
import type { WorldBuilder } from '../WorldBuilder';
import { COUNTRY_LANDSCAPE } from './fields';
import {
  insideIslet,
  ISLET,
  ISLET_HUT,
  ISLET_LANDING,
  ISLET_SHALLOWS,
  KITE_STAND,
  ORCHARD,
} from './isletLayout';
import { onLand } from './onLand';

/** Fixes how the trees of the orchard stand. */
const ORCHARD_SEED = 88;
const ORCHARD_PITCH = 6.4;
/** The shallows are closed by so many straight pieces, thick enough to hold a runner. */
const PIECES = 40;
const BARRIER = { height: 12, thickness: 0.5 } as const;
const ON_TOP = ISLET.run + 0.6;

/** The islet: its landing, the orchard, the hut of whoever minds it, and a stand of kites. */
export function buildIslet(world: WorldBuilder): void {
  closeShallows(world);
  addLanding(world);
  addOrchard(world);
  addHomestead(world);
  addShore(world);
}

/** Where the shallows end the river is too deep: a ring that only the landing leads through. */
function closeShallows(world: WorldBuilder): void {
  const [reachX, reachZ] = [ISLET.halfX + ISLET_SHALLOWS, ISLET.halfZ + ISLET_SHALLOWS];
  const half = ISLET_LANDING.width / 2;
  const from = Math.asin((ISLET_LANDING.z + half - ISLET.z) / reachZ);
  const to = Math.asin((ISLET_LANDING.z - half - ISLET.z) / reachZ) + Math.PI * 2;
  for (let piece = 0; piece < PIECES; piece += 1) {
    const [a, b] = [piece, piece + 1].map((at) => from + ((to - from) * at) / PIECES) as [
      number,
      number,
    ];
    const [x1, z1] = [ISLET.x + Math.cos(a) * reachX, ISLET.z + Math.sin(a) * reachZ];
    const [x2, z2] = [ISLET.x + Math.cos(b) * reachX, ISLET.z + Math.sin(b) * reachZ];
    const length = Math.hypot(x2 - x1, z2 - z1);
    const yaw = Math.atan2(-(z2 - z1), x2 - x1);
    world.place({ x: (x1 + x2) / 2, z: (z1 + z2) / 2, yaw }, (prop) => {
      prop.barrierBox(length + 0.1, BARRIER.height, BARRIER.thickness, { y: -1 });
    });
  }
}

function addLanding(world: WorldBuilder): void {
  onLand(world, ISLET_LANDING, () => {
    addJetty(world, { ...ISLET_LANDING, yaw: FACING.east });
  });
  const sign = { x: -152.4, z: 8 };
  onLand(world, sign, () => {
    addSignpost(world, {
      ...sign,
      yaw: FACING.east,
      arms: [{ text: 'CỒN', towards: 'right' }],
    });
  });
  const bench = { x: -153.4, z: 2.4 };
  onLand(world, bench, () => {
    addStoneBench(world, { ...bench, yaw: FACING.east });
  });
}

/** Rows of mango trees, none of them quite in line. */
function addOrchard(world: WorldBuilder): void {
  const random = createRandom(ORCHARD_SEED);
  for (let x = ORCHARD.minX; x <= ORCHARD.maxX; x += ORCHARD_PITCH) {
    for (let z = ORCHARD.minZ; z <= ORCHARD.maxZ; z += ORCHARD_PITCH) {
      const spot = { x: x + (random() - 0.5) * 1.6, z: z + (random() - 0.5) * 1.6 };
      const [scale, yaw] = [1.6 + random() * 0.3, random() * Math.PI * 2];
      if (insideIslet(spot.x, spot.z) < ON_TOP) continue;
      onLand(world, spot, () => {
        addMangoTree(world, { ...spot, yaw, scale });
      });
    }
  }
}

/** The hut with its door to the way, a shed, and what goes with them; and the kites. */
function addHomestead(world: WorldBuilder): void {
  const at = (x: number, z: number, build: (origin: { x: number; z: number }) => void): void => {
    onLand(world, { x, z }, () => {
      build({ x, z });
    });
  };
  at(ISLET_HUT.x, ISLET_HUT.z, (spot) => {
    addFieldHut(world, { ...spot, yaw: FACING.east });
  });
  at(-183.6, -16.4, (spot) => {
    addShed(world, { ...spot, yaw: FACING.east });
  });
  at(-181.6, -21.6, (spot) => {
    addHaystack(world, { ...spot, scale: 0.9 });
  });
  at(-176.4, -14.4, (spot) => {
    addDryingTray(world, { ...spot, load: 'chili' });
  });
  at(-181.2, -4.6, (spot) => {
    addClayJar(world, spot);
  });
  at(KITE_STAND.x, KITE_STAND.z, (spot) => {
    addKiteStand(world, { ...spot, yaw: FACING.south });
  });
  at(-161.4, -14, (spot) => {
    addTree(world, { ...spot, scale: 1.9, solid: true });
  });
  at(-163.4, -12.4, (spot) => {
    addStoneBench(world, { ...spot, yaw: FACING.west });
  });
}

/** Bamboo at the northern tip, bananas and palms along the edge, reeds in the shallows. */
function addShore(world: WorldBuilder): void {
  const land = COUNTRY_LANDSCAPE;
  for (const [x, z] of [
    [-172, -48.4],
    [-178, -47],
    [-166.4, -46.6],
    [-184.4, -42.6],
  ] as const) {
    onLand(world, { x, z }, () => {
      addBambooClump(world, { x, z, yaw: x });
    });
  }
  for (const [x, z] of [
    [-195.6, -12],
    [-195.4, -16.8],
    [-150.6, -25.6],
    [-151.4, -30],
  ] as const) {
    onLand(world, { x, z }, () => {
      addBananaPlant(world, { x, z, yaw: z, scale: 1.7, solid: true });
    });
  }
  for (const [x, z, height] of [
    [-149.6, -14.6, 7],
    [-149.4, -17.8, 6.2],
    [-195, -1.4, 6.8],
  ] as const) {
    onLand(world, { x, z }, () => {
      addArecaPalm(world, { x, z, yaw: x, height });
    });
  }
  const stands = 30;
  for (let index = 0; index < stands; index += 1) {
    const angle = (index / stands) * Math.PI * 2 + (index % 3) * 0.06;
    const x = ISLET.x + Math.cos(angle) * (ISLET.halfX + 1.2);
    const z = ISLET.z + Math.sin(angle) * (ISLET.halfZ + 1.2);
    // The landing and the shore beside it stay open.
    if (x > ISLET.x && Math.abs(z - ISLET_LANDING.z) < 9) continue;
    addReeds(world, { x, z, count: 6 + (index % 3) * 2, spread: 0.8 });
  }
  addBoat(world, { x: -141.8, y: 0.05, z: -9.6, yaw: 0.2, length: 4 });
  const rack = { x: -150.8, z: -5.6 };
  world.within({ y: land.heightAt(rack.x, rack.z) }, () => {
    addFishRack(world, { ...rack, yaw: FACING.east });
  });
}
