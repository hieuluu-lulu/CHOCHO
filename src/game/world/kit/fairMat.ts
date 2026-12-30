import { PALETTE } from '../../../data/palette';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { addCulm, addTie } from './bambooWork';
import { addOilLamp } from './oilLamp';
import { tube, type Point } from './shapes';

/** The mat on which lanterns are made: room for the children on it and for what they work with. */
export const FAIR_MAT = { width: 3.3, depth: 2.1, thick: 0.04 } as const;

/** Chiếu: a rush mat with a red border and stripes, and a lamp on a crate at its corner. */
export function addFairMat(world: WorldBuilder, origin: Offset): void {
  const { width, depth, thick } = FAIR_MAT;
  world.place(origin, (prop) => {
    prop.box('#B53A34', width, thick, depth);
    prop.box('#E3CB92', width - 0.16, thick + 0.003, depth - 0.16);
    for (const [x, color] of [
      [-1.36, '#4F8A5B'],
      [-1.2, '#C9483C'],
      [1.2, '#C9483C'],
      [1.36, '#4F8A5B'],
    ] as const)
      prop.box(color, 0.07, thick + 0.006, depth - 0.18, { x });
    // A lozenge woven into either end.
    for (const x of [-0.84, 0.84])
      for (const [size, color] of [
        [0.34, '#C9483C'],
        [0.22, '#E3CB92'],
        [0.12, '#4F8A5B'],
      ] as const)
        prop.box(color, size, thick + 0.012 - size * 0.018, size, { x, yaw: Math.PI / 4 });
    const crate = { x: width / 2 + 0.02, z: -depth / 2 + 0.06, yaw: 0.2 };
    prop.box(PALETTE.wood, 0.34, 0.36, 0.3, crate, 'wood');
    for (const y of [0.02, 0.27])
      prop.box(PALETTE.woodDark, 0.36, 0.06, 0.32, { ...crate, y }, 'wood');
    prop.solidBox(0.36, 0.38, 0.32, crate);
    prop.barrierBox(0.36, 1.6, 0.32, { ...crate, y: 0.38 });
    addOilLamp(prop, { ...crate, y: 0.36 }, { reach: 2.5 });
  });
}

const [WIDE, BAR] = [2.7, 1.98];

/** Where lanterns hang on the rack, along X, from its upper bar and from the lower one. */
export const FAIR_RACK_HOOKS: readonly Point[] = [
  ...[-1.02, -0.34, 0.34, 1.02].map((x): Point => [x, BAR - 0.03, -0.04]),
  ...[-0.68, 0, 0.68].map((x): Point => [x, 1.32, 0.05]),
];

/** Two trestles and two bars, on which the lanterns that are finished hang. It looks along -Z. */
export function addLanternRack(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    prop.solidBox(WIDE, 2.4, 0.2);
    const half = WIDE / 2 - 0.1;
    for (const side of [-1, 1]) {
      for (const end of [-1, 1])
        addCulm(
          prop,
          [side * half, 0, end * 0.18],
          [side * half, BAR + 0.14, end * -0.03],
          0.034,
          end < 0 ? undefined : PALETTE.bamboo,
        );
      addTie(prop, [side * half, BAR - 0.02, 0], 0.062, 'y');
      prop.shape(
        tube([side * half, 0.4, -0.16], [side * half, 0.4, 0.16], 0.016, 4),
        PALETTE.bambooOld,
      );
    }
    addCulm(prop, [-half - 0.2, BAR, -0.04], [half + 0.2, BAR, -0.04], 0.034);
    addCulm(prop, [-half - 0.1, 1.35, 0.05], [half + 0.1, 1.35, 0.05], 0.026);
  });
}
