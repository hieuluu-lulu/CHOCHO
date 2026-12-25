import { createRandom } from '../../../utils/createRandom';
import { addBambooClump } from '../kit/bamboo';
import { addFlotsam, addSeaBindweed } from '../kit/beachThings';
import { addCasuarina } from '../kit/casuarina';
import { addCoconutPalm } from '../kit/coconutPalm';
import { addRock } from '../kit/rocks';
import { SEA_BOAT } from '../kit/seaBoat';
import { seal } from '../neighborhood/barriers';
import { FACING } from '../neighborhood/layout';
import type { WorldBuilder } from '../WorldBuilder';
import { onLand } from './onLand';
import { BAY, COAST, LIGHTHOUSE, SEA_BOATS, SEA_JETTY } from './seaLayout';

const SEA_SEED = 5150;
/** Whoever swims out is stopped by a line cut into pieces about so long. */
const FLOAT_LINE = 6;
/** The rocks of a head go on into the sea so far; the floats take over from there. */
const ROCKS_OUT = 16;

type Spot = readonly [x: number, z: number];
/** The bay from north to south. The road comes to it between the two in the middle. */
export type BeachPart = 'far-north' | 'north' | 'south' | 'far-south';

/** Puts something on the ground where it stands, dune and beach being what they are. */
export const stand = (
  world: WorldBuilder,
  [x, z]: Spot,
  build: (at: { readonly x: number; readonly z: number }) => void,
): void => {
  onLand(world, { x, z }, () => {
    build({ x, z });
  });
};

/**
 * What closes the bay without a fence: heads of rock at either end, and out in the water the line
 * of floats that every bathing beach has, farther out than most people care to swim.
 */
export function buildSeaHeads(world: WorldBuilder): void {
  const random = createRandom(SEA_SEED);
  for (const [end, out] of [
    [BAY.north, -1],
    [BAY.south, 1],
  ] as const) {
    const far = COAST.shoreAt(end) + BAY.swim + 2;
    seal(world, { x: (250 + far) / 2, z: end, sizeX: far - 250, sizeZ: 0.4 }, -1);
    const rocks = COAST.shoreAt(end) + ROCKS_OUT;
    for (let x = 259; x < rocks; x += 3.6 + random() * 1.4) {
      const size = 1.3 + random() * 1.3 + (x > 270 ? 0.5 : 0);
      const z = end + out * (size * 0.8 + 0.3 + random() * 0.8);
      // Those that stand on the bed of the sea are taller, to come out of it as far.
      const deep = x > COAST.shoreAt(end) ? 0.3 : 0;
      stand(world, [x, z], (at) => {
        addRock(world, { ...at, size, tall: 0.62 + deep + random() * 0.4 });
      });
      // Smaller ones have rolled down in front of them.
      if (random() < 0.62)
        stand(world, [x + 1.6 + random(), end - out * (0.5 + random() * 1.4)], (at) => {
          addRock(world, { ...at, size: 0.4 + random() * 0.45, tall: 0.55 });
        });
      // And more behind, down into the sea.
      stand(world, [x + random() * 2, z + out * (2.6 + random() * 2)], (at) => {
        addRock(world, { ...at, size: size * 0.9, tall: 0.8, solid: false });
      });
    }
    // Between the canal and the first rock the bamboo is too thick to get through.
    for (const x of [254, 256.4]) addBambooClump(world, { x, z: end + out * 1.4, scale: 1.05 });
  }
  for (let z: number = BAY.north; z < BAY.south; z += FLOAT_LINE) {
    const middle = z + FLOAT_LINE / 2;
    const [from, to] = [COAST.shoreAt(z), COAST.shoreAt(z + FLOAT_LINE)];
    world.place(
      { x: (from + to) / 2 + BAY.swim, z: middle, yaw: Math.atan2(to - from, FLOAT_LINE) },
      (prop) => prop.barrierBox(0.4, 14, FLOAT_LINE + 0.6, { y: -1 }),
    );
  }
  // One can swim up to the boats at anchor, and round them.
  for (const { x, z, yaw } of SEA_BOATS)
    world.place({ x, z, yaw }, (prop) => {
      prop.solidBox(SEA_BOAT.beam * 2, 3.4, SEA_BOAT.length * 0.94, { y: -1 });
    });
}

/** The casuarinas on the dune beyond the heads, as far as one sees. */
export function buildSeaWood(world: WorldBuilder, part: 'north' | 'south'): void {
  const random = createRandom(SEA_SEED + (part === 'north' ? 1 : 2));
  const [from, to] = part === 'north' ? [BAY.north - 6, -262] : [BAY.south + 6, 214];
  const steps = Math.round(Math.abs(to - from) / 3.1);
  for (let step = 0; step < steps; step += 1) {
    const z = from + ((to - from) * step) / steps;
    stand(world, [257.5 + random() * 15, z + random() * 2], (at) => {
      addCasuarina(world, { ...at, height: 7 + random() * 3.4 });
    });
  }
}

interface DunePlan {
  /** Where casuarinas stand, and how tall. */
  readonly trees: readonly (readonly [...Spot, height: number])[];
  /** Coconut palms on the seaward side: where, how tall, and how far they have gone over. */
  readonly palms: readonly (readonly [...Spot, height: number, lean: number])[];
  readonly bindweed: readonly Spot[];
}

const DUNE: Readonly<Record<BeachPart, DunePlan>> = {
  'far-north': growDune(BAY.north + 5, -79, 3, [LIGHTHOUSE]),
  north: {
    trees: [
      [259.4, -8.6, 8.4],
      [263.4, -21.5, 9.2],
      [258.8, -28, 7.8],
      [264.2, -36, 8.8],
      [260, -45, 9.4],
      [264.6, -52.4, 8],
      [259.2, -60.6, 8.6],
      [263.8, -68.6, 9.6],
    ],
    palms: [
      [270, -12.6, 7.6, 2.6],
      [274.4, -16.4, 6.6, 2.2],
      [268.8, -20.4, 8.2, 2.4],
      [275.2, -29.4, 7.2, 3.2],
      [270.4, -34.6, 6.8, 1.6],
      [274.6, -49, 7.6, 3],
      [269.4, -56, 8.4, 2.2],
      [274, -64.4, 7, 2.6],
    ],
    bindweed: [
      [272.6, -9.6],
      [276.4, -21.6],
      [273, -25],
      [277.4, -34.2],
      [272.4, -42.4],
      [277, -45.6],
      [276.2, -55.4],
      [272, -60.4],
      [277.6, -69],
    ],
  },
  south: {
    trees: [
      [259, 13.6, 8.2],
      [263.4, 21.4, 9],
      [258.6, 28.8, 8.6],
      [263.6, 36, 9.2],
    ],
    palms: [
      [269.6, 12.4, 7.6, 2.2],
      [274.6, 21.4, 6.6, 3],
      [269.4, 25.6, 8, 2.6],
      [275.4, 36.4, 6.8, 2.2],
    ],
    bindweed: [
      [273.4, 9],
      [277.4, 13.2],
      [272.6, 20.6],
      [278, 26.4],
      [271.6, 39.6],
    ],
  },
  'far-south': growDune(43, BAY.south - 5, 4, []),
};

/** The same, grown by chance along a stretch of the dune where hardly anything else stands. */
function growDune(
  from: number,
  to: number,
  seed: number,
  keepOff: readonly { readonly x: number; readonly z: number }[],
): DunePlan {
  const random = createRandom(SEA_SEED + seed);
  const free = ([x, z]: readonly [...Spot, ...number[]]): boolean =>
    keepOff.every((place) => Math.hypot(place.x - x, place.z - z) > 6);
  const row = <T extends readonly [...Spot, ...number[]]>(
    apart: number,
    grow: (z: number, index: number) => T,
  ): T[] => {
    const count = Math.round((to - from) / apart);
    return Array.from({ length: count }, (_, index) =>
      grow(from + ((index + 0.2 + random() * 0.6) / count) * (to - from), index),
    ).filter(free);
  };
  return {
    trees: row(7.8, (z, index) => [
      258.4 + (index % 2) * 4.4 + random() * 1.6,
      z,
      7.6 + random() * 2,
    ]),
    palms: row(7.4, (z, index) => [
      268.6 + (index % 2) * 4.6 + random() * 1.6,
      z,
      6.6 + random() * 1.8,
      1.6 + random() * 1.6,
    ]),
    bindweed: row(6.6, (z) => [271.6 + random() * 6.2, z]),
  };
}

/** What grows on a part of the dune, and what the last high water has left below it. */
export function plantDune(world: WorldBuilder, part: BeachPart): void {
  const { trees, palms, bindweed } = DUNE[part];
  for (const [x, z, height] of trees)
    stand(world, [x, z], (at) => {
      addCasuarina(world, { ...at, height, solid: true });
    });
  for (const [index, [x, z, height, lean]] of palms.entries())
    stand(world, [x, z], (at) => {
      // Towards the sea, more or less.
      const yaw = FACING.east + ((index % 3) - 1) * 0.35;
      addCoconutPalm(world, { ...at, yaw, height, lean });
    });
  for (const [x, z] of bindweed)
    addSeaBindweed(world, {
      x,
      z,
      reach: 1.6 + (Math.abs(z) % 3) * 0.3,
      heightAt: (atX, atZ) => COAST.heightAt(atX, atZ),
    });
}

/** Along the line that the last high water has left. */
export function layFlotsam(world: WorldBuilder, from: number, to: number): void {
  for (let z = from; z < to; z += 9.5) {
    if (Math.abs(z - SEA_JETTY.z) < 3) continue;
    stand(world, [COAST.shoreAt(z) - 2.7, z], (at) => {
      addFlotsam(world, at);
    });
  }
}
