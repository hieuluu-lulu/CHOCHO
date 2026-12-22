import { CircleGeometry, OctahedronGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { Facets, ringOf } from './facets';
import { faceted, tube, turned, type Point } from './shapes';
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
const STACK_SIDES = 10;
const STACK_TOP = 2.85;
const STACK_HEIGHT = 3.1;
const STACK_WIDEST = 1.25;
/** From this row up the straw is the weathered cap. */
const STACK_CAP_ROW = 3;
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

    const hollow = Math.floor(random() * STACK_SIDES);
    const isHollow = (row: number, side: number): boolean =>
      row < 2 && (side === hollow || side === (hollow + 1) % STACK_SIDES);
    // Rough rings: every corner is pushed in a little, never out.
    const rings = STACK.map(([ringRadius, y], row) =>
      ringOf(STACK_SIDES, ringRadius * scale, y * scale).map(([x, height, z], side): Point => {
        const push = (0.9 + random() * 0.1) * (isHollow(row, side) ? 0.74 : 1);
        const lift = row === 0 ? 0 : (random() - 0.5) * 0.08 * scale;
        return [x * push, height + lift, z * push];
      }),
    );
    const [straw, shade] = [new Facets(), new Facets()];
    const core: Point = [0, scale, 0];
    for (let row = 0; row + 1 < rings.length; row += 1) {
      const [lower, upper] = [rings[row], rings[row + 1]];
      if (!lower || !upper) continue;
      for (let side = 0; side < STACK_SIDES; side += 1) {
        const next = (side + 1) % STACK_SIDES;
        const [a, b, c, d] = [lower[side], lower[next], upper[next], upper[side]];
        const dark = row >= STACK_CAP_ROW || (isHollow(row, side) && isHollow(row, next));
        if (a && b && c && d) (dark ? shade : straw).quad(a, b, c, d, core);
      }
    }
    shade.fan([0, STACK_TOP * scale, 0], rings[rings.length - 1] ?? [], core);
    prop.shape(straw.build(), PALETTE.straw);
    prop.shape(shade.build(), PALETTE.strawShade);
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

const JAR_SIDES = 8;
const JAR_HEIGHT = 0.85;
const JAR_RADIUS = 0.42;

/**
 * Chum sành: a glazed clay water jar, with a wooden lid and a coconut-shell ladle on it, or open
 * and full of water. Low enough to jump onto.
 */
export function addClayJar(
  world: WorldBuilder,
  { lid = true, ...origin }: Offset & { readonly lid?: boolean },
): void {
  world.place(origin, (prop) => {
    prop.solidCylinder(JAR_RADIUS, 0.9);
    const body = turned(
      [
        [0.2, 0],
        [0.34, 0.13],
        [JAR_RADIUS, 0.42],
        [0.38, 0.66],
        [0.27, 0.8],
      ],
      JAR_SIDES,
    );
    prop.shape(faceted(body), PALETTE.clayJar);
    const rim = turned(
      [
        [0.27, 0.8],
        [0.3, JAR_HEIGHT],
      ],
      JAR_SIDES,
    );
    prop.shape(faceted(rim), PALETTE.pot);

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

const TRAY_SIDES = 8;
const TRAY_RADIUS = 0.75;
const LOADS = {
  rice: PALETTE.riceGold,
  chili: PALETTE.hibiscus,
  peanut: PALETTE.sunlitCream,
} as const;

/**
 * Nong phơi: a round woven tray on the ground with a shallow heap drying in the sun. Flat enough
 * to walk over, so it has no collision.
 */
export function addDryingTray(
  world: WorldBuilder,
  { load, ...origin }: Offset & { readonly load: keyof typeof LOADS },
): void {
  world.place(origin, (prop) => {
    const rim = turned(
      [
        [TRAY_RADIUS - 0.01, 0],
        [TRAY_RADIUS, 0.09],
        [0.67, 0.03],
      ],
      TRAY_SIDES,
    );
    prop.shape(faceted(rim), PALETTE.bambooOld);
    const heap = new Facets();
    const below: Point = [0, -1, 0];
    const shoulder = ringOf(TRAY_SIDES, 0.3, 0.1);
    heap.band(ringOf(TRAY_SIDES, 0.67, 0.03), shoulder, below).fan([0, 0.12, 0], shoulder, below);
    prop.shape(heap.build(), LOADS[load]);
  });
}
