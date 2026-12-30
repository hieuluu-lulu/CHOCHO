import { BoxGeometry, CylinderGeometry, type BufferGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { applyBoxUv } from '../surfaces';
import { mottle } from '../weathering';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { addCulm } from './bambooWork';
import { Facets } from './facets';
import { shaded } from './loft';
import { tube, turned, type Point } from './shapes';
import { seedAt } from './variation';
import { createWashing } from './washing';

/** Whatever lies flat on the trodden earth lies this high, and nobody minds it underfoot. */
const FLAT = 0.024;

/**
 * A cloth on the ground, so long along X and so wide: its edges are frayed and wander, and `stripes`
 * run across it. `tone` shades a spot of it.
 */
function clothOnGround(
  length: number,
  width: number,
  columns: number,
  random: () => number,
  tone: (column: number, row: number) => readonly [number, number, number],
): BufferGeometry {
  const rows = 3;
  const cloth = new Facets();
  const tones: (readonly [number, number, number])[] = [];
  const grid = Array.from({ length: columns + 1 }, (_, column) =>
    Array.from({ length: rows + 1 }, (_, row): Point => {
      const rim = column === 0 || column === columns || row === 0 || row === rows;
      const stray = (): number => (random() - 0.5) * (rim ? 0.07 : 0.02);
      return [
        (column / columns - 0.5) * length + stray(),
        FLAT + (rim ? 0 : random() * 0.008),
        (row / rows - 0.5) * width + stray(),
      ];
    }),
  );
  for (let column = 0; column < columns; column += 1)
    for (let row = 0; row < rows; row += 1) {
      const [a, b] = [grid[column]?.[row], grid[column + 1]?.[row]];
      const [c, d] = [grid[column + 1]?.[row + 1], grid[column]?.[row + 1]];
      if (!a || !b || !c || !d) continue;
      cloth.quad(a, b, c, d, [0, -1, 0]);
      for (let corner = 0; corner < 6; corner += 1) tones.push(tone(column, row));
    }
  let corner = 0;
  return shaded(cloth.build(), () => tones[corner++] ?? 1);
}

/** Red and green threads between the straw, long since bleached. */
const [STRAW, RED, GREEN] = [
  [1, 1, 1],
  [0.86, 0.5, 0.42],
  [0.62, 0.74, 0.5],
] as const;

/** Chiếu cói: an old mat of sedge, on which whatever the dogs have carried home lies. */
export function addSedgeMat(
  world: WorldBuilder,
  { length, width, ...origin }: Offset & { readonly length: number; readonly width: number },
): void {
  const random = createRandom(seedAt(origin.x ?? 0, origin.z ?? 0, 3));
  world.place(origin, (prop) => {
    const mat = clothOnGround(length, width, 14, random, (column) => {
      const [r, g, b] = column % 7 === 2 ? RED : column % 7 === 4 ? GREEN : STRAW;
      const worn = 0.84 + ((column * 5) % 4) * 0.05;
      return [r * worn, g * worn, b * worn];
    });
    prop.shape(mat, '#D9C084');
  });
}

/** An old rice sack, where a dog sleeps: pressed flat in the middle, with folds round it. */
export function addDogBed(world: WorldBuilder, origin: Offset): void {
  const random = createRandom(seedAt(origin.x ?? 0, origin.z ?? 0, 4));
  world.place(origin, (prop) => {
    const sack = clothOnGround(1.25, 0.95, 5, random, (column, row) => {
      const tone = 0.8 + mottle(column * 1.3 + 4, row * 1.7 + 2) * 0.34;
      return [tone, tone * 0.97, tone * 0.9];
    });
    prop.shape(sack, '#B79A6A');
    // It has been scratched together along the back.
    for (const [x, z, turn, long] of [
      [-0.3, 0.42, 0.12, 0.62],
      [0.3, 0.45, -0.16, 0.56],
      [0.6, 0.1, 1.35, 0.6],
    ] as const) {
      const fold = new CylinderGeometry(0.05, 0.065, long, 6, 1).rotateZ(Math.PI / 2);
      prop.shape(fold.scale(1, 0.75, 1), '#A98B5C', { x, y: 0.045, z, yaw: turn });
    }
  });
}

/** What the dogs eat from: a chipped enamel bowl with a grain or two left, and half a coconut. */
export function addDogBowls(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    const enamel = turned(
      [
        [0.09, 0.012],
        [0.14, 0.02],
        [0.19, 0.095],
        [0.175, 0.095],
        [0.13, 0.035],
        [0, 0.03],
      ],
      12,
    );
    prop.shape(enamel, '#E4E9E4');
    prop.shape(
      turned(
        [
          [0.19, 0.095],
          [0.196, 0.102],
          [0.175, 0.097],
        ],
        12,
      ),
      '#3F6FA0',
    );
    const shell = turned(
      [
        [0.05, 0.01],
        [0.1, 0.04],
        [0.115, 0.095],
        [0.095, 0.09],
        [0, 0.03],
      ],
      9,
    );
    prop.shape(shell, PALETTE.soil, { x: 0.4, z: 0.16, yaw: 0.4 });
    prop.shape(
      turned(
        [
          [0.08, 0.075],
          [0, 0.077],
        ],
        9,
      ),
      PALETTE.water,
      { x: 0.4, z: 0.16 },
    );
  });
}

const BRICK = { long: 0.22, high: 0.075, wide: 0.105 } as const;

/**
 * Bricks left over from something, piled against the hedge: from the top one looks over it. The
 * pile goes up in steps along Z, each of them so low that one walks up; `steps` are their heights, the
 * lowest last, and the origin is the middle of the highest.
 */
export function addBrickSteps(
  world: WorldBuilder,
  {
    width,
    deep,
    step,
    heights,
    ...origin
  }: Offset & {
    /** Of the pile along X, of its top along Z, and of every lower step along Z. */
    readonly width: number;
    readonly deep: number;
    readonly step: number;
    readonly heights: readonly number[];
  },
): void {
  const random = createRandom(seedAt(origin.x ?? 0, origin.z ?? 0, width));
  const askew = (most: number): number => (random() - 0.5) * 2 * most;
  world.place(origin, (prop) => {
    heights.forEach((height, index) => {
      const long = index === 0 ? deep : step;
      const z = index === 0 ? 0 : deep / 2 + (index - 0.5) * step;
      prop.solidBox(width, height, long, { z });
      const lifts = Math.max(Math.round(height / 0.25), 1);
      for (let lift = 0; lift < lifts; lift += 1) {
        const high = height / lifts;
        const body = new BoxGeometry(width - 0.03 + askew(0.03), high, long - 0.02 + askew(0.025));
        body.translate(askew(0.02), high * (lift + 0.5), z + askew(0.015));
        applyBoxUv(body, 'brick');
        const tone = 0.96 + askew(0.1);
        prop.shape(
          shaded(body, ({ y }) => (y < high * (lift + 0.5) ? tone * 0.8 : tone * 1.06)),
          PALETTE.white,
          { yaw: askew(0.012) },
          'brick',
        );
      }
      // A few loose ones along the back, out of the way of whose feet stand there.
      for (let loose = 0; loose < (index === 0 ? 3 : 1); loose += 1)
        addBrick(prop, random, {
          x: width / 2 - 0.1 + askew(0.03),
          y: height,
          z: z + (index === 0 ? (loose - 1) * 0.34 : 0) + askew(0.06),
          yaw: Math.PI / 2 + askew(0.2),
        });
    });
    // And some that have fallen off, at the foot of the pile.
    const foot = deep / 2 + (heights.length - 1) * step;
    for (const [x, z] of [
      [-width * 0.3, -deep / 2 - 0.2],
      [width / 2 + 0.16, 0.2],
      [width / 2 + 0.24, foot * 0.7],
      [width * 0.2, foot + 0.18],
    ] as const)
      addBrick(prop, random, { x, z, yaw: random() * 3 });
  });
}

function addBrick(prop: PropBuilder, random: () => number, at: Offset): void {
  const tone = 0.8 + random() * 0.4;
  const brick = new BoxGeometry(BRICK.long, BRICK.high, BRICK.wide);
  const color = random() < 0.4 ? PALETTE.roofTerracotta : PALETTE.brick;
  prop.shape(
    shaded(brick, () => tone),
    color,
    { ...at, y: (at.y ?? 0) + BRICK.high / 2 },
  );
}

/** Split logs are so long, and lie in so many rows. */
const LOG = { long: 0.62, girth: 0.085, rows: 6 } as const;

/** Củi: firewood between two posts, as high as a child's chin; it runs along X. */
export function addWoodStack(
  world: WorldBuilder,
  { length, ...origin }: Offset & { readonly length: number },
): void {
  const random = createRandom(seedAt(origin.x ?? 0, origin.z ?? 0, length));
  const tones = [PALETTE.wood, PALETTE.bark, PALETTE.woodDark, '#C79A66'] as const;
  world.place(origin, (prop) => {
    const height = LOG.rows * LOG.girth * 1.75 + 0.05;
    prop.solidBox(length, height, LOG.long);
    // The dark between the logs.
    prop.box('#3B2C20', length - 0.12, height - 0.1, LOG.long - 0.12);
    const count = Math.floor((length - 0.1) / (LOG.girth * 2.02));
    for (let row = 0; row < LOG.rows; row += 1)
      for (let log = 0; log < count - (row % 2); log += 1) {
        const girth = LOG.girth * (0.88 + random() * 0.2);
        const wood = new CylinderGeometry(girth, girth, LOG.long * (0.94 + random() * 0.1), 5);
        const x = (log - (count - 1 - (row % 2)) / 2) * LOG.girth * 2.02;
        prop.shape(
          wood.rotateX(Math.PI / 2).rotateZ(random() * 1.2),
          tones[Math.floor(random() * tones.length)] ?? PALETTE.wood,
          { x, y: LOG.girth + row * LOG.girth * 1.75, z: (random() - 0.5) * 0.05 },
        );
      }
    for (const side of [-1, 1]) {
      const x = side * (length / 2 - 0.02);
      prop.shape(tube([x, 0, 0], [x + side * 0.04, height + 0.12, 0], 0.035, 5), PALETTE.bambooOld);
    }
  });
}

/** A block that wood is split on, and a few pieces of it round about. */
export function addChoppingBlock(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    prop.solidCylinder(0.26, 0.42);
    prop.cylinder(PALETTE.bark, 0.27, 0.42, { sides: 11, topRadius: 0.25 });
    prop.cylinder('#CBA36B', 0.235, 0.012, { y: 0.415, sides: 11 });
    for (const [x, z, yaw, tone] of [
      [0.46, 0.1, 0.5, '#C79A66'],
      [0.36, -0.36, 1.7, PALETTE.wood],
      [-0.42, 0.3, 2.4, '#C79A66'],
      [-0.5, -0.12, 0.2, PALETTE.woodDark],
    ] as const) {
      const split = new CylinderGeometry(0.07, 0.07, 0.4, 3).rotateZ(Math.PI / 2);
      prop.shape(split, tone, { x, y: 0.045, z, yaw });
    }
  });
}

/** The screen: its wall, and the ledge along its top. */
const SCREEN = { thick: 0.2, height: 1.25, foot: 0.3 } as const;

/**
 * Bình phong: the low wall that stands before an old house of the middle of the country, so that
 * nothing bad, and nobody curious, gets straight from the gate to the door. It runs along X, its
 * front towards -Z: plaster that comes off, a sun of tiles in the middle, and a step at either end.
 */
export function addSpiritScreen(
  world: WorldBuilder,
  { width, ...origin }: Offset & { readonly width: number },
): void {
  const { thick, height, foot } = SCREEN;
  world.place(origin, (prop) => {
    prop.solidBox(width, height, thick + 0.12);
    prop.barrierBox(width, 1.4, thick + 0.12, { y: height });
    prop.box(PALETTE.white, width, foot, thick + 0.12, {}, 'brick');
    const middle = width - 0.7;
    prop.box('#CDBF98', middle, height - foot - 0.07, thick, { y: foot }, 'plaster');
    prop.box('#9C967C', middle + 0.1, 0.08, thick + 0.1, { y: height - 0.07 }, 'plaster');
    for (const side of [-1, 1]) {
      const x = side * (width / 2 - 0.17);
      prop.box('#C2B48C', 0.34, height - 0.42, thick, { x, y: foot }, 'plaster');
      prop.box('#9C967C', 0.42, 0.07, thick + 0.1, { x, y: height - 0.12 }, 'plaster');
      // On either end a bud, as on the posts of an old bridge.
      const bud = turned(
        [
          [0.075, 0],
          [0.1, 0.07],
          [0.06, 0.15],
          [0, 0.21],
        ],
        8,
      );
      prop.shape(bud, '#9C967C', { x, y: height - 0.05 });
    }
    // The character for long life in a ring, of broken china, on both faces.
    for (const face of [-1, 1]) {
      const z = face * (thick / 2 + 0.008);
      const y = foot + (height - foot) / 2;
      const ring = new CylinderGeometry(0.29, 0.29, 0.02, 18).rotateX(Math.PI / 2);
      prop.shape(ring, '#5E86A8', { y, z });
      const inner = new CylinderGeometry(0.235, 0.235, 0.024, 18).rotateX(Math.PI / 2);
      prop.shape(inner, '#E2D9BE', { y, z });
      for (const [wide, high, up] of [
        [0.3, 0.035, 0.12],
        [0.22, 0.035, 0.04],
        [0.3, 0.035, -0.04],
        [0.2, 0.035, -0.12],
        [0.035, 0.3, -0.15],
      ] as const)
        prop.box('#A8483A', wide, high, 0.03, { y: y + up, z });
    }
  });
}

/** Bể nước: a cistern of brick for the rain, half full, with a dipper of areca on its rim. */
export function addCistern(
  world: WorldBuilder,
  { width, depth, ...origin }: Offset & { readonly width: number; readonly depth: number },
): void {
  const [height, rim] = [0.86, 0.13];
  world.place(origin, (prop) => {
    prop.solidBox(width, height, depth);
    for (const side of [-1, 1]) {
      const long = { z: side * (depth / 2 - rim / 2) };
      const short = { x: side * (width / 2 - rim / 2) };
      prop.box(PALETTE.white, width, height - 0.06, rim, long, 'brick');
      prop.box(PALETTE.white, rim, height - 0.06, depth - rim * 2, short, 'brick');
      prop.box('#A9A28C', width + 0.05, 0.06, rim + 0.05, { ...long, y: height - 0.06 }, 'plaster');
      prop.box(
        ...(['#A9A28C', rim + 0.05, 0.06, depth - rim * 2 - 0.05] as const),
        { ...short, y: height - 0.06 },
        'plaster',
      );
    }
    prop.box(PALETTE.glass, width - rim * 2, 0.02, depth - rim * 2, { y: height - 0.24 });
    const moss = { x: 0, z: -depth / 2 - 0.004 };
    prop.box(PALETTE.moss, width - 0.1, 0.16, 0.012, moss);
    // Gáo mo cau: the sheath of an areca leaf, folded and pinned to a stick.
    const dipper = new Facets();
    const [a, b, c, d]: readonly Point[] = [
      [-0.12, 0.02, -0.08],
      [0.1, 0.02, -0.07],
      [0.1, 0.02, 0.07],
      [-0.12, 0.02, 0.08],
    ];
    if (!a || !b || !c || !d) return;
    const up = ([x, y, z]: Point): Point => [x * 1.15, y + 0.11, z * 1.2];
    dipper.quad(a, b, c, d, [0, 1, 0]).quad(a, b, c, d, [0, -1, 0]);
    for (const inside of [
      [0, 0.06, 0],
      [0, 0.06, 9],
    ] as const)
      dipper.band([a, b, c, d], [up(a), up(b), up(c), up(d)], inside);
    const at = { x: width / 2 - 0.34, y: height, z: -depth / 2 + rim / 2, yaw: 0.3 };
    prop.shape(dipper.build(), '#B79F6C', at);
    prop.shape(tube([0.08, 0.1, 0], [0.5, 0.16, 0.05], 0.013, 4), PALETTE.bamboo, at);
  });
}

/** What hangs on the line of an old man: shirts, trousers and a towel, washed thin. */
const LAUNDRY = ['#8FA3A8', '#6B5A4C', '#E8E0CC', '#7E8C6A', '#C9B690'] as const;

/** Dây phơi: a line between two forked bamboos along X, high enough to walk under. */
export function addWashingLine(
  world: WorldBuilder,
  { length, ...origin }: Offset & { readonly length: number },
): void {
  const height = 1.95;
  world.place(origin, (prop) => {
    for (const side of [-1, 1]) {
      const x = (side * length) / 2;
      prop.solidCylinder(0.06, 2.4, { x });
      addCulm(prop, [x + side * 0.12, 0, 0.04], [x, height + 0.12, 0], 0.035);
      prop.shape(
        tube([x, height - 0.02, 0], [x + side * 0.02, height + 0.2, 0.12], 0.02, 4),
        PALETTE.bambooOld,
      );
    }
    const sag = (x: number): number => height - 0.1 * (1 - (x / (length / 2)) ** 2);
    const spans = 4;
    for (let span = 0; span < spans; span += 1) {
      const [from, to] = [span, span + 1].map((at) => (at / spans - 0.5) * length) as [
        number,
        number,
      ];
      prop.shape(tube([from, sag(from), 0], [to, sag(to), 0], 0.009, 3), PALETTE.straw);
    }
    LAUNDRY.forEach((color, index) => {
      const x = ((index + 0.8) / (LAUNDRY.length + 0.6) - 0.5) * length;
      prop.shape(createWashing([0, 2, 1, 0, 2][index] ?? 0, index + 3), color, { x, y: sag(x) });
    });
  });
}
