import { PALETTE } from '../../../data/palette';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { addLettering } from './lettering';
import { faceted, tube, turned } from './shapes';

/** A square roof whose corners sweep up, from its eaves at `y` to a top of the given half width. */
function addSweptRoof(
  prop: PropBuilder,
  { y, half, top, rise }: { y: number; half: number; top: number; rise: number },
): void {
  // Turned from four sides: the corners are where the radius is given.
  const corner = Math.SQRT2;
  const profile = [
    [half * corner, 0.14],
    [half * corner * 0.96, 0],
    [half * corner * 0.72, rise * 0.34],
    [top * corner, rise],
    [0, rise],
  ] as const;
  const roof = faceted(turned(profile, 4).rotateY(Math.PI / 4));
  prop.shape(roof, PALETTE.roofTerracotta, { y });
  prop.box(PALETTE.woodDark, half * 1.86, 0.08, half * 1.86, { y: y - 0.05 });
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      const [inX, inZ] = [x * half * 0.86, z * half * 0.86];
      const tip = tube(
        [inX, y + 0.12, inZ],
        [x * half * 1.1, y + 0.5, z * half * 1.1],
        0.06,
        4,
        0.02,
      );
      prop.shape(tip, PALETTE.wallWhite);
    }
  }
}

const TIERS = 5;

/**
 * Tháp chùa: a tower of five storeys, each smaller than the one below it and under a roof of its
 * own. It is seen from all over the fields. Nobody gets in.
 */
export function addPagodaTower(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    prop.solidBox(4.6, 0.28, 4.6);
    prop.box(PALETTE.stone, 4.6, 0.28, 4.6, {}, 'plaster');
    prop.solidBox(3.4, 13, 3.4);
    let y = 0.28;
    for (let tier = 0; tier < TIERS; tier += 1) {
      const half = 1.6 - tier * 0.24;
      const height = 1.9 - tier * 0.18;
      prop.box(PALETTE.limewash, half * 2, height, half * 2, { y }, 'plaster');
      // A dark arched window on every side, with a red frame.
      for (const turn of [0, 1, 2, 3]) {
        const yaw = (turn * Math.PI) / 2;
        const [x, z] = [-Math.sin(yaw) * (half + 0.01), -Math.cos(yaw) * (half + 0.01)];
        const frame = { x, z, yaw, y: y + height * 0.2 };
        prop.box(PALETTE.paperRed, half * 0.72, height * 0.62, 0.05, frame);
        prop.box(PALETTE.gateCharcoal, half * 0.5, height * 0.52, 0.08, frame);
      }
      y += height;
      addSweptRoof(prop, { y, half: half + 0.62, top: half - 0.22, rise: 0.62 });
      y += 0.58;
    }
    prop.cylinder(PALETTE.gold, 0.3, 0.3, { y, topRadius: 0.16, sides: 8 });
    prop.cylinder(PALETTE.gold, 0.1, 1.3, { y: y + 0.3, topRadius: 0.02, sides: 6 });
  });
}

const GATE = { middle: 3, side: 1.5, pillar: 0.5, height: 3.1 } as const;
/** Half the width of the whole gate. */
export const TRIPLE_GATE_HALF = GATE.middle / 2 + GATE.side + GATE.pillar * 2;

/**
 * Cổng tam quan: the threefold gate of a pagoda, its front towards -Z. The middle opening is wide
 * enough for a bicycle, and roofed higher than the two beside it.
 */
export function addTripleGate(
  world: WorldBuilder,
  { name, ...origin }: Offset & { /** On a board over the way in. */ readonly name?: string },
): void {
  world.place(origin, (prop) => {
    const { middle, side, pillar, height } = GATE;
    const inner = middle / 2 + pillar / 2;
    const outer = inner + side + pillar;
    for (const x of [-outer, -inner, inner, outer]) {
      const tall = Math.abs(x) === inner ? height + 0.7 : height;
      prop.solidBox(pillar, tall, pillar * 1.4, { x });
      prop.box(PALETTE.moss, pillar + 0.08, 0.36, pillar * 1.4 + 0.08, { x }, 'plaster');
      prop.box(PALETTE.limewash, pillar, tall - 0.36, pillar * 1.4, { x, y: 0.36 }, 'plaster');
      prop.box(PALETTE.paperRed, 0.24, 1.5, 0.02, { x, y: 0.95, z: -pillar * 0.7 - 0.01 });
    }
    if (name !== undefined) {
      const board = { y: height + 0.12, z: -0.36 };
      prop.box('#E2B23C', 2.7, 0.62, 0.06, board);
      prop.box('#8E2A1E', 2.58, 0.5, 0.08, { ...board, y: board.y + 0.06 });
      addLettering(prop, name, {
        x: 0,
        y: board.y + 0.16,
        z: board.z - 0.04,
        height: 0.27,
        color: '#F2C94C',
      });
    }
    const roofs = [
      [0, height + 0.7, middle + pillar * 2],
      [-(inner + outer) / 2, height, side + pillar * 1.4],
      [(inner + outer) / 2, height, side + pillar * 1.4],
    ] as const;
    for (const [x, y, width] of roofs) {
      prop.solidBox(width, 1, 1.5, { x, y });
      prop.box(PALETTE.limewash, width, 0.4, 0.6, { x, y }, 'plaster');
      const roof = turned(
        [
          [1, 0.12],
          [0.96, 0],
          [0.5, 0.3],
          [0.2, 0.62],
          [0, 0.62],
        ],
        4,
      ).rotateY(Math.PI / 4);
      const shape = faceted(roof.scale(((width + 0.7) / 2) * Math.SQRT2, 1, 0.95 * Math.SQRT2));
      prop.shape(shape, PALETTE.roofTerracotta, { x, y: y + 0.4 });
      prop.box(PALETTE.wallWhite, width * 0.32, 0.14, 0.16, { x, y: y + 1 });
    }
  });
}

const FLOOR = 0.28;
const PAVILION_HALF = 3;

/**
 * Thủy đình: an open pavilion on a platform over the water, red posts under two swept roofs, with
 * a bench along its back. One can walk and ride onto it from any side that something leads to.
 */
export function addPavilion(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    const size = PAVILION_HALF * 2;
    prop.solidBox(size, FLOOR + 0.6, size, { y: -0.6 });
    prop.box(PALETTE.stone, size, 0.88, size, { y: -0.6 }, 'plaster');
    prop.box(PALETTE.brick, size - 0.3, 0.02, size - 0.3, { y: FLOOR });
    const at = PAVILION_HALF - 0.55;
    for (const x of [-at, at]) {
      for (const z of [-at, at]) {
        prop.solidCylinder(0.16, 2.9, { x, y: FLOOR, z });
        prop.cylinder(PALETTE.paperRed, 0.13, 2.7, { x, y: FLOOR, z, sides: 8 });
        prop.cylinder(PALETTE.stone, 0.22, 0.2, { x, y: FLOOR, z, sides: 8 });
      }
    }
    prop.solidBox(size + 1, 2.6, size + 1, { y: 3.1 });
    addSweptRoof(prop, { y: 3.05, half: PAVILION_HALF + 0.35, top: 1.3, rise: 1.15 });
    prop.box(PALETTE.limewash, 2.3, 0.5, 2.3, { y: 4.15 }, 'plaster');
    addSweptRoof(prop, { y: 4.65, half: 1.6, top: 0.12, rise: 0.95 });
    prop.cylinder(PALETTE.gold, 0.12, 0.5, { y: 5.55, topRadius: 0.02, sides: 6 });
    prop.solidBox(size - 1.6, 0.42, 0.4, { y: FLOOR, z: at });
    prop.box(PALETTE.wood, size - 1.6, 0.08, 0.4, { y: FLOOR + 0.34, z: at }, 'wood');
    for (const x of [-1.6, 0, 1.6])
      prop.box(PALETTE.woodDark, 0.12, 0.34, 0.3, { x, y: FLOOR, z: at }, 'wood');
  });
}
