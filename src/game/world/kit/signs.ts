import { PALETTE } from '../../../data/palette';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { Facets } from './facets';
import { addLettering } from './lettering';
import { tube } from './shapes';

/** One arm of a signpost: what it says, and whether it points to the reader's left or right. */
export interface SignArm {
  readonly text: string;
  readonly towards: 'left' | 'right';
}

/** The boards hang above the head of whoever jumps past: only the post is in anybody's way. */
const POST_HEIGHT = 3.4;
const ARM = { length: 1.5, height: 0.36, below: 0.12, step: 0.46 };
/** So many arms the post carries; for every one more it is that much taller. */
const ARMS = 3;

/**
 * Cột chỉ đường: a wooden signpost with pointed boards, read from -Z. An arm that points left
 * reaches towards +X, which is the reader's left. Only the post blocks.
 */
export function addSignpost(
  world: WorldBuilder,
  { arms, ...origin }: Offset & { readonly arms: readonly SignArm[] },
): void {
  const height = POST_HEIGHT + Math.max(arms.length - ARMS, 0) * ARM.step;
  world.place(origin, (prop) => {
    prop.solidCylinder(0.1, height);
    prop.shape(tube([0, 0, 0], [0, height, 0], 0.07, 6), PALETTE.woodDark);
    prop.cylinder(PALETTE.stone, 0.24, 0.18, { topRadius: 0.16, sides: 8 });
    prop.cylinder(PALETTE.woodDark, 0.1, 0.06, { y: height, topRadius: 0.02, sides: 6 });

    arms.forEach(({ text, towards }, index) => {
      const side = towards === 'left' ? 1 : -1;
      const y = height - ARM.below - (index + 1) * ARM.step;
      const [near, far] = [-side * 0.25, side * (ARM.length - 0.25)];
      const middle = (near + far) / 2;
      const board = { x: middle - side * 0.11, y, z: -0.09 };
      prop.box(PALETTE.sunlitCream, ARM.length - 0.22, ARM.height, 0.05, board);
      // The point of the board.
      const point = new Facets();
      const [base, tip] = [far - side * 0.22, far + side * 0.02];
      for (const z of [-0.115, -0.065]) {
        point.triangle(
          [base, y, z],
          [base, y + ARM.height, z],
          [tip, y + ARM.height / 2, z],
          [base, y, -0.09],
        );
      }
      point.quad(
        [base, y, -0.115],
        [base, y, -0.065],
        [tip, y + ARM.height / 2, -0.065],
        [tip, y + ARM.height / 2, -0.115],
        [base, y + 1, -0.09],
      );
      point.quad(
        [base, y + ARM.height, -0.115],
        [base, y + ARM.height, -0.065],
        [tip, y + ARM.height / 2, -0.065],
        [tip, y + ARM.height / 2, -0.115],
        [base, y - 1, -0.09],
      );
      prop.shape(point.build(), PALETTE.sunlitCream);
      addLettering(prop, text, {
        x: middle - side * 0.11,
        y: y + 0.09,
        z: -0.115,
        height: 0.17,
        color: PALETTE.paperRed,
        depth: 0.02,
      });
    });
  });
}

const ARCH = { pillar: 0.5, height: 3.3, board: 0.9 };
const BUNTING = [
  PALETTE.plasticRed,
  PALETTE.gold,
  PALETTE.accentTurquoise,
  PALETTE.wallPink,
  PALETTE.leafGreen,
];

/**
 * Cổng chợ: two brick pillars and a painted board across them that says what lies behind, read
 * from -Z, with a string of pennants below it. The pillars block; the board is above head height.
 */
export function addMarketArch(
  world: WorldBuilder,
  { width, text, ...origin }: Offset & { readonly width: number; readonly text: string },
): void {
  world.place(origin, (prop) => {
    const half = width / 2 + ARCH.pillar / 2;
    for (const side of [-1, 1]) {
      const x = side * half;
      prop.solidBox(ARCH.pillar, ARCH.height + ARCH.board, ARCH.pillar, { x });
      prop.box(PALETTE.moss, ARCH.pillar + 0.1, 0.3, ARCH.pillar + 0.1, { x }, 'brick');
      prop.box(PALETTE.white, ARCH.pillar, ARCH.height - 0.3, ARCH.pillar, { x, y: 0.3 }, 'brick');
      prop.box(
        PALETTE.wallWhite,
        ARCH.pillar + 0.12,
        0.14,
        ARCH.pillar + 0.12,
        { x, y: ARCH.height },
        'plaster',
      );
      // A lantern on top of each pillar.
      prop.cylinder(PALETTE.paperRed, 0.17, 0.3, {
        x,
        y: ARCH.height + 0.2,
        topRadius: 0.17,
        sides: 8,
      });
      prop.cylinder(PALETTE.gold, 0.1, 0.06, { x, y: ARCH.height + 0.14, sides: 8 });
      prop.cylinder(PALETTE.gold, 0.1, 0.06, { x, y: ARCH.height + 0.5, sides: 8 });
    }
    const span = half * 2 + ARCH.pillar;
    const under = ARCH.height - ARCH.board - 0.25;
    prop.solidBox(span, ARCH.board, 0.2, { y: under });
    prop.box(PALETTE.turquoiseDeep, span - 0.1, ARCH.board, 0.12, { y: under });
    prop.box(PALETTE.gold, span, 0.07, 0.16, { y: under + ARCH.board });
    prop.box(PALETTE.gold, span, 0.07, 0.16, { y: under - 0.07 });
    addLettering(prop, text, {
      x: 0,
      y: under + 0.2,
      z: -0.06,
      height: 0.5,
      color: PALETTE.sunlitCream,
      depth: 0.05,
    });

    // Pennants on a string that sags between the pillars.
    const flags = Math.round(width / 0.42);
    const pennants = new Map<string, Facets>();
    for (let index = 0; index < flags; index += 1) {
      const along = (index + 0.5) / flags;
      const x = -width / 2 + along * width;
      const y = under - 0.12 - Math.sin(along * Math.PI) * 0.35;
      const color = BUNTING[index % BUNTING.length] ?? PALETTE.gold;
      const facets = pennants.get(color) ?? new Facets();
      for (const behind of [-1, 1]) {
        facets.triangle(
          [x - 0.15, y, -0.02],
          [x + 0.15, y, -0.02],
          [x, y - 0.32, -0.02],
          [x, y, behind],
        );
      }
      pennants.set(color, facets);
    }
    for (const [color, facets] of pennants) prop.shape(facets.build(), color);
    prop.shape(
      tube([-width / 2, under - 0.1, -0.02], [0, under - 0.47, -0.02], 0.008, 3),
      PALETTE.wallWhite,
    );
    prop.shape(
      tube([0, under - 0.47, -0.02], [width / 2, under - 0.1, -0.02], 0.008, 3),
      PALETTE.wallWhite,
    );
  });
}
