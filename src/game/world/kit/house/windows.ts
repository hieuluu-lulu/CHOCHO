import { PlaneGeometry, TorusGeometry } from 'three';
import { PALETTE } from '../../../../data/palette';
import type { Offset, PropBuilder } from '../../WorldBuilder';
import { VERANDA_FLOOR, WINDOW } from '../countryHouseFrame';

const SHUTTER = { width: 0.5, height: 1.04 } as const;
/** Hoa sắt: bars of iron, painted white, with a ring in the middle. */
const IRON = { bars: 4, thick: 0.022, ring: 0.17, color: '#EFEBDD' } as const;

export interface WindowStyle {
  /** Colour of the shutters, and of the slats in them. */
  readonly shutter: string;
  readonly slat: string;
  /** What keeps thieves and hens out. */
  readonly grille: 'wood' | 'iron';
}

export interface WindowSpot {
  /** Its middle along the wall, and the wall, which looks towards -Z or +Z. */
  readonly x: number;
  readonly wall: number;
  readonly out: -1 | 1;
  /** Its lower edge; as high over the veranda as every window unless told. */
  readonly y?: number;
}

/**
 * Something as flat as paint or paper on a wall that looks towards -Z, or towards +Z for an `out` of
 * 1. Its origin is the middle of its lower edge, like that of a box.
 */
export function addPatch(
  prop: PropBuilder,
  color: string,
  [width, height]: readonly [width: number, height: number],
  { x = 0, y = 0, z = 0 }: Offset,
  out: -1 | 1 = -1,
): void {
  const patch = new PlaneGeometry(width, height);
  if (out < 0) patch.rotateY(Math.PI);
  prop.shape(patch, color, { x, y: y + height / 2, z });
}

/**
 * Unglazed window with bars; its louvred shutters lie open against the wall. It is dark behind it,
 * unless the house is one that one can look into: then only what is round the opening is drawn.
 */
export function addWindow(
  prop: PropBuilder,
  { x, wall, out, y = VERANDA_FLOOR + WINDOW.lift }: WindowSpot,
  { shutter, slat, grille }: WindowStyle,
  open = false,
): void {
  const before = (meters: number): number => wall + out * meters;
  const { size } = WINDOW;
  if (open) {
    // Round an opening, through which one sees into the room.
    for (const side of [-1, 1]) {
      const post = { x: x + side * (size / 2 + 0.04), y: y - 0.08, z: before(0.02) };
      prop.box(PALETTE.woodDark, 0.08, size + 0.16, 0.06, post);
    }
    for (const edge of [-0.08, size])
      prop.box(PALETTE.woodDark, size, 0.08, 0.06, { x, y: y + edge, z: before(0.02) });
  } else {
    const frame = { x, y: y - 0.08, z: before(0.02) };
    prop.box(PALETTE.woodDark, size + 0.16, size + 0.16, 0.06, frame);
    addPatch(prop, PALETTE.soil, [size, size], { x, y, z: before(0.055) }, out);
  }
  prop.pane(size, size, { x, y, z: before(0.06), yaw: out < 0 ? 0 : Math.PI });
  if (grille === 'iron') addIronGrille(prop, x, y, before(0.07));
  else
    for (let bar = 1; bar <= WINDOW.bars; bar += 1) {
      const across = x - size / 2 + (bar / (WINDOW.bars + 1)) * size;
      prop.box(PALETTE.wood, 0.05, size, 0.05, { x: across, y, z: before(0.07) });
    }
  prop.box(PALETTE.stone, size + 0.34, 0.06, 0.1, { x, y: y - 0.14, z: before(0.04) });

  for (const side of [-1, 1]) {
    const across = x + side * (size / 2 + 0.08 + SHUTTER.width / 2);
    const lift = y + (size - SHUTTER.height) / 2;
    const leaf = { x: across, y: lift, z: before(0.02) };
    prop.box(shutter, SHUTTER.width, SHUTTER.height, 0.04, leaf);
    for (const share of [0.2, 0.5, 0.8]) {
      const at = { x: across, y: lift + share * SHUTTER.height, z: before(0.052) };
      addPatch(prop, slat, [SHUTTER.width - 0.1, 0.035], at, out);
    }
  }
}

function addIronGrille(prop: PropBuilder, x: number, y: number, z: number): void {
  const { size } = WINDOW;
  const { bars, thick, ring, color } = IRON;
  for (let bar = 1; bar <= bars; bar += 1) {
    const across = x - size / 2 + (bar / (bars + 1)) * size;
    prop.box(color, thick, size, thick, { x: across, y, z });
  }
  for (const share of [0.2, 0.8])
    prop.box(color, size, thick, thick, { x, y: y + share * size, z });
  prop.shape(new TorusGeometry(ring, thick * 0.6, 3, 12), color, { x, y: y + size / 2, z });
}
