import { OUTFITS } from '../../../data/outfits';
import { PALETTE } from '../../../data/palette';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { tube } from './shapes';

/** What stands against the wall blocks up to here: nobody climbs onto it. */
const UNCLIMBED = 2.4;

/** Blocks up a piece of furniture: the camera looks over it as high as it is, but nobody jumps on it. */
export function blockUp(
  prop: PropBuilder,
  width: number,
  height: number,
  depth: number,
  at: Offset = {},
): void {
  prop.solidBox(width, height, depth, at);
  prop.barrierBox(width, UNCLIMBED - height, depth, { ...at, y: (at.y ?? 0) + height });
}

/** The wardrobe seen from above, its doors towards -Z. */
export const WARDROBE = { width: 0.86, depth: 0.44, height: 1.78 } as const;
/** The shelf for keepsakes: its boards from the lowest up, and how many things stand on each. */
export const SHELF = {
  width: 1.36,
  depth: 0.3,
  boards: [0.3, 0.72, 1.14],
  each: 6,
  height: 1.56,
} as const;

/** Tủ thấp: the low cupboard on which the family puts what it is proud of. */
export const SIDEBOARD = { width: 0.94, depth: 0.42, height: 0.62 } as const;

/** Chiếu: a sedge mat to lie on, and how high above the floor one lies on it. */
export const MAT_HEIGHT = 0.03;
export const MAT = { width: 1.9, depth: 0.92 } as const;

/** Where the things on the shelf stand, in its own coordinates, from the top left. */
export function shelfPlaces(): readonly Required<Pick<Offset, 'x' | 'y' | 'z'>>[] {
  const { boards, each, width } = SHELF;
  const pitch = (width - 0.1) / each;
  return [...boards].reverse().flatMap((y) =>
    Array.from({ length: each }, (_, index) => ({
      x: (index - (each - 1) / 2) * pitch,
      y: y + 0.02,
      z: 0,
    })),
  );
}

/** Tủ áo: a wooden wardrobe with one door ajar, and what hangs behind it. Its front is towards -Z. */
export function addWardrobe(world: WorldBuilder, origin: Offset): void {
  const { width, depth, height } = WARDROBE;
  world.place(origin, (prop) => {
    blockUp(prop, width, height, depth);
    const [front, foot] = [-depth / 2, 0.1];
    prop.box(PALETTE.woodDark, width - 0.08, foot, depth - 0.08, {}, 'wood');
    const body = { y: foot, z: 0.02 };
    prop.box(PALETTE.wood, width, height - foot - 0.06, depth - 0.04, body, 'wood');
    prop.box(PALETTE.woodDark, width + 0.08, 0.06, depth + 0.06, { y: height - 0.06 }, 'wood');
    // The closed door on the one side, with its panels, and the dark inside on the other.
    const [leaf, tall] = [width / 2 - 0.05, height - foot - 0.16];
    const closed = { x: -width / 4, y: foot + 0.05, z: front - 0.005 };
    prop.box(PALETTE.bark, leaf, tall, 0.04, closed, 'wood');
    for (const lift of [0.12, 0.82])
      prop.box(PALETTE.wood, leaf - 0.12, 0.58, 0.02, {
        ...closed,
        y: closed.y + lift,
        z: front - 0.03,
      });
    prop.box(PALETTE.gold, 0.035, 0.08, 0.03, { x: -0.06, y: 0.95, z: front - 0.035 });
    prop.box(PALETTE.soil, leaf, tall, 0.02, { x: width / 4, y: closed.y, z: front + 0.01 });
    const open = { x: width / 2 + 0.02, y: closed.y, z: front - leaf / 2 };
    prop.box(PALETTE.bark, 0.04, tall, leaf, open, 'wood');
    // Shirts on a rail, in the colours of what there is to wear.
    const rail = 1.52;
    prop.shape(tube([0.03, rail, front - 0.02], [width / 2, rail, front - 0.02], 0.012), '#C9C4B8');
    OUTFITS.slice(1, 6).forEach(({ colors }, index) => {
      const x = 0.07 + index * 0.068;
      prop.box(colors.shirt, 0.05, 0.5, 0.09, { x, y: rail - 0.54, z: front - 0.025 });
      prop.box(colors.shorts, 0.045, 0.26, 0.08, { x, y: rail - 0.82, z: front - 0.02 });
    });
  });
}

/** A low cupboard with two doors, and room on top of it. Its front is towards -Z. */
export function addSideboard(world: WorldBuilder, origin: Offset): void {
  const { width, depth, height } = SIDEBOARD;
  world.place(origin, (prop) => {
    blockUp(prop, width, height, depth);
    const [front, foot] = [-depth / 2, 0.09];
    for (const side of [-1, 1])
      prop.box(PALETTE.woodDark, 0.07, foot, depth - 0.08, { x: side * (width / 2 - 0.07) });
    prop.box(PALETTE.wood, width - 0.04, height - foot - 0.04, depth - 0.04, { y: foot }, 'wood');
    prop.box(PALETTE.woodDark, width, 0.04, depth, { y: height - 0.04 }, 'wood');
    const [leaf, tall] = [width / 2 - 0.06, height - foot - 0.14];
    for (const side of [-1, 1]) {
      const x = side * (leaf / 2 + 0.012);
      prop.box(PALETTE.bark, leaf, tall, 0.03, { x, y: foot + 0.05, z: front + 0.005 }, 'wood');
      prop.box(PALETTE.wood, leaf - 0.1, tall - 0.1, 0.02, { x, y: foot + 0.1, z: front - 0.005 });
      prop.box(PALETTE.gold, 0.03, 0.07, 0.03, { x: side * 0.045, y: 0.34, z: front - 0.02 });
    }
  });
}

/** Kệ gỗ: an open shelf on which a child puts everything they have found. Its front is towards -Z. */
export function addKeepsakeShelf(world: WorldBuilder, origin: Offset): void {
  const { width, depth, boards, height } = SHELF;
  world.place(origin, (prop) => {
    blockUp(prop, width, height, depth);
    for (const side of [-1, 1]) {
      const x = side * (width / 2 - 0.02);
      prop.box(PALETTE.woodDark, 0.04, height, depth, { x }, 'wood');
    }
    for (const y of [...boards, height - 0.03])
      prop.box(PALETTE.wood, width - 0.06, 0.035, depth, { y: y - 0.015 }, 'wood');
    prop.box(
      PALETTE.bark,
      width - 0.06,
      height - 0.2,
      0.02,
      { y: 0.2, z: depth / 2 - 0.01 },
      'wood',
    );
  });
}
