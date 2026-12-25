import { IcosahedronGeometry, TorusGeometry, Vector3 } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { addClump } from '../foliage/clump';
import type { PropBuilder, WorldBuilder } from '../WorldBuilder';
import { bough } from './bough';
import { shaded } from './loft';
import { tube, type Point } from './shapes';
import { seedAt } from './variation';

export interface RoostTree {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly scale: number;
}

/** Where the trunk forks. */
const FORK: Point = [0.1, 2.5, 0.05];
/** The clumps of its crown at scale 1: `[light, radius, x, y, z]`. */
const CROWN = [
  [false, 1.15, 0, 5.2, 0],
  [true, 0.95, 1.6, 4.5, 0.5],
  [false, 0.95, -1.5, 4.6, 0.7],
  [true, 0.9, 0.5, 4.3, -1.6],
  [false, 0.85, -0.9, 4.2, -1.3],
  [false, 0.8, 0.5, 4.1, 1.7],
] as const;
/** Boughs reach out of every clump: which way, how steeply, and how far beyond its leaves. */
const TWIGS = [
  [0.4, 1.05, 0.2],
  [1.9, 0.52, 0.28],
  [3.5, 0.72, 0.24],
  [5, 0.3, 0.3],
] as const;
/** The nests lie on the shoulders of these clumps. */
const NESTS = [
  [0, 1.4, 0.95],
  [1, 5.2, 0.9],
  [2, 3.4, 0.9],
  [3, 5.6, 0.86],
] as const;
/** Bark on which birds have sat for years. */
const BLEACHED = '#CFC6B4';
/** How high above the end of a bough a bird has its feet. */
const FOOT = 0.03;

const outOf = (clump: number, angle: number, steep: number, reach: number): Point => {
  const [, radius, x, y, z] = CROWN[clump] ?? CROWN[0];
  const away = radius * 0.94 + reach;
  return [
    x + Math.cos(angle) * Math.cos(steep) * away,
    y + Math.sin(steep) * away,
    z + Math.sin(angle) * Math.cos(steep) * away,
  ];
};
const ENDS: readonly (readonly [clump: number, end: Point])[] = CROWN.flatMap((_, clump) =>
  TWIGS.map(
    ([angle, steep, reach]) => [clump, outOf(clump, angle + clump * 1.7, steep, reach)] as const,
  ),
);

/** Where birds can stand in such a tree, on the bare ends of its boughs. */
export function perchesOf({ x, z, yaw, scale }: RoostTree, ground: number): readonly Point[] {
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
  return ENDS.map(([, [atX, atY, atZ]]) => [
    x + (atX * cos + atZ * sin) * scale,
    ground + atY * scale + FOOT,
    z + (atZ * cos - atX * sin) * scale,
  ]);
}

/**
 * Cây cò đậu: a tree in which egrets live. Bare boughs stand out of its crown all round, bleached
 * by whoever sits on them, and between them lie nests of sticks with young birds in them.
 */
export function addRoostTree(world: WorldBuilder, { scale, ...origin }: RoostTree): void {
  const random = createRandom(seedAt(origin.x, origin.z, 9));
  world.place({ ...origin }, (prop) => {
    const at = ([x, y, z]: Point): Point => [x * scale, y * scale, z * scale];
    prop.solidCylinder(0.26 * scale, 3);
    prop.sheet(
      bough(
        [at([0, -0.1, 0]), at([0.02, 0.5, 0]), at([0.08, 1.6, 0.02]), at(FORK)],
        [0.24 * scale, 0.21 * scale, 0.18 * scale, 0.17 * scale],
        { roots: [5, 0.6], sides: 10, times: 2 },
      ),
      PALETTE.bark,
    );
    for (const [light, radius, x, y, z] of CROWN) {
      const knee = at([x * 0.45, FORK[1] + (y - FORK[1]) * 0.42, z * 0.45]);
      prop.sheet(
        bough(
          [at([FORK[0], FORK[1] - 0.15, FORK[2]]), knee, at([x, y, z])],
          [0.13 * scale, 0.1 * scale, 0.05 * scale],
          { sides: 6 },
        ),
        PALETTE.bark,
      );
      const [atX, atY, atZ] = at([x, y, z]);
      addClump(
        prop,
        light ? PALETTE.leafGreen : PALETTE.crownShade,
        radius * scale,
        { x: atX, y: atY, z: atZ },
        { floor: 2.9 * scale, light: 1.1 },
      );
    }
    for (const [clump, end] of ENDS) {
      const [, , x, y, z] = CROWN[clump] ?? CROWN[0];
      const [dx, dy, dz] = [end[0] - x, end[1] - y, end[2] - z];
      const flat = Math.max(Math.hypot(dx, dz), 0.01);
      const [outX, outZ] = [dx / flat, dz / flat];
      const along = (share: number, lift: number): Point =>
        at([x + dx * share, y + dy * share + lift, z + dz * share]);
      const beyond = (out: number, aside: number, lift: number): Point =>
        at([end[0] + outX * out - outZ * aside, end[1] + lift, end[2] + outZ * out + outX * aside]);
      // It runs level at its end, where a foot can hold on to it, and splits into twigs.
      const wood = { sides: 5 } as const;
      prop.sheet(
        bough(
          [
            along(0.3, 0),
            along(0.8, 0.02),
            beyond(-0.1, 0, -0.01),
            at(end),
            beyond(0.3, 0.03, 0.05),
          ],
          [0.05 * scale, 0.034 * scale, 0.026 * scale, 0.021 * scale, 0.004 * scale],
          wood,
        ),
        BLEACHED,
      );
      for (const side of [-1, 1])
        prop.sheet(
          bough(
            [beyond(side * 0.05 - 0.06, 0, 0), beyond(0.16, side * 0.17, 0.09)],
            [0.013 * scale, 0.003 * scale],
            { sides: 3 },
          ),
          BLEACHED,
        );
    }
    for (const [clump, angle, steep] of NESTS)
      addNest(prop, random, at(outOf(clump, angle, steep, 0.02)));
  });
}

/** A platform of sticks, a hollow in it, and two or three young ones that wait for a fish. */
function addNest(prop: PropBuilder, random: () => number, [x, y, z]: Point): void {
  const bowl = new TorusGeometry(0.2, 0.075, 5, 10).rotateX(Math.PI / 2).scale(1, 0.8, 1);
  prop.shape(
    shaded(bowl, ({ y: height }) => 0.8 + height * 3),
    PALETTE.bark,
    { x, y, z },
  );
  for (let stick = 0; stick < 13; stick += 1) {
    const angle = random() * Math.PI * 2;
    const [reach, lift] = [0.2 + random() * 0.06, (random() - 0.5) * 0.1];
    const middle: Point = [x + Math.cos(angle) * reach, y + lift, z + Math.sin(angle) * reach];
    const turn = angle + Math.PI / 2 + (random() - 0.5) * 0.9;
    const half = 0.16 + random() * 0.1;
    const across = [Math.cos(turn) * half, (random() - 0.5) * 0.1, Math.sin(turn) * half] as const;
    prop.shape(
      tube(
        [middle[0] - across[0], middle[1] - across[1], middle[2] - across[2]],
        [middle[0] + across[0], middle[1] + across[1], middle[2] + across[2]],
        0.011,
        3,
      ),
      stick % 3 === 0 ? PALETTE.woodDark : PALETTE.bark,
    );
  }
  const young = 2 + Math.floor(random() * 2);
  const turn = random() * Math.PI * 2;
  for (let index = 0; index < young; index += 1) {
    const angle = turn + (index / young) * Math.PI * 2;
    const [atX, atZ] = [x + Math.cos(angle) * 0.08, z + Math.sin(angle) * 0.08];
    prop.shape(new IcosahedronGeometry(0.075, 1).scale(1, 0.9, 1), PALETTE.cloud, {
      x: atX,
      y: y + 0.05,
      z: atZ,
    });
    // Neck stretched, head up and bill open to the sky.
    const lean = new Vector3(Math.cos(angle) * 0.35, 1, Math.sin(angle) * 0.35).normalize();
    const head = new Vector3(atX, y + 0.08, atZ).addScaledVector(lean, 0.13 + random() * 0.05);
    prop.shape(tube([atX, y + 0.08, atZ], [head.x, head.y, head.z], 0.02, 5, 0.016), PALETTE.cloud);
    prop.shape(new IcosahedronGeometry(0.032, 1), PALETTE.cloud, {
      x: head.x,
      y: head.y,
      z: head.z,
    });
    const tip = head.clone().addScaledVector(lean, 0.1);
    prop.shape(tube([head.x, head.y, head.z], [tip.x, tip.y, tip.z], 0.016, 4, 0.003), '#E2A92F');
  }
}
