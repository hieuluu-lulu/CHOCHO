import { BoxGeometry, IcosahedronGeometry, TorusGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { Facets } from './facets';
import { layGifts } from './gifts';
import { addLettering } from './lettering';
import { tube, turned, type Point } from './shapes';
import { layParcels, layTea, type Table } from './workGoods';

export const MARKET_STALL_WIDTH = 3;
export const MARKET_STALL_DEPTH = 2.3;

/** What a stall sells; it decides what lies on its table and hangs from its roof. */
export type StallGoods =
  'fruit' | 'greens' | 'pots' | 'cloth' | 'toys' | 'fish' | 'repairs' | 'gifts' | 'parcels' | 'tea';

export interface MarketStallOptions extends Offset {
  /** Colour of the stripes of the awning, between stripes of unbleached cloth. */
  readonly awning: string;
  readonly goods: StallGoods;
  /** What is written on a board over its front, if anything. */
  readonly sign?: string;
}

const HALF_X = MARKET_STALL_WIDTH / 2;
const HALF_Z = MARKET_STALL_DEPTH / 2;
/** Underside of the awning at its front edge, and its rise per meter towards the back. */
const EAVE = 2.35;
const PITCH = 0.22;
/** Nothing of the stall reaches higher. */
const TOP = 3.15;
const POST = { inset: 0.1, radius: 0.045, solid: 0.16 };
/** As high as the elbows of whoever stands at it, and no deeper than two can reach across. */
const TABLE = { width: 2.5, depth: 0.82, height: 0.54, z: -HALF_Z + 0.66 };
/** From the middle of a stall to where one stands at its table: right in front of it. */
export const MARKET_STALL_FRONT = -TABLE.z + TABLE.depth / 2 + 0.33;
const STRIPES = 8;
const CLOTH = '#F1E3C2';
const WICKER = '#C89B5A';

/** Underside of the awning above a spot `z` from the middle. */
const under = (z: number): number => EAVE + PITCH * (z + HALF_Z);
/** Top of the table, on which the goods lie. */
const BOARD = TABLE.height;
/** What whoever lays something out on it has to know. */
const LAID: Table = {
  board: BOARD,
  z: TABLE.z,
  pole: under(-HALF_Z + 0.2) - 0.08,
  poleZ: -HALF_Z + 0.2,
};

/**
 * Sạp chợ: a market stall, open towards -Z. A striped cloth awning on four bamboo posts over a
 * plank table on trestles, with what it sells laid out on it, a woven mat across its back and
 * a low one along each side of the seller's place. The table and the low mats can be stood on;
 * the awning blocks from above head height. Everything stays within `MARKET_STALL_WIDTH` by
 * `MARKET_STALL_DEPTH` around the origin.
 */
export function addMarketStall(
  world: WorldBuilder,
  { awning, goods, sign, ...origin }: MarketStallOptions,
): void {
  world.place(origin, (prop) => {
    addAwning(prop, awning);
    addFrame(prop);
    addMats(prop);
    addTable(prop);
    GOODS[goods](prop);
    if (sign !== undefined) addSign(prop, sign);
  });
}

/** A painted board that stands on the front edge of the awning. */
function addSign(prop: PropBuilder, text: string): void {
  const [y, z] = [under(-HALF_Z) + 0.06, -HALF_Z - 0.1];
  prop.box(PALETTE.turquoiseDeep, 2.3, 0.44, 0.05, { y, z });
  prop.box(PALETTE.gold, 2.4, 0.045, 0.07, { y: y + 0.42, z });
  prop.box(PALETTE.gold, 2.4, 0.045, 0.07, { y: y - 0.02, z });
  addLettering(prop, text, {
    x: 0,
    y: y + 0.09,
    z: z - 0.025,
    height: 0.22,
    color: PALETTE.sunlitCream,
    depth: 0.03,
  });
}

/** Cloth in stripes, sloping down to the front, with a scalloped edge hanging from it. */
function addAwning(prop: PropBuilder, color: string): void {
  prop.solidBox(MARKET_STALL_WIDTH, TOP - EAVE, MARKET_STALL_DEPTH, { y: EAVE });
  const slope = Math.atan(PITCH);
  const length = MARKET_STALL_DEPTH / Math.cos(slope) + 0.3;
  const stripe = (MARKET_STALL_WIDTH + 0.2) / STRIPES;
  const edge = new Facets();
  for (let index = 0; index < STRIPES; index += 1) {
    const x = -HALF_X - 0.1 + (index + 0.5) * stripe;
    const tint = index % 2 === 0 ? color : CLOTH;
    const strip = new BoxGeometry(stripe, 0.03, length)
      .rotateX(-slope)
      .translate(x, under(0) + 0.05, 0);
    prop.shape(strip, tint);
    // One scallop under every stripe, in the colour of its neighbour.
    const [left, right, y, z] = [
      x - stripe / 2,
      x + stripe / 2,
      under(-HALF_Z) - 0.01,
      -HALF_Z - 0.15,
    ];
    edge.triangle([left, y, z], [right, y, z], [x, y - 0.14, z], [x, y, z + 1]);
    edge.triangle([left, y, z], [right, y, z], [x, y - 0.14, z], [x, y, z - 1]);
  }
  prop.shape(edge.build(), color);
}

/** Four bamboo posts and the poles that tie them together under the cloth. */
function addFrame(prop: PropBuilder): void {
  const [x, z] = [HALF_X - POST.inset, HALF_Z - POST.inset];
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const at = { x: side * x, z: end * z };
      prop.cylinder(PALETTE.bamboo, POST.radius, under(at.z), { ...at, sides: 6 });
      prop.solidBox(POST.solid, TOP, POST.solid, at);
    }
    const beam = tube([side * x, under(-z) - 0.05, -z], [side * x, under(z) - 0.05, z], 0.03);
    prop.shape(beam, PALETTE.bambooOld);
  }
  for (const end of [-1, 1]) {
    const y = under(end * z) - 0.05;
    prop.shape(tube([-x, y, end * z], [x, y, end * z], 0.03), PALETTE.bambooOld);
  }
}

/**
 * Phên: a mat of woven bamboo closes the back up to the cloth, and a low one each side keeps
 * dogs and wind out of the seller's place.
 */
function addMats(prop: PropBuilder): void {
  const back = HALF_Z - 0.04;
  prop.solidBox(MARKET_STALL_WIDTH - 0.1, TOP, 0.08, { z: back });
  prop.box(
    PALETTE.bambooOld,
    MARKET_STALL_WIDTH - 0.2,
    under(back) - 0.1,
    0.05,
    { z: back },
    'wood',
  );
  for (const y of [0.9, 1.8]) {
    prop.shape(
      tube([-HALF_X + 0.1, y, back - 0.04], [HALF_X - 0.1, y, back - 0.04], 0.025),
      PALETTE.bamboo,
    );
  }
  const from = TABLE.z + TABLE.depth / 2;
  const length = HALF_Z - from;
  for (const side of [-1, 1]) {
    const at = { x: side * (HALF_X - 0.06), z: from + length / 2 };
    prop.solidBox(0.1, 1, length, at);
    prop.box(PALETTE.bambooOld, 0.05, 0.96, length - 0.04, at, 'wood');
    prop.shape(tube([at.x, 0.98, from], [at.x, 0.98, HALF_Z - 0.1], 0.028), PALETTE.bamboo);
  }
}

/** Planks on two trestles, a stool behind them and a basket on the ground beside. */
function addTable(prop: PropBuilder): void {
  const { width, depth, height, z } = TABLE;
  prop.solidBox(width, height, depth, { z });
  prop.box(PALETTE.wood, width, 0.05, depth, { y: height - 0.05, z }, 'wood');
  for (const side of [-1, 1]) {
    const x = side * (width / 2 - 0.3);
    for (const lean of [-1, 1]) {
      const foot: Point = [x, 0, z + lean * (depth / 2 - 0.05)];
      const head: Point = [x, height - 0.05, z + lean * 0.1];
      prop.shape(tube(foot, head, 0.035, 5), PALETTE.woodDark);
    }
    prop.shape(tube([x, 0.3, z - 0.3], [x, 0.3, z + 0.3], 0.025, 4), PALETTE.woodDark);
  }
  // The seller's stool, pushed back.
  prop.solidBox(0.34, 0.34, 0.34, { x: 0.5, z: HALF_Z - 0.5 });
  prop.cylinder(PALETTE.plasticRed, 0.16, 0.05, { x: 0.5, y: 0.29, z: HALF_Z - 0.5, sides: 8 });
  for (const [dx, dz] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const) {
    const leg = { x: 0.5 + dx * 0.11, z: HALF_Z - 0.5 + dz * 0.11, sides: 4 };
    prop.cylinder(PALETTE.plasticRed, 0.02, 0.29, leg);
  }
}

/** A shallow round basket standing at a spot, as wide as `radius`. Returns the height of its rim. */
function basket(prop: PropBuilder, x: number, y: number, z: number, radius: number): number {
  const shell = turned(
    [
      [radius * 0.72, 0],
      [radius, 0.1],
      [radius * 1.02, 0.13],
      [radius * 0.9, 0.1],
      [0, 0.06],
    ],
    10,
  );
  prop.shape(shell, WICKER, { x, y, z });
  return y + 0.1;
}

/** A heap of round things in a basket: a ring of them and one on top. */
function heap(
  prop: PropBuilder,
  x: number,
  y: number,
  z: number,
  size: number,
  colors: readonly string[],
): void {
  for (let index = 0; index < 6; index += 1) {
    const angle = (index / 6) * Math.PI * 2 + x;
    const [dx, dz] = [Math.cos(angle) * size * 1.25, Math.sin(angle) * size * 1.25];
    const color = colors[index % colors.length] ?? PALETTE.gold;
    prop.shape(new IcosahedronGeometry(size, 0), color, {
      x: x + dx,
      y: y + size * 0.6,
      z: z + dz,
    });
  }
  const top = colors[0] ?? PALETTE.gold;
  prop.shape(new IcosahedronGeometry(size, 0), top, { x, y: y + size * 1.5, z, yaw: 0.6 });
}

const GOODS: Readonly<Record<StallGoods, (prop: PropBuilder) => void>> = {
  /** Oranges, dragon fruit and guavas in baskets, and hands of bananas hanging from the roof. */
  fruit(prop) {
    const sorts = [
      [PALETTE.warningOrange, PALETTE.arecaNut],
      ['#D9478A', '#C13C7C'],
      [PALETTE.riceYoung, PALETTE.banana],
    ] as const;
    sorts.forEach((colors, index) => {
      const x = -0.82 + index * 0.82;
      const rim = basket(prop, x, BOARD, TABLE.z, 0.34);
      heap(prop, x, rim - 0.04, TABLE.z, 0.09, colors);
    });
    for (const x of [-0.9, 0.2, 1.05]) {
      const [y, z] = [under(-HALF_Z + 0.2) - 0.08, -HALF_Z + 0.2];
      prop.shape(tube([x, y, z], [x, y - 0.12, z], 0.012, 4), PALETTE.bark);
      for (let finger = -2; finger <= 2; finger += 1) {
        const from: Point = [x + finger * 0.035, y - 0.1, z];
        const to: Point = [x + finger * 0.05, y - 0.33, z - 0.04 + Math.abs(finger) * 0.015];
        prop.shape(tube(from, to, 0.024, 4), PALETTE.gold);
      }
    }
  },

  /** Bunches of greens, white radishes, aubergines and a basket of limes. */
  greens(prop) {
    for (let bunch = 0; bunch < 5; bunch += 1) {
      const x = -1.05 + bunch * 0.3;
      const leaves = new IcosahedronGeometry(0.13, 0).scale(1, 0.55, 1.7);
      const tint = bunch % 2 === 0 ? PALETTE.leafGreen : PALETTE.banana;
      prop.shape(leaves, tint, { x, y: BOARD + 0.07, z: TABLE.z - 0.1, yaw: bunch * 0.7 });
      prop.shape(
        tube([x, BOARD + 0.04, TABLE.z + 0.1], [x, BOARD + 0.05, TABLE.z + 0.36], 0.03, 5, 0.012),
        PALETTE.wallWhite,
      );
    }
    for (let index = 0; index < 4; index += 1) {
      const x = 0.55 + (index % 2) * 0.16;
      const z = TABLE.z - 0.2 + Math.floor(index / 2) * 0.22;
      const aubergine = new IcosahedronGeometry(0.07, 0).scale(0.8, 0.8, 1.9);
      prop.shape(aubergine, '#6B3F7A', { x, y: BOARD + 0.06, z, yaw: 0.4 + index });
    }
    const rim = basket(prop, 0.92, BOARD, TABLE.z + 0.14, 0.24);
    heap(prop, 0.92, rim - 0.03, TABLE.z + 0.14, 0.05, [PALETTE.riceGreen, PALETTE.leafLight]);
  },

  /** Earthenware: jars, cooking pots with lids and a stack of bowls. */
  pots(prop) {
    const jar = (x: number, z: number, scale: number, color: string): void => {
      const shape = turned(
        [
          [0.1, 0],
          [0.19, 0.12],
          [0.2, 0.24],
          [0.12, 0.36],
          [0.14, 0.4],
          [0, 0.4],
        ],
        9,
      ).scale(scale, scale, scale);
      prop.shape(shape, color, { x, y: BOARD, z });
    };
    jar(-0.95, TABLE.z, 1.15, PALETTE.clayJar);
    jar(-0.45, TABLE.z + 0.16, 0.85, PALETTE.pot);
    jar(-0.1, TABLE.z - 0.18, 0.7, PALETTE.laterite);
    for (const [x, color] of [
      [0.4, PALETTE.pot],
      [0.9, PALETTE.clayJar],
    ] as const) {
      const pot = turned(
        [
          [0.14, 0],
          [0.2, 0.08],
          [0.2, 0.16],
          [0.17, 0.2],
          [0.06, 0.25],
          [0.04, 0.3],
          [0, 0.3],
        ],
        9,
      );
      prop.shape(pot, color, { x, y: BOARD, z: TABLE.z + 0.05 });
    }
    for (let bowl = 0; bowl < 5; bowl += 1) {
      const y = BOARD + bowl * 0.035;
      prop.cylinder(PALETTE.wallBlue, 0.11, 0.035, {
        x: 0.65,
        y,
        z: TABLE.z - 0.3,
        topRadius: 0.14,
        sides: 9,
      });
    }
  },

  /** Bolts of cloth on the table and lengths of it hanging from the roof. */
  cloth(prop) {
    const dyes = [
      PALETTE.plasticRed,
      PALETTE.gold,
      PALETTE.accentTurquoise,
      '#8A5FB0',
      PALETTE.wallPink,
    ];
    dyes.forEach((color, index) => {
      const x = -1 + index * 0.5;
      const bolt = tube(
        [x, BOARD + 0.09, TABLE.z - 0.38],
        [x, BOARD + 0.09, TABLE.z + 0.38],
        0.09,
        8,
      );
      prop.shape(bolt, color);
      prop.shape(
        tube([x, BOARD + 0.09, TABLE.z - 0.4], [x, BOARD + 0.09, TABLE.z + 0.4], 0.03, 6),
        PALETTE.sunlitCream,
      );
    });
    dyes.slice(0, 4).forEach((color, index) => {
      const x = -0.9 + index * 0.6;
      const z = HALF_Z - 0.24;
      const height = 0.72 - (index % 2) * 0.16;
      prop.box(color, 0.44, height, 0.02, { x, y: under(z) - 0.08 - height, z });
    });
  },

  /** Tò he on sticks, paper masks and pinwheels: everything a child wants. */
  toys(prop) {
    const paints = [
      PALETTE.plasticRed,
      PALETTE.gold,
      PALETTE.leafGreen,
      PALETTE.plasticBlue,
      '#D9478A',
    ];
    // A block of banana trunk with the dough figures stuck into it.
    prop.box(PALETTE.banana, 0.9, 0.14, 0.24, { x: -0.7, y: BOARD, z: TABLE.z });
    for (let figure = 0; figure < 6; figure += 1) {
      const x = -1.05 + figure * 0.14;
      const lean = (figure % 3) * 0.03 - 0.03;
      const tip: Point = [x + lean, BOARD + 0.5, TABLE.z];
      prop.shape(tube([x, BOARD + 0.12, TABLE.z], tip, 0.008, 3), PALETTE.bambooOld);
      const color = paints[figure % paints.length] ?? PALETTE.gold;
      prop.shape(new IcosahedronGeometry(0.055, 0), color, { x: tip[0], y: tip[1], z: tip[2] });
      const crest = paints[(figure + 2) % paints.length] ?? PALETTE.gold;
      prop.shape(new IcosahedronGeometry(0.03, 0), crest, {
        x: tip[0],
        y: tip[1] + 0.07,
        z: tip[2],
      });
    }
    // Masks hang in a row from the back pole.
    for (let mask = 0; mask < 4; mask += 1) {
      const x = -0.75 + mask * 0.5;
      const z = HALF_Z - 0.2;
      const y = under(z) - 0.5;
      const face = new IcosahedronGeometry(0.15, 1).scale(1, 1.2, 0.35);
      prop.shape(face, mask % 2 === 0 ? PALETTE.wallWhite : PALETTE.paperRed, { x, y, z });
      for (const side of [-1, 1]) {
        prop.box(PALETTE.rubber, 0.045, 0.03, 0.02, {
          x: x + side * 0.055,
          y: y + 0.03,
          z: z - 0.06,
        });
      }
      prop.box(PALETTE.plasticRed, 0.09, 0.02, 0.02, { x, y: y - 0.09, z: z - 0.05 });
    }
    // Pinwheels in a jar.
    prop.cylinder(PALETTE.wallBlue, 0.09, 0.2, { x: 0.75, y: BOARD, z: TABLE.z + 0.1, sides: 8 });
    for (let wheel = 0; wheel < 3; wheel += 1) {
      const x = 0.62 + wheel * 0.14;
      const top = BOARD + 0.55 + (wheel % 2) * 0.1;
      prop.shape(
        tube([x, BOARD + 0.1, TABLE.z + 0.1], [x, top, TABLE.z + 0.1], 0.007, 3),
        PALETTE.bambooOld,
      );
      for (let blade = 0; blade < 4; blade += 1) {
        const sail = new BoxGeometry(0.11, 0.05, 0.008)
          .translate(0.055, 0, 0)
          .rotateZ((blade * Math.PI) / 2 + wheel);
        prop.shape(sail, paints[(blade + wheel) % paints.length] ?? PALETTE.gold, {
          x,
          y: top,
          z: TABLE.z + 0.08,
        });
      }
    }
  },

  /** Fish on a tray of banana leaves, a tub of water and the scales. */
  fish(prop) {
    prop.box(PALETTE.banana, 1.3, 0.02, 0.7, { x: -0.5, y: BOARD, z: TABLE.z });
    for (let index = 0; index < 7; index += 1) {
      const x = -1.02 + (index % 4) * 0.34;
      const z = TABLE.z - 0.16 + Math.floor(index / 4) * 0.32;
      const body = new IcosahedronGeometry(0.09, 0).scale(1.9, 0.5, 0.75);
      prop.shape(body, index % 3 === 0 ? PALETTE.tinRoof : PALETTE.steel, {
        x,
        y: BOARD + 0.05,
        z,
        yaw: 0.2,
      });
      const tail = new Facets().triangle(
        [0, 0.05, 0],
        [0.1, 0.05, -0.07],
        [0.1, 0.05, 0.07],
        [0, -1, 0],
      );
      prop.shape(tail.build(), PALETTE.gateCharcoal, { x: x + 0.15, y: BOARD + 0.02, z, yaw: 0.2 });
    }
    // A tub with the live ones, and a hanging scale.
    prop.cylinder(PALETTE.plasticBlue, 0.26, 0.2, {
      x: 0.78,
      y: BOARD,
      z: TABLE.z,
      topRadius: 0.3,
      sides: 10,
    });
    prop.cylinder(PALETTE.water, 0.27, 0.01, { x: 0.78, y: BOARD + 0.17, z: TABLE.z, sides: 10 });
    const [x, z] = [0.1, -HALF_Z + 0.3];
    const y = under(z) - 0.08;
    prop.shape(tube([x, y, z], [x, y - 0.4, z], 0.008, 3), PALETTE.gateCharcoal);
    prop.cylinder(PALETTE.steel, 0.1, 0.03, { x, y: y - 0.45, z, sides: 8 });
  },

  /** Giỏ quà: baskets for the altar, as the player takes them along, and what goes into them. */
  gifts(prop) {
    layGifts(prop, LAID.board, LAID.z, LAID.pole, LAID.poleZ);
  },

  /** Parcels to be delivered. */
  parcels(prop) {
    layParcels(prop, LAID);
  },

  /** Fresh tea, and the scales on which it is weighed. */
  tea(prop) {
    layTea(prop, LAID);
  },

  /** Sửa xe: wheels and tyres hung up, a pump, a basin for finding the hole, and the tools. */
  repairs(prop) {
    for (const [x, tilt] of [
      [-0.95, 0.15],
      [-0.2, -0.1],
      [0.6, 0.2],
    ] as const) {
      const z = HALF_Z - 0.22;
      const y = under(z) - 0.42;
      const tyre = new TorusGeometry(0.29, 0.03, 5, 14).rotateZ(tilt);
      prop.shape(tyre, PALETTE.rubber, { x, y, z });
      const rim = new TorusGeometry(0.25, 0.012, 4, 14).rotateZ(tilt);
      prop.shape(rim, PALETTE.steel, { x, y, z });
      prop.shape(tube([x, y + 0.29, z], [x, y + 0.4, z], 0.008, 3), PALETTE.gateCharcoal);
    }
    // Inner tubes over the front pole, and a stack of tyres on the table.
    for (let index = 0; index < 3; index += 1) {
      const loop = new TorusGeometry(0.2, 0.022, 4, 10).scale(0.5, 1, 1);
      const [x, z] = [0.75 + index * 0.16, -HALF_Z + 0.14];
      prop.shape(loop, PALETTE.gateCharcoal, { x, y: under(z) - 0.26, z });
    }
    for (let index = 0; index < 3; index += 1) {
      const tyre = new TorusGeometry(0.24, 0.045, 5, 12).rotateX(Math.PI / 2);
      prop.shape(tyre, PALETTE.rubber, { x: -0.85, y: BOARD + 0.05 + index * 0.09, z: TABLE.z });
    }
    // The tool box, a spanner, patches, and the basin of water.
    prop.box(PALETTE.plasticRed, 0.5, 0.2, 0.26, { x: -0.1, y: BOARD, z: TABLE.z + 0.05 });
    prop.box(PALETTE.gateCharcoal, 0.3, 0.04, 0.04, { x: -0.1, y: BOARD + 0.2, z: TABLE.z + 0.05 });
    prop.box(PALETTE.steel, 0.3, 0.02, 0.05, { x: 0.38, y: BOARD, z: TABLE.z - 0.2, yaw: 0.5 });
    prop.box(PALETTE.gold, 0.16, 0.03, 0.12, { x: 0.36, y: BOARD, z: TABLE.z + 0.22, yaw: -0.2 });
    const basin = { x: 0.9, y: BOARD, z: TABLE.z, topRadius: 0.28, sides: 10 };
    prop.cylinder(PALETTE.steel, 0.24, 0.13, basin);
    prop.cylinder(PALETTE.water, 0.25, 0.01, { x: 0.9, y: BOARD + 0.1, z: TABLE.z, sides: 10 });
    // The pump stands on the ground at the corner of the table.
    const [x, z] = [TABLE.width / 2 + 0.08, -HALF_Z + 0.3];
    prop.cylinder(PALETTE.steel, 0.035, 0.62, { x, z, sides: 6 });
    prop.box(PALETTE.woodDark, 0.26, 0.04, 0.05, { x, y: 0.66, z });
    prop.box(PALETTE.gateCharcoal, 0.2, 0.025, 0.1, { x, z });
  },
};
