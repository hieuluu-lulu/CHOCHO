import { Vector3, type BufferGeometry } from 'three';
import { icosahedron } from '../../../utils/ellipsoid';
import { PALETTE } from '../../../data/palette';
import { CELLS, type Cell } from '../foliage/atlas';
import { Leaves, type Tint } from '../foliage/Leaves';
import type { PropBuilder } from '../WorldBuilder';
import { loft, shaded } from './loft';
import { tube, type Point } from './shapes';

/** What is grown low in a bed; see `trellis.ts` for what climbs. */
export type LowCrop =
  'cabbage' | 'lettuce' | 'red-lettuce' | 'onion' | 'mustard' | 'morning-glory' | 'pumpkin';

/** The top of a bed that is planted: how long it is, along X, and how high it lies. */
export interface Patch {
  readonly length: number;
  readonly top: number;
}

type Grower = (prop: PropBuilder, patch: Patch, random: () => number) => void;

/** A thick smooth leaf has no picture: it lies on the white corner of the sheet. */
const SMOOTH: Cell = [2, 2, 10, 10];
const UP = new Vector3(0, 1, 0);

interface Blade {
  /** Which way it points, and from how far out to how far out it reaches. */
  readonly angle: number;
  readonly from: number;
  readonly to: number;
  /** Its height at the foot, in the middle, near the tip and at the tip. */
  readonly lift: readonly [number, number, number, number];
  readonly wide: number;
  /** How far its sides curl up, in the middle and near the tip; negative hangs. */
  readonly curl: readonly [number, number];
  readonly shade: number;
  readonly warm?: number;
}

/** One leaf of a head of lettuce or cabbage: dark at the foot, light along its edge. */
function addBlade(leaves: Leaves, [x, y, z]: Point, blade: Blade): void {
  const { angle, from, to, lift, wide, curl, shade, warm = 0 } = blade;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const at = (share: number, up: number): Point => {
    const out = from + (to - from) * share;
    return [x + cos * out, y + up, z + sin * out];
  };
  const tint = (by: number): Tint => ({ shade: shade * by, warm });
  leaves.ribbon(SMOOTH, [
    { at: at(0, lift[0]), wide: wide * 0.4, sag: 0, tint: tint(0.55) },
    { at: at(0.48, lift[1]), wide, sag: -curl[0], tint: tint(0.92) },
    { at: at(0.84, lift[2]), wide: wide * 0.86, sag: -curl[1], tint: tint(1.1) },
    { at: at(1, lift[3]), wide: wide * 0.3, sag: 0, tint: tint(1.22) },
  ]);
}

/** Spots in rows along a bed, each a little out of line: `visit` is told where and which it is. */
function inRows(
  { length }: Patch,
  rows: readonly number[],
  apart: number,
  random: () => number,
  visit: (x: number, z: number, index: number) => void,
): void {
  const count = Math.max(Math.floor((length - 0.3) / apart), 1);
  rows.forEach((row, line) => {
    for (let index = 0; index < count; index += 1) {
      // Every other row is set between the plants of its neighbour.
      const x = (index - (count - 1) / 2 + (line % 2 === 0 ? 0.22 : -0.22)) * apart;
      visit(x + (random() - 0.5) * 0.06, row + (random() - 0.5) * 0.05, line * count + index);
    }
  });
}

/** Bắp cải: a tight pale head in a ruff of broad blue-green leaves. */
const cabbage: Grower = (prop, patch, random) => {
  const leaves = new Leaves({ under: false });
  inRows(patch, [-0.3, 0.3], 0.56, random, (x, z) => {
    const size = 0.88 + random() * 0.26;
    const turn = random() * 6.3;
    for (let index = 0; index < 7; index += 1) {
      const low = index % 2 === 0;
      addBlade(leaves, [x, patch.top, z], {
        angle: turn + (index / 7) * Math.PI * 2 + (random() - 0.5) * 0.3,
        from: 0.05,
        to: (low ? 0.33 : 0.27) * size,
        lift: low ? [0.02, 0.07, 0.13, 0.11] : [0.03, 0.12, 0.23, 0.25],
        wide: 0.135 * size,
        curl: [0.045, 0.05],
        shade: 0.9 + random() * 0.22,
        warm: (random() - 0.5) * 0.08,
      });
    }
    const head = icosahedron(0.152 * size, 1)
      .scale(1, 0.88, 1)
      .rotateY(turn);
    prop.shape(
      shaded(head, ({ y }) => 0.86 + y * 1.5),
      '#C3DB9C',
      { x, y: patch.top + 0.135 * size, z },
    );
    // Two leaves still lie half around the head.
    for (const side of [0.4, 3.3])
      addBlade(leaves, [x, patch.top, z], {
        angle: turn + side,
        from: 0.175 * size,
        to: 0.06 * size,
        lift: [0.07, 0.21 * size, 0.27 * size, 0.29 * size],
        wide: 0.115 * size,
        curl: [-0.05, -0.05],
        shade: 1.3,
        warm: 0.06,
      });
  });
  prop.sheet(leaves.build(), '#6D9F6B');
};

/** Xà lách: loose leaves with a wavy edge, the inner ones light and upright. */
function lettuce(outer: string, inner: string): Grower {
  return (prop, patch, random) => {
    const [ruff, heart] = [new Leaves({ under: false }), new Leaves({ under: false })];
    inRows(patch, [-0.34, 0, 0.34], 0.42, random, (x, z) => {
      const size = 0.86 + random() * 0.28;
      const turn = random() * 6.3;
      for (let index = 0; index < 6; index += 1) {
        const wave = index % 2 === 0 ? 1 : -1;
        addBlade(ruff, [x, patch.top, z], {
          angle: turn + (index / 6) * Math.PI * 2,
          from: 0.02,
          to: 0.215 * size,
          lift: [0.01, 0.075, 0.12 + wave * 0.015, 0.09],
          wide: 0.105 * size,
          curl: [0.035 * wave, -0.03 * wave],
          shade: 0.92 + random() * 0.24,
          warm: (random() - 0.5) * 0.1,
        });
      }
      for (let index = 0; index < 3; index += 1)
        addBlade(heart, [x, patch.top, z], {
          angle: turn + 0.5 + (index / 3) * Math.PI * 2,
          from: 0.01,
          to: 0.115 * size,
          lift: [0.05, 0.13, 0.185, 0.2],
          wide: 0.075 * size,
          curl: [0.04, 0.02],
          shade: 1 + random() * 0.16,
        });
    });
    prop.sheet(ruff.build(), outer).sheet(heart.build(), inner);
  };
}

/** A picture that stands upright at a spot, turned to `angle` and leaning a little its own way. */
function stand(
  leaves: Leaves,
  cell: Cell,
  [x, y, z]: Point,
  { angle, half, tall, lean = 0 }: Record<'angle' | 'half' | 'tall', number> & { lean?: number },
  tint: Tint,
  foot?: Tint,
): void {
  const right = new Vector3(Math.cos(angle), 0, Math.sin(angle));
  const up = new Vector3(-right.z * lean, 1, right.x * lean).normalize().multiplyScalar(tall / 2);
  const at = new Vector3(x, y, z).add(up);
  leaves.card(cell, at, right.multiplyScalar(half), up, UP, tint, foot);
}

/** Hành lá: bunches of hollow leaves, white where they come out of the earth. */
const onion: Grower = (prop, patch, random) => {
  const leaves = new Leaves();
  inRows(patch, [-0.4, -0.13, 0.13, 0.4], 0.21, random, (x, z) => {
    const turn = random() * 3;
    const tall = 0.34 + random() * 0.12;
    const tint: Tint = { shade: 1.12 + random() * 0.3, warm: (random() - 0.6) * 0.12 };
    for (const angle of [turn, turn + 1.6])
      stand(
        leaves,
        CELLS.grass,
        [x, patch.top - 0.01, z],
        { angle, half: 0.115, tall, lean: (random() - 0.5) * 0.3 },
        tint,
        { shade: 1.75 },
      );
  });
  prop.sheet(leaves.build(), '#69A552');
};

/** Cải ngồng: mustard greens that have been left to flower, yellow all over. */
const mustard: Grower = (prop, patch, random) => {
  const leaves = new Leaves({ under: false });
  const [stalks, flowers] = [new Leaves(), new Leaves()];
  inRows(patch, [-0.36, 0, 0.36], 0.34, random, (x, z) => {
    const turn = random() * 6.3;
    const tall = 0.66 + random() * 0.24;
    for (let index = 0; index < 3; index += 1)
      addBlade(leaves, [x, patch.top, z], {
        angle: turn + index * 2.1,
        from: 0.02,
        to: 0.25,
        lift: [0.02, 0.15, 0.2, 0.15],
        wide: 0.075,
        curl: [0.02, 0.01],
        shade: 0.9 + random() * 0.3,
      });
    for (const angle of [turn, turn + 1.5])
      stand(
        stalks,
        CELLS.grass,
        [x, patch.top, z],
        { angle, half: 0.13, tall: tall * 0.95 },
        {
          shade: 1.25,
        },
      );
    for (let index = 0; index < 4; index += 1) {
      const angle = turn + index * 1.6;
      const out = index === 0 ? 0 : 0.09;
      stand(
        flowers,
        CELLS.blossom,
        [
          x + Math.cos(angle) * out,
          patch.top + tall * (index === 0 ? 0.74 : 0.56) + random() * 0.07,
          z + Math.sin(angle) * out,
        ],
        { angle: angle + random(), half: 0.062, tall: 0.23, lean: (random() - 0.5) * 0.9 },
        { shade: 1.25 + random() * 0.2 },
      );
    }
  });
  prop
    .sheet(leaves.build(), '#6FA84C')
    .sheet(stalks.build(), '#7DB04F')
    .sheet(flowers.build(), '#F4CE2B');
};

/** Rau muống: a thick mat of long pointed leaves from one edge of the bed to the other. */
const morningGlory: Grower = (prop, patch, random) => {
  const leaves = new Leaves();
  inRows(patch, [-0.42, -0.14, 0.14, 0.42], 0.34, random, (x, z) => {
    const turn = random() * 3;
    const tall = 0.36 + random() * 0.2;
    const [glow, warm] = [1.3 + random() * 0.5, random() * 0.2];
    for (let index = 0; index < 3; index += 1) {
      // The picture shows twigs that hang: here they stand, and spread towards the top.
      const angle = turn + index * 1.05;
      const right = new Vector3(Math.cos(angle), 0, Math.sin(angle)).multiplyScalar(0.23);
      const up = new Vector3((random() - 0.5) * 0.9, -1, (random() - 0.5) * 0.9)
        .normalize()
        .multiplyScalar(tall / 2);
      leaves.card(
        CELLS.bamboo,
        new Vector3(x, patch.top + tall * 0.47, z),
        right,
        up,
        UP,
        { shade: 0.6 },
        { shade: glow, warm },
      );
    }
  });
  prop.sheet(leaves.build(), '#62A34B');
  const dark = loft(
    [-1, -0.94, 0.94, 1].map((share) => ({
      at: [(share * (patch.length - 0.2)) / 2, patch.top, 0] as const,
      wide: Math.abs(share) === 1 ? 0 : 0.5,
      up: Math.abs(share) === 1 ? 0 : 0.15,
      down: 0,
    })),
    { sides: 8 },
  );
  prop.shape(dark, '#3C6B34');
};

const PUMPKIN_RIBS = 8;
export const PUMPKIN_ORANGE = '#E2852B';

/** The ribbed body of a pumpkin around its own middle, in tones for the orange it is painted. */
export function pumpkinBody(radius: number): BufferGeometry {
  const heights = [-0.7, -0.55, 0, 0.5, 0.68, 0.6];
  const reach = [0, 0.66, 1, 0.74, 0.34, 0];
  const body = loft(
    heights.map((height, index) => ({
      at: [0, height * radius, 0] as const,
      wide: (reach[index] ?? 0) * radius,
      up: (reach[index] ?? 0) * radius,
    })),
    {
      sides: PUMPKIN_RIBS * 2,
      up: [0, 0, 1],
      swell: (angle) => 0.94 + 0.08 * Math.cos(angle * PUMPKIN_RIBS),
    },
  );
  return shaded(body, (spot) => {
    const angle = Math.atan2(spot.z, spot.x);
    return 0.93 + 0.13 * Math.cos(angle * PUMPKIN_RIBS) + (spot.y / radius) * 0.16;
  });
}

/** A ribbed pumpkin on its side of the bed, with what is left of its stalk. */
export function addPumpkin(prop: PropBuilder, [x, y, z]: Point, radius: number, turn = 0): void {
  prop.shape(pumpkinBody(radius), PUMPKIN_ORANGE, { x, y: y + radius * 0.68, z, yaw: turn });
  const top = y + radius * 1.28;
  prop.shape(
    tube([x, top - 0.02, z], [x + 0.03, top + 0.07, z + 0.02], 0.024, 5, 0.017),
    PALETTE.leafGreen,
  );
}

/** Bí đỏ: vines with leaves as large as plates, and orange pumpkins among them. */
const pumpkin: Grower = (prop, patch, random) => {
  const leaves = new Leaves({ under: false });
  const [stalks, flowers] = [new Leaves(), new Leaves()];
  const fruits: Point[] = [];
  const count = Math.max(Math.round(patch.length / 1.5), 1);
  for (let index = 0; index < count; index += 1) {
    const x = ((index + 0.5) / count - 0.5) * (patch.length - 0.5) + (random() - 0.5) * 0.3;
    const z = (index % 2 === 0 ? 1 : -1) * (0.2 + random() * 0.12);
    const radius = 0.19 + random() * 0.07;
    addPumpkin(prop, [x, patch.top - 0.015, z], radius, random() * 3);
    fruits.push([x, radius, z]);
  }
  inRows(patch, [-0.45, -0.15, 0.15, 0.45], 0.33, random, (x, z, index) => {
    // The pumpkins are left to be seen.
    if (fruits.some(([atX, radius, atZ]) => Math.hypot(x - atX, z - atZ) < radius + 0.1)) return;
    const tall = 0.16 + random() * 0.17;
    const angle = random() * 6.3;
    addBlade(leaves, [x, patch.top + tall, z], {
      angle,
      from: -0.13,
      to: 0.17,
      lift: [0.0, 0.035, 0.0, -0.035],
      wide: 0.165,
      curl: [0.02, -0.01],
      shade: 0.86 + random() * 0.34,
      warm: (random() - 0.4) * 0.14,
    });
    stand(
      stalks,
      CELLS.grass,
      [x, patch.top, z],
      { angle, half: 0.07, tall: tall + 0.02 },
      { shade: 0.95 },
    );
    if (index % 9 === 4)
      flowers.card(
        CELLS.blossom,
        new Vector3(x + 0.08, patch.top + tall + 0.07, z),
        new Vector3(0.06, 0.02, 0),
        new Vector3(0, 0.03, 0.09),
        UP,
        { shade: 1.3 },
      );
  });
  prop
    .sheet(leaves.build(), '#5F9145')
    .sheet(stalks.build(), '#6C9A4A')
    .sheet(flowers.build(), '#F6B92C');
};

export const LOW_CROPS: Readonly<Record<LowCrop, Grower>> = {
  cabbage,
  lettuce: lettuce('#7DB648', '#B5D96C'),
  'red-lettuce': lettuce('#7E3A4C', '#9CB552'),
  onion,
  mustard,
  'morning-glory': morningGlory,
  pumpkin,
};
