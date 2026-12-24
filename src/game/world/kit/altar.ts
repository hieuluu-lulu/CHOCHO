import { Color, CylinderGeometry, SphereGeometry, TorusGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { PropBuilder, WorldBuilder } from '../WorldBuilder';
import {
  addAltarVase,
  addCandlestick,
  addFruitDish,
  addIncenseBowl,
  addLotusLamp,
  addSingingBowl,
} from './altarWare';
import { addBuddha } from './buddha';
import { gathered, scalloped, sheet } from './drapes';
import { MAIN_HALL } from './mainHall';
import { addStalk, LOTUS_PINK, LOTUS_WHITE } from './petals';
import { faceted, tube, turned } from './shapes';
import { addGiltLotus, addShrineBackdrop } from './shrineBackdrop';
import { addLantern, lump } from './streetLife';

const { floor: FLOOR, room: ROOM, table: TABLE, altar: ALTAR } = MAIN_HALL;
const TOP = FLOOR + ROOM;
/** Nobody climbs onto an altar: it blocks up to the beams. */
const UNTOUCHED = ROOM - 0.1;
const LACQUER = '#8E2A1E';
const GILT = '#E2B23C';
const BRONZE = '#8C6B3A';
const SILK = '#FFCB4A';
const SATIN = '#F6C73A';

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
    for (const side of [-1, 1]) addLotusPainting(prop, side * 5.55);
    addDrum(prop, { x: 6.7, y: FLOOR, z: 3.3 });
    addBell(prop, { x: -6.7, y: FLOOR, z: 3.3 });
    addSilk(prop);
    addSingingBowl(prop, { x: -3.3, y: FLOOR, z: 1.3 }, UNTOUCHED);
    addMeritBox(prop, { x: -4.1, y: FLOOR, z: -4.5 });
  });
}

/**
 * Phật đài: the altar of lacquer and gilt under a carved frame, with the Buddha on it. To either
 * side of him stand lamps like lotus, golden chrysanthemums and fruit.
 */
function addShrine(prop: PropBuilder): void {
  const { width, depth, height, z } = ALTAR;
  prop.solidBox(width, UNTOUCHED, depth, { y: FLOOR, z });
  const front = z - depth / 2;
  const deck = FLOOR + height;
  prop.box(LACQUER, width, height, depth, { y: FLOOR, z }, 'plaster');
  // Moulded like a chest: a foot, a throat with panels, and a top that stands out.
  for (const [y, high, out] of [
    [0, 0.1, 0.08],
    [0.1, 0.05, 0.04],
    [height - 0.2, 0.05, 0.04],
    [height - 0.15, 0.06, 0.08],
    [height - 0.09, 0.09, 0.12],
  ] as const)
    prop.box(y === 0.1 || y === height - 0.15 ? '#7A2116' : GILT, width + out, high, depth + out, {
      y: FLOOR + y,
      z,
    });
  prop.box('#5E1710', width + 0.02, 0.02, depth + 0.02, { y: deck - 0.015, z });
  for (let panel = -3; panel <= 3; panel += 1) {
    const at = { x: panel * (width / 7), z: front - 0.02 };
    prop.box(GILT, width / 7 - 0.14, height - 0.44, 0.04, { ...at, y: FLOOR + 0.19 });
    prop.box('#6E1D15', width / 7 - 0.2, height - 0.5, 0.06, { ...at, y: FLOOR + 0.22 });
    addGiltLotus(prop, 0.28, { x: at.x, y: FLOOR + height / 2, z: front - 0.055 });
  }
  addShrineBackdrop(prop, { y: deck, z: z + depth / 2 - 0.06, width: 4.5, height: ROOM - height });
  // He sits a step higher than the rest, on eight corners of carved wood.
  const step = { x: 0, y: deck, z: z + 0.22 };
  for (const [reach, from, high, color] of [
    [1.06, 0, 0.05, GILT],
    [1.02, 0.05, 0.05, '#7A2116'],
    [0.98, 0.1, 0.03, GILT],
  ] as const)
    prop.shape(new CylinderGeometry(reach, reach, high, 8).rotateY(Math.PI / 8), color, {
      ...step,
      y: deck + from + high / 2,
    });
  addBuddha(prop, { y: deck + 0.13, z: step.z });
  for (const side of [-1, 1]) {
    addLotusLamp(prop, { x: side * 1.42, y: deck, z: front + 0.34 }, 0.8);
    addAltarVase(prop, { x: side * 2.08, y: deck, z: front + 0.5 }, 1.15, 'chrysanthemum');
    addFruitDish(
      prop,
      { x: side * 2.72, y: deck, z: front + 0.36 },
      0.95,
      side > 0 ? '#F08A24' : '#E9B93C',
    );
    addCandlestick(prop, { x: side * 3.2, y: deck, z: front + 0.3 }, 0.78);
  }
}

/** The long table in front, under yellow satin that falls to the floor, with a border over it. */
function addTable(prop: PropBuilder): void {
  const { width, depth, height, z } = TABLE;
  prop.solidBox(width, UNTOUCHED, depth, { y: FLOOR, z });
  const y = FLOOR + height;
  const front = z - depth / 2;
  prop.box('#5A2118', width - 0.1, height - 0.06, depth - 0.14, { y: FLOOR, z });
  prop.shape(gathered(width + 0.02, height - 0.06, 30, SATIN, 0.024), '#FFFFFF', {
    y: y - 0.05,
    z: front,
  });
  for (const side of [-1, 1])
    prop.shape(
      gathered(depth, height - 0.06, 6, SATIN, 0.022).rotateY((side * -Math.PI) / 2),
      '#FFFFFF',
      { x: side * (width / 2), y: y - 0.05, z },
    );
  // The cover: red silk with a rim of gold, and a lotus on every other tongue of its border.
  prop.box('#B52A22', width + 0.1, 0.035, depth + 0.1, { y: y - 0.035, z });
  prop.box('#F0C24A', width + 0.12, 0.012, depth + 0.12, { y: y - 0.042, z });
  prop.shape(scalloped(width + 0.1, 0.34, 9, '#C4302A', '#F6CC58'), '#FFFFFF', {
    y: y - 0.02,
    z: front - 0.055,
  });
  for (const side of [-1, 1])
    prop.shape(
      scalloped(depth + 0.1, 0.34, 2, '#C4302A', '#F6CC58').rotateY((side * -Math.PI) / 2),
      '#FFFFFF',
      { x: side * (width / 2 + 0.055), y: y - 0.02, z },
    );
  for (let tongue = 0; tongue < 9; tongue += 1) {
    const x = ((tongue + 0.5) / 9 - 0.5) * (width + 0.1);
    addGiltLotus(prop, 0.13, { x, y: y - 0.16, z: front - 0.085 });
    prop.shape(new CylinderGeometry(0.008, 0.026, 0.1, 6), '#F0C24A', {
      x,
      y: y - 0.4,
      z: front - 0.07,
    });
  }
  // In the middle the incense; whoever brings something puts it down beside it.
  addIncenseBowl(prop, { x: 0, y, z: z + 0.1 }, 0.95);
  for (const side of [-1, 1]) {
    addCandlestick(prop, { x: side * 0.52, y, z: z + 0.2 }, 0.44);
    addAltarVase(prop, { x: side * 2.32, y, z: z + 0.12 }, 0.72, 'lotus');
    // Three little cups of clear water on either side.
    for (let cup = 0; cup < 3; cup += 1)
      prop.shape(
        turned(
          [
            [0.022, 0],
            [0.036, 0.045],
            [0.031, 0.043],
            [0, 0.03],
          ],
          9,
        ),
        '#EAF4F6',
        { x: side * (0.78 + cup * 0.1), y, z: z - 0.16 },
      );
  }
  addFruitDish(prop, { x: 1.55, y, z: z + 0.06 }, 0.8, '#E8662A');
}

/** Tranh sen: a lotus pond, painted on a tall panel on the wall to either side of the altar. */
function addLotusPainting(prop: PropBuilder, x: number): void {
  const [width, height, y] = [1.9, 2.3, FLOOR + 1.05];
  const z = MAIN_HALL.depth / 2 - 0.31;
  prop.box('#6B1F16', width + 0.2, height + 0.2, 0.05, { x, y: y - 0.1, z });
  prop.box(GILT, width + 0.08, height + 0.08, 0.06, { x, y: y - 0.04, z });
  const [low, high] = [new Color('#8FC7B4'), new Color('#FFF3CF')];
  const paper = sheet({
    width,
    height,
    columns: 2,
    rows: 10,
    depth: () => 0,
    tone: (_across, down, tint) => tint.copy(high).lerp(low, down ** 2.2),
  });
  prop.shape(paper, '#FFFFFF', { x, y: y + height, z: z - 0.04 });
  const side = Math.sign(x);
  for (const [dx, top, size, bloom] of [
    [0.1, 1.72, 0.52, LOTUS_PINK],
    [-0.42, 1.2, 0.44, LOTUS_WHITE],
    [0.52, 0.98, 0.36, LOTUS_PINK],
  ] as const) {
    const at = { x: x + dx * side, y: y + top, z: z - 0.065 };
    addStalk(prop, [at.x - 0.12 * side, y + 0.02, at.z], [at.x, at.y - size * 0.36, at.z], 0.014);
    addGiltLotus(prop, size, at, bloom);
  }
  for (const [dx, rise, reach, color] of [
    [-0.5, 0.42, 0.34, '#4F9460'],
    [0.34, 0.5, 0.4, '#6BAA62'],
    [-0.05, 0.22, 0.3, '#3F8058'],
  ] as const) {
    const pad = new CylinderGeometry(reach, reach, 0.012, 20).rotateX(Math.PI / 2);
    prop.shape(pad.scale(1, 0.46, 1), color, { x: x + dx * side, y: y + rise, z: z - 0.055 });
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
