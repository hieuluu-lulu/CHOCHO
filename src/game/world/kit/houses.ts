import { BoxGeometry, CylinderGeometry, ExtrudeGeometry, Shape, Vector2 } from 'three';
import { PALETTE } from '../../../data/palette';
import type { UvRect } from '../../assets/signAtlas';
import { applyBoxUv, applyRidgeUv } from '../surfaces';
import type { Offset, Placer, PropBuilder } from '../WorldBuilder';

const FLOOR_HEIGHT = 2.9;
const ROOF_OVERHANG = 0.4;
const ROOF_THICKNESS = 0.14;
/** Lowest an awning may hang: just above the head of a jumping player, so it needs no collider. */
const AWNING_CLEARANCE = 2.75;
const CLOTHES = [PALETTE.plasticRed, PALETTE.wallWhite, PALETTE.plasticBlue, PALETTE.limewash];

export interface HouseOptions extends Offset {
  /** Width of the street front. */
  readonly width: number;
  readonly depth: number;
  readonly floors: number;
  readonly wall: string;
  /** Tiled gable roof, or a flat roof with a parapet. */
  readonly roof: 'gable' | 'flat';
  /** Blocks movement. Leave it off only for houses that cannot be reached. */
  readonly solid?: boolean;
  /** Ground floor of the street front: a door with windows, or a shop's rolling shutter. */
  readonly ground?: 'door' | 'shutter';
  readonly balcony?: 'rail' | 'parapet' | 'none';
  /** Side walls that can be seen and get windows. Left is local -X. */
  readonly sides?: readonly ('left' | 'right')[];
  /** Paint of the window shutters. */
  readonly shutters?: string;
  /** Colour of a striped awning over the ground floor. */
  readonly awning?: string;
  readonly tank?: boolean;
  /** Washing hung over the balcony rail. */
  readonly laundry?: boolean;
  /** Board over the ground floor. */
  readonly sign?: { readonly region: UvRect; readonly width: number; readonly height: number };
  /** House number beside the door. */
  readonly plate?: UvRect;
  /** Seen only from afar: leaves out shutters, sills and railings. */
  readonly distant?: boolean;
}

/**
 * Town house whose front faces -Z and whose footprint is centered on the origin: plastered walls,
 * shuttered windows, balconies on the upper floors.
 */
export function addHouse(
  scope: Placer,
  { width, depth, floors, wall, roof, ...options }: HouseOptions,
): void {
  const { solid = false, ground = 'door', balcony = 'rail', sides = [] } = options;
  const shutters = options.shutters ?? PALETTE.shutter;
  scope.place(options, (prop) => {
    const height = floors * FLOOR_HEIGHT;
    const front = -depth / 2;
    if (solid) prop.solidBox(width, height, depth);
    prop.box(wall, width, height, depth, {}, 'plaster');
    prop.box(PALETTE.concrete, width + 0.08, 0.45, depth + 0.08, {}, 'plaster');

    const bays = width >= 7.5 ? [-width / 3, 0, width / 3] : [-width / 4, width / 4];
    const doorX = bays[bays.length === 3 ? 1 : 0] ?? 0;
    const distant = options.distant ?? false;
    // Frames, shutters and railings are too fine to be worth a shadow.
    prop.asTrim((detail) => {
      for (let floor = 0; floor < floors; floor += 1) {
        const y = floor * FLOOR_HEIGHT;
        for (const side of sides) {
          const sign = side === 'left' ? -1 : 1;
          addWindow(detail, (sign * width) / 2, y + 0.95, 0, (-sign * Math.PI) / 2, null);
        }
        if (floor === 0 && ground === 'shutter') continue;
        for (const x of bays) {
          if (floor === 0 && x === doorX) addDoor(detail, x, front, solid);
          else addWindow(detail, x, y + 0.95, front, 0, distant ? null : shutters);
        }
        if (floor === 0) continue;
        // A moulded band marks each storey.
        detail.box(PALETTE.wallWhite, width + 0.12, 0.14, depth + 0.12, { y: y - 0.2 }, 'plaster');
        const style = distant && balcony === 'rail' ? 'parapet' : balcony;
        if (style !== 'none') addBalcony(detail, width * 0.86, y, front, style, wall);
        if (options.laundry) addLaundry(detail, width * 0.7, y, front);
      }

      if (ground === 'shutter') addShopFront(detail, width, front, solid);
      if (options.awning) addAwning(detail, width * 0.9, front, options.awning);
      if (options.sign) {
        const { region, width: signWidth, height: signHeight } = options.sign;
        const board = { y: 3.02, z: front - 0.05 };
        detail.box(PALETTE.gateCharcoal, signWidth + 0.12, signHeight + 0.12, 0.06, board);
        detail.sign(region, signWidth, signHeight, { y: 3.08, z: front - 0.09 });
      }
      if (options.plate) {
        detail.sign(options.plate, 0.3, 0.22, { x: doorX + 0.9, y: 1.65, z: front - 0.012 });
      }
    });

    if (roof === 'gable') addGableRoof(prop, width, depth, height, wall);
    else addFlatRoof(prop, width, depth, height, wall, options.tank ?? false);
  });
}

/** Framed window on a wall whose outward normal is the front (-Z) turned by `yaw`. */
export function addWindow(
  prop: PropBuilder,
  x: number,
  y: number,
  z: number,
  yaw: number,
  shutters: string | null,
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
  if (shutters === null) return;
  prop.box(PALETTE.sunlitCream, 0.05, 1.12, 0.12, at(0.03, 0.04));
  prop.box(PALETTE.stone, 1.3, 0.07, 0.2, at(0.08, -0.13));
  for (const side of [-1, 1]) {
    prop.box(shutters, 0.42, 1.16, 0.05, at(0.05, 0.02, side * 0.78));
    prop.box(PALETTE.turquoiseDeep, 0.3, 0.98, 0.06, at(0.05, 0.11, side * 0.78));
  }
}

function addDoor(prop: PropBuilder, x: number, front: number, solid: boolean): void {
  prop.box(PALETTE.sunlitCream, 1.3, 2.3, 0.06, { x, z: front - 0.02 });
  prop.box(PALETTE.woodDark, 1.08, 2.14, 0.1, { x, z: front - 0.03 }, 'wood');
  prop.box(PALETTE.gold, 0.06, 0.06, 0.06, { x: x + 0.38, y: 1.02, z: front - 0.09 });
  prop.box(PALETTE.stone, 1.6, 0.14, 0.55, { x, z: front - 0.3 }, 'plaster');
  // A real step: the player walks up onto it instead of through it.
  if (solid) prop.solidBox(1.6, 0.14, 0.55, { x, z: front - 0.3 });
}

/** Shop front: a rolled-down shutter under its housing, and a narrow door beside it. */
function addShopFront(prop: PropBuilder, width: number, front: number, solid: boolean): void {
  const shutterWidth = width * 0.6;
  const shutterX = -width * 0.14;
  // Built on its side and turned, so the sheet's ridges run across like a shutter's slats.
  const shutter = new BoxGeometry(2.5, shutterWidth, 0.06);
  applyBoxUv(shutter, 'metal');
  shutter.rotateZ(Math.PI / 2);
  prop.shape(shutter, PALETTE.steel, { x: shutterX, y: 1.25, z: front - 0.03 }, 'metal');
  prop.box(PALETTE.concrete, shutterWidth + 0.2, 0.3, 0.24, {
    x: shutterX,
    y: 2.5,
    z: front - 0.1,
  });
  for (const side of [-1, 1]) {
    const x = shutterX + side * (shutterWidth / 2 + 0.05);
    prop.box(PALETTE.concrete, 0.1, 2.5, 0.1, { x, z: front - 0.05 });
  }
  addDoor(prop, width * 0.36, front, solid);
}

/** Striped canvas awning across a front at local z = `front`, high enough to jump under. */
export function addAwning(prop: PropBuilder, width: number, front: number, color: string): void {
  const depth = 1.3;
  const drop = 0.34;
  const slope = Math.atan2(drop, depth);
  const stripes = Math.max(Math.round(width / 0.42), 2);
  const stripeWidth = width / stripes;
  for (let i = 0; i < stripes; i += 1) {
    const x = -width / 2 + (i + 0.5) * stripeWidth;
    const tone = i % 2 === 0 ? color : PALETTE.wallWhite;
    const cloth = new BoxGeometry(stripeWidth, 0.03, depth / Math.cos(slope)).rotateX(-slope);
    prop.shape(cloth, tone, { x, y: AWNING_CLEARANCE + drop / 2 + 0.06, z: front - depth / 2 });
    prop.box(tone, stripeWidth, 0.1, 0.02, { x, y: AWNING_CLEARANCE - 0.04, z: front - depth });
  }
  for (const side of [-1, 1]) {
    const x = (side * width) / 2;
    prop.box(PALETTE.gateCharcoal, 0.03, 0.03, depth, {
      x,
      y: AWNING_CLEARANCE + 0.02,
      z: front - depth / 2,
    });
  }
}

function addBalcony(
  prop: PropBuilder,
  width: number,
  y: number,
  front: number,
  style: 'rail' | 'parapet',
  wall: string,
): void {
  const edge = front - 0.8;
  prop.box(PALETTE.stone, width, 0.12, 0.85, { y: y - 0.12, z: front - 0.42 }, 'plaster');
  if (style === 'parapet') {
    prop.box(wall, width, 0.82, 0.1, { y, z: edge }, 'plaster');
    prop.box(PALETTE.wallWhite, width + 0.06, 0.07, 0.16, { y: y + 0.82, z: edge }, 'plaster');
    for (const side of [-1, 1])
      prop.box(wall, 0.1, 0.82, 0.8, { x: (side * width) / 2, y, z: front - 0.4 }, 'plaster');
    return;
  }
  prop.box(PALETTE.gateCharcoal, width, 0.06, 0.06, { y: y + 0.88, z: edge });
  prop.box(PALETTE.gateCharcoal, width, 0.04, 0.04, { y: y + 0.12, z: edge });
  const posts = Math.max(Math.round(width / 0.6), 2);
  for (let i = 0; i <= posts; i += 1) {
    const x = -width / 2 + (i / posts) * width;
    prop.box(PALETTE.gateCharcoal, 0.035, 0.88, 0.035, { x, y, z: edge });
  }
}

/** Shirts and towels drying over the balcony rail. */
function addLaundry(prop: PropBuilder, width: number, y: number, front: number): void {
  const pieces = Math.max(Math.round(width / 0.75), 2);
  for (let i = 0; i < pieces; i += 1) {
    const x = -width / 2 + ((i + 0.5) / pieces) * width;
    const length = 0.45 + (i % 3) * 0.12;
    const color = CLOTHES[i % CLOTHES.length] ?? PALETTE.wallWhite;
    prop.box(color, 0.5, length, 0.03, { x, y: y + 0.92 - length, z: front - 0.86 });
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
  const peak = 1.2 + depth * 0.12;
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
    const lift = peak - (halfSpan * Math.tan(slope)) / 2 + ROOF_THICKNESS * 0.6;
    slab.translate(0, lift, (side * halfSpan) / 2);
    applyRidgeUv(slab, 'x');
    prop.shape(slab, PALETTE.white, { y: height }, 'roof');
  }
  prop.box(PALETTE.roofDark, length + 0.1, 0.16, 0.3, { y: height + peak + 0.02 });
}

function addFlatRoof(
  prop: PropBuilder,
  width: number,
  depth: number,
  height: number,
  wall: string,
  tank: boolean,
): void {
  const parapet = 0.55;
  prop.box(PALETTE.concrete, width - 0.3, 0.06, depth - 0.3, { y: height }, 'plaster');
  for (const side of [-1, 1]) {
    const along = { y: height, z: (side * (depth - 0.15)) / 2 };
    const across = { y: height, x: (side * (width - 0.15)) / 2 };
    prop.box(wall, width, parapet, 0.15, along, 'plaster');
    prop.box(wall, 0.15, parapet, depth, across, 'plaster');
  }
  prop.box(PALETTE.wallWhite, width + 0.12, 0.09, depth + 0.12, { y: height + parapet }, 'plaster');
  if (!tank) return;

  // Stainless water tank on a stand.
  const [tankX, tankZ] = [width * 0.15, depth * 0.15];
  const barrel = new CylinderGeometry(0.48, 0.48, 1.3, 16).rotateZ(Math.PI / 2);
  prop.shape(barrel, PALETTE.steel, { x: tankX, y: height + 1.25, z: tankZ });
  for (const x of [-0.42, 0.42]) {
    prop.box(PALETTE.gateCharcoal, 0.08, 0.8, 0.7, { x: tankX + x, y: height, z: tankZ });
  }
}
