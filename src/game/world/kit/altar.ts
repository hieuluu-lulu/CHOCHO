import { CylinderGeometry, SphereGeometry, TorusGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { PropBuilder, WorldBuilder } from '../WorldBuilder';
import { addBuddha } from './buddha';
import { addFruit } from './feastDishes';
import { MAIN_HALL } from './mainHall';
import { faceted, tube, turned } from './shapes';
import { addLantern, lump } from './streetLife';

const { floor: FLOOR, room: ROOM, table: TABLE, altar: ALTAR } = MAIN_HALL;
const TOP = FLOOR + ROOM;
/** Nobody climbs onto an altar: it blocks up to the beams. */
const UNTOUCHED = ROOM - 0.1;
const LACQUER = '#8E2A1E';
const GILT = '#E2B23C';
const BRONZE = '#8C6B3A';
const SILK = '#FFCB4A';

interface At {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/**
 * What stands in the great hall, in the hall's own coordinates: the altar with the Buddha, the
 * table for what is brought, bell and drum on either side, and silk that hangs from the beams.
 */
export function addAltar(world: WorldBuilder): void {
  world.place({}, (prop) => {
    addShrine(prop);
    addTable(prop);
    addDrum(prop, { x: 6.7, y: FLOOR, z: 3.3 });
    addBell(prop, { x: -6.7, y: FLOOR, z: 3.3 });
    addSilk(prop);
    addMeritBox(prop, { x: -4.1, y: FLOOR, z: -4.5 });
  });
}

/** Phật đài: a stepped altar of lacquer and gilt; candles and lotus on either side of the statue. */
function addShrine(prop: PropBuilder): void {
  const { width, depth, height, z } = ALTAR;
  prop.solidBox(width, UNTOUCHED, depth, { y: FLOOR, z });
  const front = z - depth / 2;
  prop.box(LACQUER, width, height, depth, { y: FLOOR, z }, 'plaster');
  prop.box(GILT, width + 0.12, 0.08, depth + 0.08, { y: FLOOR + height - 0.08, z });
  prop.box(GILT, width + 0.08, 0.1, depth + 0.06, { y: FLOOR, z });
  for (let panel = -3; panel <= 3; panel += 1) {
    const at = { x: panel * (width / 7), z: front - 0.02 };
    prop.box(GILT, width / 7 - 0.16, height - 0.32, 0.04, { ...at, y: FLOOR + 0.16 });
    prop.box('#6E1D15', width / 7 - 0.24, height - 0.4, 0.06, { ...at, y: FLOOR + 0.2 });
    // A lotus in every panel.
    for (const lean of [-0.8, 0, 0.8])
      prop.shape(
        lump(0.05, 0.13, 0.02).translate(0, 0.1, 0).rotateZ(lean),
        lean === 0 ? '#F2A6B8' : '#F7C7CF',
        { ...at, y: FLOOR + height / 2 - 0.12, z: front - 0.06 },
      );
  }
  addBuddha(prop, { y: FLOOR + height, z: z + 0.1 });
  // Behind it a curtain of golden silk between two carved posts.
  prop.box('#C8452E', 4.6, ROOM - height - 0.2, 0.05, { y: FLOOR + height, z: z + depth / 2 });
  for (let fold = -9; fold <= 9; fold += 1)
    prop.shape(
      tube(
        [fold * 0.25, FLOOR + height, z + depth / 2 - 0.05],
        [fold * 0.25, TOP - 0.2, z + depth / 2 - 0.05],
        0.09,
        5,
      ),
      fold % 2 === 0 ? '#D9583A' : '#C8452E',
    );
  const deck = FLOOR + height;
  for (const side of [-1, 1]) {
    addVase(prop, { x: side * 1.75, y: deck, z: front + 0.42 }, 1.25);
    addCandle(prop, { x: side * 2.35, y: deck, z: front + 0.36 }, 0.62);
    addVase(prop, { x: side * 3.05, y: deck, z: front + 0.6 }, 1.5);
    addFruit(prop, { x: side * 2.45, y: deck, z: front + 1.15 });
  }
}

/** The long table in front, under a cloth of yellow silk with a fringe. */
function addTable(prop: PropBuilder): void {
  const { width, depth, height, z } = TABLE;
  prop.solidBox(width, UNTOUCHED, depth, { y: FLOOR, z });
  const y = FLOOR + height;
  prop.box(LACQUER, width, height - 0.06, depth - 0.1, { y: FLOOR, z }, 'wood');
  prop.box(SILK, width + 0.06, 0.05, depth + 0.04, { y: y - 0.05, z });
  prop.box(SILK, width + 0.06, 0.42, 0.03, { y: y - 0.47, z: z - depth / 2 - 0.01 });
  prop.box('#D9443B', width + 0.06, 0.07, 0.04, { y: y - 0.47, z: z - depth / 2 - 0.015 });
  for (let tassel = 0; tassel < 27; tassel += 1)
    prop.box(GILT, 0.05, 0.1, 0.02, {
      x: (tassel / 26 - 0.5) * (width - 0.1),
      y: y - 0.57,
      z: z - depth / 2 - 0.015,
    });
  // In the middle a small urn of bronze; whoever brings something puts it down beside it.
  addUrn(prop, { x: 0, y, z: z + 0.05 });
  for (const side of [-1, 1]) {
    addCandle(prop, { x: side * 0.52, y, z: z + 0.16 }, 0.36);
    addVase(prop, { x: side * 2.3, y, z: z + 0.1 }, 0.95);
    addLamp(prop, { x: side * 0.9, y, z: z + 0.1 });
  }
  addFruit(prop, { x: 1.55, y, z });
}

function addUrn(prop: PropBuilder, at: At): void {
  prop.shape(
    turned(
      [
        [0.1, 0],
        [0.07, 0.05],
        [0.17, 0.13],
        [0.18, 0.2],
        [0.15, 0.25],
        [0.13, 0.25],
        [0, 0.22],
      ],
      12,
    ),
    BRONZE,
    at,
  );
  for (const [x, z] of [
    [0, 0],
    [0.05, 0.03],
    [-0.05, 0.02],
  ] as const) {
    prop.shape(
      tube([at.x + x, at.y + 0.22, at.z + z], [at.x + x * 1.5, at.y + 0.5, at.z + z], 0.007, 3),
      '#B5483C',
    );
    prop.shape(lump(0.012), '#FF8A3C', { x: at.x + x * 1.5, y: at.y + 0.5, z: at.z + z });
  }
}

/** Nến: a red candle on a brass stand, with a flame. */
function addCandle(prop: PropBuilder, at: At, height: number): void {
  const stand = height * 0.4;
  prop.shape(
    turned(
      [
        [0.09, 0],
        [0.09, 0.02],
        [0.02, 0.05],
        [0.02, stand - 0.04],
        [0.08, stand],
        [0, stand],
      ],
      9,
    ),
    GILT,
    at,
  );
  prop.shape(new CylinderGeometry(0.035, 0.04, height - stand, 8), '#C93A2C', {
    ...at,
    y: at.y + (height + stand) / 2,
  });
  prop.shape(lump(0.026, 0.06, 0.026), '#FFC14D', { ...at, y: at.y + height + 0.06 });
  prop.shape(lump(0.014, 0.032, 0.03), '#FFF0B8', { ...at, y: at.y + height + 0.05 });
}

/** Đèn dầu: a little oil lamp of glass. */
function addLamp(prop: PropBuilder, at: At): void {
  prop.shape(
    turned(
      [
        [0.06, 0],
        [0.02, 0.04],
        [0.07, 0.1],
        [0.03, 0.15],
        [0, 0.15],
      ],
      9,
    ),
    '#C7524A',
    at,
  );
  prop.shape(lump(0.02, 0.05, 0.02), '#FFD466', { ...at, y: at.y + 0.2 });
}

/** A vase of lotus, buds and open flowers. */
function addVase(prop: PropBuilder, at: At, size: number): void {
  prop.shape(
    turned(
      [
        [0.07, 0],
        [0.12, 0.12],
        [0.11, 0.2],
        [0.05, 0.3],
        [0.08, 0.36],
        [0, 0.34],
      ],
      10,
    ).scale(size, size, size),
    PALETTE.wallWhite,
    at,
  );
  prop.shape(new TorusGeometry(0.115 * size, 0.012 * size, 4, 12).rotateX(Math.PI / 2), '#3E6FB5', {
    ...at,
    y: at.y + 0.15 * size,
  });
  for (let stem = 0; stem < 6; stem += 1) {
    const angle = stem * 2.4;
    const reach = (stem === 0 ? 0 : 0.17) * size;
    const top = (stem === 0 ? 0.72 : 0.5 + (stem % 3) * 0.08) * size;
    const [x, z] = [at.x + Math.cos(angle) * reach, at.z + Math.sin(angle) * reach];
    prop.shape(tube([at.x, at.y + 0.33 * size, at.z], [x, at.y + top, z], 0.009, 4), '#5E8F3C');
    if (stem % 3 === 2) {
      prop.shape(lump(0.035 * size, 0.07 * size, 0.035 * size), '#EE8FA8', { x, y: at.y + top, z });
      continue;
    }
    prop.shape(lump(0.03 * size), '#F2C94C', { x, y: at.y + top + 0.03 * size, z });
    for (let petal = 0; petal < 6; petal += 1)
      prop.shape(
        lump(0.03 * size, 0.062 * size, 0.014 * size)
          .translate(0, 0.045 * size, 0)
          .rotateX(0.62)
          .rotateY((petal / 6) * Math.PI * 2),
        petal % 2 === 0 ? '#F5A9BC' : '#F9C6D0',
        { x, y: at.y + top - 0.02 * size, z },
      );
  }
}

/** Trống: a great drum of red lacquer on its stand, the skins to the sides. */
function addDrum(prop: PropBuilder, { x, y, z }: At): void {
  prop.solidBox(1.7, UNTOUCHED, 1.3, { x, y, z });
  for (const [aside, ahead] of [
    [-0.55, -0.42],
    [0.55, -0.42],
    [-0.55, 0.42],
    [0.55, 0.42],
  ] as const)
    prop.shape(
      tube([x + aside, y, z + ahead], [x + aside * 0.9, y + 1.15, z + ahead * 0.9], 0.055, 6),
      PALETTE.woodDark,
    );
  for (const ahead of [-0.42, 0.42])
    prop.box(PALETTE.woodDark, 1.2, 0.09, 0.09, { x, y: y + 0.42, z: z + ahead });
  const middle = y + 1.42;
  const drum = turned(
    [
      [0.55, -0.62],
      [0.68, -0.3],
      [0.72, 0],
      [0.68, 0.3],
      [0.55, 0.62],
    ],
    18,
  ).rotateX(Math.PI / 2);
  prop.shape(drum, '#A8301F', { x, y: middle, z });
  for (const side of [-1, 1]) {
    prop.shape(new CylinderGeometry(0.55, 0.55, 0.03, 18).rotateX(Math.PI / 2), '#EBD9AE', {
      x,
      y: middle,
      z: z + side * 0.62,
    });
    prop.shape(new TorusGeometry(0.56, 0.04, 5, 18), GILT, { x, y: middle, z: z + side * 0.58 });
  }
}

/** Đại hồng chung: a bronze bell in a frame of its own, and the beam it is struck with. */
function addBell(prop: PropBuilder, { x, y, z }: At): void {
  prop.solidBox(1.9, UNTOUCHED, 1.4, { x, y, z });
  for (const side of [-1, 1]) {
    prop.cylinder(LACQUER, 0.08, 2.7, { x: x + side * 0.82, y, z, sides: 9 });
    prop.box(PALETTE.woodDark, 0.16, 0.12, 1.1, { x: x + side * 0.82, y, z });
  }
  prop.box(LACQUER, 2.1, 0.16, 0.18, { x, y: y + 2.6, z });
  prop.box(GILT, 2.14, 0.05, 0.2, { x, y: y + 2.76, z });
  const bell = turned(
    [
      [0.5, 0],
      [0.52, 0.06],
      [0.42, 0.22],
      [0.37, 0.7],
      [0.33, 1],
      [0.2, 1.16],
      [0, 1.2],
    ],
    18,
  );
  prop.shape(bell, '#7F6A3E', { x, y: y + 1.15, z });
  for (const [lift, reach] of [
    [0.3, 0.42],
    [0.72, 0.38],
  ] as const)
    prop.shape(new TorusGeometry(reach, 0.02, 4, 18).rotateX(Math.PI / 2), BRONZE, {
      x,
      y: y + 1.15 + lift,
      z,
    });
  prop.shape(new TorusGeometry(0.1, 0.035, 5, 10), BRONZE, { x, y: y + 2.42, z });
  // The beam hangs from two ropes in front of it.
  prop.shape(tube([x, y + 1.45, z - 1], [x, y + 1.45, z - 0.55], 0.07, 8), PALETTE.wood);
  prop.shape(tube([x, y + 1.5, z - 0.9], [x, y + 2.6, z - 0.1], 0.012, 4), PALETTE.straw);
}

/** Phướn and lanterns: long banners before the altar, and lights of silk along the beams. */
function addSilk(prop: PropBuilder): void {
  for (const side of [-1, 1]) {
    const at = { x: side * 3.35, z: 1.5 };
    prop.box(GILT, 0.62, 0.05, 0.05, { ...at, y: TOP - 0.5 });
    prop.box(SILK, 0.5, 1.7, 0.03, { ...at, y: TOP - 2.2 });
    prop.box('#D9443B', 0.36, 1.5, 0.045, { ...at, y: TOP - 2.1 });
    for (const [index, size] of [0.13, 0.1, 0.13].entries())
      prop.shape(new SphereGeometry(size, 10, 6).scale(1, 1, 0.25), GILT, {
        ...at,
        y: TOP - 0.95 - index * 0.42,
      });
    for (const tail of [-0.18, 0, 0.18])
      prop.box(tail === 0 ? '#3E8F6B' : GILT, 0.12, 0.42, 0.02, {
        ...at,
        x: at.x + tail,
        y: TOP - 2.6,
      });
  }
  for (const [x, z] of [
    [-3.4, -3.4],
    [0, -3.4],
    [3.4, -3.4],
    [-1.7, 0.2],
    [1.7, 0.2],
    [-6.8, -1],
    [6.8, -1],
  ] as const) {
    prop.shape(tube([x, TOP, z], [x, TOP - 0.36, z], 0.01, 3), PALETTE.woodDark);
    addLantern(prop, z < -2 ? '#D9443B' : SILK, { x, y: TOP - 0.34, z });
  }
}

/** Hòm công đức: a red box with a slot, by the door. */
function addMeritBox(prop: PropBuilder, { x, y, z }: At): void {
  prop.solidBox(0.62, 0.7, 0.46, { x, y, z });
  prop.box(PALETTE.woodDark, 0.56, 0.1, 0.4, { x, y, z });
  prop.box(LACQUER, 0.6, 0.56, 0.44, { x, y: y + 0.1, z }, 'wood');
  prop.box(GILT, 0.64, 0.04, 0.48, { x, y: y + 0.66, z });
  prop.box(PALETTE.gateCharcoal, 0.24, 0.012, 0.04, { x, y: y + 0.7, z });
  prop.shape(new CylinderGeometry(0.13, 0.13, 0.02, 14).rotateX(Math.PI / 2), GILT, {
    x,
    y: y + 0.4,
    z: z - 0.22,
  });
}

/** Bồ đoàn: a round cushion of saffron cloth to kneel on. */
export function addCushion(
  prop: PropBuilder,
  { x, y = 0, z }: { readonly x: number; readonly y?: number; readonly z: number },
  color = '#C98A2E',
): void {
  const cushion = turned(
    [
      [0.34, 0],
      [0.4, 0.04],
      [0.34, 0.085],
      [0.08, 0.075],
      [0, 0.06],
    ],
    16,
  );
  prop.shape(cushion, color, { x, y, z });
  prop.shape(new TorusGeometry(0.385, 0.014, 4, 18).rotateX(Math.PI / 2), '#8E3B1E', {
    x,
    y: y + 0.045,
    z,
  });
}

/** Mõ: the wooden fish, a carved hollow bell on a little cushion, its mouth towards +Z. */
export function addWoodenFish(prop: PropBuilder, { x, y, z }: At): void {
  prop.shape(lump(0.24, 0.07, 0.24), '#A8301F', { x, y: y + 0.06, z });
  prop.shape(faceted(new SphereGeometry(0.19, 12, 8)), '#9A5A2B', { x, y: y + 0.26, z });
  prop.box('#3A1F12', 0.3, 0.025, 0.12, { x, y: y + 0.24, z: z + 0.12 });
  for (const side of [-1, 1])
    prop.shape(lump(0.03), GILT, { x: x + side * 0.12, y: y + 0.34, z: z + 0.1 });
}
