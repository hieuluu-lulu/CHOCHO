import { CylinderGeometry, TorusGeometry, type BufferGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { RACE_BOAT, type RaceColors } from '../../../data/race';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import { Facets } from '../../world/kit/facets';
import { tube, turned, type Point } from '../../world/kit/shapes';
import { carveDragon, dragonHead, dragonTail, type CarvedDragon } from './dragon';

/**
 * Ghe đua: long and slender, both ends drawn up into the neck and the tail of a dragon, and its
 * scales painted along the sides. The bow is towards -Z, and the origin at the waterline.
 */
const { length, beam, floor, seat, gunwale, benches, caller, drum, helm } = RACE_BOAT;
const STATIONS = 24;
const HALF = length / 2;

/** How far from the middle a place along the hull is, 0 to 1, and how that lifts its ends. */
const rise = (z: number): number => Math.min(Math.abs(z) / HALF, 1);
/** Half the width of the hull there: full for all of the benches, and sharp at both ends. */
function halfAt(z: number): number {
  return beam * (0.03 + 0.97 * Math.max(1 - rise(z) ** 2.7, 0) ** 0.8);
}
/** The gunwale sweeps up towards the ends, and so does the keel, but not out of the water. */
const topAt = (z: number): number => gunwale + rise(z) ** 3.2 * 0.36;
const keelAt = (z: number): number => -0.2 + rise(z) ** 4 * 0.24;

/** The planks of one side, from the gunwale to the keel: so far out, and so far down. */
const PLANKS = [
  [1, 0],
  [1.03, 0.16],
  [0.97, 0.42],
  [0.74, 0.76],
  [0, 1],
] as const;

function cornerAt(z: number, plank: number, side: number): Point {
  const [out, down] = PLANKS[plank] ?? [0, 1];
  const [top, keel] = [topAt(z), keelAt(z)];
  return [side * out * halfAt(z), top + (keel - top) * down, z];
}

/** Half of what is inside between the planks at some height there, clear of them. */
function insideAt(z: number, y: number): number {
  const [top, keel] = [topAt(z), keelAt(z)];
  const down = Math.min(Math.max((top - y) / (top - keel), 0), 1);
  for (let plank = 1; plank < PLANKS.length; plank += 1) {
    const [[from, high], [to, low]] = [PLANKS[plank - 1] ?? [0, 0], PLANKS[plank] ?? [0, 1]];
    if (down > low) continue;
    return halfAt(z) * (from + ((to - from) * (down - high)) / (low - high)) * 0.94;
  }
  return 0;
}

const stationAt = (index: number): number => (index / STATIONS - 0.5) * length;
const row = (plank: number, side: number, inwards = 0): Point[] =>
  Array.from({ length: STATIONS + 1 }, (_, index): Point => {
    const [x, y, z] = cornerAt(stationAt(index), plank, side);
    return [x * (1 - inwards), y, z];
  });

function hull({ hull: paint, keel, trim }: RaceColors): ColoredPart[] {
  const parts: ColoredPart[] = [];
  const colors = [trim, paint, paint, keel];
  for (const side of [-1, 1]) {
    colors.forEach((color, plank) => {
      const strip = new Facets().band(row(plank, side), row(plank + 1, side), [0, 0.3, 0], false);
      parts.push({ geometry: strip.build(), color });
    });
    // The inside, down to the boards.
    for (const plank of [0, 1, 2]) {
      const [upper, lower] = [row(plank, side, 0.04), row(plank + 1, side, 0.04)];
      const strip = new Facets().band(upper, lower, [side * 9, 0.6, 0], false);
      parts.push({ geometry: strip.build(), color: PALETTE.wood });
    }
    const rail = row(0, side);
    for (let index = 0; index < STATIONS; index += 1) {
      const [from, to] = [rail[index], rail[index + 1]];
      if (from && to) parts.push({ geometry: tube(from, to, 0.032, 6), color: paint });
    }
  }
  const boards = new Facets();
  for (let index = 0; index < STATIONS; index += 1) {
    const [near, far] = [stationAt(index), stationAt(index + 1)].map((z): Point[] => {
      const y = Math.max(floor, keelAt(z) + 0.03);
      const half = insideAt(z, y);
      return [
        [-half, y, z],
        [half, y, z],
      ];
    });
    if (near && far) boards.band(near, far, [0, -4, 0], false);
  }
  parts.push({ geometry: boards.build(), color: PALETTE.bambooOld });
  return parts;
}

/** Vảy rồng: overlapping scales along the sides, each a half disc that lies on the planks. */
function scales({ scale, trim }: RaceColors): ColoredPart[] {
  const [large, small] = [new Facets(), new Facets()];
  const count = 25;
  for (const side of [-1, 1])
    for (const [line, down] of [
      [0, 0.24],
      [1, 0.4],
    ] as const)
      for (let index = 0; index < count; index += 1) {
        const z = (((index + line * 0.5) / count) * 1.78 - 0.89) * HALF;
        if (Math.abs(z) > HALF * 0.9) continue;
        const spot = (dz: number, dy: number, out: number): Point => {
          const [top, keel] = [topAt(z + dz), keelAt(z + dz)];
          const share = down + dy;
          const y = top + (keel - top) * share;
          const wide = share < 0.42 ? 1.03 - (share - 0.16) * 0.23 : 0.97 - (share - 0.42) * 0.68;
          return [side * (halfAt(z + dz) * wide + out), y, z + dz];
        };
        const fan = (facets: Facets, reach: number, deep: number, out: number): void => {
          const rim = Array.from({ length: 7 }, (_, corner): Point => {
            const angle = (corner / 6) * Math.PI;
            return spot(Math.cos(angle) * reach, Math.sin(angle) * deep, out);
          });
          facets.fan(spot(0, 0, out), rim, [0, 0.1, z], false);
        };
        fan(large, 0.125, 0.2, 0.008 + line * 0.004);
        fan(small, 0.07, 0.11, 0.015 + line * 0.004);
      }
  return [
    { geometry: large.build(), color: scale },
    { geometry: small.build(), color: trim },
  ];
}

/** The benches, the seat behind the drum, and the boards that whoever steers stands on. */
function fittings({ cloth }: RaceColors): ColoredPart[] {
  const parts: ColoredPart[] = [];
  const bench = (z: number, y: number, deep: number, color: string): void => {
    const half = insideAt(z, y - 0.04) * 1.02;
    parts.push({
      geometry: new CylinderGeometry(0.03, 0.03, half * 2, 6)
        .rotateZ(Math.PI / 2)
        .scale(1, 0.8, deep / 0.06),
      ...{ color, y: y - 0.022, z },
    });
  };
  for (const z of benches) bench(z + RACE_BOAT.behind / 2, seat, 0.3, PALETTE.sunlitCream);
  bench(caller, seat + 0.05, 0.26, PALETTE.sunlitCream);
  // Ribs between the benches.
  for (const z of [-2.2, -1.2, -0.2, 0.82, 1.84]) bench(z, floor + 0.035, 0.07, PALETTE.woodDark);
  const deck = new Facets();
  const [from, to] = [helm - 0.42, helm + 0.42];
  const edge = (z: number): Point[] => [
    [-insideAt(z, floor + 0.075), floor + 0.075, z],
    [insideAt(z, floor + 0.075), floor + 0.075, z],
  ];
  deck.band(edge(from), edge(to), [0, -4, 0], false);
  parts.push({ geometry: deck.build(), color: PALETTE.wood });
  // The drum on its foot, between whoever beats it and the first bench.
  const body = turned(
    [
      [0.135, 0],
      [0.175, 0.07],
      [0.182, 0.13],
      [0.172, 0.2],
      [0.14, 0.27],
    ],
    16,
  );
  parts.push(
    { geometry: body, color: cloth, y: floor + 0.18, z: drum },
    {
      geometry: new CylinderGeometry(0.142, 0.142, 0.014, 16),
      ...{ color: '#F4E3BE', y: floor + 0.452, z: drum },
    },
    ...[0.2, 0.43].map((y) => ({
      geometry: new TorusGeometry(0.152, 0.012, 4, 16).rotateX(Math.PI / 2),
      ...{ color: '#E8B23A', y: floor + y, z: drum },
    })),
    ...[0, 1, 2].map((leg) => {
      const angle = (leg / 3) * Math.PI * 2 + 0.5;
      const [x, z] = [Math.cos(angle), Math.sin(angle)];
      return {
        geometry: tube(
          [x * 0.18, floor, drum + z * 0.18],
          [x * 0.1, floor + 0.22, drum + z * 0.1],
          0.018,
          5,
        ),
        color: PALETTE.woodDark,
      };
    }),
  );
  return parts;
}

/** All of a boat in one shape: hull, dragon, benches and drum. */
export function createRaceBoat(
  colors: RaceColors,
  { head, tail }: CarvedDragon = carveDragon(),
): BufferGeometry {
  return mergeColoredParts([
    ...hull(colors),
    ...scales(colors),
    ...fittings(colors),
    ...dragonHead(head, colors),
    ...dragonTail(tail, colors),
  ]);
}

/** Where the steering oar lies on the hull, and how long it is. */
export const STEERING = {
  lock: { x: 0.27, y: 0.78, z: 3.12 },
  length: 3.5,
  blade: 0.95,
} as const;

/** Along +Y from its handle to the tip of its broad blade. */
export function createSteeringOar(paint: string): BufferGeometry {
  const { length: long, blade } = STEERING;
  const neck = long - blade;
  return mergeColoredParts([
    { geometry: tube([0, 0, 0], [0, neck + 0.2, 0], 0.03, 7, 0.026), color: PALETTE.bambooOld },
    {
      geometry: tube([-0.09, 0.02, 0], [0.09, 0.02, 0], 0.024, 6),
      color: PALETTE.woodDark,
    },
    {
      geometry: new CylinderGeometry(0.13, 0.05, blade * 0.55, 10).scale(1, 1, 0.16),
      color: PALETTE.wood,
      y: neck + blade * 0.275,
    },
    {
      geometry: new CylinderGeometry(0.1, 0.13, blade * 0.45, 10).scale(1, 1, 0.16),
      color: paint,
      y: neck + blade * 0.775,
    },
  ]);
}
