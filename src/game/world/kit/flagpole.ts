import { ExtrudeGeometry, Shape, Vector2 } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';

const FLAG = { width: 1.8, height: 1.2 } as const;
/** How far the points of a star reach, and its notches between them. */
const NOTCH = 0.382;

/** A five-pointed star standing upright, its face towards -Z and `radius` from middle to point. */
export function addStar(prop: PropBuilder, radius: number, color: string, at: Offset): void {
  const corners = Array.from({ length: 10 }, (_, index) => {
    const reach = index % 2 === 0 ? radius : radius * NOTCH;
    const angle = Math.PI / 2 + (index / 10) * Math.PI * 2;
    return new Vector2(Math.cos(angle) * reach, Math.sin(angle) * reach);
  });
  const depth = 0.05;
  const star = new ExtrudeGeometry(new Shape(corners), { depth, bevelEnabled: false });
  prop.shape(star.translate(0, 0, -depth / 2), color, at);
}

/**
 * Cột cờ: the red flag with the yellow star over a yard, on a white pole that stands on two steps.
 * The flag flies towards +X. The steps can be stood on; only the pole blocks.
 */
export function addFlagpole(
  world: WorldBuilder,
  { height = 7.4, ...origin }: Offset & { readonly height?: number },
): void {
  world.place(origin, (prop) => {
    for (const [size, y] of [
      [1.9, 0],
      [1.2, 0.18],
    ] as const) {
      prop.solidBox(size, 0.18, size, { y });
      prop.box(PALETTE.stone, size, 0.18, size, { y }, 'plaster');
    }
    prop.solidCylinder(0.12, height);
    prop.cylinder(PALETTE.wallWhite, 0.07, height, { topRadius: 0.04, sides: 8 });
    prop.cylinder(PALETTE.gold, 0.08, 0.14, { y: height, topRadius: 0.02, sides: 8 });
    const y = height - 0.25 - FLAG.height;
    const x = 0.06 + FLAG.width / 2;
    prop.box(PALETTE.plasticRed, FLAG.width, FLAG.height, 0.03, { x, y });
    addStar(prop, 0.36, PALETTE.gold, { x, y: y + FLAG.height / 2 });
  });
}
