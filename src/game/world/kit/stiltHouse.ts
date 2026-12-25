import type { BufferGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { CELLS } from '../foliage/atlas';
import { addClump } from '../foliage/clump';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { addBlossom } from './blossom';
import { createPitchedRoof } from './countryParts';
import { Facets } from './facets';
import { shaded, wrap } from './loft';
import { corrugated, tube, type Point } from './shapes';

const DECK = 0.95;
const WALL = 2.1;
const DEPTH = 3.4;
const PORCH = 1.4;

export interface StiltHouseOptions extends Offset {
  readonly width: number;
  readonly wall: string;
  readonly roof: string;
  /** Changes what hangs on the line. */
  readonly seed: number;
}

/**
 * Nhà sàn: a painted wooden house on stilts over the river's edge, its porch and door towards -Z,
 * where the water is, and a plank to the land behind it. A line of washing hangs across the porch.
 */
export function addStiltHouse(
  world: WorldBuilder,
  { width, wall, roof, seed, ...origin }: StiltHouseOptions,
): void {
  world.place(origin, (prop) => {
    const whole = DEPTH + PORCH;
    const middle = -PORCH / 2;
    prop.solidBox(width + 0.2, DECK + WALL + 1.1, whole, { z: middle });
    for (const x of [-1, 0, 1])
      for (const z of [-PORCH - DEPTH / 2 + 0.15, -0.5, DEPTH / 2 - 0.15])
        prop.shape(
          tube([x * (width / 2 - 0.2), -0.9, z], [x * (width / 2 - 0.2), DECK, z], 0.08, 6),
          PALETTE.woodDark,
        );
    prop.box(PALETTE.wood, width + 0.3, 0.1, whole + 0.2, { y: DECK - 0.1, z: middle }, 'wood');
    prop.box(wall, width, WALL, DEPTH, { y: DECK }, 'wood');
    const front = -DEPTH / 2;
    // Boards over the joints, the door and a window with a flower box.
    const boards = Math.round(width / 0.55);
    for (let index = 0; index <= boards; index += 1)
      prop.box(PALETTE.woodDark, 0.05, WALL, 0.05, {
        x: (index / boards - 0.5) * (width - 0.05),
        y: DECK,
        z: front - 0.01,
      });
    addOpenings(prop, width, front);

    // The porch: two posts, a rail, and the washing.
    const edge = front - PORCH + 0.08;
    const end = width / 2 - 0.08;
    for (const side of [-1, 1])
      prop.shape(
        tube([side * end, DECK, edge], [side * end, DECK + WALL + 0.05, edge], 0.06, 7, 0.05),
        PALETTE.woodDark,
      );
    for (const [y, radius] of [
      [DECK + 0.62, 0.035],
      [DECK + 0.32, 0.028],
    ] as const)
      prop.sheet(
        wrap(tube([-end, y, edge], [end, y, edge], radius, 6), CELLS.cane),
        PALETTE.bambooOld,
      );
    const line = DECK + 1.75;
    prop.shape(
      tube([-width / 2 + 0.1, line, edge + 0.3], [width / 2 - 0.1, line, edge + 0.3], 0.01, 3),
      PALETTE.wallWhite,
    );
    const colors = ['#D8432F', '#F8F3E6', '#4C82C4', '#F2B632', '#E86F9A', '#2F9E8F'];
    for (let piece = 0; piece < 4; piece += 1)
      prop.shape(
        washing((piece + seed) % 3, piece + seed),
        colors[(piece + seed) % colors.length] ?? PALETTE.wallWhite,
        { x: (piece - 1.5) * (width / 4.6), y: line, z: edge + 0.3 },
      );

    // A gable of tin over house and porch.
    const [halfX, halfZ] = [width / 2 + 0.35, whole / 2 + 0.35];
    const y = DECK + WALL;
    prop.shape(
      createPitchedRoof({
        minX: -halfX,
        maxX: halfX,
        halfZ,
        rise: 1.05,
        ridge: [-halfX + 0.25, halfX - 0.25],
      }),
      roof,
      { y, z: middle },
    );
    const slope = Math.atan2(1.05, halfZ);
    for (const side of [-1, 1])
      prop.shape(
        corrugated(halfX * 2 - 0.3, Math.hypot(halfZ, 1.05) - 0.06, 0.26, 0.025)
          .rotateX(-Math.PI / 2)
          .rotateX(side * slope),
        roof,
        { y: y + 0.55, z: middle + (side * halfZ) / 2 },
      );
    // The plank ashore.
    prop.box(PALETTE.wood, 0.7, 0.06, 1.9, { y: DECK - 0.24, z: DEPTH / 2 + 0.85 }, 'wood');
  });
}

/** The door, ajar, and a window with bars, a box of flowers under it. */
function addOpenings(prop: PropBuilder, width: number, front: number): void {
  const door = -width * 0.22;
  const window = width * 0.22;
  const z = front - 0.03;
  // Frames of wood round the dark of the room.
  prop.box(PALETTE.soil, 0.9, 1.75, 0.06, { x: door, y: DECK, z: front });
  prop.box(PALETTE.gateCharcoal, 0.85, 0.75, 0.06, { x: window, y: DECK + 0.75, z: front });
  const frame = (x: number, y: number, wide: number, high: number): void => {
    for (const side of [-1, 1])
      prop.box(PALETTE.woodDark, 0.08, high, 0.1, { x: x + (side * wide) / 2, y, z }, 'wood');
    prop.box(PALETTE.woodDark, wide + 0.14, 0.08, 0.12, { x, y: y + high, z }, 'wood');
  };
  frame(door, DECK, 0.94, 1.76);
  frame(window, DECK + 0.72, 0.9, 0.8);
  prop.pane(0.85, 0.75, { x: window, y: DECK + 0.75, z: front - 0.034 });
  prop.glow({ x: door, y: DECK + 1.95, z: front - 0.3 });
  for (let bar = 0; bar < 5; bar += 1)
    prop.box(PALETTE.wood, 0.035, 0.76, 0.035, {
      x: window + (bar - 2) * 0.17,
      y: DECK + 0.75,
      z: front - 0.045,
    });
  const leaf = { x: door + 0.68, y: DECK + 0.03, z: front - 0.06 };
  prop.box(PALETTE.shutter, 0.44, 1.7, 0.05, leaf, 'wood');
  for (const y of [0.25, 1.35])
    prop.box(PALETTE.turquoiseDeep, 0.44, 0.09, 0.03, { ...leaf, y: DECK + y, z: front - 0.1 });
  prop.box(PALETTE.wood, 1.06, 0.14, 0.18, { x: window, y: DECK + 0.6, z: front - 0.11 }, 'wood');
  for (const across of [-0.32, 0, 0.32]) {
    const at = { x: window + across, y: DECK + 0.84, z: front - 0.12 };
    addClump(prop, PALETTE.leafLight, 0.17, at, { bunches: 7 });
    addBlossom(prop, across === 0 ? '#EF6F92' : '#F2B632', 0.18, at, 3);
  }
}

/** Half the outline of what hangs on the line, from `[half its width, drop below the line]`. */
const CLOTHES = [
  // A shirt with short sleeves, a towel, a pair of trousers.
  [
    [0.1, 0],
    [0.3, 0.05],
    [0.34, 0.2],
    [0.2, 0.2],
    [0.19, 0.52],
    [0, 0.54],
  ],
  [
    [0.2, 0],
    [0.21, 0.2],
    [0.2, 0.42],
    [0.21, 0.6],
    [0, 0.58],
  ],
  [
    [0.18, 0],
    [0.2, 0.16],
    [0.21, 0.6],
    [0.06, 0.61],
    [0.02, 0.22],
    [0, 0.2],
  ],
] as const;

/** One piece of washing, hung from the origin, with a fold down its middle and the wind in it. */
function washing(kind: number, seed: number): BufferGeometry {
  const half = CLOTHES[kind] ?? CLOTHES[0];
  const cloth = new Facets();
  const blow = (x: number, down: number): Point => [
    x,
    -down,
    Math.sin(x * 9 + seed * 1.7) * 0.05 * (down + 0.1) + down * 0.12 * Math.sin(seed * 2.3),
  ];
  for (const side of [-1, 1]) {
    half.slice(1).forEach(([x, down], index) => {
      const [beforeX, before] = half[index] ?? [x, down];
      const [inner, outer] = [Math.min(before, 0.5), Math.min(down, 0.5)];
      for (const inside of [-9, 9]) {
        // Trousers stay open between the legs; everything else is filled to its middle.
        const seam = kind === 2 ? 0.1 : 0;
        cloth.quad(
          blow(side * beforeX, before),
          blow(side * x, down),
          blow(side * Math.min(seam, x), outer),
          blow(side * Math.min(seam, beforeX), inner),
          [0, -0.3, inside],
        );
      }
    });
  }
  return shaded(
    cloth.build(),
    ({ x, y }) => 1.02 - Math.abs(Math.sin(x * 9 + seed)) * 0.16 + y * 0.1,
  );
}
