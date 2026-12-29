import { ExtrudeGeometry, Shape } from 'three';
import { PALETTE } from '../../../../data/palette';
import { applyBoxUv } from '../../surfaces';
import type { Offset, PropBuilder } from '../../WorldBuilder';
import { addClump } from '../../foliage/clump';
import { addBlossom } from '../blossom';
import { ROOF_THICKNESS } from '../countryHouseFrame';
import { addLettering } from '../lettering';
import { tube, turned } from '../shapes';
import { createWashing } from '../washing';
import type { HouseModule } from './site';

/** Bồn nước: a tank of stainless steel lying on a stand of angle iron, with the pipe down. */
export function addWaterTank(prop: PropBuilder, { x = 0, y = 0, z = 0 }: Offset): void {
  const tank = turned(
    [
      [0, -0.72],
      [0.2, -0.7],
      [0.38, -0.6],
      [0.43, -0.46],
      [0.44, 0],
      [0.43, 0.46],
      [0.38, 0.6],
      [0.2, 0.7],
      [0, 0.72],
    ],
    12,
  ).rotateZ(Math.PI / 2);
  prop.shape(tank, PALETTE.steel, { x, y: y + 1.12, z });
  const lid = turned(
    [
      [0.15, 0],
      [0.15, 0.06],
      [0, 0.09],
    ],
    10,
  );
  prop.shape(lid, PALETTE.tinRoof, { x: x + 0.12, y: y + 1.54, z });
  for (const end of [-0.42, 0.42]) {
    for (const side of [-0.34, 0.34])
      prop.shape(
        tube([x + end, y, z + side * 1.15], [x + end, y + 0.84, z + side], 0.028, 4),
        PALETTE.gateCharcoal,
      );
    const bearer = tube([x + end, y + 0.78, z - 0.36], [x + end, y + 0.78, z + 0.36], 0.03, 4);
    prop.shape(bearer, PALETTE.gateCharcoal);
  }
  for (const side of [-0.36, 0.36]) {
    const rail = tube([x - 0.42, y + 0.36, z + side], [x + 0.42, y + 0.36, z + side], 0.02, 4);
    prop.shape(rail, PALETTE.gateCharcoal);
  }
  prop.shape(tube([x - 0.7, y, z], [x - 0.7, y + 1.1, z], 0.024, 5), PALETTE.wallWhite);
}

const CLOTHS = ['#D8574A', '#F4EFE2', '#5E93BD', '#F0C24B', '#7FA777'] as const;

/** Dây phơi: a line of washing between two poles, along X or along Z. */
export function addWashingLine(
  prop: PropBuilder,
  [x1, z1]: readonly [x: number, z: number],
  [x2, z2]: readonly [x: number, z: number],
  y: number,
  seed: number,
): void {
  const high = y + 1.62;
  for (const [x, z] of [
    [x1, z1],
    [x2, z2],
  ] as const)
    prop.shape(tube([x, y, z], [x, high + 0.06, z], 0.026, 5), PALETTE.bambooOld);
  const long = Math.hypot(x2 - x1, z2 - z1);
  const yaw = Math.atan2(z1 - z2, x2 - x1);
  const count = Math.max(Math.floor((long - 0.3) / 0.62), 1);
  const at = (share: number): readonly [number, number, number] => [
    x1 + (x2 - x1) * share,
    high - Math.sin(share * Math.PI) * 0.09,
    z1 + (z2 - z1) * share,
  ];
  for (let part = 0; part < 4; part += 1)
    prop.shape(tube(at(part / 4), at((part + 1) / 4), 0.008, 3), PALETTE.rubber);
  for (let piece = 0; piece < count; piece += 1) {
    const [x, line, z] = at((piece + 0.5) / count);
    const color = CLOTHS[(piece * 2 + seed) % CLOTHS.length] ?? CLOTHS[0];
    prop.shape(createWashing((piece + seed) % 3, piece + seed), color, { x, y: line, z, yaw });
  }
}

/** Bông giấy: bougainvillea that spills over a rail towards the yard. */
export function addBougainvillea(prop: PropBuilder, spot: Offset, color: string): void {
  const { x = 0, y = 0, z = 0 } = spot;
  for (const [aside, lift, size] of [
    [0, 0, 0.36],
    [0.42, -0.1, 0.28],
    [-0.36, -0.16, 0.24],
  ] as const) {
    const at = { x: x + aside, y: y + lift, z };
    addClump(prop, PALETTE.leafLight, size, at, { bunches: 9, flat: 0.8 });
    addBlossom(prop, color, size, at, 6);
  }
}

/** Ăng-ten: on a pole of bamboo, turned to where the pictures come from. */
function addAerial(prop: PropBuilder, { x = 0, y = 0, z = 0 }: Offset, high: number): void {
  prop.shape(tube([x, y, z], [x, y + high, z], 0.032, 6, 0.02), PALETTE.bambooOld);
  const boom = y + high - 0.12;
  prop.shape(tube([x - 0.62, boom, z], [x + 0.62, boom, z], 0.015, 4), PALETTE.steel);
  for (const [along, half] of [
    [-0.56, 0.42],
    [-0.3, 0.36],
    [-0.04, 0.33],
    [0.22, 0.29],
    [0.48, 0.25],
  ] as const) {
    const rod = tube([x + along, boom, z - half], [x + along, boom, z + half], 0.011, 4);
    prop.shape(rod, PALETTE.steel);
  }
  for (const side of [-1, 1])
    prop.shape(
      tube([x, boom - 0.1, z], [x + side * 0.5, y + 0.1, z + 0.5], 0.006, 3),
      PALETTE.steel,
    );
}

/** An aerial behind the ridge of a tiled roof, at the end where the house has nothing else. */
export const television: HouseModule = (world, { frame, side }) => {
  const z = 0.55;
  world.place({}, (prop) => {
    const spot = { x: -side * (frame.width / 2 - 0.75), y: frame.under(z) + ROOF_THICKNESS, z };
    addAerial(prop, spot, 2);
  });
};

/**
 * The crest over the front of a flat roof, with the year in which it was built: everybody can read
 * there whose turn it was. It stands on `y`, its face at `z`.
 */
export function addYearCrest(
  prop: PropBuilder,
  { x = 0, y = 0, z = 0 }: Offset,
  wall: string,
  year: string,
): void {
  const crest = (wide: number, high: number, deep: number): ExtrudeGeometry => {
    const shape = new Shape().moveTo(-wide, 0).lineTo(-wide, high * 0.34);
    shape.quadraticCurveTo(-wide * 0.62, high * 0.36, -wide * 0.55, high * 0.66);
    shape.quadraticCurveTo(0, high * 1.34, wide * 0.55, high * 0.66);
    shape
      .quadraticCurveTo(wide * 0.62, high * 0.36, wide, high * 0.34)
      .lineTo(wide, 0)
      .closePath();
    return new ExtrudeGeometry(shape, { depth: deep, bevelEnabled: false, curveSegments: 5 });
  };
  const back = crest(1.18, 0.98, 0.1);
  prop.shape(back, PALETTE.wallWhite, { x, y, z: z + 0.02 });
  const face = crest(1.06, 0.88, 0.1);
  applyBoxUv(face, 'plaster');
  prop.shape(face, wall, { x, y, z }, 'plaster');
  const letters = { x, y: y + 0.3, z, height: 0.3, color: PALETTE.brick, depth: 0.03 };
  addLettering(prop, year, letters);
}

/** An iron ladder up a wall that looks towards +Z: somebody has to see to the tank. */
export function addWallLadder(prop: PropBuilder, x: number, wall: number, high: number): void {
  const z = wall + 0.075;
  for (const side of [-0.17, 0.17])
    prop.shape(tube([x + side, 0.35, z], [x + side, high, z], 0.018, 5), PALETTE.gateCharcoal);
  const rungs = Math.floor((high - 0.5) / 0.3);
  for (let rung = 0; rung < rungs; rung += 1) {
    const y = 0.5 + rung * 0.3;
    prop.shape(tube([x - 0.17, y, z], [x + 0.17, y, z], 0.014, 4), PALETTE.gateCharcoal);
  }
}
