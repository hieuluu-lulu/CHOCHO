/** The size of the sheet of leaves and bark in pixels; see scripts/generate-foliage.mjs. */
const SHEET = { width: 1024, height: 896 } as const;

/** Where a picture lies on the sheet, in pixels from its lower left corner. */
export type Cell = readonly [left: number, bottom: number, width: number, height: number];

/**
 * Every picture on the sheet. Fronds and banana leaves lie along their cell, tip to the right;
 * strands hang from its upper edge.
 */
export const CELLS = {
  straw: [0, 64, 64, 192],
  bark: [64, 0, 192, 256],
  cane: [256, 0, 64, 256],
  palmTrunk: [320, 0, 64, 256],
  grass: [384, 0, 256, 256],
  hedge: [640, 0, 256, 256],
  blossom: [896, 0, 128, 256],
  broad: [0, 256, 256, 256],
  small: [256, 256, 256, 256],
  bamboo: [512, 256, 256, 256],
  feather: [768, 256, 256, 256],
  palm: [0, 512, 512, 128],
  banana: [512, 512, 512, 128],
  hearts: [0, 640, 256, 256],
  rosettes: [256, 640, 256, 256],
  strands: [512, 640, 256, 256],
  tea: [768, 640, 256, 256],
} as const satisfies Readonly<Record<string, Cell>>;

/** Whatever has no picture is laid on this corner of the sheet, which is plain white. */
export const BLANK = 0;
/** What lies higher up on the sheet than this moves in the wind. */
export const MOVING = 256 / SHEET.height;
/** Kept clear along the edges of a cell, so that nothing of its neighbour shows. */
const GUARD = 1.5;

/** A spot of a cell, each way from 0 to 1, as a texture coordinate of the whole sheet. */
export function onSheet(
  [left, bottom, width, height]: Cell,
  u: number,
  v: number,
): [number, number] {
  return [
    (left + GUARD + u * (width - GUARD * 2)) / SHEET.width,
    (bottom + GUARD + v * (height - GUARD * 2)) / SHEET.height,
  ];
}
