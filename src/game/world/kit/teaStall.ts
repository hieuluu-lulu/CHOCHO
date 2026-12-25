import { BoxGeometry, ExtrudeGeometry, Shape, Vector2 } from 'three';
import { PALETTE } from '../../../data/palette';
import { applyBoxUv } from '../surfaces';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { addTeaStallFurniture } from './countryTeaTable';
import { tube } from './shapes';

export const TEA_STALL_WIDTH = 4.2;
export const TEA_STALL_DEPTH = 3.0;

const HALF_X = TEA_STALL_WIDTH / 2;
const HALF_Z = TEA_STALL_DEPTH / 2;
/** Underside of the thatch at its front edge, and its rise per meter towards the back. */
const EAVE = 2.3;
const PITCH = 0.24;
const THATCH = 0.16;
/** Nothing of the stall reaches higher. */
const TOP = 3.3;
const WALL = 0.1;
const POST = { inset: 0.1, radius: 0.06, solid: 0.2 };

/** Underside of the roof above a spot `z` from the middle. */
const under = (z: number): number => EAVE + PITCH * (z + HALF_Z);

/**
 * Quán nước: a tea stall under a thatched lean-to, open towards -Z. Woven bamboo closes its back
 * and its right side; inside stand a low table with the tea things, two benches and a water jar.
 * Everything stays within `TEA_STALL_WIDTH` by `TEA_STALL_DEPTH` around the origin.
 */
export function addTeaStall(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    addRoof(prop);
    addWalls(prop);
    addPosts(prop);
    addTeaStallFurniture(prop);
    prop.glow({ y: EAVE - 0.2 });
    prop.pool(2.8, { z: -HALF_Z });
  });
}

/** Two layers of thatch sloping down to the front, under two poles that hold them down. */
function addRoof(prop: PropBuilder): void {
  prop.solidBox(TEA_STALL_WIDTH, TOP - EAVE, TEA_STALL_DEPTH, { y: EAVE });
  const slope = Math.atan(PITCH);
  const [cos, sin] = [Math.cos(slope), Math.sin(slope)];
  /** A strip lying on the slope, its middle `above` the underside and `down` from the middle. */
  const lie = (strip: BoxGeometry, above: number, down = 0): BoxGeometry =>
    strip
      .rotateX(-slope)
      .translate(0, under(0) + cos * above - sin * down, -sin * above - cos * down);
  const length = TEA_STALL_DEPTH / cos - 0.04;
  const lower = lie(new BoxGeometry(TEA_STALL_WIDTH, THATCH, length), THATCH / 2);
  prop.shape(lower, PALETTE.strawShade);
  const upper = lie(new BoxGeometry(TEA_STALL_WIDTH - 0.5, 0.12, length - 0.5), THATCH + 0.06);
  prop.shape(upper, PALETTE.thatch);
  for (const down of [-0.75, 0.75]) {
    const pole = lie(new BoxGeometry(TEA_STALL_WIDTH - 0.2, 0.06, 0.06), THATCH + 0.15, down);
    prop.shape(pole, PALETTE.bambooOld);
  }
}

/** Woven bamboo on a frame of poles: across the back, and along the right side up to the roof. */
function addWalls(prop: PropBuilder): void {
  const back = HALF_Z - WALL / 2;
  prop.solidBox(TEA_STALL_WIDTH, TOP, WALL, { z: back });
  prop.box(PALETTE.bambooOld, TEA_STALL_WIDTH - 0.1, under(back), 0.06, { z: back }, 'wood');

  const side = HALF_X - WALL / 2;
  prop.solidBox(WALL, TOP, TEA_STALL_DEPTH, { x: side });
  const outline = new Shape([
    new Vector2(-HALF_Z, 0),
    new Vector2(HALF_Z - WALL, 0),
    new Vector2(HALF_Z - WALL, under(HALF_Z - WALL)),
    new Vector2(-HALF_Z, EAVE),
  ]);
  const panel = new ExtrudeGeometry(outline, { depth: 0.06, bevelEnabled: false });
  // Drawn in the XY plane; stand it along Z.
  panel.rotateY(-Math.PI / 2).translate(side + 0.03, 0, 0);
  applyBoxUv(panel, 'wood');
  prop.shape(panel, PALETTE.bambooOld, {}, 'wood');

  for (const y of [0.9, 1.8]) {
    const [x, z] = [side - 0.045, back - 0.045];
    prop.shape(tube([-HALF_X + 0.1, y, z], [side, y, z], 0.03), PALETTE.bamboo);
    prop.shape(tube([x, y, -HALF_Z + 0.1], [x, y, back], 0.03), PALETTE.bamboo);
  }
}

/** A bamboo post in each corner; only the front left one stands free. */
function addPosts(prop: PropBuilder): void {
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      const at = { x: x * (HALF_X - POST.inset), z: z * (HALF_Z - POST.inset) };
      prop.cylinder(PALETTE.bamboo, POST.radius, under(at.z), { ...at, sides: 6 });
      if (x < 0 && z < 0) prop.solidBox(POST.solid, TOP, POST.solid, at);
    }
  }
  // A hand of bananas hangs from the free post, for sale.
  const [x, z] = [-HALF_X + POST.inset + 0.11, -HALF_Z + POST.inset];
  prop.shape(tube([x, 2.26, z], [x, 2.16, z], 0.012, 4), PALETTE.bark);
  for (let finger = -2; finger <= 2; finger += 1) {
    const across = finger * 0.035;
    const from = [x + Math.abs(finger) * 0.008, 2.17, z + across * 0.4] as const;
    const to = [x + 0.03 - Math.abs(finger) * 0.01, 1.97, z + across] as const;
    prop.shape(tube(from, to, 0.022, 4), PALETTE.gold);
  }
}
