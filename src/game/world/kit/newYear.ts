import { IcosahedronGeometry, TorusGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { Leaves } from '../foliage/Leaves';
import { CELLS } from '../foliage/atlas';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { bough } from './bough';
import { sheet } from './drapes';
import { addLettering } from './lettering';
import { tube, turned, type Point } from './shapes';

const { cos, sin, PI } = Math;
const RED = '#C9202A';
const GOLD = '#FFD04A';
const SOOT = '#2C2826';

/** A cloth between two poles, high enough to walk and ride under; it says the same on both sides. */
export function addNewYearBanner(
  world: WorldBuilder,
  {
    text,
    width,
    height,
    ...origin
  }: Offset & { readonly text: string; readonly width: number; readonly height: number },
): void {
  const tall = 0.78;
  world.place(origin, (prop) => {
    for (const side of [-1, 1]) {
      const x = (side * width) / 2;
      prop.solidCylinder(0.07, height + 0.3, { x });
      prop.shape(tube([x, 0, 0], [x, height + 0.42, 0], 0.055, 7, 0.036), PALETTE.bambooOld);
      prop.shape(new IcosahedronGeometry(0.075, 1), GOLD, { x, y: height + 0.44 });
      // A pennant in the colours of the festival.
      for (const [index, color] of [PALETTE.plasticRed, GOLD, PALETTE.leafGreen].entries())
        prop.box(color, 0.3 - index * 0.07, 0.09, 0.015, {
          ...{ x: x + side * (0.18 - index * 0.035), y: height - 0.62 - index * 0.1 },
        });
    }
    for (const face of [0, PI]) {
      const cloth = sheet({
        ...{ width: width - 0.2, height: tall, columns: 40, rows: 14 },
        depth: (across) => 0.012 + (sin(across * 21) + 1) * 0.012,
        hang: (across) => 1 + sin(across * PI) * 0.05,
        tone: (across, down, tint) => {
          const edge = down < 0.09 || down > 0.91 || across < 0.012 || across > 0.988;
          tint.set(edge ? GOLD : RED).multiplyScalar(0.94 + sin(across * 21) * 0.08);
        },
      });
      prop.shape(cloth, '#FFFFFF', { y: height + 0.1, yaw: face });
    }
  });
  for (const face of [0, PI])
    world.within(origin, () => {
      world.place({ yaw: face }, (prop) => {
        addLettering(prop, text, {
          ...{ x: 0, y: height - 0.47, z: -0.045 },
          ...{ height: 0.34, color: GOLD, depth: 0.02 },
        });
      });
    });
}

/** Câu đối: words one below the other on a red scroll between two rollers, facing -Z. */
export function addCouplet(
  world: WorldBuilder,
  { words, ...origin }: Offset & { readonly words: readonly string[] },
): void {
  const letter = 0.13;
  const line = letter * 2.05;
  const tall = words.length * line + 0.16;
  world.place(origin, (prop) => {
    prop.box(RED, 0.5, tall, 0.02, { y: 0 });
    prop.box('#A81820', 0.42, tall - 0.08, 0.026, { y: 0.04 });
    for (const y of [-0.025, tall - 0.02]) {
      prop.shape(tube([-0.29, y, 0], [0.29, y, 0], 0.028, 8), '#6B3A22');
      for (const side of [-1, 1])
        prop.shape(new IcosahedronGeometry(0.036, 1), GOLD, { x: side * 0.3, y });
    }
    words.forEach((word, index) => {
      addLettering(prop, word, {
        ...{ x: 0, y: tall - 0.02 - (index + 0.78) * line, z: -0.013 },
        ...{ height: letter, color: GOLD, depth: 0.012 },
      });
    });
  });
}

/**
 * Cây nêu: a whole bamboo with its leaves left on at the tip, which bends under what hangs from
 * it: a ring with little fish and bells of clay, and a long red cloth. It keeps away whatever would
 * come in while the kitchen gods are gone.
 */
export function addNewYearPole(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    const tall = 8.4;
    prop.solidCylinder(0.14, tall);
    const line = Array.from({ length: 9 }, (_, index): Point => {
      const share = index / 8;
      return [share ** 3 * 1.5, share * tall - share ** 4 * 0.7, 0];
    });
    const girths = line.map((_, index) => 0.075 - index * 0.0075);
    prop.sheet(bough(line, girths, { sides: 8, cell: CELLS.cane, times: 3 }), '#7FA64B');
    const tip = line.at(-1) ?? [1.5, 7.7, 0];
    const leaves = new Leaves();
    for (let index = 0; index < 16; index += 1) {
      const angle = index * 2.4;
      const from = line[6 + (index % 3)] ?? tip;
      const long = 0.75 + (index % 4) * 0.09;
      const at = (along: number): Point => [
        from[0] + cos(angle) * long * along,
        from[1] + long * (0.5 * along - 0.75 * along * along),
        from[2] + sin(angle) * long * along,
      ];
      leaves.ribbon(
        CELLS.palm,
        [0, 0.4, 0.75, 1].map((along) => ({
          ...{ at: at(along), wide: 0.085 * (1.1 - along * 0.6), sag: 0.02 },
          tint: { shade: 0.95 + along * 0.4 },
        })),
      );
    }
    prop.sheet(leaves.build(), '#6E9E45');
    // What hangs from the tip.
    const [x, y] = [tip[0], tip[1] - 0.55];
    prop.shape(tube([x, tip[1], 0], [x, y, 0], 0.01, 4), PALETTE.woodDark);
    prop.shape(new TorusGeometry(0.34, 0.022, 6, 20).rotateX(PI / 2), PALETTE.bambooOld, { x, y });
    for (let index = 0; index < 6; index += 1) {
      const angle = (index / 6) * PI * 2;
      const [px, pz] = [x + cos(angle) * 0.34, sin(angle) * 0.34];
      prop.shape(tube([px, y, pz], [px, y - 0.2, pz], 0.005, 3), PALETTE.woodDark);
      if (index % 2 === 0) hangFish(prop, [px, y - 0.29, pz], angle);
      else {
        const bell = turned(
          [
            [0.055, 0],
            [0.045, 0.05],
            [0.02, 0.1],
            [0, 0.11],
          ],
          8,
        );
        prop.shape(bell, '#B5683C', { x: px, y: y - 0.3, z: pz });
      }
    }
    const cloth = sheet({
      ...{ width: 0.36, height: 2.5, columns: 10, rows: 20 },
      depth: (across, down) => sin(down * 7 + across) * 0.07 * down,
      tone: (across, down, tint) => {
        const edge = across < 0.1 || across > 0.9 || down > 0.95;
        tint.set(edge ? GOLD : RED).multiplyScalar(0.92 + sin(down * 7) * 0.1);
      },
    });
    prop.shape(cloth, '#FFFFFF', { x, y: y - 0.1 });
    // Tied to a stake, with stones round its foot.
    for (let index = 0; index < 5; index += 1) {
      const angle = index * 1.26;
      const stone = new IcosahedronGeometry(0.13 + (index % 3) * 0.03, 1).scale(1, 0.7, 1);
      prop.shape(stone, PALETTE.stone, { x: cos(angle) * 0.22, y: 0.07, z: sin(angle) * 0.22 });
    }
  });
}

/** A carp of paper, red and gold: the kitchen gods ride one. Its middle is here. */
function hangFish(prop: PropBuilder, [x, y, z]: Point, yaw: number): void {
  prop.shape(new IcosahedronGeometry(0.08, 1).scale(1.35, 0.72, 0.42), '#EE5A2A', { x, y, z, yaw });
  prop.shape(new IcosahedronGeometry(0.05, 0).scale(0.9, 1.15, 0.22), GOLD, {
    ...{ x: x - cos(yaw) * 0.13, y, z: z + sin(yaw) * 0.13, yaw },
  });
}

/** Where the lid of the pot is, over the fire. */
export const CAKE_POT = { radius: 0.5, foot: 0.3, height: 0.72 } as const;

/** Nồi bánh chưng: a black pot as big as a child on three stones, over a fire of whole logs. */
export function addCakePot(world: WorldBuilder, origin: Offset): void {
  const { radius, foot, height } = CAKE_POT;
  world.place(origin, (prop) => {
    prop.solidCylinder(radius + 0.18, foot + height);
    const pot = turned(
      [
        [0, foot],
        [radius * 0.92, foot],
        [radius, foot + 0.06],
        [radius, foot + height - 0.05],
        [radius + 0.045, foot + height - 0.03],
        [radius + 0.045, foot + height],
        [radius - 0.03, foot + height],
        [radius - 0.05, foot + height - 0.12],
        [0, foot + height - 0.12],
      ],
      20,
    );
    prop.shape(pot, SOOT);
    // Water to the brim, with the leaves of the topmost cakes in it.
    prop.cylinder('#5E6B3F', radius - 0.05, 0.02, { y: foot + height - 0.13, sides: 18 });
    for (const [x, z, yaw] of [
      [-0.16, 0.1, 0.4],
      [0.18, -0.06, 1.1],
      [0.02, 0.24, 0.1],
    ] as const)
      prop.box('#4C7A34', 0.24, 0.05, 0.24, { x, y: foot + height - 0.13, z, yaw });
    for (const side of [-1, 1])
      prop.shape(new TorusGeometry(0.09, 0.02, 5, 10).rotateY(PI / 2), SOOT, {
        ...{ x: side * (radius + 0.03), y: foot + height * 0.72 },
      });
    for (let index = 0; index < 3; index += 1) {
      const angle = (index / 3) * PI * 2 + 0.5;
      prop.box('#7A5A4B', 0.24, foot + 0.02, 0.2, {
        ...{ x: cos(angle) * 0.42, z: sin(angle) * 0.42, yaw: -angle },
      });
    }
    // Logs pushed in from all sides, their inner ends aglow.
    for (let index = 0; index < 6; index += 1) {
      const angle = (index / 6) * PI * 2;
      const at = (out: number, y: number): Point => [cos(angle) * out, y, sin(angle) * out];
      prop.shape(tube(at(0.3, 0.09), at(1.02, 0.07), 0.055, 7), '#5B4030');
      prop.shape(tube(at(0.1, 0.11), at(0.36, 0.09), 0.058, 7), '#FF7A2B');
    }
    prop.glow({ y: 0.24 }).pool(3.2, {});
  });
}

/** What whoever stirs the pot stands on, to see into it. */
export const CAKE_STEP = { width: 0.62, depth: 0.5, height: 0.34 } as const;

export function addCakeStep(world: WorldBuilder, origin: Offset): void {
  const { width, depth, height } = CAKE_STEP;
  world.place(origin, (prop) => {
    // Two layers of bricks, crosswise.
    for (const layer of [0, 1])
      for (let index = 0; index < 3; index += 1) {
        const off = (index - 1) / 3;
        prop.box(
          index % 2 === layer ? '#B5583C' : '#C46A48',
          layer === 0 ? width / 3 - 0.012 : width,
          height / 2 - 0.008,
          layer === 0 ? depth : depth / 3 - 0.012,
          {
            ...{ x: layer === 0 ? off * width : 0, z: layer === 0 ? 0 : off * depth },
            y: (layer * height) / 2,
          },
        );
      }
    prop.solidBox(width, height, depth);
  });
}

/** Chiếu: a mat of dyed rush with a border, for four who wrap cakes and all that goes into them. */
export const CAKE_MAT = { width: 3, depth: 2.5, thick: 0.03 } as const;
/** What goes into them stands down the middle of it. */
export const CAKE_BOWLS = {
  leaves: { x: -0.46, z: 0 },
  rice: { x: 0.1, z: 0 },
  beans: { x: 0.52, z: 0.17 },
  pork: { x: 0.52, z: -0.18 },
} as const;

export function addCakeMat(world: WorldBuilder, origin: Offset): void {
  const { width, depth, thick } = CAKE_MAT;
  world.place(origin, (prop) => {
    prop.box('#B53A34', width, thick, depth);
    prop.box('#E8D39A', width - 0.16, thick + 0.004, depth - 0.16);
    for (let index = 0; index < 5; index += 1)
      prop.box(index % 2 === 0 ? '#C9483C' : '#4F8A5B', 0.07, thick + 0.008, depth - 0.2, {
        x: (index - 2) * 0.56,
      });
    // In the middle: a tray of leaves, a basket of rice, a bowl of beans and a plate of pork.
    const y = thick;
    const { leaves, rice, beans, pork } = CAKE_BOWLS;
    prop.cylinder('#C9B27A', 0.25, 0.04, { ...leaves, y, topRadius: 0.28, sides: 16 });
    for (let index = 0; index < 7; index += 1)
      prop.box(index % 2 === 0 ? '#3F7D35' : '#548F41', 0.15, 0.012, 0.46, {
        ...{ ...leaves, y: y + 0.04 + index * 0.012, yaw: index * 0.35 },
      });
    const bowl = (x: number, z: number, radius: number, color: string, full: string): void => {
      const shell = turned(
        [
          [0, 0],
          [radius * 0.6, 0],
          [radius, radius * 0.62],
          [radius * 0.93, radius * 0.62],
          [radius * 0.55, 0.03],
        ],
        16,
      );
      prop.shape(shell, color, { x, y, z });
      const heap = new IcosahedronGeometry(radius * 0.88, 2).scale(1, 0.42, 1);
      prop.shape(heap, full, { x, y: y + radius * 0.5, z });
    };
    bowl(rice.x, rice.z, 0.22, PALETTE.straw, '#FBF8EE');
    bowl(beans.x, beans.z, 0.165, '#E9E4D8', '#F2D26A');
    bowl(pork.x, pork.z, 0.165, '#E9E4D8', '#E79A93');
    // Those that are done, tied crosswise, one leaning on the other.
    for (const [x, z, yaw, layer] of [
      [1.12, 0.16, 0.1, 0],
      [1.18, -0.16, 0.5, 0],
      [1.15, 0.02, 0.9, 1],
    ] as const)
      addCake(prop, { x, y: y + layer * 0.1, z, yaw });
  });
}

/** Bánh chưng: a square parcel of green leaves, tied with strips of bamboo. */
export function addCake(prop: PropBuilder, { x = 0, y = 0, z = 0, yaw = 0 }: Offset): void {
  prop.box('#4B7F36', 0.24, 0.1, 0.24, { x, y, z, yaw });
  for (const turn of [0, PI / 2])
    for (const side of [-1, 1]) {
      const [dx, dz] = [cos(yaw + turn) * side * 0.045, -sin(yaw + turn) * side * 0.045];
      prop.box('#E4D08E', 0.014, 0.108, 0.248, {
        ...{ x: x + dx, y: y - 0.004, z: z + dz, yaw: yaw + turn },
      });
    }
}
