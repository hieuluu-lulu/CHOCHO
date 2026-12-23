import { PALETTE } from '../../../data/palette';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { Facets } from './facets';
import { tube, turned } from './shapes';

/** From the fringe inwards: the five colours of a festival flag. */
const FLAG_COLORS = [
  PALETTE.plasticRed,
  PALETTE.gold,
  PALETTE.leafGreen,
  '#3E6FB5',
  PALETTE.wallPink,
];
const FLAG = 1.7;
const POLE_HEIGHT = 7;

/**
 * Cờ hội: the square festival flag of a village, five colours one inside the other with a
 * jagged fringe, on a tall bamboo pole. The flag flies towards +X. Only the pole blocks.
 */
export function addFestivalFlag(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    prop.solidCylinder(0.12, POLE_HEIGHT);
    prop.shape(tube([0, 0, 0], [0, POLE_HEIGHT, 0], 0.07, 7, 0.04), PALETTE.bambooOld);
    for (const y of [1.4, 2.9, 4.4]) prop.cylinder(PALETTE.bamboo, 0.08, 0.05, { y, sides: 7 });
    prop.cylinder(PALETTE.stone, 0.32, 0.22, { topRadius: 0.22, sides: 8 });

    const top = POLE_HEIGHT - 0.5;
    const middle = top - FLAG / 2;
    // The yard the flag hangs from, and the flag as squares laid on one another.
    prop.shape(tube([0, top, 0], [FLAG + 0.2, top + 0.1, 0], 0.025, 5), PALETTE.bambooOld);
    FLAG_COLORS.forEach((color, index) => {
      const size = FLAG * (1 - index * 0.19);
      const depth = 0.02 + index * 0.012;
      prop.box(color, size, size, depth, { x: 0.15 + FLAG / 2, y: middle - size / 2 });
    });
    // The fringe: teeth along the three free edges.
    const fringe = new Facets();
    const teeth = 7;
    const tooth = FLAG / teeth;
    for (let index = 0; index < teeth; index += 1) {
      const along = -FLAG / 2 + (index + 0.5) * tooth;
      for (const [x, y, dx, dy] of [
        [along, -FLAG / 2, 0, -1],
        [FLAG / 2, along, 1, 0],
      ] as const) {
        const [ax, ay] = [x - Math.abs(dy) * tooth * 0.5, y - Math.abs(dx) * tooth * 0.5];
        const [bx, by] = [x + Math.abs(dy) * tooth * 0.5, y + Math.abs(dx) * tooth * 0.5];
        const tip = [x + dx * 0.2, y + dy * 0.2] as const;
        for (const behind of [-1, 1]) {
          fringe.triangle([ax, ay, 0], [bx, by, 0], [tip[0], tip[1], 0], [x, y, behind]);
        }
      }
    }
    prop.shape(fringe.build(), PALETTE.plasticRed, { x: 0.15 + FLAG / 2, y: middle });
  });
}

/**
 * Lư hương: a bronze incense burner on a stone stand in front of a hall, with a few sticks in its
 * sand. Low enough to be climbed onto, as children do.
 */
export function addIncenseUrn(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    prop.solidBox(1, 1.1, 1);
    prop.box(PALETTE.stone, 0.9, 0.5, 0.9, {}, 'plaster');
    prop.box(PALETTE.stone, 1, 0.08, 1, { y: 0.5 }, 'plaster');
    const urn = turned(
      [
        [0.2, 0],
        [0.26, 0.04],
        [0.2, 0.1],
        [0.36, 0.22],
        [0.4, 0.34],
        [0.32, 0.44],
        [0.36, 0.5],
        [0.3, 0.5],
        [0, 0.44],
      ],
      12,
    );
    prop.shape(urn, '#8C6B3A', { y: 0.58 });
    for (const side of [-1, 1]) {
      const handle = tube([side * 0.36, 0.9, 0], [side * 0.5, 1.04, 0], 0.035, 5);
      prop.shape(handle, '#8C6B3A');
    }
    for (const [x, z] of [
      [0, 0],
      [0.08, 0.05],
      [-0.07, 0.03],
    ] as const) {
      prop.shape(tube([x, 1.02, z], [x * 1.6, 1.09, z * 1.6], 0.008, 3), PALETTE.paperRed);
    }
  });
}

/**
 * Bia đá: a stone stele on a plinth, under a little tiled roof of its own, its face towards -Z.
 * Too tall to climb.
 */
export function addStele(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    prop.solidBox(1.3, 2.5, 0.7);
    prop.box(PALETTE.stone, 1.3, 0.36, 0.7, {}, 'plaster');
    prop.box(PALETTE.concrete, 0.9, 1.5, 0.22, { y: 0.36 }, 'plaster');
    // Lines of an inscription, worn smooth.
    for (let line = 0; line < 5; line += 1) {
      prop.box(PALETTE.stone, 0.08, 1.05, 0.01, { x: -0.3 + line * 0.15, y: 0.62, z: -0.115 });
    }
    for (const side of [-1, 1]) {
      prop.box(PALETTE.limewash, 0.16, 1.62, 0.5, { x: side * 0.56, y: 0.36 }, 'plaster');
    }
    prop.box(PALETTE.limewash, 1.3, 0.14, 0.6, { y: 1.98 }, 'plaster');
    const roof = turned(
      [
        [1.02, 0],
        [0.96, 0.08],
        [0.3, 0.34],
        [0, 0.4],
      ],
      4,
    ).rotateY(Math.PI / 4);
    prop.shape(roof.scale(1, 1, 0.62), PALETTE.roofDark, { y: 2.1 });
  });
}
