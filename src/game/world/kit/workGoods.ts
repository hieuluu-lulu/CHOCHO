import { BoxGeometry, TorusGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import {
  BASKET_FOOT,
  basketParts,
  HEAP,
  leafParts,
  PARCEL,
  parcelParts,
} from '../../entities/Player/backLoads';
import type { PropBuilder } from '../WorldBuilder';
import { tube, turned } from './shapes';
import { lump } from './streetLife';

/** Where a table's top is, where its middle, and where the pole over its front edge. */
export interface Table {
  readonly board: number;
  readonly z: number;
  readonly pole: number;
  readonly poleZ: number;
}

interface Place {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw?: number;
}

const PAPERS = ['#C99A62', '#B98A54', '#D8B07A'] as const;
const TWINE = '#7A5A35';
const TEA = ['#8DB83E', '#A9C94A', '#6FA136'] as const;

/** Puts down something that is made to be carried, `[x, y, z]` being where its own middle is. */
function putDown(
  prop: PropBuilder,
  parts: readonly ColoredPart[],
  middle: readonly [x: number, y: number, z: number],
  { x: atX, y: atY, z: atZ, yaw = 0 }: Place,
): void {
  for (const { geometry, color, x = 0, y = 0, z = 0 } of parts) {
    const shape = geometry
      .clone()
      .translate(x - middle[0], y - middle[1], z - middle[2])
      .rotateY(yaw);
    prop.shape(shape, color, { x: atX, y: atY, z: atZ });
  }
}

/** A box in brown paper with twine round it both ways. */
function packet(prop: PropBuilder, w: number, h: number, d: number, tint: number, at: Place): void {
  prop.box(PAPERS[tint % PAPERS.length] ?? PAPERS[0], w, h, d, at);
  prop.box(TWINE, 0.016, h + 0.008, d + 0.008, at);
  prop.box(TWINE, w + 0.008, h + 0.008, 0.016, at);
}

/** Hàng gửi: parcels of all sizes, the book they are entered in, and a dial to weigh them. */
export function layParcels(prop: PropBuilder, { board, z }: Table): void {
  const box = parcelParts(false);
  const foot = [0, PARCEL.y - PARCEL.height / 2, PARCEL.z] as const;
  // Those that go out next, as they go onto somebody's back.
  putDown(prop, box, foot, { x: -0.95, y: board, z: z + 0.08, yaw: Math.PI + 0.12 });
  putDown(prop, box, foot, { x: -0.93, y: board + PARCEL.height, z: z + 0.1, yaw: Math.PI - 0.3 });
  putDown(prop, box, foot, { x: -0.5, y: board, z: z + 0.12, yaw: Math.PI - 0.1 });
  packet(prop, 0.26, 0.12, 0.2, 1, { x: -0.5, y: board + PARCEL.height, z: z + 0.1, yaw: 0.3 });
  packet(prop, 0.34, 0.1, 0.24, 2, { x: -0.62, y: board, z: z - 0.27, yaw: -0.08 });
  packet(prop, 0.2, 0.08, 0.16, 0, { x: -0.6, y: board + 0.1, z: z - 0.27, yaw: 0.35 });
  // The book, open, with a pencil on it.
  prop.box(PALETTE.plasticBlue, 0.4, 0.012, 0.28, { x: 0.12, y: board, z: z - 0.18, yaw: 0.1 });
  for (const side of [-1, 1])
    prop.box(PALETTE.wallWhite, 0.18, 0.02, 0.25, {
      x: 0.12 + side * 0.094,
      y: board + 0.008,
      z: z - 0.18 - side * 0.01,
      yaw: 0.1,
    });
  prop.shape(
    tube([0.12, board + 0.036, z - 0.24], [0.26, board + 0.036, z - 0.12], 0.008, 5),
    PALETTE.gold,
  );
  addDial(prop, { x: 0.8, y: board, z });
  // Under the table and beside it: what is too large for a child.
  packet(prop, 0.5, 0.34, 0.4, 0, { x: -0.7, y: 0, z: z + 0.02, yaw: 0.05 });
  packet(prop, 0.42, 0.42, 0.36, 2, { x: 0.05, y: 0, z: z + 0.05, yaw: -0.1 });
  packet(prop, 0.36, 0.26, 0.3, 1, { x: 0.62, y: 0, z: z + 0.02, yaw: 0.2 });
}

/** Cân đồng hồ: every shop has the same one, with a pan on top and a round face. */
function addDial(prop: PropBuilder, { x, y, z }: Place): void {
  const body = turned(
    [
      [0.15, 0],
      [0.15, 0.03],
      [0.1, 0.06],
      [0.085, 0.24],
      [0, 0.24],
    ],
    4,
  ).rotateY(Math.PI / 4);
  prop.shape(body, PALETTE.leafGreen, { x, y, z });
  prop.cylinder(PALETTE.steel, 0.02, 0.05, { x, y: y + 0.23, z, sides: 6 });
  prop.cylinder(PALETTE.steel, 0.1, 0.04, { x, y: y + 0.27, z, topRadius: 0.19, sides: 14 });
  const face = turned(
    [
      [0, 0],
      [0.082, 0],
      [0.082, 0.02],
      [0, 0.02],
    ],
    16,
  ).rotateX(-Math.PI / 2);
  prop.shape(face, PALETTE.wallWhite, { x, y: y + 0.14, z: z - 0.09 });
  const rim = new TorusGeometry(0.084, 0.01, 5, 18);
  prop.shape(rim, PALETTE.steel, { x, y: y + 0.14, z: z - 0.108 });
  prop.shape(new BoxGeometry(0.012, 0.06, 0.006).translate(0, 0.024, 0).rotateZ(0.7), '#C8402F', {
    x,
    y: y + 0.14,
    z: z - 0.114,
  });
}

/** Chè tươi: leaves spread on flat baskets, creels to be taken along, and scales on a hook. */
export function layTea(prop: PropBuilder, { board, z, pole, poleZ }: Table): void {
  for (const [index, x] of [-0.86, -0.12].entries()) {
    // Nia: a wide flat basket, with the morning's leaves drying on it.
    const tray = turned(
      [
        [0.3, 0],
        [0.34, 0.05],
        [0.35, 0.05],
        [0.31, 0.02],
        [0, 0.02],
      ],
      18,
    );
    prop.shape(tray, PALETTE.straw, { x, y: board, z });
    for (let leaf = 0; leaf < 22; leaf += 1) {
      const angle = leaf * 2.4 + index;
      const out = Math.sqrt(leaf / 22) * 0.27;
      prop.shape(lump(0.045, 0.02, 0.07), TEA[leaf % TEA.length] ?? TEA[0], {
        x: x + Math.cos(angle) * out,
        y: board + 0.045 - out * 0.05,
        z: z + Math.sin(angle) * out,
        yaw: angle * 1.7,
      });
    }
  }
  // Baskets for whoever comes to pick: two on the ground in front, one full on the table's end.
  const creel = basketParts(false);
  const end = { x: 0.82, y: board, z: z + 0.04 };
  putDown(prop, creel, BASKET_FOOT, end);
  putDown(prop, leafParts(), [0, BASKET_FOOT[1] - HEAP.most, 0], end);
  for (const [x, along] of [
    [-1.28, -0.72],
    [1.28, -0.66],
  ] as const)
    putDown(prop, creel, BASKET_FOOT, { x, y: 0, z: z + along });
  // The scales: a brass bow on a rope, with a hook under it.
  const x = 0.36;
  prop.shape(tube([x, pole, poleZ], [x, pole - 0.2, poleZ], 0.01, 4), PALETTE.bark);
  prop.cylinder(PALETTE.gold, 0.075, 0.2, { x, y: pole - 0.4, z: poleZ, sides: 12 });
  prop.box(PALETTE.wallWhite, 0.07, 0.14, 0.012, { x, y: pole - 0.37, z: poleZ - 0.074 });
  prop.box('#C8402F', 0.05, 0.012, 0.012, { x, y: pole - 0.31, z: poleZ - 0.08 });
  prop.shape(tube([x, pole - 0.4, poleZ], [x, pole - 0.52, poleZ], 0.008, 4), PALETTE.steel);
  prop.shape(new TorusGeometry(0.035, 0.008, 4, 10, Math.PI * 1.4), PALETTE.steel, {
    x,
    y: pole - 0.555,
    z: poleZ,
  });
}
