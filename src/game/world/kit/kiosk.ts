import { BoxGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { addKioskGoods } from './kioskGoods';
import { addLettering } from './lettering';
import { corrugated, tube } from './shapes';

/** Footprint of the corner shop; the counter is in the front, which is `KIOSK_DEPTH / 2` towards -Z. */
export const KIOSK_WIDTH = 5.2;
export const KIOSK_DEPTH = 3.6;
/** How far the awning reaches beyond the front. */
export const KIOSK_AWNING = 1.5;

const BODY_HEIGHT = 2.7;
/**
 * Depth of the open front that holds the counter and the shelves, with room between them for the
 * shopkeeper to stand.
 */
const RECESS = 1.4;
const WING = 0.18;
const PLINTH = 0.25;
const HEADER = 0.5;
const WALL = PALETTE.wallMint;

const SIGN = { width: 3.6, height: 0.8, bottom: BODY_HEIGHT + 0.1 };
/** Top of the sign, which is as high as the shop blocks. */
const TOP = SIGN.bottom + SIGN.height + 0.02;

const AWNING_WIDTH = KIOSK_WIDTH + 0.2;
const AWNING_STRIPES = 9;
/** Height of the canvas at the wall and at its outer edge. */
const AWNING_ATTACH = 2.66;
const AWNING_EDGE = 2.46;
const VALANCE = 0.12;
/** Nothing of the awning hangs lower: a jumping player's head just touches it. */
const AWNING_UNDERSIDE = 2.3;

/**
 * Corner shop (tạp hóa) with an open front: a counter, shelves of goods, a tin roof with a sign
 * board and a striped awning over the street. Nobody goes inside: the whole body blocks as one
 * box, and the awning as a slab overhead.
 */
export function addKiosk(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    const front = -KIOSK_DEPTH / 2;
    prop.solidBox(KIOSK_WIDTH, TOP, KIOSK_DEPTH);
    prop.solidBox(AWNING_WIDTH, BODY_HEIGHT - AWNING_UNDERSIDE, KIOSK_AWNING, {
      y: AWNING_UNDERSIDE,
      z: front - KIOSK_AWNING / 2,
    });

    addShell(prop, front);
    addRoof(prop);
    addSign(prop, front);
    addAwning(prop, front);
    addKioskGoods(prop, {
      front,
      back: front + RECESS,
      floor: PLINTH,
      ceiling: BODY_HEIGHT - HEADER,
      halfWidth: KIOSK_WIDTH / 2 - WING,
    });
  });
}

/** Walls around the open front, on a concrete plinth that is also the shop floor. */
function addShell(prop: PropBuilder, front: number): void {
  const inner = KIOSK_WIDTH - WING * 2;
  const recessBack = front + RECESS;
  const blockDepth = KIOSK_DEPTH - RECESS;
  prop.box(PALETTE.concrete, KIOSK_WIDTH + 0.06, PLINTH, KIOSK_DEPTH + 0.06, {}, 'plaster');
  const block = { z: recessBack + blockDepth / 2 };
  prop.box(WALL, KIOSK_WIDTH, BODY_HEIGHT, blockDepth, block, 'plaster');
  const header = { y: BODY_HEIGHT - HEADER, z: front + 0.11 };
  prop.box(WALL, inner, HEADER, 0.22, header, 'plaster');
  const lining = { y: PLINTH, z: recessBack - 0.01 };
  prop.box(PALETTE.sunlitCream, inner, BODY_HEIGHT - HEADER - PLINTH, 0.02, lining);

  for (const side of [-1, 1]) {
    const wing = { x: (side * (KIOSK_WIDTH - WING)) / 2, z: front + RECESS / 2 };
    prop.box(WALL, WING, BODY_HEIGHT, RECESS, wing, 'plaster');
    // A shuttered hatch in each side wall.
    const wall = (side * KIOSK_WIDTH) / 2;
    prop.box(PALETTE.sunlitCream, 0.05, 0.94, 1.04, { x: wall + side * 0.005, y: 1.15, z: 0.6 });
    prop.box(PALETTE.shutter, 0.05, 0.8, 0.9, { x: wall + side * 0.025, y: 1.22, z: 0.6 });
    for (const y of [1.4, 1.62, 1.84]) {
      prop.box(PALETTE.turquoiseDeep, 0.05, 0.03, 0.8, { x: wall + side * 0.04, y, z: 0.6 });
    }
  }
}

/** Flat tin roof with an overhang all around. */
function addRoof(prop: PropBuilder): void {
  const [width, depth] = [KIOSK_WIDTH + 0.3, KIOSK_DEPTH + 0.3];
  const fold = 0.025;
  prop.box(PALETTE.gateCharcoal, width, 0.06, depth, { y: BODY_HEIGHT });
  const sheet = corrugated(width, depth, 0.2, fold).rotateX(-Math.PI / 2);
  prop.shape(sheet, PALETTE.tinRoof, { y: BODY_HEIGHT + 0.06 + fold });
}

/** Sign board on the front edge of the roof, above the awning: gilded letters in a gilded frame. */
function addSign(prop: PropBuilder, front: number): void {
  const { width, height, bottom } = SIGN;
  const z = front + 0.07;
  const face = z - 0.03;
  prop.box(PALETTE.turquoiseDeep, width, height, 0.06, { y: bottom, z });
  for (const y of [bottom - 0.03, bottom + height - 0.03]) {
    prop.box(PALETTE.gold, width + 0.1, 0.05, 0.1, { y, z });
  }
  for (const side of [-1, 1]) {
    prop.box(PALETTE.gold, 0.05, height, 0.1, { x: side * (width / 2 + 0.025), y: bottom, z });
    const diamond = new BoxGeometry(0.15, 0.15, 0.03).rotateZ(Math.PI / 4);
    prop.shape(diamond, PALETTE.gold, { x: side * 1.48, y: bottom + height / 2, z: face });
    const foot = front + 0.95;
    const strut = tube([side * 1.2, bottom + height - 0.1, z], [side * 1.2, bottom, foot], 0.02);
    prop.shape(strut, PALETTE.gateCharcoal);
  }
  addLettering(prop, 'TẠP HÓA', {
    x: 0,
    y: bottom + 0.16,
    z: face,
    height: 0.42,
    color: PALETTE.gold,
    depth: 0.03,
  });
}

/** Striped canvas sloping down from the wall, with a valance along its outer edge. */
function addAwning(prop: PropBuilder, front: number): void {
  const drop = AWNING_ATTACH - AWNING_EDGE;
  const slope = Math.atan2(drop, KIOSK_AWNING);
  const length = Math.hypot(drop, KIOSK_AWNING);
  const stripe = AWNING_WIDTH / AWNING_STRIPES;
  const colors = [PALETTE.plasticRed, PALETTE.wallWhite];

  for (let index = 0; index < AWNING_STRIPES; index += 1) {
    const x = -AWNING_WIDTH / 2 + (index + 0.5) * stripe;
    const canvas = new BoxGeometry(stripe, 0.03, length).rotateX(-slope);
    const middle = { x, y: (AWNING_ATTACH + AWNING_EDGE) / 2, z: front - KIOSK_AWNING / 2 };
    prop.shape(canvas, colors[index % 2] ?? PALETTE.wallWhite, middle);
    const flap = { x, y: AWNING_EDGE - VALANCE - 0.01, z: front - KIOSK_AWNING + 0.01 };
    prop.box(colors[(index + 1) % 2] ?? PALETTE.wallWhite, stripe, VALANCE, 0.02, flap);
  }
  for (const side of [-1, 1]) {
    const x = side * (AWNING_WIDTH / 2 - 0.2);
    const rod = tube([x, 2.36, front], [x, AWNING_EDGE - 0.02, front - KIOSK_AWNING + 0.1], 0.018);
    prop.shape(rod, PALETTE.gateCharcoal);
  }
}
