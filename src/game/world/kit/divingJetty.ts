import { PALETTE } from '../../../data/palette';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { tube, type Point } from './shapes';

/** Height of its deck, and how far down its posts go. */
export const JUMP_DECK = 0.92;
const BED = -0.9;
/** The platform at the end: half its width, and how long it is. */
const PLATFORM = { half: 3, length: 5 } as const;
/** Beside it wide steps lead down into the water: their tops, and how deep and wide they are. */
const STAIRS = { tops: [0.64, 0.36, 0.08, -0.2, -0.46], tread: 0.36, width: 1.7 } as const;
/** And on its other side one climbs up to jump from higher. */
export const TOWER = { steps: 7, rise: 0.28, tread: 0.32, half: 0.9, x: -2.05 } as const;
export const TOWER_TOP = JUMP_DECK + TOWER.steps * TOWER.rise;
/** The board: how far it reaches out, and how high it lies. */
const BOARD = { x: 1.3, width: 0.56, behind: 1.5, out: 1.9, lift: 0.24 } as const;

export interface DivingJettyOptions extends Offset {
  /** From the beach to the end of the platform, along -Z. */
  readonly length: number;
  /** Width of the way out to it. */
  readonly width: number;
}

/**
 * Cầu nhảy: a plank walk from the beach out to a platform in deep water, to jump from. One gets
 * back up by steps at its side; a small tower stands on it for the brave, and a board. The origin
 * is at the height of the fields, whatever the beach is there. Nothing keeps anybody from falling in.
 */
export function addDivingJetty(
  world: WorldBuilder,
  { length, width, ...origin }: DivingJettyOptions,
): void {
  world.place(origin, (prop) => {
    const walk = length - PLATFORM.length;
    deck(prop, width, 0, walk);
    deck(prop, PLATFORM.half * 2, walk, length);
    const middle = -(walk + length) / 2;

    // Down into the water, on the right as one comes from the beach.
    STAIRS.tops.forEach((top, step) => {
      const x = PLATFORM.half + (step + 0.5) * STAIRS.tread;
      prop.solidBox(STAIRS.tread, top - BED, STAIRS.width, { x, y: BED, z: middle });
      const at = { x: x + 0.02, y: top - 0.05, z: middle };
      prop.box(PALETTE.wood, STAIRS.tread, 0.05, STAIRS.width, at, 'wood');
    });
    for (const side of [-1, 1]) {
      const z = middle + side * (STAIRS.width / 2 - 0.02);
      const far = PLATFORM.half + STAIRS.tops.length * STAIRS.tread;
      const down: readonly [Point, Point] = [
        [PLATFORM.half, JUMP_DECK - 0.2, z],
        [far, -0.62, z],
      ];
      prop.shape(tube(...down, 0.05, 5), PALETTE.woodDark);
      // A rail to pull oneself up by.
      const rail: readonly Point[] = [
        [PLATFORM.half + 0.1, JUMP_DECK, z],
        [PLATFORM.half + 0.1, JUMP_DECK + 0.8, z],
        [far - 0.2, 0.62, z],
        [far - 0.2, -0.6, z],
      ];
      line(prop, rail, 0.03, PALETTE.steel);
    }

    tower(prop, walk, length);
    // The board, and the two blocks that it is held by.
    const { x, width: wide, behind, out, lift } = BOARD;
    const [from, to] = [-(length - behind), -(length + out)];
    const board = { x, y: JUMP_DECK + lift - 0.05, z: (from + to) / 2 };
    prop.solidBox(wide, 0.09, from - to, board);
    prop.box('#E9F1F2', wide, 0.05, from - to, board);
    prop.box(PALETTE.plasticBlue, wide * 0.72, 0.012, out, {
      ...board,
      y: JUMP_DECK + lift,
      z: -(length + out / 2),
    });
    for (const z of [from - 0.25, from - behind + 0.2])
      prop.box(PALETTE.woodDark, wide + 0.12, lift - 0.05, 0.16, { x, y: JUMP_DECK, z }, 'wood');
  });
}

/** Planks on beams and posts, from so far out to so far. */
function deck(prop: PropBuilder, width: number, from: number, to: number): void {
  const [length, z] = [to - from, -(from + to) / 2];
  prop.solidBox(width, JUMP_DECK - BED, length, { y: BED, z });
  const planks = Math.round(length / 0.34);
  const plank = length / planks;
  for (let index = 0; index < planks; index += 1) {
    const color = index % 3 === 1 ? PALETTE.sunlitCream : PALETTE.wood;
    const at = { y: JUMP_DECK - 0.05, z: -from - (index + 0.5) * plank };
    prop.box(color, width - (index % 2) * 0.06, 0.05, plank - 0.02, at, 'wood');
  }
  const posts = Math.max(2, Math.round(length / 2.4));
  for (const side of [-1, 1]) {
    const x = side * (width / 2 - 0.1);
    const beam = { x, y: JUMP_DECK - 0.2, z };
    prop.box(PALETTE.woodDark, 0.12, 0.15, length - 0.05, beam, 'wood');
    for (let index = 0; index <= posts; index += 1) {
      const at = { x, y: BED, z: -from - 0.2 - (index / posts) * (length - 0.4) };
      prop.cylinder(PALETTE.woodDark, 0.085, JUMP_DECK - BED - 0.05, { ...at, sides: 7 });
    }
  }
}

/** Steps up to a small platform at the far corner, with rails where one is not meant to jump. */
function tower(prop: PropBuilder, walk: number, length: number): void {
  const { steps, rise, tread, half, x } = TOWER;
  const top = -(length - half * 2);
  for (let step = 0; step < steps; step += 1) {
    const z = top + (steps - step - 0.5) * tread;
    const y = JUMP_DECK + (step + 1) * rise;
    prop.solidBox(half * 2 - 0.2, y - JUMP_DECK, tread, { x, y: JUMP_DECK, z });
    prop.box(PALETTE.wood, half * 2 - 0.2, 0.05, tread + 0.03, { x, y: y - 0.05, z }, 'wood');
  }
  prop.solidBox(half * 2, TOWER_TOP - JUMP_DECK, half * 2, { x, y: JUMP_DECK, z: top - half });
  const boards = 5;
  for (let board = 0; board < boards; board += 1) {
    const z = top - ((board + 0.5) / boards) * half * 2;
    const at = { x, y: TOWER_TOP - 0.05, z };
    prop.box(PALETTE.sunlitCream, half * 2, 0.05, (half * 2) / boards - 0.02, at, 'wood');
  }
  const foot = Math.max(top + steps * tread, -walk - PLATFORM.length);
  for (const side of [-1, 1]) {
    const edge = x + side * (half - 0.06);
    // Posts, a brace across them, and the string that carries the steps.
    for (const z of [top - 0.08, top - half * 2 + 0.08])
      prop.cylinder(PALETTE.woodDark, 0.07, TOWER_TOP - JUMP_DECK, { x: edge, y: JUMP_DECK, z });
    const [low, high] = [JUMP_DECK + 0.25, TOWER_TOP - 0.2];
    prop.shape(
      tube([edge, low, top - 0.08], [edge, high, top - half * 2 + 0.08], 0.03, 5),
      '#8A6A48',
    );
    prop.shape(
      tube([edge, high, top - 0.08], [edge, low, top - half * 2 + 0.08], 0.03, 5),
      '#8A6A48',
    );
    prop.shape(
      tube([edge, JUMP_DECK, foot], [edge, TOWER_TOP - 0.1, top], 0.05, 5),
      PALETTE.woodDark,
    );
    // The rail goes up beside the steps and round the back; towards the sea it is open.
    const hand = 0.78;
    line(
      prop,
      [
        [edge, JUMP_DECK, foot - 0.1],
        [edge, JUMP_DECK + rise + hand, foot - 0.1],
        [edge, TOWER_TOP + hand, top],
        [edge, TOWER_TOP + hand, top - half * 1.5],
        [edge, TOWER_TOP, top - half * 1.5],
      ],
      0.03,
      PALETTE.plasticRed,
    );
    prop.solidBox(0.06, hand, half * 1.5, { x: edge, y: TOWER_TOP, z: top - half * 0.75 });
  }
}

/** A pipe bent at every point. */
function line(prop: PropBuilder, points: readonly Point[], radius: number, color: string): void {
  for (let index = 0; index + 1 < points.length; index += 1) {
    const [from, to] = [points[index], points[index + 1]];
    if (from && to) prop.shape(tube(from, to, radius, 5), color);
  }
}
