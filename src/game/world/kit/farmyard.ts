import { CircleGeometry, OctahedronGeometry, Vector3 } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { CELLS } from '../foliage/atlas';
import { Leaves } from '../foliage/Leaves';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { mottle } from '../weathering';
import { Facets } from './facets';
import { loft, shaded, skin, wrap } from './loft';
import { tube, turned, type Point } from './shapes';
import { seedAt } from './variation';

/** Outline of a haystack at scale 1: `[radius, height]`, widest a third of the way up. */
const STACK: readonly (readonly [radius: number, y: number])[] = [
  [0.98, 0],
  [1.2, 0.45],
  [1.25, 1.03],
  [1.12, 1.7],
  [0.76, 2.3],
  [0.32, 2.7],
];
const STACK_SIDES = 14;
const STACK_TOP = 2.85;
const STACK_HEIGHT = 3.1;
const STACK_WIDEST = 1.25;
/** Where one layer of straw hangs over the next: `[radius, height, length of the fringe]`. */
const STACK_FRINGES = [
  [1.16, 0.3, 0.55],
  [1.2, 1, 0.6],
  [1.04, 1.7, 0.6],
  [0.66, 2.28, 0.6],
] as const;
const FRINGE_TUFTS = 7;
/** A tuft is flat and the stack is round: set in a little, its corners do not stand out. */
const FRINGE_INSET = 0.08;
/** Anything that blocks the way is at least this tall, so that nobody ends up standing on it. */
const MIN_BLOCKING_HEIGHT = 2.4;

/**
 * Cây rơm: a haystack built around a pole, 3.1 m tall at scale 1, with a hollow low on one side
 * where straw has been pulled out and a few wisps lying at its foot. It blocks the way.
 */
export function addHaystack(
  world: WorldBuilder,
  { scale = 1, ...origin }: Offset & { readonly scale?: number },
): void {
  const random = createRandom(seedAt(origin.x ?? 0, origin.z ?? 0, scale));
  world.place(origin, (prop) => {
    // The solid follows the stack to within a hand's width, whatever its scale.
    const radius = Math.max(1.15 * scale, STACK_WIDEST * scale - 0.1);
    prop.solidCylinder(radius, Math.max(2.6 * scale, MIN_BLOCKING_HEIGHT));

    const hollow = random() * Math.PI * 2;
    const phase = random() * Math.PI * 2;
    // Never out of its rings: it is pressed in a little here and there, and deeply on one side.
    const swell = (angle: number, along: number): number => {
      const facing = Math.max(Math.cos(angle - hollow) - 0.55, 0) / 0.45;
      const pulled = facing * Math.max(1 - along / 0.42, 0) * 0.42;
      return 0.96 + 0.04 * Math.sin(angle * 3 + phase + along * 9) - pulled;
    };
    const rings = STACK.map(([radius, y]) => ({
      at: [0, y * scale, 0] as Point,
      wide: radius * scale,
      up: radius * scale,
    }));
    const top = { at: [0, STACK_TOP * scale, 0] as Point, wide: 0, up: 0 };
    const skin = loft([...rings, top], { sides: STACK_SIDES, up: [0, 0, -1], swell });
    prop.sheet(
      shaded(wrap(skin, CELLS.straw, 2), ({ y }) => 1 + 0.25 * (y / (STACK_TOP * scale))),
      PALETTE.straw,
    );
    // Every layer that was thrown on hangs over the one below in a ragged fringe.
    const fringe = new Leaves();
    for (const [radius, y, reach] of STACK_FRINGES) {
      for (let tuft = 0; tuft < FRINGE_TUFTS; tuft += 1) {
        const angle = ((tuft + random() * 0.5) / FRINGE_TUFTS) * Math.PI * 2;
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
        const out = (radius - FRINGE_INSET) * scale;
        const half = (reach / 2) * scale;
        fringe.card(
          CELLS.grass,
          new Vector3(cos * out, y * scale, sin * out),
          new Vector3(-sin, 0, cos).multiplyScalar(half * 1.35),
          new Vector3(cos * half * 0.2, -half, sin * half * 0.2),
          new Vector3(cos * 0.7, 0.7, sin * 0.7),
          { shade: 1.05 + random() * 0.3 },
        );
      }
    }
    prop.sheet(fringe.build(), PALETTE.straw);
    const pole = { y: 2.6 * scale, sides: 5 };
    prop.cylinder(PALETTE.woodDark, 0.045 * scale, (STACK_HEIGHT - 2.6) * scale, pole);

    // Loose straw around the foot, flat on the ground.
    const wisps = new Facets();
    for (let wisp = 0; wisp < 4; wisp += 1) {
      const angle = random() * Math.PI * 2;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      const distance = STACK_WIDEST * scale + 0.04 + random() * 0.08;
      const [along, across] = [0.16 + random() * 0.1, 0.07 + random() * 0.04];
      const corner = (out: number, side: number): Point => [
        cos * (distance + out) - sin * side,
        0.03,
        sin * (distance + out) + cos * side,
      ];
      const below: Point = [cos * distance, -1, sin * distance];
      wisps.quad(
        corner(-across, -along),
        corner(across, -along * 0.6),
        corner(across, along),
        corner(-across, along * 0.7),
        below,
      );
    }
    prop.shape(wisps.build(), PALETTE.straw);
  });
}

const JAR_SIDES = 14;
const JAR_HEIGHT = 0.85;
const JAR_RADIUS = 0.42;

/** The jar with the bran is so low that a child reaches into it, over a rim this high and wide. */
export const BRAN_JAR = { tall: 0.72, rim: JAR_HEIGHT * 0.72, radius: 0.29 } as const;

export interface ClayJarOptions extends Offset {
  readonly lid?: boolean;
  /** How high it is, as a share of the usual one. */
  readonly tall?: number;
  /** The colour of what is heaped up in an open one that holds something dry, instead of water. */
  readonly heap?: string;
}

/**
 * Chum sành: a glazed clay water jar, with a wooden lid and a coconut-shell ladle on it, or open
 * and full of water. Low enough to jump onto.
 */
export function addClayJar(
  world: WorldBuilder,
  { lid = true, tall = 1, heap, ...origin }: ClayJarOptions,
): void {
  world.place(origin, (prop) => {
    prop.solidCylinder(JAR_RADIUS, 0.9 * tall);
    const body = turned(
      [
        [0.2, 0],
        [0.33, 0.13 * tall],
        [JAR_RADIUS, 0.4 * tall],
        [0.4, 0.58 * tall],
        [0.33, 0.72 * tall],
        [0.26, 0.8 * tall],
      ],
      JAR_SIDES,
    );
    // The glaze has run down from the shoulder and left the foot dull.
    const glaze = ({ x, y, z }: Vector3): number =>
      0.72 + (y / (JAR_HEIGHT * tall)) * 0.5 + mottle(Math.atan2(z, x) * 3 + 9, y * 2) * 0.25;
    prop.shape(shaded(body, glaze), PALETTE.clayJar);
    const rim = turned(
      [
        [0.25, 0.79 * tall],
        [0.31, 0.815 * tall],
        [0.29, JAR_HEIGHT * tall],
        [0.24, 0.8 * tall],
      ],
      JAR_SIDES,
    );
    prop.shape(rim, PALETTE.pot);

    if (!lid && heap !== undefined) {
      const grains = turned(
        [
          [0.25, 0.74 * tall],
          [0.16, 0.79 * tall],
          [0, 0.82 * tall],
        ],
        JAR_SIDES,
      );
      prop.shape(grains, heap);
      return;
    }
    if (!lid) {
      const water = new CircleGeometry(0.28, JAR_SIDES).rotateX(-Math.PI / 2);
      prop.shape(water, PALETTE.water, { y: 0.78 });
      return;
    }
    prop.cylinder(PALETTE.wood, 0.32, 0.04, { y: JAR_HEIGHT, sides: JAR_SIDES });
    const bowl = new OctahedronGeometry(0.075, 0).scale(1, 0.6, 1);
    prop.shape(bowl, PALETTE.woodDark, { x: 0.09, y: 0.93, z: 0.05 });
    prop.shape(tube([0.05, 0.94, 0.03], [-0.2, 0.92, -0.12], 0.012, 3), PALETTE.bambooOld);
  });
}

const TRAY_SIDES = 22;
const TRAY_RADIUS = 0.75;
/** What dries on a tray: its colour, and how long and how wide one of it is. */
const LOADS = {
  rice: { color: PALETTE.riceGold, long: 0.035, wide: 0.014, count: 90 },
  chili: { color: PALETTE.hibiscus, long: 0.075, wide: 0.013, count: 130 },
  peanut: { color: PALETTE.sunlitCream, long: 0.03, wide: 0.02, count: 90 },
} as const;
/** How high the load lies, from the rim to the middle. */
const heapAt = (radius: number): number => 0.035 + 0.06 * (1 - (radius / TRAY_RADIUS) ** 2);

/**
 * Nong phơi: a round woven tray on the ground with a shallow heap drying in the sun, single pods
 * and grains on top. Flat enough to walk over, so it has no collision.
 */
export function addDryingTray(
  world: WorldBuilder,
  { load, ...origin }: Offset & { readonly load: keyof typeof LOADS },
): void {
  const random = createRandom(seedAt(origin.x ?? 0, origin.z ?? 0, 5));
  const { color, long, wide, count } = LOADS[load];
  world.place(origin, (prop) => {
    const rim = turned(
      [
        [TRAY_RADIUS - 0.02, 0],
        [TRAY_RADIUS, 0.05],
        [TRAY_RADIUS - 0.015, 0.09],
        [TRAY_RADIUS - 0.05, 0.075],
        [TRAY_RADIUS - 0.09, 0.02],
      ],
      TRAY_SIDES,
    );
    // Bound with cane every hand's breadth.
    const bound = ({ x, z }: Vector3): number => 0.9 + Math.sin(Math.atan2(z, x) * 11) * 0.22;
    prop.shape(shaded(rim, bound), PALETTE.bambooOld);

    const reach = TRAY_RADIUS - 0.05;
    const rings = [1, 0.75, 0.45, 0].map((share) =>
      Array.from({ length: TRAY_SIDES + 1 }, (_, side) => {
        const angle = ((side % TRAY_SIDES) / TRAY_SIDES) * Math.PI * 2;
        const radius = reach * share;
        return new Vector3(Math.cos(angle) * radius, heapAt(radius), Math.sin(angle) * radius);
      }),
    );
    const heap = shaded(
      skin(rings, [0, 0.3, 0.6, 1]),
      ({ x, z }) => 0.5 + mottle(x * 9 + 40, z * 9) * 0.45,
    );
    prop.shape(heap, color);

    const pieces = new Facets();
    const tones: number[] = [];
    for (let index = 0; index < count; index += 1) {
      const radius = reach * 0.94 * Math.sqrt(random());
      const at = random() * Math.PI * 2;
      const [x, z] = [Math.cos(at) * radius, Math.sin(at) * radius];
      const turn = random() * Math.PI;
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
      const y = heapAt(radius) + 0.004 + random() * 0.012;
      const spot = (along: number, across: number, up: number): Point => [
        x + cos * along - sin * across,
        y + up,
        z + sin * along + cos * across,
      ];
      const [end, ridge] = [long / 2, wide * 0.6];
      // Two long faces that meet in a ridge.
      pieces
        .triangle(spot(-end, 0, 0), spot(end, 0, 0.004), spot(0, wide, 0), [x, y - 1, z])
        .triangle(spot(-end, 0, ridge), spot(end, 0, ridge), spot(0, -wide, 0), [x, y - 1, z]);
      const tone = 0.7 + random() * 0.75;
      for (let corner = 0; corner < 6; corner += 1) tones.push(tone);
    }
    let corner = 0;
    prop.shape(
      shaded(pieces.build(), () => tones[corner++] ?? 1),
      color,
    );
  });
}
