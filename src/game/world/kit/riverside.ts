import { IcosahedronGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { Facets } from './facets';
import { tube, type Point } from './shapes';
import { seedAt } from './variation';

/** How high a deck lies above the bank: a step up, no more. */
export const JETTY_HEIGHT = 0.24;
const WATER_BARRIER = 6;
const RAIL = 0.14;

export interface JettyOptions extends Offset {
  /** How far it reaches out over the water, along -Z. */
  readonly length: number;
  readonly width?: number;
}

/**
 * Cầu bến: a plank landing on posts that reaches from the bank out over the water, along -Z from
 * the origin. It can be walked onto; unseen barriers along its sides and across its end keep
 * whoever walks on it out of the water. A bamboo pole for mooring stands at its far corner.
 */
export function addJetty(
  world: WorldBuilder,
  { length, width = 2.2, ...origin }: JettyOptions,
): void {
  world.place(origin, (prop) => {
    const half = width / 2;
    prop.solidBox(width, JETTY_HEIGHT, length, { z: -length / 2 });
    for (const side of [-1, 1]) {
      const rail = { x: side * (half + RAIL / 2), z: -length / 2 };
      prop.barrierBox(RAIL, WATER_BARRIER, length + RAIL, rail);
    }
    prop.barrierBox(width + RAIL * 2, WATER_BARRIER, RAIL, { z: -length - RAIL / 2 });

    const planks = Math.round(length / 0.34);
    const plank = length / planks;
    for (let index = 0; index < planks; index += 1) {
      const color = index % 3 === 1 ? PALETTE.sunlitCream : PALETTE.wood;
      const at = { y: JETTY_HEIGHT - 0.05, z: -(index + 0.5) * plank };
      prop.box(color, width - (index % 2) * 0.06, 0.05, plank - 0.02, at, 'wood');
    }
    const posts = Math.max(2, Math.round(length / 1.8));
    for (const side of [-1, 1]) {
      const x = side * (half - 0.08);
      prop.box(
        PALETTE.woodDark,
        0.1,
        0.12,
        length,
        { x, y: JETTY_HEIGHT - 0.17, z: -length / 2 },
        'wood',
      );
      for (let index = 0; index <= posts; index += 1) {
        const z = -0.2 - (index / posts) * (length - 0.4);
        prop.cylinder(PALETTE.woodDark, 0.07, JETTY_HEIGHT + 0.5, { x, y: -0.4, z, sides: 6 });
      }
    }
    // The mooring pole, with a rope wound round it.
    const [x, z] = [-half + 0.1, -length + 0.25];
    prop.solidCylinder(0.08, 2.5, { x, z });
    prop.shape(tube([x, -0.4, z], [x, 2.5, z], 0.05, 6, 0.035), PALETTE.bambooOld);
    prop.cylinder(PALETTE.sunlitCream, 0.065, 0.12, { x, y: 0.5, z, sides: 6 });
  });
}

export interface BoatOptions extends Offset {
  readonly length?: number;
  /** Half its width in the middle. */
  readonly beam?: number;
  /** Whether it lies ashore and blocks the way; afloat, nobody gets to it. */
  readonly solid?: boolean;
  /**
   * Where its thwarts are, from the middle, in place of the usual ones: for a boat that carries
   * something. The pole is left ashore then.
   */
  readonly thwarts?: readonly number[];
}

/** The boards in a boat lie this far above its waterline, so that no water shows between them. */
const BOAT_FLOOR = 0.09;

/**
 * Thuyền nan: a small wooden boat, its bow towards -Z, floored with boards, with two thwarts and
 * a pole laid across them; a broad one is a ferry, with room for a bicycle instead of a thwart in front. The origin is at the waterline, or on the ground for a boat pulled ashore.
 */
export function addBoat(
  world: WorldBuilder,
  { length = 4.4, beam = 0.62, solid = false, thwarts, ...origin }: BoatOptions,
): void {
  world.place(origin, (prop) => {
    const isFerry = beam > 0.8;
    const stations = 8;
    /** The hull at a station along its length: gunwale, chine, keel, chine, gunwale. */
    const section = (index: number): Point[] => {
      const along = index / stations;
      const z = (along - 0.5) * length;
      // Full in the middle, pinched at both ends, which also rise.
      const fullness = Math.sin(Math.PI * (0.08 + along * 0.84)) ** 0.7;
      const sheer = (2 * along - 1) ** 2 * 0.3;
      const half = beam * fullness;
      return [
        [-half, 0.36 + sheer, z],
        [-half * 0.72, 0.02 + sheer * 0.5, z],
        [0, -0.12 + sheer * 0.5, z],
        [half * 0.72, 0.02 + sheer * 0.5, z],
        [half, 0.36 + sheer, z],
      ];
    };
    const sections = Array.from({ length: stations + 1 }, (_, index) => section(index));
    const [outside, inside] = [new Facets(), new Facets()];
    for (let index = 0; index < stations; index += 1) {
      const [near, far] = [sections[index], sections[index + 1]];
      if (!near || !far) continue;
      const z = ((index + 0.5) / stations - 0.5) * length;
      outside.band(near, far, [0, 0.3, z], false);
      inside.band(near, far, [0, -3, z], false);
    }
    // Closed at bow and stern.
    for (const [end, out] of [
      [sections[0], -1],
      [sections[stations], 1],
    ] as const) {
      const [rim, ...rest] = end ?? [];
      if (!rim) continue;
      outside.fan(rim, rest, [0, 0.2, 0], false);
      inside.fan(rim, rest, [0, 0.2, out * length], false);
    }
    prop.shape(outside.build(), PALETTE.woodDark);
    prop.shape(inside.build(), PALETTE.wood);
    // The keel lies below the water, which would show inside without a floor over it.
    const floor = new Facets();
    const edges = sections.map((points) => floorEdge(points));
    for (let index = 0; index < stations; index += 1) {
      const [near, far] = [edges[index], edges[index + 1]];
      if (near && far) floor.band(near, far, [0, -3, 0], false);
    }
    prop.shape(floor.build(), PALETTE.bambooOld);
    for (const along of [-0.3, -0.06, 0.06, 0.3]) {
      const width = beam * 2 * (Math.abs(along) > 0.2 ? 0.54 : 0.74);
      prop.box(PALETTE.woodDark, width, 0.03, 0.06, { y: BOAT_FLOOR, z: along * length });
    }
    // Tarred along the gunwale.
    for (const side of [0, 4]) {
      for (let index = 0; index < stations; index += 1) {
        const [from, to] = [sections[index]?.[side], sections[index + 1]?.[side]];
        if (from && to) prop.shape(tube(from, to, 0.035, 4), PALETTE.soil);
      }
    }
    for (const z of thwarts ?? (isFerry ? [length * 0.2] : [-length * 0.2, length * 0.18])) {
      prop.box(PALETTE.sunlitCream, beam * 1.58, 0.04, 0.22, { y: 0.26, z }, 'wood');
    }
    if (!isFerry && !thwarts)
      prop.shape(
        tube([0.2, 0.33, -length * 0.36], [-0.25, 0.4, length * 0.4], 0.03, 5),
        PALETTE.bambooOld,
      );
    if (solid) prop.solidBox(beam * 2, 0.5, length * 0.92);
  });
}

/** Where the boards meet the hull at one of its sections, on either side. */
function floorEdge(section: readonly Point[]): Point[] {
  const [gunwale, chine, keel] = section;
  if (!gunwale || !chine || !keel) return [];
  const [low, high] = BOAT_FLOOR > chine[1] ? [chine, gunwale] : [keel, chine];
  const share = Math.max((BOAT_FLOOR - low[1]) / (high[1] - low[1]), 0);
  const x = low[0] + (high[0] - low[0]) * share;
  return [
    [x, BOAT_FLOOR, keel[2]],
    [-x, BOAT_FLOOR, keel[2]],
  ];
}

/**
 * A stand of reeds: tall blades with brown heads, for the water's edge. No collision: it belongs
 * where nobody walks.
 */
export function addReeds(
  world: WorldBuilder,
  {
    count = 9,
    spread = 0.7,
    ...origin
  }: Offset & { readonly count?: number; readonly spread?: number },
): void {
  const random = createRandom(seedAt(origin.x ?? 0, origin.z ?? 0, count));
  world.place(origin, (prop) => {
    for (let index = 0; index < count; index += 1) {
      const angle = random() * Math.PI * 2;
      const reach = Math.sqrt(random()) * spread;
      const [x, z] = [Math.cos(angle) * reach, Math.sin(angle) * reach];
      const height = 1.2 + random() * 0.9;
      const [leanX, leanZ] = [(random() - 0.5) * 0.5, (random() - 0.5) * 0.5];
      const tip: Point = [x + leanX, height, z + leanZ];
      const blade = tube([x, -0.1, z], tip, 0.03, 3, 0.008);
      prop.shape(blade, index % 3 === 0 ? PALETTE.bamboo : PALETTE.leafLight);
      if (index % 2 === 0) continue;
      const head = new IcosahedronGeometry(0.05, 0).scale(1, 2.6, 1);
      prop.shape(head, PALETTE.bark, { x: tip[0], y: tip[1] - 0.1, z: tip[2] });
    }
  });
}

/**
 * A bamboo rack with the catch hung up to dry, running along X. Low enough to be climbed onto.
 */
export function addFishRack(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    const [half, top] = [1.1, 1.1];
    prop.solidBox(half * 2 + 0.2, top, 0.5);
    for (const side of [-1, 1]) {
      for (const lean of [-1, 1]) {
        const foot: Point = [side * half, 0, lean * 0.22];
        prop.shape(tube(foot, [side * half, top, 0], 0.03, 5), PALETTE.bambooOld);
      }
    }
    prop.shape(
      tube([-half - 0.1, top - 0.03, 0], [half + 0.1, top - 0.03, 0], 0.03, 5),
      PALETTE.bamboo,
    );
    for (let index = 0; index < 7; index += 1) {
      const x = -half + 0.2 + index * 0.3;
      const fish = new IcosahedronGeometry(0.08, 0).scale(0.5, 2, 0.9);
      prop.shape(fish, index % 2 === 0 ? PALETTE.tinRoof : PALETTE.steel, { x, y: top - 0.28 });
      prop.shape(tube([x, top - 0.05, 0], [x, top - 0.14, 0], 0.006, 3), PALETTE.sunlitCream);
    }
  });
}
