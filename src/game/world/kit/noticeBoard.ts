import { PALETTE } from '../../../data/palette';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { createRidgeCap } from './walls';

export const NOTICE_BOARD_WIDTH = 1.6;
const DEPTH = 0.3;
/** The little roof starts above what a body or the camera can touch. */
const EAVES = 2.2;
const POST = 0.1;
const BOARD = { width: 1.34, height: 0.95, bottom: 0.95, thickness: 0.06 };

/** Sheets pinned to the board: `[x, y, width, height, colour]`, from its bottom left corner. */
const SHEETS: readonly (readonly [number, number, number, number, string])[] = [
  [0.1, 0.42, 0.46, 0.4, PALETTE.wallWhite],
  [0.64, 0.5, 0.3, 0.34, PALETTE.sunlitCream],
  [1.0, 0.36, 0.24, 0.46, PALETTE.paperRed],
  [0.14, 0.1, 0.3, 0.24, PALETTE.sunlitCream],
  [0.52, 0.12, 0.42, 0.3, PALETTE.wallWhite],
];

/**
 * Bảng tin: the hamlet's notice board, facing -Z. Two posts, a board with sheets of paper pinned
 * to it, and a narrow tiled roof to keep the rain off. Solid, as wide as the posts stand apart.
 */
export function addNoticeBoard(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    prop.solidBox(NOTICE_BOARD_WIDTH, EAVES + 0.25, DEPTH);

    const postX = NOTICE_BOARD_WIDTH / 2 - POST / 2 - 0.03;
    for (const side of [-1, 1]) {
      prop.box(PALETTE.woodDark, POST, EAVES, POST, { x: side * postX }, 'wood');
    }
    const board = { y: BOARD.bottom };
    prop.box(PALETTE.wood, BOARD.width, BOARD.height, BOARD.thickness, board, 'wood');
    prop.box(PALETTE.woodDark, BOARD.width + 0.08, 0.07, BOARD.thickness + 0.04, {
      y: BOARD.bottom + BOARD.height,
    });
    prop.box(PALETTE.woodDark, BOARD.width + 0.08, 0.07, BOARD.thickness + 0.04, {
      y: BOARD.bottom - 0.07,
    });

    const front = -BOARD.thickness / 2 - 0.006;
    for (const [x, y, width, height, color] of SHEETS) {
      prop.box(color, width, height, 0.012, {
        x: -BOARD.width / 2 + x + width / 2,
        y: BOARD.bottom + y,
        z: front,
      });
      // A pin at the top of every sheet.
      prop.box(PALETTE.gold, 0.035, 0.035, 0.02, {
        x: -BOARD.width / 2 + x + width / 2,
        y: BOARD.bottom + y + height - 0.06,
        z: front - 0.008,
      });
    }

    const roof = createRidgeCap(NOTICE_BOARD_WIDTH + 0.3, 0.3, 0.2);
    prop.shape(roof, PALETTE.white, { y: EAVES, yaw: Math.PI / 2 }, 'roof');
  });
}
