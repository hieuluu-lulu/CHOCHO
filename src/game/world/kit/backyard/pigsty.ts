import { BoxGeometry, ExtrudeGeometry, Path, Shape, ShapeGeometry } from 'three';
import type { BufferGeometry } from 'three';
import { PALETTE } from '../../../../data/palette';
import { createRandom } from '../../../../utils/createRandom';
import { applyBoxUv, applyRidgeUv } from '../../surfaces';
import type { Offset, PropBuilder, WorldBuilder } from '../../WorldBuilder';
import { blend, mottle, type Tone } from '../../weathering';
import { addCulm, addTie } from '../bambooWork';
import { shaded } from '../loft';
import { addRidgeTiles, addTileEnds, age, createSlab } from '../tiles';
import { addStrawBed } from './straw';

/**
 * The sty from outside, its front towards -Z: the wall on that side is so low that a child reaches
 * over it with a bucket. The gap in it is `gap.x` from the middle, and the trough behind it at
 * `trough.x`.
 */
export const STY = {
  width: 2.9,
  depth: 2.3,
  wall: 0.12,
  low: 0.48,
  high: 0.92,
  gap: { x: -0.85, width: 0.76 },
  trough: { x: 0.65, z: -0.83, length: 1.04, width: 0.36, height: 0.24 },
  /** The floor inside is of concrete, a little higher than the yard. */
  floor: 0.05,
} as const;

/** The roof falls off to the back: its underside at both edges, and how far they reach out. */
const ROOF = { front: 2.38, back: 1.68, out: 0.32, behind: 0.16, side: 0.24, thick: 0.05 } as const;
/** Nobody jumps over the front into the straw, low as it is; one goes in by the gap. */
const UNCLIMBED = 2.4;
const COPING = { height: 0.05, lip: 0.025 } as const;
const MUD: Tone = [0.46, 0.36, 0.26];
const MOSS: Tone = [0.62, 0.68, 0.46];

/** A stretch of wall, `long` along X; `yaw` turns it, and -Z is its outer face. */
interface Stretch extends Offset {
  readonly long: number;
  readonly height: number;
  readonly seed: number;
  /** One leans over it: it stops whoever walks, and neither the camera nor a look. */
  readonly open?: boolean;
}

/**
 * Plaster on a wall of bricks: it has come off along the foot, and here and there a piece out of
 * the middle. It stands in the XY plane and looks towards -Z.
 */
function flaked(long: number, height: number, seed: number): BufferGeometry {
  const random = createRandom(seed);
  const half = long / 2;
  const outline = new Shape().moveTo(half, height).lineTo(-half, height);
  const steps = Math.max(Math.round(long / 0.16), 3);
  for (let step = 0; step <= steps; step += 1) {
    const x = -half + (step / steps) * long;
    const worn = mottle(x * 1.7 + seed * 5.3, 3.1);
    const y = 0.03 + Math.max(worn - 0.42, 0) * height * 0.85 + random() * 0.03;
    outline.lineTo(x, y);
  }
  outline.closePath();
  if (long > 1.2) {
    const [x, y] = [(random() - 0.5) * (long - 0.8), height * 0.66];
    const hole = new Path();
    for (let corner = 0; corner < 8; corner += 1) {
      const angle = -(corner / 8) * Math.PI * 2;
      const reach = 0.7 + random() * 0.6;
      const at = [x + Math.cos(angle) * 0.17 * reach, y + Math.sin(angle) * 0.085 * reach] as const;
      if (corner === 0) hole.moveTo(...at);
      else hole.lineTo(...at);
    }
    outline.holes.push(hole.closePath());
  }
  const skin = new ShapeGeometry(outline);
  // Drawn towards +Z, and turned round.
  skin.rotateY(Math.PI);
  applyBoxUv(skin, 'plaster');
  return shaded(skin, ({ x, y }) => weather(x + seed, y / height));
}

/** Splashed with mud at its foot and green along the top, where the rain runs down from. */
function weather(along: number, up: number): Tone {
  const tone = 0.9 + (mottle(along * 2.3, up * 2) - 0.5) * 0.2;
  const clean: Tone = [tone, tone, tone];
  const splashed = blend(clean, MUD, (0.62 - up) * (0.6 + mottle(along * 3, 1.3)));
  return blend(splashed, MOSS, (up - 0.6) * mottle(along * 1.6, 8.4) * 1.5);
}

function addWall(prop: PropBuilder, { long, height, seed, open, ...at }: Stretch): void {
  const { x = 0, z = 0, yaw = 0 } = at;
  const { wall } = STY;
  const top = height - COPING.height;
  if (open) prop.barrierBox(long, UNCLIMBED, wall, at);
  else prop.solidBox(long, height, wall, at);
  const core = new BoxGeometry(long, top, wall, Math.ceil(long / 0.5), 2, 1);
  applyBoxUv(core, 'brick');
  prop.shape(
    shaded(core, ({ x: along, y }) => weather(along + seed + 4, y / top + 0.5)),
    PALETTE.white,
    { ...at, y: top / 2 },
    'brick',
  );
  for (const face of [0, Math.PI]) {
    const out = wall / 2 + 0.008;
    const turned = yaw + face;
    const spot = { x: x - Math.sin(turned) * out, z: z - Math.cos(turned) * out, yaw: turned };
    prop.shape(flaked(long, top, seed + face), PALETTE.limewash, spot, 'plaster');
  }
  const [wide, deep] = [long + COPING.lip * 2, wall + COPING.lip * 2];
  prop.box(PALETTE.concrete, wide, COPING.height, deep, { ...at, y: top }, 'plaster');
}

/** Máng: a trough cast of concrete, with what was left over from the last meal at its bottom. */
function addTrough(prop: PropBuilder): void {
  const { x, z, length, width, height } = STY.trough;
  const half = width / 2;
  prop.solidBox(length, height, width, { x, z });
  const cut = new Shape()
    .moveTo(-half + 0.03, 0)
    .lineTo(half - 0.03, 0)
    .lineTo(half, height)
    .lineTo(half - 0.055, height)
    .lineTo(half - 0.1, 0.08)
    .lineTo(-half + 0.1, 0.08)
    .lineTo(-half + 0.055, height)
    .lineTo(-half, height)
    .closePath();
  const body = new ExtrudeGeometry(cut, { depth: length, bevelEnabled: false });
  body.translate(0, 0, -length / 2).rotateY(Math.PI / 2);
  applyBoxUv(body, 'plaster');
  const worn = shaded(body, ({ x: along, y }) => 0.74 + y * 0.9 + mottle(along * 5, y * 9) * 0.2);
  const y = STY.floor - 0.01;
  prop.shape(worn, PALETTE.stone, { x, y, z }, 'plaster');
  for (const end of [-1, 1]) {
    const at = { x: x + end * (length / 2 - 0.03), y, z };
    prop.box(PALETTE.stone, 0.06, height - 0.02, width - 0.07, at, 'plaster');
  }
  prop.box('#7D6644', length - 0.1, 0.012, width - 0.2, { x, y: y + 0.08, z });
}

/** Two posts at the gap with a groove in them, and the boards that are pulled out of it by day. */
function addGap(prop: PropBuilder, front: number): void {
  const { gap, low } = STY;
  for (const side of [-1, 1]) {
    const at = { x: gap.x + side * (gap.width / 2 + 0.02), z: front };
    prop.box(PALETTE.bark, 0.09, low + 0.2, 0.17, at, 'wood');
  }
  // They lean on the wall beside it, one a little before the other.
  const shades = [PALETTE.woodDark, PALETTE.wood, PALETTE.bark];
  shades.forEach((shade, index) => {
    const board = new BoxGeometry(gap.width - 0.02, 0.17, 0.028);
    applyBoxUv(board, 'wood');
    board.rotateZ(Math.PI / 2 - 0.05 + index * 0.035).rotateX(0.2 + index * 0.02);
    const x = gap.x + gap.width / 2 + 0.24 + index * 0.13;
    prop.shape(board, shade, { x, y: 0.37, z: front - 0.16 - (index % 2) * 0.03 }, 'wood');
  });
}

function addRoof(prop: PropBuilder): void {
  const { width, depth } = STY;
  const { front, back, out, behind, side, thick } = ROOF;
  const [from, to] = [-depth / 2 - out, depth / 2 + behind];
  const long = width + side * 2;
  const pitch = Math.atan2(front - back, to - from);
  const run = (to - from) / Math.cos(pitch);
  const under = (z: number): number => front - Math.tan(pitch) * (z - from);

  const slab = createSlab(long, thick, run).translate(0, thick / 2, run / 2);
  applyRidgeUv(slab, 'x');
  age(slab, long, run).rotateX(pitch).translate(0, front, from);
  prop.shape(slab, '#C9AE98', {}, 'roof');
  const eave = back + 0.03;
  addTileEnds(prop, [0.12 - long / 2, eave, to], [long / 2 - 0.12, eave, to]);
  // Where the tiles begin they are held down by round ones in mortar.
  const ridge = front + thick + 0.01;
  addRidgeTiles(prop, [-long / 2, ridge, from + 0.05], [long / 2, ridge, from + 0.05]);

  // What it lies on: posts, two beams along it, and rafters over those.
  const [postX, postZ] = [width / 2 - 0.08, depth / 2 - 0.08];
  for (const z of [-postZ, postZ]) {
    const beam = under(z) - 0.11;
    addCulm(prop, [-long / 2 + 0.06, beam, z], [long / 2 - 0.06, beam, z], 0.045);
    for (const x of [-postX, 0.06, postX]) {
      // The one in the middle of the front would stand in the way of whoever feeds them.
      if (x === 0.06 && z < 0) continue;
      const foot = 0.2;
      addCulm(prop, [x, foot, z], [x, beam + 0.02, z], 0.055, PALETTE.bambooOld, 7);
      addTie(prop, [x, beam, z], 0.066, 'x');
    }
  }
  for (let rafter = 0; rafter < 6; rafter += 1) {
    const x = (rafter / 5 - 0.5) * (long - 0.24);
    addCulm(prop, [x, under(from) - 0.035, from], [x, under(to) - 0.035, to], 0.03);
  }
  // One bumps into it and the camera stays before it; over the front there is more room.
  const middle = (from + to) / 2;
  prop.solidBox(long, 2.46 - 2.05, middle - from, { y: 2.05, z: (from + middle) / 2 });
  prop.solidBox(long, 2.46 - back, to - middle, { y: back, z: (middle + to) / 2 });
}

/**
 * Chuồng heo: low walls of bricks with old plaster on them, a floor of concrete with straw at the
 * back, a trough behind the front wall, and a roof of tiles on posts of bamboo.
 */
export function addPigsty(world: WorldBuilder, origin: Offset): void {
  const { width, depth, wall, low, high, gap, floor } = STY;
  world.place(origin, (prop) => {
    const [halfX, halfZ] = [width / 2, depth / 2];
    const front = wall / 2 - halfZ;
    const slab = new BoxGeometry(width - wall, floor, depth - wall, 7, 1, 6);
    applyBoxUv(slab, 'plaster');
    // Wet and trodden dark before the trough and the gap.
    const wet = shaded(slab, ({ x, z }) => 0.62 + mottle(x * 2.6, z * 2.6) * 0.3 + z * 0.08);
    prop.shape(wet, PALETTE.concrete, { y: floor / 2 }, 'plaster');

    const [left, right] = [gap.x - gap.width / 2, gap.x + gap.width / 2];
    const pieces: readonly Stretch[] = [
      { x: (left - halfX) / 2, z: front, long: left + halfX, height: low, seed: 1, open: true },
      { x: (right + halfX) / 2, z: front, long: halfX - right, height: low, seed: 2, open: true },
      { z: -front, long: width, height: high, seed: 3, yaw: Math.PI },
      { x: wall / 2 - halfX, long: depth - wall * 2, height: high, seed: 4, yaw: Math.PI / 2 },
      { x: halfX - wall / 2, long: depth - wall * 2, height: high, seed: 5, yaw: -Math.PI / 2 },
    ];
    for (const piece of pieces) addWall(prop, piece);
    addTrough(prop);
    addGap(prop, front);
    addStrawBed(prop, { x: 0.05, y: floor, z: 0.46, halfX: 1.28, halfZ: 0.52, height: 0.08 });
    addRoof(prop);
  });
}
