import { CylinderGeometry, IcosahedronGeometry, Vector3 } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { CELLS } from '../foliage/atlas';
import { Leaves } from '../foliage/Leaves';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { shaded } from './loft';
import { tube, turned } from './shapes';
import type { Patch } from './vegetables';

/** Tomatoes from green to ripe; most of them are ripe. */
const TOMATOES = ['#D93A26', '#E04A2A', '#D93A26', '#EC8A34', '#9FBF4E'] as const;
/** Stakes stand this far apart along a bed, lean in from this far out, and meet at this height. */
const STAKES = { apart: 0.62, out: 0.42, top: 1.42 } as const;

/** Cà chua: tomatoes tied to rows of bamboo stakes that lean against one another. */
export function growTomatoes(
  prop: PropBuilder,
  { length, top }: Patch,
  random: () => number,
): void {
  const leaves = new Leaves();
  const count = Math.max(Math.floor((length - 0.4) / STAKES.apart), 1);
  const reach = ((count - 1) / 2) * STAKES.apart;
  for (let index = 0; index < count; index += 1) {
    const x = index * STAKES.apart - reach;
    for (const side of [-1, 1]) {
      const cross = side * -0.07;
      prop.shape(
        tube([x, top - 0.05, side * STAKES.out], [x, top + STAKES.top + 0.12, cross], 0.016, 4),
        PALETTE.bambooOld,
      );
      // The plant follows its stake: full below, thin at the top.
      const tall = 0.86 + random() * 0.14;
      for (let level = 0; level < 6; level += 1) {
        const share = ((level + 0.6) / 6) * tall;
        const lean = side * STAKES.out * (1 - share) + cross * share;
        const at = new Vector3(
          x + (random() - 0.5) * 0.16,
          top + 0.1 + share * STAKES.top * 0.92,
          lean + side * 0.05,
        );
        const angle = random() * Math.PI;
        const size = 0.27 - share * 0.1;
        const right = new Vector3(Math.cos(angle), (random() - 0.5) * 0.5, Math.sin(angle) * 0.7);
        const up = new Vector3((random() - 0.5) * 0.7, 1, side * -0.35);
        leaves.card(
          CELLS.small,
          at,
          right.normalize().multiplyScalar(size),
          up.normalize().multiplyScalar(size),
          new Vector3(0, 0.75, side * 0.65),
          { shade: 1.05 + share * 0.45 + random() * 0.15, warm: random() * 0.1 },
        );
        if (level === 5) continue;
        // On the outside, where they are seen and picked.
        const fruits = level === 0 || random() < 0.3 ? 1 : 2;
        for (let fruit = 0; fruit < fruits; fruit += 1) {
          const color = TOMATOES[Math.floor(random() * TOMATOES.length)] ?? TOMATOES[0];
          prop.shape(
            shaded(new IcosahedronGeometry(0.043 + random() * 0.014, 0), ({ y }) => 0.95 + y * 4.5),
            color,
            {
              x: at.x + (random() - 0.5) * 0.3,
              y: at.y - 0.06 - random() * 0.05,
              z: at.z + side * (0.1 + random() * 0.05),
            },
          );
        }
      }
    }
  }
  const ridge = top + STAKES.top - 0.02;
  prop.shape(tube([-reach - 0.2, ridge, 0], [reach + 0.2, ridge, 0], 0.017, 4), PALETTE.bambooOld);
  prop.sheet(leaves.build(), '#5E9147');
}

export interface ArbourOptions extends Offset {
  /** How far it reaches along X and along Z. */
  readonly width: number;
  readonly depth: number;
  readonly seed?: number;
}

/** Nobody bumps their head: the frame lies this high, and the lowest gourd hangs clear of a hat. */
const FRAME = 2.5;
const POST = 0.045;

/**
 * Giàn bầu: a roof of bamboo that gourds have climbed. One walks about under it, among pale green
 * bottles that hang through the leaves.
 */
export function addArbour(
  world: WorldBuilder,
  { width, depth, seed = 1, ...origin }: ArbourOptions,
): void {
  const random = createRandom(seed);
  const [halfX, halfZ] = [width / 2, depth / 2];
  world.place(origin, (prop) => {
    const [columns, rows] = [width, depth].map((size) => Math.max(Math.round(size / 2.7), 1)) as [
      number,
      number,
    ];
    const vines = new Leaves();
    for (let column = 0; column <= columns; column += 1) {
      const x = (column / columns) * width - halfX;
      for (let row = 0; row <= rows; row += 1) {
        const z = (row / rows) * depth - halfZ;
        prop.shape(tube([x, 0, z], [x, FRAME + 0.06, z], POST, 6), PALETTE.bambooOld);
        prop.solidCylinder(POST, FRAME, { x, z });
        if ((column + row) % 2 === 0) climb(vines, x, z, random);
      }
      prop.shape(
        tube([x, FRAME, -halfZ - 0.25], [x, FRAME, halfZ + 0.25], 0.036, 5),
        PALETTE.bambooOld,
      );
    }
    for (let z = -halfZ - 0.1; z <= halfZ + 0.11; z += 0.62)
      prop.shape(
        tube([-halfX - 0.3, FRAME + 0.05, z], [halfX + 0.3, FRAME + 0.05, z], 0.02, 4),
        PALETTE.bambooOld,
      );

    // Leaves lie all over it, as thick as the sun makes them, and hang over the edge.
    const roof = new Leaves();
    const flowers = new Leaves();
    const pitch = 0.62;
    for (let x = -halfX - 0.2; x <= halfX + 0.21; x += pitch) {
      for (let z = -halfZ - 0.2; z <= halfZ + 0.21; z += pitch) {
        const angle = random() * Math.PI * 2;
        const size = 0.5 + random() * 0.14;
        const at = new Vector3(
          x + (random() - 0.5) * 0.3,
          FRAME + 0.12 + random() * 0.16,
          z + (random() - 0.5) * 0.3,
        );
        const right = new Vector3(Math.cos(angle), (random() - 0.5) * 0.5, Math.sin(angle));
        const up = new Vector3(-Math.sin(angle), (random() - 0.5) * 0.5, Math.cos(angle));
        const light = new Vector3((random() - 0.5) * 0.5, 1, (random() - 0.5) * 0.5).normalize();
        roof.card(
          random() < 0.62 ? CELLS.hedge : CELLS.hearts,
          at,
          right.normalize().multiplyScalar(size),
          up.normalize().multiplyScalar(size),
          light,
          { shade: 1.05 + random() * 0.4, warm: (random() - 0.4) * 0.14 },
        );
        if (random() < 0.16)
          flowers.card(
            CELLS.blossom,
            new Vector3(at.x, at.y + 0.13, at.z),
            new Vector3(0.09, 0.02, 0),
            new Vector3(0, 0.05, 0.16),
            light,
            { shade: 1.35 },
          );
      }
    }
    for (const side of [-1, 1]) {
      for (let along = -1; along <= 1; along += 0.2) {
        fringe(roof, along * halfX, side * (halfZ + 0.3), 0, random);
        fringe(roof, side * (halfX + 0.35), along * halfZ, Math.PI / 2, random);
      }
    }
    prop.sheet(roof.build(), '#6FA350').sheet(vines.build(), '#639748');
    prop.sheet(flowers.build(), PALETTE.white);

    const gourds = Math.round(width * depth * 0.5);
    for (let index = 0; index < gourds; index += 1) {
      const x = (random() - 0.5) * (width - 0.5);
      const z = (((index + 0.5) / gourds) * 2 - 1) * (halfZ - 0.2);
      hangGourd(prop, x, z, 0.8 + random() * 0.35, random() * 3);
    }
  });
}

/** A vine up a post. */
function climb(leaves: Leaves, x: number, z: number, random: () => number): void {
  for (let y = 0.2; y < FRAME; y += 0.34) {
    const angle = random() * Math.PI;
    const size = 0.15 + random() * 0.08;
    leaves.card(
      CELLS.hearts,
      new Vector3(x + (random() - 0.5) * 0.1, y, z + (random() - 0.5) * 0.1),
      new Vector3(Math.cos(angle) * size, 0, Math.sin(angle) * size),
      new Vector3(0, size * 1.15, 0),
      new Vector3(0, 1, 0),
      { shade: 1 + random() * 0.35 },
    );
  }
}

/** Shoots that hang over the edge of the roof. */
function fringe(leaves: Leaves, x: number, z: number, yaw: number, random: () => number): void {
  const size = 0.26 + random() * 0.12;
  leaves.card(
    CELLS.hearts,
    new Vector3(x + (random() - 0.5) * 0.2, FRAME - 0.02 - random() * 0.12, z),
    new Vector3(Math.cos(yaw) * size, 0, Math.sin(yaw) * size),
    new Vector3((random() - 0.5) * 0.1, size, (random() - 0.5) * 0.1),
    new Vector3(0, 1, 0),
    { shade: 0.95 + random() * 0.35 },
  );
}

/** A bottle gourd on its stalk, slender at the neck and round below. */
function hangGourd(prop: PropBuilder, x: number, z: number, size: number, turn: number): void {
  const body = turned(
    [
      [0, -0.4],
      [0.07, -0.385],
      [0.108, -0.3],
      [0.092, -0.19],
      [0.052, -0.09],
      [0.034, 0],
      [0, 0.012],
    ],
    9,
  ).scale(size, size, size);
  prop.shape(
    shaded(body, ({ y }) => 0.98 - y * 0.35),
    '#B4D184',
    { x, y: FRAME - 0.1, z, yaw: turn },
  );
  prop.shape(new CylinderGeometry(0.009, 0.011, 0.16, 4, 1, true), PALETTE.leafGreen, {
    x,
    y: FRAME - 0.03,
    z,
  });
}
