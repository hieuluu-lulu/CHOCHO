import { BoxGeometry, CylinderGeometry, ExtrudeGeometry, Shape, Vector2 } from 'three';
import { PALETTE } from '../../../data/palette';
import { applyBoxUv, applyRidgeUv } from '../surfaces';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';

const FLOOR_HEIGHT = 2.9;
const ROOF_OVERHANG = 0.4;
const ROOF_THICKNESS = 0.14;
const PARAPET_HEIGHT = 0.55;
const PARAPET_COPING = 0.09;
const DOOR_STEP = { width: 1.6, height: 0.14, depth: 0.55 };
const BALCONY = { slab: 0.12, depth: 0.85, railing: 0.94 };

export interface HouseOptions extends Offset {
  /** Width of the street front. */
  readonly width: number;
  readonly depth: number;
  readonly floors: number;
  readonly wall: string;
  /** Tiled gable roof, or a flat roof with a parapet and a water tank. */
  readonly roof: 'gable' | 'flat';
  /**
   * Whether the house blocks movement and the camera. Without it the house is backdrop and has to
   * stay out of reach.
   */
  readonly solid?: boolean;
}

/**
 * Town house whose front faces -Z: plastered walls, shuttered windows, balconies on the upper
 * floors. A solid house blocks as one box up to the top of its roof, plus its door step, which can
 * be walked onto, and its balconies.
 */
export function addHouse(
  world: WorldBuilder,
  { width, depth, floors, wall, roof, solid = false, ...origin }: HouseOptions,
): void {
  world.place(origin, (prop) => {
    const height = floors * FLOOR_HEIGHT;
    const front = -depth / 2;
    if (solid) {
      const rise = roof === 'gable' ? gablePeak(depth) : PARAPET_HEIGHT + PARAPET_COPING;
      prop.solidBox(width, height + rise, depth);
    }
    prop.box(wall, width, height, depth, {}, 'plaster');
    prop.box(PALETTE.concrete, width + 0.08, 0.45, depth + 0.08, {}, 'plaster');

    for (let floor = 0; floor < floors; floor += 1) {
      const y = floor * FLOOR_HEIGHT;
      addWindow(prop, width / 4, y + 0.95, front, 0, true);
      for (const side of [-1, 1]) {
        addWindow(prop, (side * width) / 2, y + 0.95, 0, (-side * Math.PI) / 2, false);
      }
      if (floor === 0) {
        addDoor(prop, -width / 4, front, solid);
        continue;
      }
      // A moulded band marks each storey.
      prop.box(PALETTE.wallWhite, width + 0.12, 0.14, depth + 0.12, { y: y - 0.2 }, 'plaster');
      addWindow(prop, -width / 4, y + 0.95, front, 0, true);
      addBalcony(prop, width * 0.84, y, front, solid);
    }

    if (roof === 'gable') addGableRoof(prop, width, depth, height, wall);
    else addFlatRoof(prop, width, depth, height, wall);
  });
}

/** Framed window on a wall whose outward normal is the front (-Z) turned by `yaw`. */
function addWindow(
  prop: PropBuilder,
  x: number,
  y: number,
  z: number,
  yaw: number,
  shutters: boolean,
): void {
  // `out` is the distance in front of the wall, `across` runs along it.
  const at = (out: number, lift: number, across = 0): Offset => ({
    x: x - Math.sin(yaw) * out + Math.cos(yaw) * across,
    y: y + lift,
    z: z - Math.cos(yaw) * out - Math.sin(yaw) * across,
    yaw,
  });
  prop.box(PALETTE.sunlitCream, 1.12, 1.32, 0.06, at(0.02, -0.06));
  prop.box(PALETTE.glass, 0.92, 1.12, 0.1, at(0.03, 0.04));
  prop.box(PALETTE.sunlitCream, 0.05, 1.12, 0.12, at(0.03, 0.04));
  // No deeper than a body or the camera may overlap where the house is solid.
  prop.box(PALETTE.stone, 1.3, 0.07, 0.16, at(0.03, -0.13));
  if (!shutters) return;
  for (const side of [-1, 1]) {
    prop.box(PALETTE.shutter, 0.42, 1.16, 0.05, at(0.05, 0.02, side * 0.78));
    for (const lift of [0.2, 0.48, 0.76, 1.04]) {
      prop.box(PALETTE.turquoiseDeep, 0.32, 0.035, 0.065, at(0.05, lift, side * 0.78));
    }
  }
}

function addDoor(prop: PropBuilder, x: number, front: number, solid: boolean): void {
  prop.box(PALETTE.sunlitCream, 1.3, 2.3, 0.06, { x, z: front - 0.02 });
  prop.box(PALETTE.woodDark, 1.08, 2.14, 0.1, { x, z: front - 0.03 }, 'wood');
  prop.box(PALETTE.gold, 0.06, 0.06, 0.06, { x: x + 0.38, y: 1.02, z: front - 0.09 });
  const { width, height, depth } = DOOR_STEP;
  const step = { x, z: front - 0.3 };
  prop.box(PALETTE.stone, width, height, depth, step, 'plaster');
  if (solid) prop.solidBox(width, height, depth, step);
}

function addBalcony(
  prop: PropBuilder,
  width: number,
  y: number,
  front: number,
  solid: boolean,
): void {
  const edge = front - 0.8;
  const slab = { y: y - BALCONY.slab, z: front - 0.42 };
  prop.box(PALETTE.stone, width, BALCONY.slab, BALCONY.depth, slab, 'plaster');
  if (solid) prop.solidBox(width, BALCONY.slab + BALCONY.railing, BALCONY.depth, slab);
  prop.box(PALETTE.gateCharcoal, width, 0.06, 0.06, { y: y + 0.88, z: edge });
  prop.box(PALETTE.gateCharcoal, width, 0.04, 0.04, { y: y + 0.12, z: edge });
  const posts = Math.max(Math.round(width / 0.36), 2);
  for (let i = 0; i <= posts; i += 1) {
    const x = -width / 2 + (i / posts) * width;
    prop.box(PALETTE.gateCharcoal, 0.035, 0.88, 0.035, { x, y, z: edge });
  }
}

/** Two tiled slopes on plastered gables; the ridge runs along the street front. */
function addGableRoof(
  prop: PropBuilder,
  width: number,
  depth: number,
  height: number,
  wall: string,
): void {
  const peak = gablePeak(depth);
  const halfSpan = depth / 2 + ROOF_OVERHANG;
  const slope = Math.atan2(peak, depth / 2);
  const length = width + ROOF_OVERHANG * 2;

  const profile = new Shape([
    new Vector2(-depth / 2, 0),
    new Vector2(depth / 2, 0),
    new Vector2(0, peak),
  ]);
  const gable = new ExtrudeGeometry(profile, { depth: width, bevelEnabled: false });
  // Extruded along Z; turn it so the profile spans the depth of the house.
  gable.translate(0, 0, -width / 2).rotateY(Math.PI / 2);
  applyBoxUv(gable, 'plaster');
  prop.shape(gable, wall, { y: height }, 'plaster');

  for (const side of [-1, 1]) {
    const slab = new BoxGeometry(length, ROOF_THICKNESS, halfSpan / Math.cos(slope));
    slab.rotateX(side * slope);
    slab.translate(
      0,
      peak - (halfSpan * Math.tan(slope)) / 2 + ROOF_THICKNESS * 0.6,
      (side * halfSpan) / 2,
    );
    applyRidgeUv(slab, 'x');
    prop.shape(slab, PALETTE.white, { y: height }, 'roof');
  }
  prop.box(PALETTE.roofDark, length + 0.1, 0.16, 0.3, { y: height + peak + 0.02 });
}

/** Height of the ridge above the eaves. */
function gablePeak(depth: number): number {
  return 1.2 + depth * 0.12;
}

function addFlatRoof(
  prop: PropBuilder,
  width: number,
  depth: number,
  height: number,
  wall: string,
): void {
  const parapet = PARAPET_HEIGHT;
  prop.box(PALETTE.concrete, width - 0.3, 0.06, depth - 0.3, { y: height }, 'plaster');
  for (const side of [-1, 1]) {
    const along = { y: height, z: (side * (depth - 0.15)) / 2 };
    const across = { y: height, x: (side * (width - 0.15)) / 2 };
    prop.box(wall, width, parapet, 0.15, along, 'plaster');
    prop.box(wall, 0.15, parapet, depth, across, 'plaster');
  }
  const coping = { y: height + parapet };
  prop.box(PALETTE.wallWhite, width + 0.12, PARAPET_COPING, depth + 0.12, coping, 'plaster');

  // Stainless water tank on a stand.
  const [tankX, tankZ] = [width * 0.15, depth * 0.15];
  const tank = new CylinderGeometry(0.48, 0.48, 1.3, 16).rotateZ(Math.PI / 2);
  prop.shape(tank, PALETTE.steel, { x: tankX, y: height + 1.25, z: tankZ });
  for (const x of [-0.42, 0.42]) {
    prop.box(PALETTE.gateCharcoal, 0.08, 0.8, 0.7, { x: tankX + x, y: height, z: tankZ });
  }
}
